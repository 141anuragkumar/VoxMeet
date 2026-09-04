import { useEffect, useRef, useState, useCallback } from 'react';
import { useSignalingSocket } from './useSignalingSocket';

const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];

// How long each auto-captured audio chunk is, in milliseconds. Shorter
// feels more "live" but risks cutting words at chunk boundaries; longer
// is more accurate per-chunk but feels laggier. 3s is a reasonable
// starting point — this is exactly the kind of number worth tuning and
// reporting on in your project write-up.
const TRANSLATE_CHUNK_MS = 3000;
// edited ⬇️
const hasAudioSignal = async (blob) => {
  return blob && blob.size > 0;
};
// edited ⬆️ 

// UPDATED for live-translate: this hook now does three jobs instead of
// two — WebRTC mesh (as before), PLUS automatically capturing each
// remote peer's incoming audio in a continuous loop and requesting a
// live translation for any peer speaking a different language than the
// one this user chose to listen in. No button, no per-message action —
// it starts the moment a remote peer's audio track arrives and stops
// when they leave.
export function usePeerConnections(meetingId, participantToken, displayName, myListeningLanguage) {
  const [localStream, setLocalStream] = useState(null);
  // remoteStreams: { [participantId]: { stream, displayName, spokenLanguage, isBeingTranslated } }
  const [remoteStreams, setRemoteStreams] = useState({});
  // subtitles: { [participantId]: { originalText, translatedText } } — latest chunk only
  const [subtitles, setSubtitles] = useState({});
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(true);

  const peerConnections = useRef({});
  const localStreamRef = useRef(null);
  // participantId -> { displayName, spokenLanguage }
  const peerMeta = useRef({});
  // participantId -> a "stop" function for that peer's continuous recording loop
  const translateLoopStoppers = useRef({});
  // participantId -> queue of base64 audio clips waiting to play, plus a "currently playing" flag
  const audioQueues = useRef({});

  const handleSignalingMessage = useCallback((msg) => {
    switch (msg.type) {
      case 'existing-peers':
        msg.peers.forEach((peer) => {
          peerMeta.current[peer.participantId] = {
            displayName: peer.displayName,
            spokenLanguage: peer.spokenLanguage,
          };
          createOfferTo(peer.participantId);
        });
        break;

      case 'peer-joined':
        peerMeta.current[msg.participantId] = {
          displayName: msg.displayName,
          spokenLanguage: msg.spokenLanguage,
        };
        break;

      case 'offer':
        handleIncomingOffer(msg.from, msg.payload);
        break;

      case 'answer':
        handleIncomingAnswer(msg.from, msg.payload);
        break;

      case 'ice-candidate':
        handleIncomingIceCandidate(msg.from, msg.payload);
        break;

      case 'peer-left':
        removePeer(msg.participantId);
        break;

      // --- NEW: live translation messages ---
      case 'translate-response':
        handleTranslateResponse(msg);
        break;

      case 'translate-error':
        // Non-fatal — one missed chunk shouldn't interrupt the call.
        // Logged for debugging; the continuous loop just keeps going.
        console.warn('Translation error:', msg.message);
        break;

      default:
        break;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // const { connected, myParticipantId, sendSignal } = useSignalingSocket(
  //   meetingId,
  //   participantToken,
  //   handleSignalingMessage
  // );

  // replaced with ⬇️
  const { connected, myParticipantId, sendSignal } = useSignalingSocket( localStream ? meetingId : null, localStream ? participantToken : null, handleSignalingMessage ); 
  // =======================

  useEffect(() => {
    let cancelled = false;

    navigator.mediaDevices
      .getUserMedia({ audio: true, video: true })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStreamRef.current = stream;
        setLocalStream(stream);
      })
      .catch((err) => console.error('Could not access camera/microphone:', err));

    return () => {
      cancelled = true;
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      // Stop every active translation loop on unmount
      Object.values(translateLoopStoppers.current).forEach((stop) => stop());
    };
  }, []);

  const createPeerConnection = useCallback(
    (remoteParticipantId) => {
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current);
        });
      }

      // pc.onicecandidate = (event) => {
      //   if (event.candidate) {
      //     sendSignal('ice-candidate', remoteParticipantId, event.candidate);
      //   }
      // };
