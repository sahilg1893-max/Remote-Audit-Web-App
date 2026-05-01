import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../hooks/useAuth';

const StatCard = ({ label, value, sub, color = 'var(--teal)' }) => (
  <div className="card" style={{ textAlign: 'center' }}>
    <div style={{ fontSize: 28, fontFamily: 'var(--font-display)', fontWeight: 700, color }}>{value}</div>
    <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--navy)', marginTop: 4 }}>{label}</div>
    {sub && <div style={{ fontSize: 11, color: 'var(--gray-md)', marginTop: 2 }}>{sub}</div>}
  </div>
);

const DashboardPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios.get('/api/sessions/my').then(r => setSessions(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const lastSession = sessions[0];
  const avgScore = sessions.length ? Math.round(sessions.reduce((a, s) => a + s.overallScore, 0) / sessions.length) : null;

  const initials = user?.name?.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || 'U';

  return (
    <div className="animate-fade">
      {/* Header */}
      <div style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 8 }}>
          <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--navy)', color: 'var(--white)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 16 }}>{initials}</div>
          <div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 700, color: 'var(--navy)' }}>
              Good day, {user?.name?.split(' ')[0]}
            </h1>
            <div style={{ fontSize: 13, color: 'var(--gray-md)' }}>{user?.email} · {user?.department || 'Medblocks Inc'}</div>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid-4" style={{ marginBottom: '2rem' }}>
        <StatCard label="Sessions Run" value={sessions.length} sub="Total checks" />
        <StatCard label="Average Score" value={avgScore ? avgScore + '/100' : '—'} sub="Across all sessions" color="var(--navy)" />
        <StatCard label="Last Score" value={lastSession ? lastSession.overallScore + '/100' : '—'} sub={lastSession ? new Date(lastSession.createdAt).toLocaleDateString('en-GB') : 'No sessions yet'} color={lastSession?.overallStatus === 'good' ? 'var(--green)' : lastSession?.overallStatus === 'fair' ? 'var(--amber)' : 'var(--red)'} />
        <StatCard label="Submitted to HR" value={sessions.filter(s => s.submittedToHR).length} sub="Of total sessions" color="var(--teal)" />
      </div>

      {/* Run check CTA */}
      <div className="card" style={{ background: 'var(--navy)', color: 'var(--white)', marginBottom: '2rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 700, marginBottom: 6 }}>Ready to run your device check?</h2>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.65)' }}>Test your internet, mic, camera, and lighting in under 60 seconds.</p>
        </div>
        <button className="btn-teal" onClick={() => navigate('/check')} style={{ whiteSpace: 'nowrap' }}>
          Start check →
        </button>
      </div>

      {/* Recent sessions */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 700 }}>Recent sessions</h3>
          <button className="btn-secondary" style={{ padding: '6px 14px', fontSize: 12 }} onClick={() => navigate('/history')}>View all</button>
        </div>
        {loading ? <div className="spinner" /> : sessions.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--gray-md)', fontSize: 14 }}>No sessions yet — run your first check</div>
        ) : (
          <div>
            {sessions.slice(0, 5).map(s => (
              <div key={s._id} onClick={() => navigate(`/results/${s.sessionId}`)} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '12px 0', borderBottom: '1px solid var(--border)', cursor: 'pointer',
              }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--navy)', fontFamily: 'var(--font-mono)' }}>{s.sessionId}</div>
                  <div style={{ fontSize: 11, color: 'var(--gray-md)', marginTop: 2 }}>{new Date(s.createdAt).toLocaleString('en-GB')}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 18, fontFamily: 'var(--font-display)', fontWeight: 700, color: s.overallStatus === 'good' ? 'var(--green)' : s.overallStatus === 'fair' ? 'var(--amber)' : 'var(--red)' }}>{s.overallScore}</span>
                  <span className={`badge badge-${s.overallStatus}`}>{s.overallStatus}</span>
                  {s.submittedToHR && <span className="badge badge-navy">Submitted</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default DashboardPage;
