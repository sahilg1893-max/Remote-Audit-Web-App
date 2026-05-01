import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useDeviceChecker } from '../hooks/useDeviceChecker';

const steps = ['Measuring internet speed', 'Testing microphone', 'Checking camera', 'Analysing lighting', 'Generating report'];

const CheckerPage = () => {
  const navigate = useNavigate();
  const { status, currentStep, progress, results, snapshot, runChecks, reset } = useDeviceChecker();

  const saveAndNavigate = async () => {
    if (!results) return;
    try {
      const res = await axios.post('/api/sessions', {
        checks: results.checks,
        overallScore: results.overall,
        overallStatus: results.overallStatus,
        recommendations: results.recommendations,
        deviceInfo: results.deviceInfo,
        snapshotBase64: results.snapshotBase64,
      });
      navigate(`/results/${res.data.sessionId}`);
    } catch {
      alert('Failed to save session. Please try again.');
    }
  };

  return (
    <div className="animate-fade" style={{ maxWidth: 600, margin: '0 auto' }}>
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 700, marginBottom: 6 }}>Device Check</h1>
      <p style={{ fontSize: 14, color: 'var(--gray-md)', marginBottom: '2rem' }}>
        We will test your internet speed, microphone, camera, and lighting quality.
      </p>

      {status === 'idle' && (
        <div className="card" style={{ textAlign: 'center', padding: '3rem 2rem' }}>
          <div style={{ fontSize: 48, marginBottom: '1rem' }}>⊕</div>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 700, marginBottom: 8 }}>Ready to check your setup?</h2>
          <p style={{ fontSize: 13, color: 'var(--gray-md)', marginBottom: '2rem', lineHeight: 1.6 }}>
            Your browser will ask for microphone and camera access — please allow both to complete the full assessment.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginBottom: '2rem', textAlign: 'left' }}>
            {['Internet speed', 'Microphone quality', 'Camera check', 'Lighting score'].map(item => (
              <div key={item} style={{ background: 'var(--off-white)', borderRadius: 8, padding: '10px 14px', fontSize: 13, color: 'var(--navy)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--teal)', flexShrink: 0 }} />
                {item}
              </div>
            ))}
          </div>
          <button className="btn-primary" onClick={runChecks} style={{ width: '100%', justifyContent: 'center', height: 48, fontSize: 15 }}>
            Start assessment
          </button>
        </div>
      )}

      {status === 'running' && (
        <div className="card">
          <div style={{ marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: 13, color: 'var(--navy)', fontWeight: 500 }}>{currentStep}</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--teal)', fontWeight: 500 }}>{progress}%</span>
            </div>
            <div style={{ height: 6, background: 'var(--gray-lt)', borderRadius: 3, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${progress}%`, background: 'var(--teal)', borderRadius: 3, transition: 'width 0.5s ease' }} />
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {steps.map((step, i) => {
              const done = progress > (i + 1) * 18;
              const active = currentStep.toLowerCase().includes(step.split(' ')[1]?.toLowerCase() || '');
              return (
                <div key={step} style={{ display: 'flex', alignItems: 'center', gap: 12, opacity: done || active ? 1 : 0.4 }}>
                  <div style={{ width: 22, height: 22, borderRadius: '50%', background: done ? 'var(--teal)' : active ? 'var(--navy)' : 'var(--gray-lt)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: '0.3s' }}>
                    {done ? <span style={{ color: 'white', fontSize: 10 }}>✓</span> : active ? <span className="spinner" style={{ width: 10, height: 10, borderWidth: 1.5 }} /> : null}
                  </div>
                  <span style={{ fontSize: 13, color: done ? 'var(--teal)' : 'var(--navy)', fontWeight: done || active ? 500 : 400 }}>{step}</span>
                </div>
              );
            })}
          </div>
          {snapshot && (
            <div style={{ marginTop: '1.5rem', borderTop: '1px solid var(--border)', paddingTop: '1.5rem' }}>
              <div style={{ fontSize: 12, color: 'var(--gray-md)', marginBottom: 8 }}>Live snapshot captured</div>
              <img src={snapshot} alt="snapshot" style={{ width: '100%', borderRadius: 8, border: '1px solid var(--border)' }} />
            </div>
          )}
        </div>
      )}

      {status === 'done' && results && (
        <div className="card animate-fade">
          <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
            <div style={{ fontSize: 48, marginBottom: 8 }}>✓</div>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 700, marginBottom: 4 }}>Assessment complete</h2>
            <div style={{ fontSize: 36, fontFamily: 'var(--font-display)', fontWeight: 800, color: results.overallStatus === 'good' ? 'var(--green)' : results.overallStatus === 'fair' ? 'var(--amber)' : 'var(--red)' }}>
              {results.overall}/100
            </div>
            <span className={`badge badge-${results.overallStatus}`} style={{ fontSize: 13, padding: '4px 14px' }}>{results.overallStatus}</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: '1.5rem' }}>
            {results.checks.map(c => (
              <div key={c.name} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--navy)', width: 130, flexShrink: 0 }}>{c.name}</span>
                <div style={{ flex: 1, height: 6, background: 'var(--gray-lt)', borderRadius: 3, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${c.score}%`, background: c.status === 'good' ? 'var(--green)' : c.status === 'fair' ? 'var(--amber)' : 'var(--red)', borderRadius: 3, animation: 'barFill 0.8s ease' }} />
                </div>
                <span className={`badge badge-${c.status}`}>{c.value}</span>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn-secondary" onClick={reset} style={{ flex: 1, justifyContent: 'center' }}>Run again</button>
            <button className="btn-primary" onClick={saveAndNavigate} style={{ flex: 1, justifyContent: 'center' }}>Save & view report →</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CheckerPage;
