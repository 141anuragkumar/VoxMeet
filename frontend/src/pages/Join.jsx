import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import apiClient from '../api/apiClient';

export default function Join() {
  const { meetingId } = useParams();
  const navigate = useNavigate();

  const [meetingInfo, setMeetingInfo] = useState(null);
  const [checking, setChecking] = useState(true);
  const [displayName, setDisplayName] = useState(
    localStorage.getItem('userName') || ''
  );
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;

    const loadMeeting = async () => {
      try {
        const res = await apiClient.get(
          `/meetings/${meetingId}`
        );

        if (mounted) {
          setMeetingInfo(res.data);
        }
      } catch (err) {
        console.error('Meeting fetch failed:', err);

        if (mounted) {
          setMeetingInfo(null);
        }
      } finally {
        if (mounted) {
          setChecking(false);
        }
      }
    };

    loadMeeting();

    return () => {
      mounted = false;
    };
  }, [meetingId]);

  const handleJoin = async (e) => {
    e.preventDefault();

    if (!displayName.trim()) {
      setError('Please enter your name.');
      return;
    }

    setError('');
    setJoining(true);

    try {
      const res = await apiClient.post(
        `/meetings/${meetingId}/join`,
        {
          displayName: displayName.trim(),
        }
      );

      navigate(`/meeting/${meetingId}`, {
        state: {
          participantToken: res.data.participantToken,
          displayName: displayName.trim(),
        },
      });
    } catch (err) {
      console.error('Join failed:', err);

      setError(
        err.response?.data?.error ||
          'Could not join the meeting.'
      );

      setJoining(false);
    }
  };

  if (checking) {
    return (
      <div style={styles.page}>
        <p>Checking meeting...</p>
      </div>
    );
  }

  if (!meetingInfo) {
    return (
      <div style={styles.page}>
        <p>Meeting not found.</p>
      </div>
    );
  }

  if (!meetingInfo.active) {
    return (
      <div style={styles.page}>
        <p>This meeting has ended.</p>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <form onSubmit={handleJoin} style={styles.form}>
        <h2>Join "{meetingInfo.title}"</h2>

        <p style={styles.host}>
          Hosted by {meetingInfo.hostName}
        </p>

        {error && (
          <p style={styles.error}>{error}</p>
        )}

        <input
          style={styles.input}
          type="text"
          placeholder="Your name"
          value={displayName}
          onChange={(e) =>
            setDisplayName(e.target.value)
          }
          required
        />

        <button
          style={styles.button}
          type="submit"
          disabled={joining}
        >
          {joining ? 'Joining...' : 'Join Meeting'}
        </button>
      </form>
    </div>
  );
}

const styles = {
  page: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    height: '100vh',
    backgroundColor: '#111',
    color: 'white',
  },

  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    width: 320,
  },

  host: {
    color: '#999',
  },

  input: {
    padding: 10,
    borderRadius: 6,
    border: '1px solid #444',
    backgroundColor: '#222',
    color: 'white',
  },

  button: {
    padding: 10,
    borderRadius: 6,
    border: 'none',
    backgroundColor: '#1565C0',
    color: 'white',
    cursor: 'pointer',
  },

  error: {
    color: '#f44336',
    fontSize: 14,
  },
};