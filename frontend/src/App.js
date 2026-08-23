import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import Join from './pages/Join';
import MeetingRoom from './pages/MeetingRoom';

// This REPLACES your default src/App.js content entirely.
// Route map:
//   /            -> redirects to /login
//   /login       -> Login page
//   /signup      -> Signup page
//   /dashboard   -> Dashboard (protected — Dashboard.jsx itself checks
//                   for a token and redirects if missing)
//   /join/:id    -> Join page (public — guests land here from a shared link)
//   /meeting/:id -> MeetingRoom (the actual video call — Phase 2)
function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/join/:meetingId" element={<Join />} />
        <Route path="/meeting/:meetingId" element={<MeetingRoom />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
