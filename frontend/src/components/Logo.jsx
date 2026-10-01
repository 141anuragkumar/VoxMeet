import { Link } from 'react-router-dom';

export default function Logo({ height = 36 }) {
  return (
    <Link to="/" aria-label="VoxMeet home" style={{ display: 'inline-block', lineHeight: 0 }}>
      <img
        src="/voxmeet-logo.png"
        alt="VoxMeet"
        style={{ height, width: 'auto', display: 'block' }}
      />
    </Link>
  );
}