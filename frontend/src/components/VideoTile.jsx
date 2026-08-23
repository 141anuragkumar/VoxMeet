import { useEffect, useRef } from 'react';

export default function VideoTile({
  stream,
  displayName,
  isLocal,
  muted,
}) {
  const videoRef = useRef(null);

  useEffect(() => {
    const video = videoRef.current;

    if (!video) {
      return;
    }

    video.srcObject = stream || null;

    return () => {
      if (video.srcObject === stream) {
        video.srcObject = null;
      }
    };
  }, [stream]);

  return (
    <div style={styles.tile}>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={muted}
        style={{
          ...styles.video,
          transform: isLocal
            ? 'scaleX(-1)'
            : 'none',
        }}
      />

      <div style={styles.label}>
        {displayName}
        {isLocal ? ' (You)' : ''}
      </div>
    </div>
  );
}

const styles = {
  tile: {
    position: 'relative',
    backgroundColor: '#222',
    borderRadius: 8,
    overflow: 'hidden',
    aspectRatio: '16 / 9',
  },

  video: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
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
}; 