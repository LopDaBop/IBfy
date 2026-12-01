import { Link } from 'react-router-dom';
import { Logo } from '../components/Logo';

export function NotFound() {
  return (
    <div className="empty" style={{ paddingTop: 120 }}>
      <Logo className="" />
      <h2>Page not found</h2>
      <p>We can't find the page you're looking for.</p>
      <Link to="/" className="pill-btn white" style={{ marginTop: 24, height: 48, padding: '0 32px' }}>
        Home
      </Link>
    </div>
  );
}
