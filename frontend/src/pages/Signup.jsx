import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import apiClient from '../api/apiClient';
// import Footer from '../components/Footer';
import Logo from '../components/Logo';

export default function Signup() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiClient.post('/auth/signup', { name, email, password });
      localStorage.setItem('accessToken', res.data.accessToken);
      localStorage.setItem('userName', res.data.name);
      navigate('/dashboard');
    } catch (err) {
      console.error('Signup error:', err);
      setError(err.response?.data?.error || 'Signup failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <Logo height={44} />

      <form onSubmit={handleSubmit} style={styles.card}>
        <h2 style={styles.heading}>Create your VoxMeet account</h2>
        <p style={styles.subtext}>Only needed to host meetings — joining never requires this.</p>

        {error && <div style={styles.error}>{error}</div>}

        <input
          type="text"
          placeholder="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          style={styles.input}
        />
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
          placeholder="Password (min 6 characters)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={6}
          style={styles.input}
        />
        <button type="submit" disabled={loading} style={styles.primaryButton}>
          {loading ? 'Signing up...' : 'Sign Up'}
        </button>

        <p style={styles.linkText}>
          Already have an account? <Link to="/login" style={styles.link}>Log in</Link>
        </p>
      </form>
      <form>
        {/* <div style={styles.footerWrap}>
          <Footer/>
        </div> */}

       </form> 
    </div>
  );
}

const COLORS = {
  cream: '#FAF6EF', surface: '#FFFFFF', ink: '#20281F', inkSoft: '#5B6259',
  teal: '#1B6B63', tealDark: '#154F49', marigold: '#E8A33D', border: '#E4DCC8',
};

const styles = {
  page: { minHeight: '100vh', boxSizing: 'border-box', padding: '24px 16px', backgroundColor: COLORS.cream, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: "'Inter', sans-serif", gap: 32, position: 'relative' },
  card: { display: 'flex', flexDirection: 'column', gap: 12, width: '100%', maxWidth: 360, boxSizing: 'border-box', padding: 32, backgroundColor: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 16 },
  heading: { fontFamily: "'Fraunces', Georgia, serif", fontSize: 22, fontWeight: 600, color: COLORS.ink, margin: 0 },
  subtext: { fontSize: 13, color: COLORS.inkSoft, margin: '0 0 12px' },
  input: { padding: 12, borderRadius: 10, border: `1px solid ${COLORS.border}`, backgroundColor: COLORS.cream, color: COLORS.ink, fontSize: 14, outline: 'none' },
  primaryButton: { padding: 12, borderRadius: 24, border: 'none', backgroundColor: COLORS.marigold, color: COLORS.ink, cursor: 'pointer', fontSize: 14, fontWeight: 700, marginTop: 8 },
  error: { color: '#B3441E', fontSize: 13, backgroundColor: '#FBEAE3', padding: '8px 12px', borderRadius: 8 },
  linkText: { fontSize: 13, color: COLORS.inkSoft, textAlign: 'center', margin: '4px 0 0' },
  link: { color: COLORS.teal, fontWeight: 600, textDecoration: 'none' },
  footerWrap: { position: 'absolute', bottom: 0, left: 0, right: 0 },
};