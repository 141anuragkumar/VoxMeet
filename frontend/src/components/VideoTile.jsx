import { useEffect, useRef, useState } from 'react';

// compact = chhota window / thumbnail (label chhota, debug hidden)
// fit     = 'cover' (poora bharta hai, kinare kat sakte hain), 'contain' (poori video, kali patti),
//           ya 'auto' (video aur box ka ratio milta ho to cover, warna contain -> chehra kat'ta nahi)
export default function VideoTile({
  stream,
  displayName,
  isLocal,
  muted,
  isBeingTranslated,
  subtitle,
  debug,
  compact = false,
  fit = 'cover',
}) {
  const videoRef = useRef(null);
  const tileRef = useRef(null);
  const [needsTapToPlay, setNeedsTapToPlay] = useState(false);
  const [autoFit, setAutoFit] = useState('cover');

  // fit='auto': video ka aspect ratio aur tile ka ratio compare karke cover/contain chunta hai
  useEffect(() => {
    if (fit !== 'auto') return undefined;
    const v = videoRef.current;
    const t = tileRef.current;
    if (!v || !t) return undefined;

    const compute = () => {
      if (!v.videoWidth || !v.videoHeight || !t.clientWidth || !t.clientHeight) return;
      const videoRatio = v.videoWidth / v.videoHeight;
      const boxRatio = t.clientWidth / t.clientHeight;
      const diff = Math.abs(videoRatio - boxRatio) / boxRatio;
      setAutoFit(diff <= 0.3 ? 'cover' : 'contain');
    };

    compute();
    v.addEventListener('loadedmetadata', compute);
    v.addEventListener('resize', compute);
    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(compute);
      ro.observe(t);
    } else {
      window.addEventListener('resize', compute);
    }
    return () => {
      v.removeEventListener('loadedmetadata', compute);
      v.removeEventListener('resize', compute);
      if (ro) ro.disconnect();
      else window.removeEventListener('resize', compute);
    };
  }, [fit, stream]);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;

      const playPromise = videoRef.current.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          // Autoplay was blocked - show the tap-to-enable overlay instead
          // of silently failing.
          setNeedsTapToPlay(true);
        });
      }
    }
  }, [stream]);

  // muted ko seedha video element par set karte hain, taaki jab
  // translation fail hone par original awaaz unmute ho, to wo pakka lage.
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = Boolean(muted || isBeingTranslated);
    }
  }, [muted, isBeingTranslated]);

  const handleTapToPlay = (e) => {
    e.stopPropagation();
    if (videoRef.current) {
      videoRef.current.play()
        .then(() => setNeedsTapToPlay(false))
        .catch((err) => console.error('Still could not play after tap:', err));
    }
  };

  return (
    <div ref={tileRef} style={styles.tile}>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={muted || isBeingTranslated}
        style={{
          ...styles.video,
          objectFit: fit === 'auto' ? autoFit : fit,
          transform: isLocal ? 'scaleX(-1)' : 'none',
        }}
      />

      {needsTapToPlay && (
        <button
          onClick={handleTapToPlay}
          onPointerDown={(e) => e.stopPropagation()}
          style={{ ...styles.tapOverlay, ...(compact ? styles.tapOverlayCompact : {}) }}
        >
          {compact ? 'Tap' : 'Tap to enable audio'}
        </button>
      )}

      <div style={{ ...styles.label, ...(compact ? styles.labelCompact : {}) }}>
        {displayName}{isLocal ? ' (You)' : ''}
        {isBeingTranslated && (
          <span style={styles.liveBadge}>{compact ? ' •' : ' • Live translated'}</span>
        )}
      </div>

      {!compact && debug && (
        <div style={styles.debug}>
          A:{debug.audio ? 'y' : 'n'} V:{debug.video ? 'y' : 'n'} trans:{debug.trans ? 'y' : 'n'}
          {' '}loop:{debug.loop || '-'}
          {' '}meter:{debug.mt ?? '-'} stats:{debug.st ?? '-'} kb:{debug.kb ?? '-'}
          {' '}{debug.last || ''} sent:{debug.sent || 0} got:{debug.got || 0} err:{debug.err || 0}
          {debug.lastErr ? ' [' + debug.lastErr + ']' : ''}
          {debug.playErr ? ' playErr:' + debug.playErr : ''}
        </div>
      )}

      {!compact && subtitle?.translatedText && (
        <div style={styles.subtitle}>{subtitle.translatedText}</div>
      )}
    </div>
  );
}

const styles = {
  tile: {
    position: 'relative',
    backgroundColor: '#222',
    borderRadius: 'inherit',
    overflow: 'hidden',
    width: '100%',
    height: '100%',
    minWidth: 0,
    minHeight: 0,
  },
  video: {
    width: '100%',
    height: '100%',
    minWidth: 0,
    minHeight: 0,
    display: 'block',
    backgroundColor: '#000',
  },
  tapOverlay: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    padding: '12px 20px',
    backgroundColor: 'rgba(21, 101, 192, 0.95)',
    color: 'white',
    border: 'none',
    borderRadius: 8,
    fontSize: 15,
    cursor: 'pointer',
    zIndex: 10,
  },
  tapOverlayCompact: {
    padding: '6px 10px',
    fontSize: 12,
  },
  label: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    maxWidth: 'calc(100% - 16px)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    padding: '2px 8px',
    backgroundColor: 'rgba(0,0,0,0.6)',
    color: 'white',
    fontSize: 13,
    borderRadius: 4,
  },
  labelCompact: {
    bottom: 4,
    left: 4,
    maxWidth: 'calc(100% - 8px)',
    padding: '1px 6px',
    fontSize: 11,
  },
  liveBadge: {
    color: '#81C784',
    fontWeight: 'bold',
  },
  debug: {
    position: 'absolute',
    top: 8,
    left: '50%',
    transform: 'translateX(-50%)',
    maxWidth: '70%',
    padding: '3px 6px',
    backgroundColor: 'rgba(0,0,0,0.7)',
    color: '#9FD3FF',
    fontSize: 10,
    lineHeight: 1.3,
    borderRadius: 4,
    wordBreak: 'break-word',
    zIndex: 5,
  },
  subtitle: {
    position: 'absolute',
    bottom: 34,
    left: 8,
    right: 8,
    padding: '4px 8px',
    backgroundColor: 'rgba(0,0,0,0.75)',
    color: '#FFF9C4',
    fontSize: 13,
    borderRadius: 4,
    textAlign: 'center',
  },
};