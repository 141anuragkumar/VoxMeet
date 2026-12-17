import { useEffect, useRef, useState, useCallback } from 'react';
import { useSignalingSocket } from './useSignalingSocket';

const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];

// How long each auto-captured audio chunk is, in milliseconds.
const TRANSLATE_CHUNK_MS = 3000;
// ye kam awaaz wale chunk ko silence maan ke skip ker dega
const SPEECH_RMS_THRESHOLD = 0.02;//0.015
const MIN_LOUD_TICKS = 3; 

// const hasAudioSignal = async (blob) => {
//   return blob && blob.size > 0;
// };
// edited ⬆️ 

// this hook now does three jobs instead of
// two - WebRTC mesh, PLUS automatically capturing each
// remote peer's incoming audio in a continuous loop and requesting a
// live translation for any peer speaking a different language than the
// one this user chose to listen in. No button, no per-message action
// it starts the moment a remote peer's audio track arrives and stops
// when they leave.
export function usePeerConnections(meetingId, participantToken, displayName, myListeningLanguage) {
  const [localStream, setLocalStream] = useState(null);
  
  const [remoteStreams, setRemoteStreams] = useState({});
  
  const [subtitles, setSubtitles] = useState({});
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(true);
  // to rotate camera
  const [facingMode, setFacingMode] = useState('user');
  const [canSwitchCamera, setCanSwitchCamera] = useState(false);
  const facingModeRef = useRef('user');

  const peerConnections = useRef({});
  const localStreamRef = useRef(null);
  
  const peerMeta = useRef({});
  // participantId -> a "stop" function for that peer's continuous recording loop
  const translateLoopStoppers = useRef({});
  // participantId -> queue of base64 audio clips waiting to play, plus a "currently playing" flag
  const audioQueues = useRef({});

  // NEW: kisi peer ki ORIGINAL awaaz mute (true) ya unmute (false) karta hai.
  // Translation fail ho to false karte hain, taaki sunne wale ko kuch na kuch
  // sunai de. Translated audio successfully aaye to wapas true.
  const setPeerTranslating = useCallback((peerId, value) => {
    setRemoteStreams((prev) => {
      const entry = prev[peerId];
      if (!entry || entry.isBeingTranslated === value) return prev;
      return { ...prev, [peerId]: { ...entry, isBeingTranslated: value } };
    });
  }, []);

  // NEW: on-screen debug info (phone par console nahi hota)
  const [debug, setDebug] = useState({});
  const updateDebug = useCallback((peerId, fn) => {
    setDebug((prev) => ({ ...prev, [peerId]: fn(prev[peerId] || {}) }));
  }, []);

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

      // live translation messages
      case 'translate-response':
        handleTranslateResponse(msg);
        break;

      case 'translate-error':
        // Non-fatal — one missed chunk shouldn't interrupt the call.
        // Logged for debugging; the continuous loop just keeps going.
        console.warn('Translation error:', msg.message);
        // NEW: translation fail hui to us peer ki original awaaz wapas khol do,
        // warna sunne wale ko kuch bhi sunai nahi deta.
        // (Rate-limit error mein sourceParticipantId nahi hota, use ignore karte hain.)
        if (msg.sourceParticipantId) {
          setPeerTranslating(msg.sourceParticipantId, false);
          updateDebug(msg.sourceParticipantId, (d) => ({
            ...d,
            err: (d.err || 0) + 1,
            lastErr: String(msg.message || '').slice(0, 60),
          }));
        }
        break;

      default:
        break;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { connected, myParticipantId, sendSignal } = useSignalingSocket( localStream ? meetingId : null, localStream ? participantToken : null, handleSignalingMessage ); 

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

        //rotate camera
        navigator.mediaDevices.enumerateDevices().then((devices) => {
          const cams = devices.filter((d) => d.kind === 'videoinput');
          setCanSwitchCamera(cams.length > 1);
        }) //--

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

       pc.onicecandidate = (event) => { console.log('ICE_EVENT_FIRED', event.candidate); if (event.candidate) { sendSignal('ice-candidate', remoteParticipantId, event.candidate); } }; pc.onicegatheringstatechange = () => { console.log('ICE_GATHERING_STATE', pc.iceGatheringState); };
  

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

        // NEW: debug - isse pata chalega ki is peer ke liye translation chalu hui ya nahi
        console.log('TRANSLATE_DECISION', {
          peer: remoteParticipantId,
          peerSpoken: meta.spokenLanguage,
          myListening: myListeningLanguage,
          isBeingTranslated: Boolean(isBeingTranslated),
          kind: event.track.kind,
        });

        updateDebug(remoteParticipantId, (d) => ({
          ...d,
          [event.track.kind]: true,
          trans: Boolean(isBeingTranslated),
        }));

        setRemoteStreams((prev) => ({
          ...prev,
          [remoteParticipantId]: {
            stream,
            displayName: meta.displayName || 'Participant',
            spokenLanguage: meta.spokenLanguage,
            // NEW: agar fallback se pehle hi unmute ho chuka hai to use wapas mute
            // mat karo (ontrack audio aur video dono par chalta hai)
            isBeingTranslated:
              prev[remoteParticipantId] &&
              prev[remoteParticipantId].stream === stream
                ? prev[remoteParticipantId].isBeingTranslated
                : isBeingTranslated,
          },
        }));

        // This is the core of the "no button" experience: the instant we
        // have this peer's audio AND we know their language differs from
        // what we chose to listen in, start translating automatically.

        // if (isBeingTranslated) {
        //   startContinuousTranslation(remoteParticipantId, stream, meta.spokenLanguage);
        // }
        if (
          isBeingTranslated &&
          event.track.kind === 'audio' &&
          !translateLoopStoppers.current[remoteParticipantId]
        ) {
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

      // ---- level meter (silence filter) ----
      // Do sources: (1) WebAudio analyser, (2) WebRTC getStats audioLevel.
      // Phone ke browsers mein WebAudio meter kabhi 0 reh jata hai, isliye
      // koi bhi ek awaaz pakde to chunk "speech" maana jata hai.
      let audioCtx = null;
      let analyser = null;
      let levelBuf = null;
      let levelTimer = null;
      let levelMeterWorks = false;
      let meterTicks = 0;
      let statsTicks = 0;
      let statsBusy = false;

      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        audioCtx.resume().catch(() => {});
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 1024;
        audioCtx
          .createMediaStreamSource(new MediaStream(stream.getAudioTracks()))
          .connect(analyser);
        levelBuf = new Uint8Array(analyser.fftSize);
        levelMeterWorks = true;
      } catch (err) {
        console.warn('Level meter setup failed, silence filter off for this peer:', err);
      }

      levelTimer = setInterval(() => {
        if (levelMeterWorks) {
          analyser.getByteTimeDomainData(levelBuf);
          let sum = 0;
          for (let i = 0; i < levelBuf.length; i++) {
            const v = (levelBuf[i] - 128) / 128;
            sum += v * v;
          }
          const rms = Math.sqrt(sum / levelBuf.length);
          if (rms > SPEECH_RMS_THRESHOLD) meterTicks++;
        }

        if (!statsBusy) {
          const pc = peerConnections.current[peerId];
          if (pc) {
            statsBusy = true;
            pc.getStats()
              .then((report) => {
                report.forEach((r) => {
                  if (
                    r.type === 'inbound-rtp' &&
                    (r.kind === 'audio' || r.mediaType === 'audio') &&
                    typeof r.audioLevel === 'number' &&
                    r.audioLevel > SPEECH_RMS_THRESHOLD
                  ) {
                    statsTicks++;
                  }
                });
              })
              .catch(() => {})
              .then(() => {
                statsBusy = false;
              });
          }
        }
      }, 100);

      updateDebug(peerId, (d) => ({ ...d, loop: 'on', meter: levelMeterWorks }));

      const recordAndSendOneChunk = () => {
        if (stopped) return;
        meterTicks = 0;
        statsTicks = 0;

        let recorder;
        try {
          const audioOnlyStream = new MediaStream(stream.getAudioTracks());
          recorder = new MediaRecorder(audioOnlyStream, { mimeType: 'audio/webm' });
        } catch (err) {
          console.error('MediaRecorder not supported for this stream:', err);
          // recorder hi nahi bana to translation kabhi nahi aayegi -> original unmute
          setPeerTranslating(peerId, false);
          updateDebug(peerId, (d) => ({ ...d, loop: 'rec-fail:' + (err && err.name) }));
          return;
        }

        const chunks = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };

        recorder.onstop = async () => {
          const m = meterTicks;
          const s = statsTicks;
          console.log('Chunk ticks -> meter:', m, 'stats:', s, '(need', MIN_LOUD_TICKS + ')');
          const blob = new Blob(chunks, { type: 'audio/webm' });

          const hasSpeech = !levelMeterWorks || m >= MIN_LOUD_TICKS || s >= MIN_LOUD_TICKS;

          updateDebug(peerId, (d) => ({
            ...d,
            mt: m,
            st: s,
            kb: Math.round(blob.size / 1024),
            last: hasSpeech ? 'sent' : 'skip',
            sent: (d.sent || 0) + (hasSpeech ? 1 : 0),
          }));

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

          // Immediately start capturing the NEXT chunk - this is what
          // makes it continuous/live instead of a one-shot recording.
          if (!stopped) recordAndSendOneChunk();
        };

        try {
          recorder.start();
        } catch (err) {
          console.warn('MediaRecorder.start() failed, retrying shortly:', err);
          setTimeout(() => {
            if (!stopped) recordAndSendOneChunk();
          }, 500);
          return;
        }

        setTimeout(() => {
          if (recorder.state !== 'inactive') recorder.stop();
        }, TRANSLATE_CHUNK_MS);
      };

      recordAndSendOneChunk();

      const stop = () => {
        stopped = true;
        if (levelTimer) clearInterval(levelTimer);
        if (audioCtx) audioCtx.close().catch(() => {});
      };
      translateLoopStoppers.current[peerId] = stop;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sendSignal, myListeningLanguage, setPeerTranslating, updateDebug]
  );

  
  const handleTranslateResponse = useCallback((msg) => {
    const peerId = msg.sourceParticipantId;
    if (!peerId) return;

    console.log('translate-response:', msg.originalText, '->', msg.translatedText);
    updateDebug(peerId, (d) => ({
      ...d,
      got: (d.got || 0) + 1,
      hasAudio: Boolean(msg.translatedAudioBase64),
    }));

    setSubtitles((prev) => ({
      ...prev,
      [peerId]: { originalText: msg.originalText, translatedText: msg.translatedText },
    }));

    if (!msg.translatedAudioBase64) return; 

    // NEW: translated audio aa gayi hai -> original awaaz mute (agar fallback se khuli thi)
    setPeerTranslating(peerId, true);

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
      // NEW: translated audio chalne layak nahi -> original wapas
      setPeerTranslating(peerId, false);
      playNextInQueue(peerId);
    };

    audio.play().catch((err) => {
      console.error('Could not play translated audio:', err);
      state.playing = false;
      updateDebug(peerId, (d) => ({ ...d, playErr: String((err && err.name) || 'err') }));
      // NEW: browser ne translated audio play nahi hone di -> original wapas
      setPeerTranslating(peerId, false);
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

  // const toggleCam = useCallback(() => {
  //   const stream = localStreamRef.current;
  //   if (!stream) return;
  //   const videoTrack = stream.getVideoTracks()[0];
  //   if (videoTrack) {
  //     videoTrack.enabled = !videoTrack.enabled;
  //     setCamEnabled(videoTrack.enabled);
  //   }
  // }, []);

  // rotate camera
  const toggleCam = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const videoTrack = stream.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.enabled = !videoTrack.enabled;
      setCamEnabled(videoTrack.enabled);
    }
  }, []);

  const switchCamera = useCallback(async () => {
    const current = localStreamRef.current;
    if (!current) return;

    const oldTrack = current.getVideoTracks()[0];
    const wasEnabled = oldTrack ? oldTrack.enabled : true;
    const nextFacing = facingModeRef.current === 'user' ? 'environment' : 'user';

    if (oldTrack) oldTrack.stop();

    const openCamera = async (facing) => {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facing } },
        audio: false,
      });
      return s.getVideoTracks()[0];
    };

    let newTrack;
    let appliedFacing = nextFacing;
    try {
      newTrack = await openCamera(nextFacing);
    } catch (err) {
      console.warn('Could not open new camera, going back to old one:', err);
      try {
        appliedFacing = facingModeRef.current;
        newTrack = await openCamera(appliedFacing);
      } catch (err2) {
        console.error('Camera switch failed completely:', err2);
        return;
      }
    }

    newTrack.enabled = wasEnabled;

    
    Object.values(peerConnections.current).forEach((pc) => {
      const sender = pc.getSenders().find((s) => s.track && s.track.kind === 'video');
      if (sender) sender.replaceTrack(newTrack).catch((e) => console.error('replaceTrack failed:', e));
    });

    const newStream = new MediaStream([...current.getAudioTracks(), newTrack]);
    localStreamRef.current = newStream;
    setLocalStream(newStream);

    facingModeRef.current = appliedFacing;
    setFacingMode(appliedFacing);
  }, []); 
  // ---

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
    debug,
    toggleMic,
    toggleCam,
    leaveCall,
    facingMode,
    canSwitchCamera,
    switchCamera,
  };
}