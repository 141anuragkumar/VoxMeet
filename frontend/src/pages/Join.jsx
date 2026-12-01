import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import apiClient from '../api/apiClient';
import Logo from '../components/Logo';
import Footer from '../components/Footer';

const LANGUAGE_OPTIONS = [
  { code: 'hi-IN', label: 'Hindi' },
  { code: 'en-IN', label: 'English' },
  { code: 'ta-IN', label: 'Tamil' },
  { code: 'te-IN', label: 'Telugu' },
  { code: 'bn-IN', label: 'Bengali' },
  { code: 'mr-IN', label: 'Marathi' },
  { code: 'gu-IN', label: 'Gujarati' },
  { code: 'kn-IN', label: 'Kannada' },
  { code: 'ml-IN', label: 'Malayalam' },
  { code: 'pa-IN', label: 'Punjabi' },
];

export default function Join() {
  const { meetingId } = useParams();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState('');
  const [spokenLanguageCode, setSpokenLanguageCode] = useState('hi-IN');
  const [myListeningLanguage, setMyListeningLanguage] = useState('en-IN');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleJoin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiClient.post(`/meetings/${meetingId}/join`, {
        displayName,
        spokenLanguageCode,
      });

      navigate(`/meeting/${meetingId}`, {
        state: {
          participantToken: res.data.participantToken,
          displayName,
          spokenLanguageCode,
          myListeningLanguage,
        },
      });
    } catch (err) {
      setError(err.response?.data?.error || 'Could not join meeting. Check the meeting ID.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <Logo height={44} />

      <form onSubmit={handleJoin} style={styles.card}>
        <h2 style={styles.heading}>Join Meeting</h2>

        {error && <div style={styles.error}>{error}</div>}

        <input
          type="text"
          placeholder="Your name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          required
          style={styles.input}
        />

        <label style={styles.label}>I will speak in</label>
        <select
          value={spokenLanguageCode}
          onChange={(e) => setSpokenLanguageCode(e.target.value)}
          style={styles.select}
        >
          {LANGUAGE_OPTIONS.map((lang) => (
            <option key={lang.code} value={lang.code}>{lang.label}</option>
          ))}
        </select>

        <label style={styles.label}>I want to hear others in</label>
        <select
          value={myListeningLanguage}
          onChange={(e) => setMyListeningLanguage(e.target.value)}
          style={styles.select}
        >
          {LANGUAGE_OPTIONS.map((lang) => (
            <option key={lang.code} value={lang.code}>{lang.label}</option>
          ))}
        </select>

        <p style={styles.hint}>
          Anyone speaking a different language will be translated live -
          no buttons needed once you're in.
        </p>

        <button type="submit" disabled={loading} style={styles.primaryButton}>
          {loading ? 'Joining...' : 'Join Meeting'}
        </button>
      </form>
      <div style={styles.footerWrap}>
        <Footer />
      </div>
    </div>
  );
}

const COLORS = {
  cream: '#FAF6EF', surface: '#FFFFFF', ink: '#20281F', inkSoft: '#5B6259',
  teal: '#1B6B63', tealDark: '#154F49', marigold: '#E8A33D', border: '#E4DCC8',
};

const styles = {
  page: { minHeight: '100vh', boxSizing: 'border-box', padding: '24px 16px', backgroundColor: COLORS.cream, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: "'Inter', sans-serif", gap: 32, position:'relative' },
  card: { display: 'flex', flexDirection: 'column', gap: 8, width: '100%', maxWidth: 380, boxSizing: 'border-box', padding: 32, backgroundColor: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 16 },
  heading: { fontFamily: "'Fraunces', Georgia, serif", fontSize: 24, fontWeight: 600, color: COLORS.ink, margin: '0 0 8px' },
  input: { padding: 12, borderRadius: 10, border: `1px solid ${COLORS.border}`, backgroundColor: COLORS.cream, color: COLORS.ink, fontSize: 14, outline: 'none' },
  select: { padding: 12, borderRadius: 10, border: `1px solid ${COLORS.border}`, backgroundColor: COLORS.cream, color: COLORS.ink, fontSize: 14, outline: 'none' },
  label: { fontSize: 13, color: COLORS.inkSoft, marginTop: 4 },
  primaryButton: { padding: 12, borderRadius: 24, border: 'none', backgroundColor: COLORS.marigold, color: COLORS.ink, cursor: 'pointer', fontSize: 14, fontWeight: 700, marginTop: 12 },
  error: { color: '#B3441E', fontSize: 13, backgroundColor: '#FBEAE3', padding: '8px 12px', borderRadius: 8 },
  hint: { fontSize: 12, color: COLORS.inkSoft, lineHeight: 1.4, marginTop: 6 },
  footerWrap: {position: 'absolute', bottom: 0, left: 0, right: 0 }
};