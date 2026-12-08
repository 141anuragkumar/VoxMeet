import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { Mic, MicOff, Video, VideoOff, PhoneOff, SwitchCamera } from 'lucide-react';
import { usePeerConnections } from '../hooks/usePeerConnections';
import VideoTile from '../components/VideoTile';

// Testing ke time true karo (neeli debug line dikhegi). Normal use mein false.
const SHOW_DEBUG = false;

const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

// live-translate
export default function MeetingRoom() {
  const { meetingId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const participantToken = location.state?.participantToken;
  const displayName = location.state?.displayName;
  const myListeningLanguage = location.state?.myListeningLanguage;

  const {
    connected,
    localStream,
    remoteStreams,
    subtitles,
    micEnabled,
    camEnabled,
    debug,
    facingMode,
    canSwitchCamera,
    toggleMic,
    toggleCam,
    switchCamera,
    leaveCall,
  } = usePeerConnections(meetingId, participantToken, displayName, myListeningLanguage);  //rotate camera

  // ---- layout state ----
  // pinnedId: jis tile par click kiya (bada dikhega). null = grid / default.
  const [pinnedId, setPinnedId] = useState(null);
  // pos: floating window ki position (null = default, upar-right)
  const [pos, setPos] = useState(null);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef(null);

  // stage (video area) ka size, taaki floating window screen ke andar hi rahe
  const stageRef = useRef(null);
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const [animate, setAnimate] = useState(false);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;

    const measure = () => setStage({ w: el.clientWidth, h: el.clientHeight });
    measure();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [participantToken]);

  const measured = stage.w > 0;
  useEffect(() => {
    if (!measured) return undefined;
    // pehli baar size lagte waqt animation nahi, uske baad swap par smooth
    const t = setTimeout(() => setAnimate(true), 60);
    return () => clearTimeout(t);
  }, [measured]);

  const handleLeave = () => {
    leaveCall();
    navigate('/dashboard');
  };

  if (!participantToken) {
    return (
      <div style={styles.centeredMessage}>
        <p>Missing meeting credentials.</p>
        <button onClick={() => navigate(`/join/${meetingId}`)} style={styles.textButton}>
          Go to Join Page
        </button>
      </div>
    );
  }

  // ---- kaun kahan dikhega ----
  const remoteEntries = Object.entries(remoteStreams);
  const remoteIds = remoteEntries.map(([id]) => id);
  const allIds = ['local', ...remoteIds];
  const count = allIds.length;

  const mainId = pinnedId && allIds.includes(pinnedId) ? pinnedId : (remoteIds[0] || 'local');
  const otherIds = allIds.filter((id) => id !== mainId);
  const floatingId = mainId !== 'local' ? 'local' : (otherIds[0] || null);
  const stripIds = otherIds.filter((id) => id !== floatingId);
  // 4 ya kam log aur kisi par click nahi kiya = grid
  const isPinned = count > 1 && allIds.includes(pinnedId);
  const isGrid = count <= 4 && !isPinned;

  // ---- sizes (phone / tablet / desktop ke hisaab se) ----
  const portrait = stage.h > stage.w;
  const gap = stage.w < 600 ? 0 : 12; // chhoti screen par full-bleed
  const margin = gap + 8;

  const fw = Math.round(
    portrait ? clamp(stage.w * 0.28, 92, 150) : clamp(stage.w * 0.2, 140, 240)
  );
  const fh = Math.round(portrait ? (fw * 4) / 3 : (fw * 9) / 16);
  const sw = portrait ? 72 : 128;
  const sh = portrait ? 96 : 72;

  const clampPos = (p) => ({
    x: clamp(p.x, margin, Math.max(margin, stage.w - fw - margin)),
    y: clamp(p.y, margin, Math.max(margin, stage.h - fh - margin)),
  });
  const floatPos = clampPos(pos || { x: stage.w - fw - margin, y: margin });

  // ---- floating window: drag (touch + mouse) aur tap-to-swap ----
  const onFloatDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.currentTarget.setPointerCapture) e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      id: e.pointerId,
      sx: e.clientX,
      sy: e.clientY,
      ox: floatPos.x,
      oy: floatPos.y,
      moved: false,
    };
  };

  const onFloatMove = (e) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 6) return; // chhota hilna = tap maanenge
      d.moved = true;
      setDragging(true);
    }
    setPos(clampPos({ x: d.ox + dx, y: d.oy + dy }));
  };

  const endFloatDrag = (e, cancelled) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    dragRef.current = null;
    setDragging(false);
    // bina khiche chhua = tap -> is tile ko priority do
    if (!d.moved && !cancelled && floatingId) setPinnedId(floatingId);
  };

  // ---- har tile ka box ----
  const boxFor = (id) => {
    if (isGrid) {
      // 1 = full, 2 = side by side, 3 = do upar ek neeche beech mein, 4 = 2x2
      const g = 8;
      const cols = count === 1 ? 1 : 2;
      const rows = count <= 2 ? 1 : 2;
      const i = allIds.indexOf(id);
      const w = Math.max(0, (stage.w - (cols + 1) * g) / cols);
      const h = Math.max(0, (stage.h - (rows + 1) * g) / rows);
      const centered = count === 3 && i === 2;
      return {
        left: centered ? (stage.w - w) / 2 : g + (i % cols) * (w + g),
        top: g + Math.floor(i / cols) * (h + g),
        width: w,
        height: h,
        radius: 12,
        z: 1,
        raised: false,
      };
    }
    if (id === mainId) {
      return {
        left: gap,
        top: gap,
        width: Math.max(0, stage.w - 2 * gap),
        height: Math.max(0, stage.h - 2 * gap),
        radius: gap ? 16 : 0,
        z: 1,
        raised: false,
      };
    }
    if (id === floatingId) {
      return { left: floatPos.x, top: floatPos.y, width: fw, height: fh, radius: 14, z: 10, raised: true };
    }
    const i = stripIds.indexOf(id);
    return { left: margin + i * (sw + 8), top: margin, width: sw, height: sh, radius: 10, z: 6, raised: true };
  };

  const tileProps = (id) => {
    if (id === 'local') {
      return {
        stream: localStream,
        displayName: displayName || 'You',
        isLocal: true,
        muted: true,
        isMirrored: facingMode === 'user',
      };
    }
    const r = remoteStreams[id];
    return {
      stream: r.stream,
      displayName: r.displayName,
      isLocal: false,
      muted: false,
      isBeingTranslated: r.isBeingTranslated,
    };
  };

  const captionLines = remoteEntries
    .map(([id, r]) => ({ id, name: r.displayName, text: subtitles[id]?.translatedText }))
    .filter((c) => c.text);

  const transition = animate && !dragging
    ? 'left .25s ease, top .25s ease, width .25s ease, height .25s ease, border-radius .25s ease'
    : 'none';

  return (
    <div style={styles.page}>
      <div style={styles.statusBar}>
        {connected ? `Connected — listening in ${myListeningLanguage}` : 'Connecting...'}
      </div>

      <div ref={stageRef} style={styles.stage}>
        {allIds.map((id) => {
          const isMain = isGrid || id === mainId;
          const isFloating = !isGrid && id === floatingId;
          const clickable = isGrid ? count > 1 : !isMain;
          const box = boxFor(id);
          const handlers = isFloating
            ? {
                onPointerDown: onFloatDown,
                onPointerMove: onFloatMove,
                onPointerUp: (e) => endFloatDrag(e, false),
                onPointerCancel: (e) => endFloatDrag(e, true),
              }
            : clickable
              ? { onClick: () => setPinnedId(id) }
              : {};

          return (
            <div
              key={id}
              {...handlers}
              style={{
                position: 'absolute',
                left: box.left,
                top: box.top,
                width: box.width,
                height: box.height,
                borderRadius: box.radius,
                overflow: 'hidden',
                zIndex: box.z,
                boxShadow: box.raised
                  ? '0 0 0 2px rgba(255,255,255,0.22), 0 6px 18px rgba(0,0,0,0.45)'
                  : 'none',
                cursor: isFloating ? (dragging ? 'grabbing' : 'grab') : clickable ? 'pointer' : 'default',
                touchAction: isFloating ? 'none' : 'auto',
                transition,
              }}
            >
              <VideoTile
                {...tileProps(id)}
                compact={!isMain}
                fit={!isGrid && isMain ? 'auto' : 'cover'}
                debug={SHOW_DEBUG && isMain ? debug[id] : undefined}
              />
            </div>
          );
        })}

        {isPinned && count <= 4 && (
          <button onClick={() => setPinnedId(null)} style={styles.gridButton}>
            Back to grid
          </button>
        )}

        {remoteEntries.length === 0 && (
          <div style={{ ...styles.hint, bottom: gap + 44 }}>Waiting for others to join…</div>
        )}

        {captionLines.length > 0 && (
          <div style={{ ...styles.captions, bottom: gap + 44 }}>
            {captionLines.map((c) => (
              <div key={c.id} style={styles.captionLine}>
                {remoteEntries.length > 1 ? `${c.name}: ` : ''}{c.text}
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={styles.controlBar}>
        <button
          onClick={toggleMic}
          aria-label={micEnabled ? 'Mute microphone' : 'Unmute microphone'}
          title={micEnabled ? 'Mute' : 'Unmute'}
          style={{ ...styles.roundButton, ...(micEnabled ? {} : styles.roundButtonOff) }}
        >
          {micEnabled ? <Mic size={22} /> : <MicOff size={22} />}
        </button>
        <button
          onClick={toggleCam}
          aria-label={camEnabled ? 'Turn camera off' : 'Turn camera on'}
          title={camEnabled ? 'Stop video' : 'Start video'}
          style={{ ...styles.roundButton, ...(camEnabled ? {} : styles.roundButtonOff) }}
        >
          {camEnabled ? <Video size={22} /> : <VideoOff size={22} />}
        </button>

        {canSwitchCamera && (
          <button
            onClick={switchCamera}
            aria-label="Switch camera"
            title="Switch camera"
            style={styles.roundButton}
          >
            <SwitchCamera size={22} />
          </button>
        )}

        <button
          onClick={handleLeave}
          aria-label="Leave meeting"
          title="Leave meeting"
          style={{ ...styles.roundButton, ...styles.leaveButton }}
        >
          <PhoneOff size={22} />
        </button>
      </div>
    </div>
  );
}

const styles = {
  page: {
    position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
    display: 'flex', flexDirection: 'column', overflow: 'hidden',
    backgroundColor: '#111', color: 'white',
  },
  statusBar: { flex: '0 0 auto', padding: '6px 8px', textAlign: 'center', fontSize: 12, color: '#999' },
  stage: {
    flex: '1 1 0', minHeight: 0, minWidth: 0, position: 'relative', overflow: 'hidden',
    userSelect: 'none', WebkitUserSelect: 'none',
  },
  gridButton: {
    position: 'absolute', left: 20, bottom: 48, zIndex: 25,
    padding: '8px 14px', borderRadius: 18, border: 'none',
    backgroundColor: 'rgba(60,64,67,0.95)', color: 'white', cursor: 'pointer', fontSize: 13,
  },
  hint: {
    position: 'absolute', left: 0, right: 0, zIndex: 20, textAlign: 'center',
    fontSize: 14, color: '#ddd', pointerEvents: 'none', textShadow: '0 1px 4px rgba(0,0,0,0.8)',
  },
  captions: {
    position: 'absolute', left: 0, right: 0, zIndex: 20, display: 'flex', flexDirection: 'column',
    alignItems: 'center', gap: 4, padding: '0 16px', pointerEvents: 'none',
  },
  captionLine: {
    maxWidth: '90%', padding: '4px 10px', backgroundColor: 'rgba(0,0,0,0.75)',
    color: '#FFF9C4', fontSize: 14, borderRadius: 6, textAlign: 'center',
  },
  controlBar: {
    flex: '0 0 auto', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14,
    padding: '12px 16px calc(12px + env(safe-area-inset-bottom, 0px))', backgroundColor: '#1a1a1a',
  },
  roundButton: {
    width: 52, height: 52, borderRadius: 26, border: 'none', backgroundColor: '#3c4043',
    color: 'white', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  },
  roundButtonOff: { backgroundColor: '#ea4335' },
  leaveButton: { width: 72, backgroundColor: '#ea4335' },
  textButton: {
    padding: '10px 20px', borderRadius: 6, border: 'none', backgroundColor: '#333',
    color: 'white', cursor: 'pointer', fontSize: 14,
  },
  centeredMessage: {
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    height: '100vh', color: 'white', backgroundColor: '#111', gap: 16,
  },
};