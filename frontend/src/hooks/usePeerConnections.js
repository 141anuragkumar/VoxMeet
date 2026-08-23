import { useEffect, useRef, useState, useCallback } from 'react';
import { useSignalingSocket } from './useSignalingSocket';

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' }
];

export function usePeerConnections(
  meetingId,
  participantToken,
  displayName
) {
  const [localStream, setLocalStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState({});
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(true);

  const peerConnections = useRef({});
  const localStreamRef = useRef(null);
  const displayNames = useRef({});

  /*
   * IMPORTANT:
   * sendSignal is kept in a ref.
   * This avoids the initialization-order problem:
   *
   * handleSignalingMessage
   *       ↓
   * createOfferTo
   *       ↓
   * createPeerConnection
   *       ↓
   * sendSignal
   */
  const sendSignalRef = useRef(null);

  // =========================================================
  // CREATE PEER CONNECTION
  // =========================================================

  const createPeerConnection = useCallback((remoteParticipantId) => {
    // Reuse existing connection if already created
    if (peerConnections.current[remoteParticipantId]) {
      return peerConnections.current[remoteParticipantId];
    }

    const pc = new RTCPeerConnection({
      iceServers: ICE_SERVERS
    });

    // Add local audio/video tracks
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current);
      });
    }

    // ICE candidate
    pc.onicecandidate = (event) => {
      if (event.candidate && sendSignalRef.current) {
        sendSignalRef.current(
          'ice-candidate',
          remoteParticipantId,
          event.candidate
        );
      }
    };

    // Remote audio/video
    pc.ontrack = (event) => {
      const stream = event.streams[0];

      if (!stream) return;

      setRemoteStreams((prev) => ({
        ...prev,
        [remoteParticipantId]: {
          stream,
          displayName:
            displayNames.current[remoteParticipantId] ||
            'Participant'
        }
      }));
    };

    pc.onconnectionstatechange = () => {
      console.log(
        `Connection to ${remoteParticipantId}: ${pc.connectionState}`
      );

      if (pc.connectionState === 'failed') {
        console.error(
          `WebRTC connection failed with ${remoteParticipantId}`
        );
      }
    };

    peerConnections.current[remoteParticipantId] = pc;

    return pc;
  }, []);

  // =========================================================
  // CREATE OFFER
  // =========================================================

  const createOfferTo = useCallback(
    async (remoteParticipantId) => {
      try {
        const pc = createPeerConnection(remoteParticipantId);

        const offer = await pc.createOffer();

        await pc.setLocalDescription(offer);

        if (sendSignalRef.current) {
          sendSignalRef.current(
            'offer',
            remoteParticipantId,
            offer
          );
        }
      } catch (error) {
        console.error(
          `Error creating offer for ${remoteParticipantId}:`,
          error
        );
      }
    },
    [createPeerConnection]
  );

  // =========================================================
  // HANDLE INCOMING OFFER
  // =========================================================

  const handleIncomingOffer = useCallback(
    async (fromParticipantId, offerPayload) => {
      try {
        const pc = createPeerConnection(fromParticipantId);

        await pc.setRemoteDescription(
          new RTCSessionDescription(offerPayload)
        );

        const answer = await pc.createAnswer();

        await pc.setLocalDescription(answer);

        if (sendSignalRef.current) {
          sendSignalRef.current(
            'answer',
            fromParticipantId,
            answer
          );
        }
      } catch (error) {
        console.error(
          `Error handling offer from ${fromParticipantId}:`,
          error
        );
      }
    },
    [createPeerConnection]
  );

  // =========================================================
  // HANDLE ANSWER
  // =========================================================

  const handleIncomingAnswer = useCallback(
    async (fromParticipantId, answerPayload) => {
      try {
        const pc =
          peerConnections.current[fromParticipantId];

        if (!pc) {
          console.warn(
            `No peer connection found for ${fromParticipantId}`
          );
          return;
        }

        await pc.setRemoteDescription(
          new RTCSessionDescription(answerPayload)
        );
      } catch (error) {
        console.error(
          `Error handling answer from ${fromParticipantId}:`,
          error
        );
      }
    },
    []
  );

  // =========================================================
  // HANDLE ICE CANDIDATE
  // =========================================================

  const handleIncomingIceCandidate = useCallback(
    async (fromParticipantId, candidatePayload) => {
      try {
        const pc =
          peerConnections.current[fromParticipantId];

        if (!pc) {
          console.warn(
            `No peer connection found for ${fromParticipantId}`
          );
          return;
        }

        await pc.addIceCandidate(
          new RTCIceCandidate(candidatePayload)
        );
      } catch (error) {
        console.error(
          'Error adding received ICE candidate:',
          error
        );
      }
    },
    []
  );

  // =========================================================
  // REMOVE PEER
  // =========================================================

  const removePeer = useCallback((participantId) => {
    const pc = peerConnections.current[participantId];

    if (pc) {
      pc.close();
      delete peerConnections.current[participantId];
    }

    delete displayNames.current[participantId];

    setRemoteStreams((prev) => {
      const next = { ...prev };
      delete next[participantId];
      return next;
    });
  }, []);

  // =========================================================
  // SIGNALING MESSAGE
  // =========================================================

  const handleSignalingMessage = useCallback(
    (msg) => {
      switch (msg.type) {
        case 'existing-peers':
          msg.peers.forEach((peer) => {
            displayNames.current[peer.participantId] =
              peer.displayName;

            createOfferTo(peer.participantId);
          });
          break;

        case 'peer-joined':
          displayNames.current[msg.participantId] =
            msg.displayName;
          break;

        case 'offer':
          handleIncomingOffer(
            msg.from,
            msg.payload
          );
          break;

        case 'answer':
          handleIncomingAnswer(
            msg.from,
            msg.payload
          );
          break;

        case 'ice-candidate':
          handleIncomingIceCandidate(
            msg.from,
            msg.payload
          );
          break;

        case 'peer-left':
          removePeer(msg.participantId);
          break;

        default:
          console.log(
            'Unknown signaling message:',
            msg.type
          );
      }
    },
    [
      createOfferTo,
      handleIncomingOffer,
      handleIncomingAnswer,
      handleIncomingIceCandidate,
      removePeer
    ]
  );

  // =========================================================
  // WEBSOCKET SIGNALING
  // =========================================================

  const {
    connected,
    myParticipantId,
    sendSignal
  } = useSignalingSocket(
    meetingId,
    participantToken,
    handleSignalingMessage
  );

  // Keep latest sendSignal inside ref
  useEffect(() => {
    sendSignalRef.current = sendSignal;
  }, [sendSignal]);

  // =========================================================
  // GET CAMERA + MICROPHONE
  // =========================================================

  useEffect(() => {
    let cancelled = false;

    navigator.mediaDevices
      .getUserMedia({
        audio: true,
        video: true
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => {
            track.stop();
          });
          return;
        }

        localStreamRef.current = stream;
        setLocalStream(stream);
      })
      .catch((error) => {
        console.error(
          'Could not access camera/microphone:',
          error
        );
      });

    return () => {
      cancelled = true;

      localStreamRef.current
        ?.getTracks()
        .forEach((track) => {
          track.stop();
        });
    };
  }, []);

  // =========================================================
  // MICROPHONE TOGGLE
  // =========================================================

  const toggleMic = useCallback(() => {
    const stream = localStreamRef.current;

    if (!stream) return;

    const audioTrack = stream.getAudioTracks()[0];

    if (!audioTrack) return;

    audioTrack.enabled = !audioTrack.enabled;

    setMicEnabled(audioTrack.enabled);
  }, []);

  // =========================================================
  // CAMERA TOGGLE
  // =========================================================

  const toggleCam = useCallback(() => {
    const stream = localStreamRef.current;

    if (!stream) return;

    const videoTrack = stream.getVideoTracks()[0];

    if (!videoTrack) return;

    videoTrack.enabled = !videoTrack.enabled;

    setCamEnabled(videoTrack.enabled);
  }, []);

  // =========================================================
  // LEAVE CALL
  // =========================================================

  const leaveCall = useCallback(() => {
    Object.values(peerConnections.current).forEach(
      (pc) => {
        pc.close();
      }
    );

    peerConnections.current = {};

    localStreamRef.current
      ?.getTracks()
      .forEach((track) => {
        track.stop();
      });

    localStreamRef.current = null;

    setLocalStream(null);
    setRemoteStreams({});
  }, []);

  // =========================================================
  // RETURN
  // =========================================================

  return {
    connected,
    myParticipantId,
    localStream,
    remoteStreams,
    micEnabled,
    camEnabled,
    toggleMic,
    toggleCam,
    leaveCall
  }; 
}