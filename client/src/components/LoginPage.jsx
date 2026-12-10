import { useState } from 'react';
import { Lock, Mail, LogIn } from 'lucide-react';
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

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand-hero">
          <img src="/logo.jpg" alt="JAC MediaLand" className="login-logo-img" />
          <p className="login-subtitle">BDA QuickLog • Sign in to log calls &amp; follow-ups</p>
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
      </div>
    </div>
  );
}
