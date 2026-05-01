import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const LoginPage = () => {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(form.email, form.password);
      navigate(user.role === 'hr' || user.role === 'admin' ? '/hr' : '/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', background: 'var(--surface)',
      fontFamily: 'var(--font-body)',
    }}>
      {/* Left panel */}
      <div style={{
        flex: 1, background: 'var(--navy)', display: 'flex', flexDirection: 'column',
        justifyContent: 'center', padding: '3rem', color: 'var(--white)',
        position: 'relative', overflow: 'hidden',
      }}>
        <div style={{
          position: 'absolute', top: -80, right: -80, width: 300, height: 300,
          borderRadius: '50%', background: 'rgba(14,124,123,0.2)',
        }} />
        <div style={{
          position: 'absolute', bottom: -60, left: -60, width: 200, height: 200,
          borderRadius: '50%', background: 'rgba(244,168,53,0.12)',
        }} />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 800, letterSpacing: '-0.03em', marginBottom: 8 }}>
            Medblocks
          </div>
          <div style={{ fontSize: 13, color: 'var(--teal-lt)', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '3rem' }}>
            Device Quality Checker
          </div>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 700, marginBottom: 16, lineHeight: 1.3 }}>
            Ensure your setup<br />meets our standards.
          </h2>
          <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.6)', lineHeight: 1.7, maxWidth: 320 }}>
            Sign in to run a comprehensive check on your internet speed, microphone, camera, and lighting — and generate a compliance proof for HR.
          </p>
          <div style={{ marginTop: '3rem', display: 'flex', flexDirection: 'column', gap: 12 }}>
            {['Internet Speed', 'Microphone Quality', 'Camera Check', 'Lighting Analysis'].map((item, i) => (
              <div key={item} style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'rgba(255,255,255,0.75)', fontSize: 13 }}>
                <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--teal)', flexShrink: 0 }} />
                {item}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right panel */}
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem' }}>
        <div className="animate-fade" style={{ width: '100%', maxWidth: 380 }}>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 700, marginBottom: 6, color: 'var(--navy)' }}>
            Welcome back
          </h1>
          <p style={{ fontSize: 14, color: 'var(--gray-md)', marginBottom: '2rem' }}>
            Sign in to your Medblocks account
          </p>

          {error && (
            <div style={{ background: 'var(--red-lt)', color: 'var(--red)', padding: '10px 14px', borderRadius: 8, fontSize: 13, marginBottom: '1rem', border: '1px solid rgba(198,40,40,0.2)' }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <label style={{ fontSize: 12, fontWeight: 500, color: 'var(--gray-dk)', display: 'block', marginBottom: 6, letterSpacing: '0.02em' }}>
              WORK EMAIL
            </label>
            <input
              type="email" required
              value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              placeholder="name@medblocks.com"
              style={{ marginBottom: 16 }}
            />
            <label style={{ fontSize: 12, fontWeight: 500, color: 'var(--gray-dk)', display: 'block', marginBottom: 6, letterSpacing: '0.02em' }}>
              PASSWORD
            </label>
            <input
              type="password" required
              value={form.password}
              onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
              placeholder="••••••••"
              style={{ marginBottom: 24 }}
            />
            <button type="submit" className="btn-primary" disabled={loading} style={{ width: '100%', justifyContent: 'center', height: 44 }}>
              {loading ? <><span className="spinner" style={{ width: 16, height: 16, borderWidth: 1.5 }} /> Signing in...</> : 'Sign in'}
            </button>
          </form>

          <p style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: 13, color: 'var(--gray-md)' }}>
            No account?{' '}
            <Link to="/register" style={{ color: 'var(--teal)', fontWeight: 500 }}>Register here</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
