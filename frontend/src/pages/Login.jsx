import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import apiClient from '../api/apiClient';

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiClient.post('/auth/login', { email, password });
      // localStorage is the simplest option to get moving. Tradeoff worth
      // mentioning in your report: an httpOnly cookie is more resistant to
      // XSS token theft, but requires backend changes (Set-Cookie) that
      // are out of scope for this project's timeline.
      localStorage.setItem('accessToken', res.data.accessToken);
      localStorage.setItem('userName', res.data.name);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <form onSubmit={handleSubmit} style={styles.form}>
        <h2>Log in to VoxMeet</h2>
        {error && <p style={styles.error}>{error}</p>}
        <input
          style={styles.input}
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          style={styles.input}
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <button style={styles.button} type="submit" disabled={loading}>
          {loading ? 'Logging in...' : 'Log In'}
        </button>
        <p>
          Don't have an account? <Link to="/signup">Sign up</Link>
        </p>
      </form>
    </div>
  );
}

const styles = {
  page: { display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: '#111' },
  form: { display: 'flex', flexDirection: 'column', gap: 12, width: 320, color: 'white' },
  input: { padding: 10, borderRadius: 6, border: '1px solid #444', backgroundColor: '#222', color: 'white' },
  button: { padding: 10, borderRadius: 6, border: 'none', backgroundColor: '#1565C0', color: 'white', cursor: 'pointer' },
  error: { color: '#f44336', fontSize: 14 },
};
