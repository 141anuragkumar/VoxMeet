import { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import apiClient from '../api/apiClient';
import Logo from '../components/Logo';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiClient.post('/auth/login', { email, password });
      localStorage.setItem('accessToken', res.data.accessToken);
      localStorage.setItem('userName', res.data.name);

      // If Home.jsx sent us here because someone clicked "New meeting"
      // while logged out, continue that flow instead of dropping them
      // on a generic Dashboard.
      if (location.state?.redirectTo === 'new-meeting') {
        const meetingRes = await apiClient.post('/meetings', {});
        navigate(`/join/${meetingRes.data.meetingId}`, { state: { isHost: true } });
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      console.error('Login error:', err);
      setError(err.response?.data?.error || 'Login failed. Check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <Logo height={44} />

      <form onSubmit={handleSubmit} style={styles.card}>
        <h2 style={styles.heading}>Sign in to VoxMeet</h2>
        <p style={styles.subtext}>Host meetings and manage your account.</p>

        {error && <div style={styles.error}>{error}</div>}

        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          style={styles.input}
        />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          style={styles.input}
        />
        <button type="submit" disabled={loading} style={styles.primaryButton}>
          {loading ? 'Signing in...' : 'Sign In'}
        </button>

        <p style={styles.linkText}>
          Don't have an account? <Link to="/signup" style={styles.link}>Sign up</Link>
        </p>
        <p style={styles.linkText}>
          Just here to join a meeting? <Link to="/" style={styles.link}>Go back</Link>
        </p>
      </form>
    </div>
  );
}

const COLORS = {
  cream: '#FAF6EF', surface: '#FFFFFF', ink: '#20281F', inkSoft: '#5B6259',
  teal: '#1B6B63', tealDark: '#154F49', marigold: '#E8A33D', border: '#E4DCC8',
};

const styles = {
  page: { minHeight: '100vh', boxSizing: 'border-box', padding: '24px 16px', backgroundColor: COLORS.cream, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: "'Inter', sans-serif", gap: 32 },
  card: { display: 'flex', flexDirection: 'column', gap: 12, width: '100%', maxWidth: 360, boxSizing: 'border-box', padding: 32, backgroundColor: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 16 },
  heading: { fontFamily: "'Fraunces', Georgia, serif", fontSize: 24, fontWeight: 600, color: COLORS.ink, margin: 0 },
  subtext: { fontSize: 13, color: COLORS.inkSoft, margin: '0 0 12px' },
  input: { padding: 12, borderRadius: 10, border: `1px solid ${COLORS.border}`, backgroundColor: COLORS.cream, color: COLORS.ink, fontSize: 14, outline: 'none' },
  primaryButton: { padding: 12, borderRadius: 24, border: 'none', backgroundColor: COLORS.marigold, color: COLORS.ink, cursor: 'pointer', fontSize: 14, fontWeight: 700, marginTop: 8 },
  error: { color: '#B3441E', fontSize: 13, backgroundColor: '#FBEAE3', padding: '8px 12px', borderRadius: 8 },
  linkText: { fontSize: 13, color: COLORS.inkSoft, textAlign: 'center', margin: '4px 0 0' },
  link: { color: COLORS.teal, fontWeight: 600, textDecoration: 'none' },
};