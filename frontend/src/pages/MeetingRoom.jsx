import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { usePeerConnections } from '../hooks/usePeerConnections';
import VideoTile from '../components/VideoTile';

// UPDATED for live-translate: no "Translate" button anywhere on this
// screen. Translation is fully automatic — it starts the moment a
// differently-spoken-language peer's video arrives, driven entirely by
// the languages chosen back on the Join page.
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
    toggleMic,
    toggleCam,
    leaveCall,
  } = usePeerConnections(meetingId, participantToken, displayName, myListeningLanguage);

  const handleLeave = () => {
    leaveCall();
    navigate('/dashboard');
  };

  if (!participantToken) {
    return (
      <div style={styles.centeredMessage}>
        <p>Missing meeting credentials.</p>
        <button onClick={() => navigate(`/join/${meetingId}`)} style={styles.controlButton}>
          Go to Join Page
        </button>
      </div>
    );
  }

  const remoteEntries = Object.entries(remoteStreams);
  const tileCount = 1 + remoteEntries.length;

  return (
    <div style={styles.page}>
      <div style={styles.statusBar}>
        {connected ? `Connected — listening in ${myListeningLanguage}` : 'Connecting...'}
      </div>

      <div style={{
        ...styles.grid,
        gridTemplateColumns: gridColumns(tileCount),
      }}>
        <VideoTile
          stream={localStream}
          displayName={displayName || 'You'}
          isLocal
          muted
        />
        {remoteEntries.map(([participantId, { stream, displayName: remoteName, isBeingTranslated }]) => (
          <VideoTile
            key={participantId}
            stream={stream}
            displayName={remoteName}
            isLocal={false}
            muted={false}
            isBeingTranslated={isBeingTranslated}
            subtitle={subtitles[participantId]}
          />
        ))}
      </div>

      <div style={styles.controlBar}>
        <button onClick={toggleMic} style={styles.controlButton}>
          {micEnabled ? '🎤 Mute' : '🔇 Unmute'}
        </button>
        <button onClick={toggleCam} style={styles.controlButton}>
          {camEnabled ? '📹 Stop Video' : '📷 Start Video'}
        </button>
        <button onClick={handleLeave} style={{ ...styles.controlButton, ...styles.leaveButton }}>
          Leave Meeting
        </button>
      </div>
    </div>
  );
}

function gridColumns(count) {
  if (count <= 1) return '1fr';
  if (count <= 2) return '1fr 1fr';
  if (count <= 4) return '1fr 1fr';
  return '1fr 1fr 1fr';
}

const styles = {
  page: {
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    minHeight: 0,
    overflow: 'hidden',
    backgroundColor: '#111',
    color: 'white',
  },

  statusBar: {
    flex: '0 0 auto',
    padding: 8,
    textAlign: 'center',
    fontSize: 13,
    color: '#999',
  },

  grid: {
    flex: '1 1 0',
    minHeight: 0,
    minWidth: 0,
    display: 'grid',
    gap: 12,
    padding: 16,
    alignContent: 'stretch',
    gridAutoRows: 'minmax(0, 1fr)',
    overflow: 'hidden',
  },

  controlBar: {
    flex: '0 0 auto',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    backgroundColor: '#1a1a1a',
  },

  controlButton: {
    padding: '10px 20px',
    borderRadius: 6,
    border: 'none',
    backgroundColor: '#333',
    color: 'white',
    cursor: 'pointer',
    fontSize: 14,
  },

  leaveButton: {
    backgroundColor: '#c62828',
  },

  centeredMessage: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100vh',
    color: 'white',
    backgroundColor: '#111',
    gap: 16,
  },
};
