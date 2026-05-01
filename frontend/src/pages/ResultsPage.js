import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';

const ResultsPage = () => {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('overview');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    axios.get(`/api/sessions/${sessionId}`)
      .then(r => { setSession(r.data); setSubmitted(r.data.submittedToHR); })
      .catch(() => navigate('/history'))
      .finally(() => setLoading(false));
  }, [sessionId]);

  const submitToHR = async () => {
    setSubmitting(true);
    try {
      await axios.patch(`/api/sessions/${sessionId}/submit`);
      setSubmitted(true);
    } catch { alert('Failed to submit.'); }
    finally { setSubmitting(false); }
  };

  const downloadSnapshot = () => {
    if (!session?.snapshotUrl) return;
    const a = document.createElement('a');
    a.href = session.snapshotUrl;
    a.download = `MB_Session_${sessionId}.png`;
    a.click();
  };

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}><div className="spinner" /></div>;
  if (!session) return null;

  const color = session.overallStatus === 'good' ? 'var(--green)' : session.overallStatus === 'fair' ? 'var(--amber)' : 'var(--red)';
  const tabs = [{ id: 'overview', label: 'Overview' }, { id: 'details', label: 'Details' }, { id: 'proof', label: 'Proof' }];

  return (
    <div className="animate-fade" style={{ maxWidth: 680, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '1.5rem' }}>
        <button onClick={() => navigate('/history')} style={{ background: 'transparent', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 12px', fontSize: 12, color: 'var(--gray-dk)', cursor: 'pointer' }}>← Back</button>
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 700 }}>Session Report</h1>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--gray-md)' }}>{session.sessionId}</div>
        </div>
        {submitted && <span className="badge badge-navy" style={{ marginLeft: 'auto' }}>Submitted to HR</span>}
      </div>

      {/* Score hero */}
      <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div style={{ fontSize: 48, fontFamily: 'var(--font-display)', fontWeight: 800, color, lineHeight: 1 }}>{session.overallScore}</div>
          <div style={{ fontSize: 14, color: 'var(--gray-md)', marginTop: 4 }}>out of 100</div>
          <span className={`badge badge-${session.overallStatus}`} style={{ marginTop: 8, display: 'inline-block' }}>{session.overallStatus} setup</span>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 12, color: 'var(--gray-md)' }}>Checked on</div>
          <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--navy)' }}>{new Date(session.createdAt).toLocaleString('en-GB')}</div>
          <div style={{ fontSize: 12, color: 'var(--gray-md)', marginTop: 4 }}>Employee: {session.user?.name || 'Unknown'}</div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 6, marginBottom: '1rem' }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{
            padding: '7px 16px', borderRadius: 999, fontSize: 12, fontWeight: 500, cursor: 'pointer', border: 'none', transition: '0.15s',
            background: tab === t.id ? 'var(--navy)' : 'var(--gray-lt)',
            color: tab === t.id ? 'var(--white)' : 'var(--gray-dk)',
          }}>{t.label}</button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="card animate-fade">
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 15, fontWeight: 700, marginBottom: '1rem' }}>Check scores</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {session.checks.map(c => (
              <div key={c.name}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--navy)' }}>{c.name}</span>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span style={{ fontSize: 13, color: 'var(--gray-md)' }}>{c.value}</span>
                    <span className={`badge badge-${c.status}`}>{c.score}/100</span>
                  </div>
                </div>
                <div style={{ height: 8, background: 'var(--gray-lt)', borderRadius: 4, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${c.score}%`, background: c.status === 'good' ? 'var(--green)' : c.status === 'fair' ? 'var(--amber)' : 'var(--red)', borderRadius: 4 }} />
                </div>
              </div>
            ))}
          </div>

          {session.recommendations?.length > 0 && (
            <div style={{ marginTop: '1.5rem', borderTop: '1px solid var(--border)', paddingTop: '1.5rem' }}>
              <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 700, marginBottom: 10 }}>Recommendations</h3>
              {session.recommendations.map((r, i) => (
                <div key={i} style={{ display: 'flex', gap: 10, marginBottom: 8, fontSize: 13, color: 'var(--gray-dk)', lineHeight: 1.5 }}>
                  <span style={{ color: 'var(--teal)', flexShrink: 0, marginTop: 2 }}>→</span>
                  {r}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'details' && (
        <div className="card animate-fade">
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 15, fontWeight: 700, marginBottom: '1rem' }}>Session metadata</h3>
          {[
            ['Session ID', session.sessionId],
            ['Date & Time', new Date(session.createdAt).toLocaleString('en-GB')],
            ['Employee', session.user?.name],
            ['Employee ID', session.user?.employeeId || '—'],
            ['Department', session.user?.department || '—'],
            ['Platform', session.deviceInfo?.platform || '—'],
            ['Resolution', session.deviceInfo?.screenResolution || '—'],
            ['Submitted to HR', session.submittedToHR ? 'Yes — ' + new Date(session.submittedAt).toLocaleString('en-GB') : 'Not yet submitted'],
          ].map(([label, val]) => (
            <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
              <span style={{ color: 'var(--gray-md)' }}>{label}</span>
              <span style={{ color: 'var(--navy)', fontWeight: 500, textAlign: 'right', maxWidth: '60%' }}>{val}</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'proof' && (
        <div className="animate-fade">
          <div className="card" style={{ marginBottom: '1rem' }}>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 15, fontWeight: 700, marginBottom: '1rem' }}>Session snapshot</h3>
            {session.snapshotUrl ? (
              <img src={session.snapshotUrl} alt="Session snapshot" style={{ width: '100%', borderRadius: 8, border: '1px solid var(--border)' }} />
            ) : (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--gray-md)', fontSize: 13, background: 'var(--surface)', borderRadius: 8 }}>
                No snapshot available — camera access was not granted during this session
              </div>
            )}
            <div style={{ display: 'flex', gap: 10, marginTop: '1rem' }}>
              {session.snapshotUrl && (
                <button className="btn-secondary" onClick={downloadSnapshot} style={{ flex: 1, justifyContent: 'center', fontSize: 13 }}>
                  Download snapshot
                </button>
              )}
              <button className="btn-primary" onClick={submitToHR} disabled={submitting || submitted} style={{ flex: 1, justifyContent: 'center', fontSize: 13 }}>
                {submitting ? 'Submitting...' : submitted ? '✓ Submitted to HR' : 'Submit to HR'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div style={{ marginTop: '1rem' }}>
        <button className="btn-secondary" style={{ width: '100%', justifyContent: 'center' }} onClick={() => navigate('/check')}>
          Run another check
        </button>
      </div>
    </div>
  );
};

export default ResultsPage;
