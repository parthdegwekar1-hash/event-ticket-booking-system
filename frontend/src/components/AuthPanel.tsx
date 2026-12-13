import { useState, type FormEvent } from 'react';
import { apiClient, ApiError } from '../api/client';
import type { AuthResponse } from '../types';

interface AuthPanelProps {
  onSuccess: (auth: AuthResponse) => void;
  onCancel: () => void;
}

export function AuthPanel({ onSuccess, onCancel }: AuthPanelProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const auth =
        mode === 'login'
          ? await apiClient.login({ email, password })
          : await apiClient.register({ name, email, password });
      onSuccess(auth);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="card" style={{ maxWidth: 420, margin: '0 auto 24px' }}>
      <div className="row" style={{ marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>{mode === 'login' ? 'Sign In' : 'Create Account'}</h2>
        <button type="button" className="btn" onClick={onCancel}>
          Close
        </button>
      </div>

      {error && <div className="banner banner-error">{error}</div>}

      <form className="stack" onSubmit={handleSubmit}>
        {mode === 'register' && (
          <label className="field">
            Name
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
            />
          </label>
        )}

        <label className="field">
          Email
          <input
            className="input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>

        <label className="field">
          Password
          <input
            className="input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={mode === 'register' ? 8 : 1}
          />
        </label>

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting
            ? 'Submitting...'
            : mode === 'login'
              ? 'Submit Sign In'
              : 'Create Account'}
        </button>
      </form>

      <div style={{ marginTop: 12 }}>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setError(null);
            setMode(mode === 'login' ? 'register' : 'login');
          }}
        >
          {mode === 'login' ? 'Need an account? Register' : 'Already have an account? Sign In'}
        </button>
      </div>
    </section>
  );
}
