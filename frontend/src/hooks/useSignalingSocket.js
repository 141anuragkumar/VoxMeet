import { useEffect, useRef, useCallback, useState } from 'react';
import { BACKEND_URL } from '../api/apiClient';


// const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8080';

const WS_BASE_URL = BACKEND_URL.replace(/^http/, 'ws');

export function useSignalingSocket(meetingId, participantToken, onMessage) {
  const wsRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [myParticipantId, setMyParticipantId] = useState(null);

  const onMessageRef = useRef(onMessage);
  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    if (!meetingId || !participantToken) return;

    const wsUrl = `${WS_BASE_URL}/ws/signaling?meetingId=${encodeURIComponent(meetingId)}&token=${encodeURIComponent(participantToken)}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => setConnected(true);

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);

      if (msg.type === 'existing-peers') {
        setMyParticipantId(msg.yourParticipantId);
      }

      onMessageRef.current(msg);
    };

    ws.onclose = () => setConnected(false);
    ws.onerror = () => setConnected(false);

    return () => {
      ws.close();
    };
  }, [meetingId, participantToken]);

  const sendSignal = useCallback((type, target, payload) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type, target, payload }));
  }, []);

  return { connected, myParticipantId, sendSignal };
}
