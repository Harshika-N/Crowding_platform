import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Compass, LayoutDashboard, LogOut, PlusCircle, Rocket, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          <Link to="/" className="brand">
            <span className="brand-mark">
              <Rocket size={18} />
            </span>
            <span>CrowdConnect</span>
          </Link>

          <nav className="nav-links" aria-label="Main navigation">
            <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Compass size={15} />
                Discover
              </span>
            </NavLink>
            <NavLink to="/create" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <PlusCircle size={15} />
                Launch Project
              </span>
            </NavLink>
            {user && (
              <NavLink to="/dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <LayoutDashboard size={15} />
                  Dashboard
                </span>
              </NavLink>
            )}
          </nav>
        </div>

        <div className="nav-actions">
          {user ? (
            <>
              <Link to="/dashboard" className="btn btn-secondary btn-sm">
                <User size={15} />
                <span>{user.name.split(' ')[0]}</span>
              </Link>
              <button type="button" onClick={handleLogout} className="btn btn-ghost btn-sm" title="Sign out">
                <LogOut size={15} />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm">
                Sign In
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Get Started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
