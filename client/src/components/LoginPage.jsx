import { useState } from 'react';
import { Lock, Mail, LogIn, ShieldCheck, UserCheck } from 'lucide-react';
import { loginUser } from '../api/leadsApi.js';

export function LoginPage({ onLoginSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await loginUser(email, password);
      onLoginSuccess(data);
    } catch (err) {
      setError(err.message || 'Login failed.');
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(demoEmail, demoPass) {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError('');
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <div className="brand-mark">30s</div>
          <div>
            <h1>BDA QuickLog</h1>
            <p>Sign in to log calls &amp; manage follow-ups</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="quick-form">
          <div className="field-group">
            <label htmlFor="loginEmail">Work Email</label>
            <div className="input-with-icon">
              <Mail size={16} />
              <input
                id="loginEmail"
                type="email"
                placeholder="you@jacmedia.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="loginPassword">Password</label>
            <div className="input-with-icon">
              <Lock size={16} />
              <input
                id="loginPassword"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          <button type="submit" className="btn-primary btn-block login-btn" disabled={loading}>
            <LogIn size={17} />
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="demo-box">
          <p className="demo-title">Default Starter Accounts (tap to fill):</p>
          <div className="demo-buttons">
            <button
              type="button"
              className="demo-pill"
              onClick={() => fillDemo('admin@jacmedia.com', 'admin123')}
            >
              <ShieldCheck size={14} />
              Admin: admin@jacmedia.com
            </button>
            <button
              type="button"
              className="demo-pill"
              onClick={() => fillDemo('priya@jacmedia.com', 'bda123')}
            >
              <UserCheck size={14} />
              BDA: priya@jacmedia.com
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