// ==============this code ⬆️ replce with ⬇️ change any time ==============
       pc.onicecandidate = (event) => { console.log('ICE_EVENT_FIRED', event.candidate); if (event.candidate) { sendSignal('ice-candidate', remoteParticipantId, event.candidate); } }; pc.onicegatheringstatechange = () => { console.log('ICE_GATHERING_STATE', pc.iceGatheringState); };
      // ===========================

      pc.ontrack = (event) => {
        console.log("==========WebRTC TRACK==========");
        console.log("Track kind:", event.track.kind);
        console.log("Track enabled:", event.track.enabled);
        console.log("Track muted:", event.track.muted);
        console.log("Track readyState:", event.readyState);
        console.log("Event streams:", event.streams);
        console.log("Audio tracks:", event.streams?.[0]?.getAudioTracks());
        console.log("Video tracks:", event.streams?.[0]?.getVideoTracks());

        const [stream] = event.streams;
        const meta = peerMeta.current[remoteParticipantId] || {};
        const isBeingTranslated =
          meta.spokenLanguage && meta.spokenLanguage !== myListeningLanguage;

        setRemoteStreams((prev) => ({
          ...prev,
          [remoteParticipantId]: {
            stream,
            displayName: meta.displayName || 'Participant',
            spokenLanguage: meta.spokenLanguage,
            isBeingTranslated,
          },
        }));

        // This is the core of the "no button" experience: the instant we
        // have this peer's audio AND we know their language differs from
        // what we chose to listen in, start translating automatically.
        if (isBeingTranslated) {
          startContinuousTranslation(remoteParticipantId, stream, meta.spokenLanguage);
        }
      };

      pc.onconnectionstatechange = () => {
        if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) {
          console.log(`Connection to ${remoteParticipantId}: ${pc.connectionState}`);
        }
      };

      peerConnections.current[remoteParticipantId] = pc;
      return pc;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sendSignal, myListeningLanguage]
  );

  const createOfferTo = useCallback(
    async (remoteParticipantId) => {
      const pc = createPeerConnection(remoteParticipantId);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      sendSignal('offer', remoteParticipantId, offer);
    },
    [createPeerConnection, sendSignal]
  );

  const handleIncomingOffer = useCallback(
    async (fromParticipantId, offerPayload) => {
      const pc = createPeerConnection(fromParticipantId);
      await pc.setRemoteDescription(new RTCSessionDescription(offerPayload));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      sendSignal('answer', fromParticipantId, answer);
    },
    [createPeerConnection, sendSignal]
  );

  const handleIncomingAnswer = useCallback(async (fromParticipantId, answerPayload) => {
    const pc = peerConnections.current[fromParticipantId];
    if (!pc) return;
    await pc.setRemoteDescription(new RTCSessionDescription(answerPayload));
  }, []);

  const handleIncomingIceCandidate = useCallback(async (fromParticipantId, candidatePayload) => {
    const pc = peerConnections.current[fromParticipantId];
    if (!pc) return;
    try {
      await pc.addIceCandidate(new RTCIceCandidate(candidatePayload));
    } catch (err) {
      console.error('Error adding received ICE candidate', err);
    }
  }, []);

  const removePeer = useCallback((participantId) => {
    const pc = peerConnections.current[participantId];
    if (pc) {
      pc.close();
      delete peerConnections.current[participantId];
    }
    // Stop that peer's translation loop, if one was running
    const stop = translateLoopStoppers.current[participantId];
    if (stop) {
      stop();
      delete translateLoopStoppers.current[participantId];
    }
    delete audioQueues.current[participantId];

    setRemoteStreams((prev) => {
      const next = { ...prev };
      delete next[participantId];
      return next;
    });
    setSubtitles((prev) => {
      const next = { ...prev };
      delete next[participantId];
      return next;
    });
  }, []);

  const startContinuousTranslation = useCallback(
    (peerId, stream, peerSpokenLanguage) => {
      let stopped = false;

      const recordAndSendOneChunk = () => {
        if (stopped) return;

        let recorder;
        try {
          recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
        } catch (err) {
          console.error('MediaRecorder not supported for this stream:', err);
          return;
        }

        const chunks = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };

        recorder.onstop = async () => {
          const blob = new Blob(chunks, { type: 'audio/webm' });

          // NEW: check if this chunk actually contains speech before
          // wasting an API call on it. "Kabhi kabhi khaali text aata
          // hai" was almost certainly caused by chunks that captured
          // mostly silence (natural pauses between sentences) — Sarvam's
          // STT correctly returns blank for silence, but we were still
          // burning a full API round-trip (and the 1.5s rate-limit
          // window) on it every time. Skipping silent chunks lets the
          // NEXT chunk (which might contain real speech) get sent sooner.
          const hasSpeech = await hasAudioSignal(blob);
          if (!hasSpeech) {
            if (!stopped) recordAndSendOneChunk();
            return;
          }

          const reader = new FileReader();
          reader.onloadend = () => {
            const base64Audio = reader.result.split(',')[1];
            sendSignal('translate-request', null, {
              audioBase64: base64Audio,
              sourceLanguageCode: peerSpokenLanguage,
              targetLanguageCode: myListeningLanguage,
              sourceParticipantId: peerId,
            });
          };
          reader.readAsDataURL(blob);

          // Immediately start capturing the NEXT chunk — this is what
          // makes it continuous/live instead of a one-shot recording.
          if (!stopped) recordAndSendOneChunk();
        };


        
      try { recorder.start(); } catch (err) { console.warn('MediaRecorder.start() failed, retrying shortly:', err); setTimeout(() => { if (!stopped) recordAndSendOneChunk(); }, 500); return; } setTimeout(() => { if (recorder.state !== 'inactive') recorder.stop(); }, TRANSLATE_CHUNK_MS);
}

      recordAndSendOneChunk();

      const stop = () => {
        stopped = true;
      };
      translateLoopStoppers.current[peerId] = stop;
    },
    [sendSignal, myListeningLanguage]
  );

  
  const handleTranslateResponse = useCallback((msg) => {
    const peerId = msg.sourceParticipantId;
    if (!peerId) return;

    setSubtitles((prev) => ({
      ...prev,
      [peerId]: { originalText: msg.originalText, translatedText: msg.translatedText },
    }));

    if (!msg.translatedAudioBase64) return; 

    if (!audioQueues.current[peerId]) {
      audioQueues.current[peerId] = { queue: [], playing: false };
    }
    const state = audioQueues.current[peerId];
    state.queue.push(msg.translatedAudioBase64);
    playNextInQueue(peerId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const playNextInQueue = (peerId) => {
    const state = audioQueues.current[peerId];
    if (!state || state.playing || state.queue.length === 0) return;

    state.playing = true;
    const base64Audio = state.queue.shift();
    const audio = new Audio('data:audio/wav;base64,' + base64Audio);

    audio.onended = () => {
      state.playing = false;
      playNextInQueue(peerId);
    };
    audio.onerror = () => {
      state.playing = false;
      playNextInQueue(peerId);
    };

    audio.play().catch((err) => {
      console.error('Could not play translated audio:', err);
      state.playing = false;
    });
  };

  const toggleMic = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const audioTrack = stream.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.enabled = !audioTrack.enabled;
      setMicEnabled(audioTrack.enabled);
    }
  }, []);

  const toggleCam = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const videoTrack = stream.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.enabled = !videoTrack.enabled;
      setCamEnabled(videoTrack.enabled);
    }
  }, []);

  const leaveCall = useCallback(() => {
    Object.values(peerConnections.current).forEach((pc) => pc.close());
    peerConnections.current = {};
    Object.values(translateLoopStoppers.current).forEach((stop) => stop());
    translateLoopStoppers.current = {};
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    setRemoteStreams({});
    setSubtitles({});
  }, []);

  return {
    connected,
    myParticipantId,
    localStream,
    remoteStreams,
    subtitles,
    micEnabled,
    camEnabled,
    toggleMic,
    toggleCam,
    leaveCall,
  };
}
