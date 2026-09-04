import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../api/apiClient';
import { CalendarDays } from 'lucide-react';//for premium logo like calander
export default function Home() {
  const navigate = useNavigate();
  const [now, setNow] = useState(new Date());
  const [joinInput, setJoinInput] = useState('');
  const [joinError, setJoinError] = useState('');
  const [creating, setCreating] = useState(false);

  const isLoggedIn = Boolean(localStorage.getItem('accessToken'));
  const userName = localStorage.getItem('userName');

  // Live clock — ticks every second, exactly like the Google Meet home screen.
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const dateLabel = now.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
  const timeLabel = now.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    second:'2-digit',
  });

  const handleNewMeeting = async () => {
    if (!isLoggedIn) {
      navigate('/login', { state: { redirectTo: 'new-meeting' } });
      return;
    }
    setCreating(true);
    try {
      const res = await apiClient.post('/meetings', {});
      navigate('/dashboard', { state: { meeting: res.data } });//-----
    } catch (err) {
      setJoinError('Could not start a meeting. Try again.');
    } finally {
      setCreating(false);
    }
  };
  const extractMeetingId = (input) => {
    const trimmed = input.trim();
    const parts = trimmed.split('/').filter(Boolean);
    return parts[parts.length - 1];
  };

  const handleJoinByCode = (e) => {
    e.preventDefault();
    setJoinError('');
    if (!joinInput.trim()) {
      setJoinError('Enter a meeting code or paste a link.');
      return;
    }
    const meetingId = extractMeetingId(joinInput);
    navigate(`/join/${meetingId}`);
  };

  const handleSignOut = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('userName');
    navigate('/');
    window.location.reload();
  };

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div style={styles.logo}>VoxMeet</div>
        <div style={styles.headerActions}>
          {isLoggedIn ? (
            <>
              <span style={styles.userGreeting}>Hi, {userName}</span>
              <button onClick={handleSignOut} style={styles.textButton}>Sign out</button>
            </>
          ) : (
            <button onClick={() => navigate('/login')} style={styles.textButton}>Sign in</button>
          )}
        </div>
      </header>

      <main style={styles.main}>
        <div style={styles.leftColumn}>
          <h1 style={styles.heading}>
            Video calls that<br />speak every language
          </h1>
          <p style={styles.subheading}>
            Speak in your traditional language. They'll hear your preferred language. Live translation, built in.
          </p>

          <div style={styles.actionRow}>
            <button onClick={handleNewMeeting} disabled={creating} style={styles.primaryButton}>
              <span style={styles.plusIcon}>+</span> New meeting
            </button>

            <form onSubmit={handleJoinByCode} style={styles.joinForm}>
              <input
                type="text"
                placeholder="Enter a code or link"
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                style={styles.joinInput}
              />
              <button
                type="submit"
                disabled={!joinInput.trim()}
                style={{
                  ...styles.joinButton,
                  ...(joinInput.trim() ? {} : styles.joinButtonDisabled),
                }}
              >
                Join
              </button>
            </form>
          </div>

          {joinError && <p style={styles.errorText}>{joinError}</p>}

          {!isLoggedIn && (
            <p style={styles.hostHint}>
              Hosting a meeting? <a href="/login" style={styles.inlineLink}>Sign in</a> joining with a code never requires an account.
            </p>
          )}
        </div>

        <div style={styles.rightColumn}>
         <div style={styles.clockCard}> 
              <div style={styles.time}>{timeLabel}</div>

          <div style={styles.date}>
            <CalendarDays size={22} strokeWidth={2} />
            
            <span>{dateLabel}</span>
          </div>
        </div>
        </div>
      </main>
    </div>
  );
}

const COLORS = {
  cream: '#FAF6EF',
  surface: '#FFFFFF',
  ink: '#20281F',
  inkSoft: '#5B6259',
  teal: '#1B6B63',
  tealDark: '#154F49',
  marigold: '#E8A33D',
  marigoldDark: '#C97F1C',
  border: '#E4DCC8',
};

