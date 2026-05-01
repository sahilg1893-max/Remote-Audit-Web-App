import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

export const HistoryPage = () => {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    axios.get('/api/sessions/my').then(r => setSessions(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  return (
    <div className="animate-fade">
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700, marginBottom: '0.5rem' }}>My Session History</h1>
      <p style={{ fontSize: 14, color: 'var(--gray-md)', marginBottom: '1.5rem' }}>All your previous device check sessions</p>

      <div className="card">
        {loading ? <div className="spinner" /> : sessions.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--gray-md)' }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>◷</div>
            <div>No sessions yet. <button onClick={() => navigate('/check')} style={{ background: 'none', border: 'none', color: 'var(--teal)', cursor: 'pointer', fontWeight: 500, fontSize: 14 }}>Run your first check</button></div>
          </div>
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 100px 80px 80px 80px', gap: 12, padding: '8px 0', borderBottom: '2px solid var(--border)', fontSize: 11, fontWeight: 600, color: 'var(--gray-md)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              <span>Session ID</span><span style={{ textAlign: 'center' }}>Date</span><span style={{ textAlign: 'center' }}>Score</span><span style={{ textAlign: 'center' }}>Status</span><span style={{ textAlign: 'center' }}>HR</span>
            </div>
            {sessions.map(s => (
              <div key={s._id} onClick={() => navigate(`/results/${s.sessionId}`)} style={{ display: 'grid', gridTemplateColumns: '1fr 100px 80px 80px 80px', gap: 12, padding: '12px 0', borderBottom: '1px solid var(--border)', cursor: 'pointer', alignItems: 'center' }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--navy)' }}>{s.sessionId}</span>
                <span style={{ fontSize: 11, color: 'var(--gray-md)', textAlign: 'center' }}>{new Date(s.createdAt).toLocaleDateString('en-GB')}</span>
                <span style={{ fontSize: 16, fontWeight: 700, fontFamily: 'var(--font-display)', textAlign: 'center', color: s.overallStatus === 'good' ? 'var(--green)' : s.overallStatus === 'fair' ? 'var(--amber)' : 'var(--red)' }}>{s.overallScore}</span>
                <span className={`badge badge-${s.overallStatus}`} style={{ textAlign: 'center', display: 'block' }}>{s.overallStatus}</span>
                <span style={{ textAlign: 'center', fontSize: 14 }}>{s.submittedToHR ? '✓' : '—'}</span>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
};

export const HRDashboardPage = () => {
  const [stats, setStats] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([
      axios.get('/api/users/stats/overview'),
      axios.get('/api/sessions?limit=50'),
    ]).then(([statsRes, sessionsRes]) => {
      setStats(statsRes.data);
      setSessions(sessionsRes.data.sessions);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}><div className="spinner" /></div>;

  return (
    <div className="animate-fade">
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700, marginBottom: '0.5rem' }}>HR Portal</h1>
      <p style={{ fontSize: 14, color: 'var(--gray-md)', marginBottom: '1.5rem' }}>Employee device setup overview & submitted sessions</p>

      {stats && (
        <div className="grid-4" style={{ marginBottom: '1.5rem' }}>
          {[
            { label: 'Total Employees', value: stats.totalUsers, color: 'var(--navy)' },
            { label: 'Sessions Run', value: stats.totalSessions, color: 'var(--teal)' },
            { label: 'Submitted', value: stats.submittedSessions, color: 'var(--gold)' },
            { label: 'Average Score', value: stats.avgScore + '/100', color: stats.avgScore >= 75 ? 'var(--green)' : stats.avgScore >= 55 ? 'var(--amber)' : 'var(--red)' },
          ].map(s => (
            <div key={s.label} className="card" style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 28, fontFamily: 'var(--font-display)', fontWeight: 700, color: s.color }}>{s.value}</div>
              <div style={{ fontSize: 13, color: 'var(--gray-md)', marginTop: 4 }}>{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {stats && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 15, fontWeight: 700, marginBottom: '1rem' }}>Status breakdown</h3>
          <div className="grid-3">
            {[['Good', stats.goodSessions, 'var(--green)', 'badge-good'], ['Fair', stats.fairSessions, 'var(--amber)', 'badge-fair'], ['Poor', stats.poorSessions, 'var(--red)', 'badge-poor']].map(([label, val, color, cls]) => (
              <div key={label} style={{ textAlign: 'center', padding: '1rem', background: 'var(--surface)', borderRadius: 8 }}>
                <div style={{ fontSize: 28, fontWeight: 700, fontFamily: 'var(--font-display)', color }}>{val}</div>
                <span className={`badge ${cls}`} style={{ marginTop: 4, display: 'inline-block' }}>{label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 15, fontWeight: 700, marginBottom: '1rem' }}>All sessions</h3>
        {sessions.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--gray-md)' }}>No sessions recorded yet</div>
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.5fr 100px 80px 80px 70px', gap: 10, padding: '6px 0', borderBottom: '2px solid var(--border)', fontSize: 10, fontWeight: 600, color: 'var(--gray-md)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              <span>Session</span><span>Employee</span><span>Date</span><span style={{ textAlign: 'center' }}>Score</span><span style={{ textAlign: 'center' }}>Status</span><span style={{ textAlign: 'center' }}>HR</span>
            </div>
            {sessions.map(s => (
              <div key={s._id} onClick={() => navigate(`/results/${s.sessionId}`)} style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.5fr 100px 80px 80px 70px', gap: 10, padding: '11px 0', borderBottom: '1px solid var(--border)', cursor: 'pointer', alignItems: 'center', fontSize: 12 }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--navy)' }}>{s.sessionId}</span>
                <div>
                  <div style={{ fontWeight: 500, color: 'var(--navy)' }}>{s.user?.name || '—'}</div>
                  <div style={{ fontSize: 10, color: 'var(--gray-md)' }}>{s.user?.department || ''}</div>
                </div>
                <span style={{ fontSize: 11, color: 'var(--gray-md)' }}>{new Date(s.createdAt).toLocaleDateString('en-GB')}</span>
                <span style={{ fontSize: 16, fontWeight: 700, fontFamily: 'var(--font-display)', textAlign: 'center', color: s.overallStatus === 'good' ? 'var(--green)' : s.overallStatus === 'fair' ? 'var(--amber)' : 'var(--red)' }}>{s.overallScore}</span>
                <span className={`badge badge-${s.overallStatus}`} style={{ textAlign: 'center', display: 'block' }}>{s.overallStatus}</span>
                <span style={{ textAlign: 'center', fontSize: 14 }}>{s.submittedToHR ? '✓' : '—'}</span>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
};

export default HistoryPage;
