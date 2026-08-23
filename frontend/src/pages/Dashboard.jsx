import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../api/apiClient';

export default function Dashboard() {
  const navigate = useNavigate();
  const [userName, setUserName] = useState('');
  const [title, setTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const [createdMeeting, setCreatedMeeting] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) {
      // Not logged in — protected page, bounce to Login.
      navigate('/login');
      return;
    }
    setUserName(localStorage.getItem('userName') || '');
  }, [navigate]);

  const handleCreateMeeting = async (e) => {
    e.preventDefault();
    setError('');
    setCreating(true);
    try {
      const res = await apiClient.post('/meetings', { title });
      setCreatedMeeting(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not create meeting.');
    } finally {
      setCreating(false);
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(createdMeeting.joinLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleStartMeeting = () => {
    // The HOST also needs a participantToken to enter the actual video
    // room (see Phase 1 Step 2 design — logged-in status and
    // meeting-room membership are deliberately separate). We reuse the
    // same public join endpoint guests use.
    navigate(`/join/${createdMeeting.meetingId}`);
  };

  const handleLogout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('userName');
    navigate('/login');
  };

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <h2>Welcome, {userName}</h2>
        <button style={styles.logoutButton} onClick={handleLogout}>Log out</button>
      </div>

      <form onSubmit={handleCreateMeeting} style={styles.form}>
        <input
          style={styles.input}
          type="text"
          placeholder="Meeting title (optional)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button style={styles.button} type="submit" disabled={creating}>
          {creating ? 'Creating...' : '+ New Meeting'}
        </button>
      </form>

      {error && <p style={styles.error}>{error}</p>}

      {createdMeeting && (
        <div style={styles.meetingCard}>
          <p><strong>{createdMeeting.title}</strong> — created!</p>
          <div style={styles.linkRow}>
            <input style={styles.linkInput} readOnly value={createdMeeting.joinLink} />
            <button style={styles.button} onClick={handleCopyLink}>
              {copied ? 'Copied!' : 'Copy Link'}
            </button>
          </div>
          <button style={{ ...styles.button, marginTop: 12 }} onClick={handleStartMeeting}>
            Start Meeting Now
          </button>
        </div>
      )}
    </div>
  );
}

const styles = {
  page: { padding: 32, backgroundColor: '#111', minHeight: '100vh', color: 'white' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  logoutButton: { padding: '8px 16px', borderRadius: 6, border: '1px solid #444', backgroundColor: 'transparent', color: 'white', cursor: 'pointer' },
  form: { display: 'flex', gap: 8, maxWidth: 500 },
  input: { flex: 1, padding: 10, borderRadius: 6, border: '1px solid #444', backgroundColor: '#222', color: 'white' },
  button: { padding: '10px 16px', borderRadius: 6, border: 'none', backgroundColor: '#1565C0', color: 'white', cursor: 'pointer' },
  error: { color: '#f44336', marginTop: 12 },
  meetingCard: { marginTop: 24, padding: 20, backgroundColor: '#1a1a1a', borderRadius: 8, maxWidth: 500 },
  linkRow: { display: 'flex', gap: 8, marginTop: 8 },
  linkInput: { flex: 1, padding: 8, borderRadius: 6, border: '1px solid #444', backgroundColor: '#222', color: '#aaa' },
};
