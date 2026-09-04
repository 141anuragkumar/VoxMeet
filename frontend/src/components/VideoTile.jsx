import { useEffect, useRef, useState } from 'react';

// FIX for "video shows but no audio" on mobile/tablet browsers: browsers
// often SILENTLY block .play() on an unmuted <video> element unless it
// happens directly inside a user tap/click. Since our video starts
// playing automatically when a WebRTC track arrives (not inside a click
// handler), some browsers refuse to play the audio portion at all —
// with no visible error, which is why it looked like "audio just doesn't
// work". The fix: detect when play() was blocked, and show a one-time
// tap overlay that retries play() FROM INSIDE the tap (a real user
// gesture), which browsers always allow.
export default function VideoTile({ stream, displayName, isLocal, muted, isBeingTranslated, subtitle }) {
  const videoRef = useRef(null);
  const [needsTapToPlay, setNeedsTapToPlay] = useState(false);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;

      const playPromise = videoRef.current.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          // Autoplay was blocked — show the tap-to-enable overlay instead
          // of silently failing.
          setNeedsTapToPlay(true);
        });
      }
    }
  }, [stream]);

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
          🔊 Tap to enable audio
        </button>
      )}

      <div style={styles.label}>
        {displayName}{isLocal ? ' (You)' : ''}
        {isBeingTranslated && <span style={styles.liveBadge}> 🌐 Live translated</span>}
      </div>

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
