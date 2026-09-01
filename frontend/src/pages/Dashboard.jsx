import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import apiClient from '../api/apiClient';

export default function Dashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [title, setTitle] = useState('');
  const [meeting, setMeeting] = useState(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const userName = localStorage.getItem('userName');

  useEffect(() => {
    if (!localStorage.getItem('accessToken')) {
      navigate('/login');
      return;
    }
    // FIX: if Home.jsx (or Login.jsx's post-login continuation) already
    // created a meeting and sent it here via navigation state, show that
    // meeting's link immediately instead of the "create a meeting" form.
    if (location.state?.meeting) {
      setMeeting(location.state.meeting);
    }
  }, [navigate, location.state]);

  const handleCreateMeeting = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiClient.post('/meetings', { title: title || undefined });
      setMeeting(res.data);
    } catch (err) {
      setError('Could not create meeting. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(meeting.joinLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000); // (used for hove on copy button) revert back after 2 seconds
  };
  const handleStartNow = () => {
    navigate(`/join/${meeting.meetingId}`, { state: { isHost: true } });
  };

  const handleSignOut = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('userName');
    navigate('/');
  };

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div style={styles.logo} onClick={() => navigate('/')}>VoxMeet</div>
        <div style={styles.headerActions}>
          <span style={styles.userGreeting}>Hi, {userName}</span>
          <button onClick={handleSignOut} style={styles.textButton}>Sign out</button>
        </div>
      </header>

      <main style={styles.main}>
        <h1 style={styles.heading}>Start a new meeting</h1>
        <p style={styles.subheading}>Give it a name, or leave it blank.</p>

        {!meeting ? (
          <form onSubmit={handleCreateMeeting} style={styles.card}>
            {error && <div style={styles.error}>{error}</div>}
            <input
              type="text"
              placeholder="Meeting title (optional)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={styles.input}
            />
            <button type="submit" disabled={loading} style={styles.primaryButton}>
              {loading ? 'Creating...' : '+ New Meeting'}
            </button>
          </form>
        ) : (
          <div style={styles.card}>
            <p style={styles.meetingTitleLabel}>{meeting.title}</p>
            <p style={styles.shareHint}>Share this link so others can join:</p>
            <div style={styles.linkRow}>
              <input readOnly value={meeting.joinLink} style={styles.linkInput} />


              <button
                onClick={handleCopyLink}
                style={{
                  ...styles.copyButton,
                  ...(copied ? styles.copyButtonActive : {}),
                }}
              >
                {copied ? 'Copied!' : 'Copy'}
              </button> 
              


            </div>
            <button onClick={handleStartNow} style={styles.primaryButton}>
              Start Meeting Now
            </button>
            <button onClick={() => setMeeting(null)} style={styles.textButtonInline}>
              Create another meeting
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

const COLORS = {
  cream: '#FAF6EF', surface: '#FFFFFF', ink: '#20281F', inkSoft: '#5B6259',
  teal: '#1B6B63', tealDark: '#154F49', marigold: '#E8A33D', border: '#E4DCC8',
};

const styles = {
  page: { minHeight: '100vh', backgroundColor: COLORS.cream, fontFamily: "'Inter', sans-serif", color: COLORS.ink },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px 40px' },
  logo: { fontSize: 20, fontWeight: 700, color: COLORS.tealDark, cursor: 'pointer' },
  headerActions: { display: 'flex', alignItems: 'center', gap: 16 },
  userGreeting: { fontSize: 14, color: COLORS.inkSoft },
  textButton: { background: 'none', border: `1px solid ${COLORS.border}`, borderRadius: 20, padding: '8px 18px', fontSize: 14, color: COLORS.teal, cursor: 'pointer', fontWeight: 600 },
  main: { maxWidth: 480, margin: '60px auto', padding: '0 24px', textAlign: 'center' },
  heading: { fontFamily: "'Fraunces', Georgia, serif", fontSize: 32, fontWeight: 600, margin: '0 0 8px' },
  subheading: { fontSize: 15, color: COLORS.inkSoft, margin: '0 0 32px' },
  card: { display: 'flex', flexDirection: 'column', gap: 14, backgroundColor: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 16, padding: 32 },
  input: { padding: 12, borderRadius: 10, border: `1px solid ${COLORS.border}`, backgroundColor: COLORS.cream, color: COLORS.ink, fontSize: 14, outline: 'none' },
  primaryButton: { padding: 12, borderRadius: 24, border: 'none', backgroundColor: COLORS.marigold, color: COLORS.ink, cursor: 'pointer', fontSize: 14, fontWeight: 700 },
  error: { color: '#B3441E', fontSize: 13, backgroundColor: '#FBEAE3', padding: '8px 12px', borderRadius: 8 },
  meetingTitleLabel: { fontWeight: 700, fontSize: 16, margin: 0 },
  shareHint: { fontSize: 13, color: COLORS.inkSoft, margin: 0 },
  linkRow: { display: 'flex', gap: 8 },
  linkInput: { flex: 1, padding: 10, borderRadius: 10, border: `1px solid ${COLORS.border}`, backgroundColor: COLORS.cream, color: COLORS.inkSoft, fontSize: 13 },
  copyButton: { padding: '0 16px', borderRadius: 10, border: `1px solid ${COLORS.border}`,

  copyButtonActive: { backgroundColor: COLORS.teal, color: '#FFFFFF', borderColor: COLORS.teal }, //copy -> copied
  
  backgroundColor: COLORS.surface, color: COLORS.teal, cursor: 'pointer', fontWeight: 600, fontSize: 13 },
  textButtonInline: { background: 'none', border: 'none', color: COLORS.teal, fontSize: 13, cursor: 'pointer', fontWeight: 600, padding: 0 },
};
