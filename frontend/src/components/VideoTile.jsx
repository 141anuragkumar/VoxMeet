import { useEffect, useRef, useState } from 'react';

export default function VideoTile({ stream, displayName, isLocal, muted, isBeingTranslated, subtitle, debug }) {
  const videoRef = useRef(null);
  const [needsTapToPlay, setNeedsTapToPlay] = useState(false);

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

  // NEW: muted ko seedha video element par set karte hain, taaki jab
  // translation fail hone par original awaaz unmute ho, to wo pakka lage.
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = Boolean(muted || isBeingTranslated);
    }
  }, [muted, isBeingTranslated]);

  const handleTapToPlay = () => {
    if (videoRef.current) {
      videoRef.current.play()
        .then(() => setNeedsTapToPlay(false))
        .catch((err) => console.error('Still could not play after tap:', err));
    }
  };

  return (
    <div style={styles.tile}>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={muted || isBeingTranslated}
        style={{
          ...styles.video,
          transform: isLocal ? 'scaleX(-1)' : 'none',
        }}
      />

      {needsTapToPlay && (
        <button onClick={handleTapToPlay} style={styles.tapOverlay}>
          Tap to enable audio
        </button>
      )}

      <div style={styles.label}>
        {displayName}{isLocal ? ' (You)' : ''}
        {isBeingTranslated && <span style={styles.liveBadge}> • Live translated</span>}
      </div>

      {debug && (
        <div style={styles.debug}>
          A:{debug.audio ? 'y' : 'n'} V:{debug.video ? 'y' : 'n'} trans:{debug.trans ? 'y' : 'n'}
          {' '}loop:{debug.loop || '-'}
          {' '}meter:{debug.mt ?? '-'} stats:{debug.st ?? '-'} kb:{debug.kb ?? '-'}
          {' '}{debug.last || ''} sent:{debug.sent || 0} got:{debug.got || 0} err:{debug.err || 0}
          {debug.lastErr ? ' [' + debug.lastErr + ']' : ''}
          {debug.playErr ? ' playErr:' + debug.playErr : ''}
        </div>
      )}

      {subtitle?.translatedText && (
        <div style={styles.subtitle}>{subtitle.translatedText}</div>
      )}
    </div>
  );
}

const styles = {
  tile: {
    position: 'relative',
    backgroundColor: '#222',
    borderRadius: 8,
    overflow: 'hidden',
    width: '100%',
    height: '100%',
    minWidth: '0',
    minHeight: '0',
  },
  video: {
    width: '100%',
    height: '100%',
    minWidth: '0',
    minHeight: '0',
    objectFit: 'cover',
    display: 'block',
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
  label: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    padding: '2px 8px',
    backgroundColor: 'rgba(0,0,0,0.6)',
    color: 'white',
    fontSize: 13,
    borderRadius: 4,
  },
  liveBadge: {
    color: '#81C784',
    fontWeight: 'bold',
  },
  debug: {
    position: 'absolute',
    top: 8,
    left: 8,
    maxWidth: 'calc(100% - 16px)',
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