const styles = {
  page: {
    minHeight: '100vh',
    backgroundColor: COLORS.cream,
    color: COLORS.ink,
    // fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    display: 'flex',
    flexDirection: 'column',
    position:'relative',
    boxSizing:'barder-box', //edited

  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '24px 40px',
  },
  logo: {
    fontSize: 20,
    fontWeight: 700,
    color: COLORS.tealDark,
    letterSpacing: '-0.02em',
  },
  headerActions: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,

  },
  userGreeting: {
    fontSize: 14,
    color: COLORS.inkSoft,
  },
  textButton: {
    background: 'none',
    border: `1px solid ${COLORS.border}`,
    borderRadius: 20,
    padding: '8px 18px',
    fontSize: 14,
    color: COLORS.teal,
    cursor: 'pointer',
    fontWeight: 600,
  },
  main: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 80,
    padding: '40px 40px 100px',
    flexWrap: 'wrap',
    margin: '0 auto',
    width: '100%',
    maxWidth: 'none',//edited
    boxSizing:'border-box',//edited

  },
  leftColumn: {
    maxWidth: 440,
  },
  heading: {
    fontFamily: "'Fraunces', Georgia, serif",
    fontSize: 40,
    fontWeight: 600,
    lineHeight: 1.15,
    margin: '0 0 16px',
    color: COLORS.ink,
  },
  subheading: {
    fontSize: 16,
    color: COLORS.inkSoft,
    lineHeight: 1.5,
    margin: '0 0 36px',
  },
  actionRow: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  primaryButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    backgroundColor: COLORS.marigold,
    color: COLORS.ink,
    border: 'none',
    borderRadius: 24,
    padding: '12px 24px',
    fontSize: 15,
    fontWeight: 700,
    cursor: 'pointer',
  },
  plusIcon: {
    fontSize: 18,
    fontWeight: 700,
  },
  joinForm: {
    display: 'flex',
    gap: 8,
  },
  joinInput: {
    flex: 1,
    padding: '12px 18px',
    borderRadius: 24,
    border: `1px solid ${COLORS.border}`,
    backgroundColor: COLORS.surface,
    fontSize: 14,
    color: COLORS.ink,
    outline: 'none',
  },
  joinButton: {
    backgroundColor: COLORS.teal,
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 24,
    padding: '12px 22px',
    fontSize: 14,
    fontWeight: 700,
    cursor: 'pointer',
  },
  joinButtonDisabled: {
    backgroundColor: COLORS.border,
    color: COLORS.inkSoft,
    cursor: 'not-allowed',
  },
  errorText: {
    color: '#B3441E',
    fontSize: 13,
    marginTop: 12,
  },
  hostHint: {
    fontSize: 13,
    color: COLORS.inkSoft,
    marginTop: 28,
  },
  inlineLink: {
    color: COLORS.teal,
    fontWeight: 600,//600
    textDecoration: 'none',
  },
  rightColumn: {
    display: 'flex',
    justifyContent: 'center',
    position:'absolute',
    top:80,
    right:40,
    width:120,
  },
  clockCard: {
    // backgroundColor: COLORS.surface,
    // border: `1px solid ${COLORS.border}`,
    // borderRadius: 15,//20
    // padding: '10px 10px', //40px 56px
    textAlign:'left',
  },
  time: {
    // fontFamily: "'Fraunces', Georgia, serif",
    fontFamily: "'Manrope', sans-serif",
    // fontFamily: "'Space Grotesk', sans-serif",
    textAlign:'left',
    fontSize: 20,//48
    fontWeight: 600,
    color: COLORS.tealDark,
    lineHeight: 0.5,//1
  },
  date: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 14,
    color: COLORS.inkSoft,
    marginTop: 10,
    whiteSpace: 'nowrap',
  },
};
