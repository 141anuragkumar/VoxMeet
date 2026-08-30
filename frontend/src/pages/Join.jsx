import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import apiClient from '../api/apiClient';

// UPDATED for live-translate: the join screen now asks two questions
// instead of just a name:
//   1. "I will speak in" -> sent to the backend, baked into this
//      person's participant token, and broadcast to everyone else so
//      their browsers know what language to translate FROM.
//   2. "I want to hear in" -> kept ENTIRELY client-side (never sent to
//      the backend) — it only controls what this browser requests
//      translations INTO for incoming audio. Different people in the
//      same call can each choose a different listening language.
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
          spokenLanguageCode,   // what I speak (also embedded server-side in my token)
          myListeningLanguage,  // what I want to HEAR — purely local preference
        },
      });
    // } catch (err) {
    //   setError(err.response?.data?.error || 'Could not join meeting. Check the meeting ID.');
    // } finally {
// -----------------------------
    }catch (err) {
  console.error('JOIN ERROR:', err);
  console.error('STATUS:', err.response?.status);
  console.error('DATA:', err.response?.data);
  console.error('URL:', err.config?.url);

  setError(
    `Join failed | Status: ${err.response?.status || 'No response'} | ${
      JSON.stringify(err.response?.data || err.message)
    }`
  );
} finally {
  // -------------------
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <form onSubmit={handleJoin} style={styles.form}>
        <h2>Join Meeting</h2>

        {error && <div style={styles.error}>{error}</div>}

        <input
          type="text"
          placeholder="Your name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          required
          style={styles.input}
        />

        <label style={styles.label}>I will speak in:</label>
        <select
          value={spokenLanguageCode}
          onChange={(e) => setSpokenLanguageCode(e.target.value)}
          style={styles.input}
        >
          {LANGUAGE_OPTIONS.map((lang) => (
            <option key={lang.code} value={lang.code}>{lang.label}</option>
          ))}
        </select>

        <label style={styles.label}>I want to hear others in:</label>
        <select
          value={myListeningLanguage}
          onChange={(e) => setMyListeningLanguage(e.target.value)}
          style={styles.input}
        >
          {LANGUAGE_OPTIONS.map((lang) => (
            <option key={lang.code} value={lang.code}>{lang.label}</option>
          ))}
        </select>

        <p style={styles.hint}>
          Anyone speaking in a different language than you chose above will
          be automatically translated live — no buttons needed during the call.
        </p>

        <button type="submit" disabled={loading} style={styles.button}>
          {loading ? 'Joining...' : 'Join Meeting'}
        </button>
      </form>
    </div>
  );
}

const styles = {
  page: { display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: '#111' },
  form: { display: 'flex', flexDirection: 'column', gap: 8, width: 340, padding: 24, backgroundColor: '#1a1a1a', borderRadius: 8, color: 'white' },
  input: { padding: 10, borderRadius: 4, border: '1px solid #444', backgroundColor: '#222', color: 'white' },
  label: { fontSize: 13, color: '#aaa', marginTop: 6 },
  button: { padding: 10, borderRadius: 4, border: 'none', backgroundColor: '#1565C0', color: 'white', cursor: 'pointer', fontSize: 14, marginTop: 10 },
  error: { color: '#e57373', fontSize: 13 },
  hint: { fontSize: 12, color: '#777', marginTop: 4, lineHeight: 1.4 },
};
