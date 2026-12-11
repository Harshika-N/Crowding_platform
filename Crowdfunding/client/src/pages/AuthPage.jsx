import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthPage({ mode = 'login', showToast }) {
  const isRegister = mode === 'register';
  const navigate = useNavigate();
  const { login, register } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [bio, setBio] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isRegister) {
        await register({ name, email, password, bio });
        if (showToast) showToast('Welcome to CrowdConnect!');
      } else {
        await login(email, password);
        if (showToast) showToast('Signed in successfully.');
      }
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  async function handleDemoLogin(demoEmail) {
    setError('');
    setSubmitting(true);
    try {
      await login(demoEmail, 'Demo1234!');
      if (showToast) showToast('Signed into demo account.');
      navigate('/');
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <div className="container" style={{ padding: '48px 20px', maxWidth: 460 }}>
      <div className="card" style={{ padding: 28 }}>
        <h1 style={{ fontSize: '1.65rem', fontWeight: 800, marginBottom: 6 }}>
          {isRegister ? 'Create your account' : 'Welcome back'}
        </h1>
        <p style={{ color: 'var(--text-muted)', marginTop: 0, marginBottom: 22, fontSize: '0.94rem' }}>
          {isRegister
            ? 'Join creators and backers funding inspiring ideas.'
            : 'Sign in to back projects, comment, or manage your campaigns.'}
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          {isRegister && (
            <div className="form-group">
              <label className="form-label" htmlFor="auth-name">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="auth-email">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="auth-password">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              minLength={6}
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {isRegister && (
            <div className="form-group">
              <label className="form-label" htmlFor="auth-bio">
                Short Bio (optional)
              </label>
              <input
                id="auth-bio"
                type="text"
                className="input"
                placeholder="Designer, tinkerer, community organizer..."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-lg btn-full" disabled={submitting}>
            {submitting ? 'Please wait...' : isRegister ? 'Create Account' : 'Sign In'}
          </button>
        </form>

        <div
          style={{
            marginTop: 22,
            paddingTop: 18,
            borderTop: '1px solid var(--border)',
          }}
        >
          <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-subtle)', marginBottom: 10 }}>
            <Sparkles size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
            Instant Demo Accounts
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={submitting}
              onClick={() => handleDemoLogin('creator@crowdconnect.io')}
            >
              Demo Creator
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={submitting}
              onClick={() => handleDemoLogin('backer@crowdconnect.io')}
            >
              Demo Backer
            </button>
          </div>
        </div>

        <p style={{ textAlign: 'center', margin: '18px 0 0', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
          {isRegister ? (
            <>
              Already have an account?{' '}
              <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 600 }}>
                Sign in
              </Link>
            </>
          ) : (
            <>
              New to CrowdConnect?{' '}
              <Link to="/register" style={{ color: 'var(--primary)', fontWeight: 600 }}>
                Create an account
              </Link>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
