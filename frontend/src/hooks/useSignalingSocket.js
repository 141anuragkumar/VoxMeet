import { useState, useEffect, useRef, useCallback } from 'react';

export function useSignalingSocket(
  meetingId,
  participantToken,
  onMessage,
  onSocketReady
) {
  const wsRef = useRef(null);

  const [connected, setConnected] = useState(false);
  const [myParticipantId, setMyParticipantId] = useState(null);

  const onMessageRef = useRef(onMessage);
  const onSocketReadyRef = useRef(onSocketReady);

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    onSocketReadyRef.current = onSocketReady;
  }, [onSocketReady]);

  useEffect(() => {
    if (!meetingId || !participantToken) {
      return;
    }

    // const wsUrl =
    //   `ws://localhost:8080/ws/signaling` +
    //   `?meetingId=${encodeURIComponent(meetingId)}` +
    //   `&token=${encodeURIComponent(participantToken)}`;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
const host = window.location.hostname;

const wsUrl =
  `${protocol}//${host}:8080/ws/signaling` +
  `?meetingId=${encodeURIComponent(meetingId)}` +
  `&token=${encodeURIComponent(participantToken)}`;

  // ⬆️change after testing
    const ws = new WebSocket(wsUrl);

    wsRef.current = ws;

    ws.onopen = () => {
      console.log('WebSocket connected');
      setConnected(true);
      onSocketReadyRef.current?.();
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);

        if (msg.type === 'existing-peers') {
          setMyParticipantId(msg.yourParticipantId);
        }

        onMessageRef.current?.(msg);
      } catch (error) {
        console.error('Invalid WebSocket message:', error);
      }
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      setConnected(false);
    };

    ws.onclose = (event) => {
      console.log('WebSocket closed:', event.code, event.reason);
      setConnected(false);

      if (wsRef.current === ws) {
        wsRef.current = null;
      }
    };

    return () => {
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify({ type: 'leave-room' }));
        } catch (error) {
          console.error('Error sending leave message:', error);
        }
      }

      if (
        ws.readyState === WebSocket.OPEN ||
        ws.readyState === WebSocket.CONNECTING
      ) {
        ws.close();
      }

      if (wsRef.current === ws) {
        wsRef.current = null;
      }
    };
  }, [meetingId, participantToken]);

  const sendSignal = useCallback((type, target, payload) => {
    const ws = wsRef.current;

    if (!ws || ws.readyState !== WebSocket.OPEN) {
      console.warn('WebSocket is not connected');
      return false;
    }

    ws.send(
      JSON.stringify({
        type,
        target,
        payload,
      })
    );

    return true;
  }, []);

  const closeSocket = useCallback(() => {
    const ws = wsRef.current;

    if (!ws) {
      return;
    }

    try {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'leave-room' }));
      }

      if (
        ws.readyState === WebSocket.OPEN ||
        ws.readyState === WebSocket.CONNECTING
      ) {
        ws.close();
      }
    } catch (error) {
      console.error('Error closing WebSocket:', error);
    }

    wsRef.current = null;
    setConnected(false);
  }, []);

  return {
    connected,
    myParticipantId,
    sendSignal,
    closeSocket,
  };
}