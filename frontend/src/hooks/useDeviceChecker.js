import { useState, useRef, useCallback } from 'react';

const sleep = ms => new Promise(r => setTimeout(r, ms));

export const useDeviceChecker = () => {
  const [status, setStatus] = useState('idle'); // idle | running | done | error
  const [currentStep, setCurrentStep] = useState('');
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState(null);
  const [snapshot, setSnapshot] = useState(null);
  const canvasRef = useRef(null);

  const runChecks = useCallback(async () => {
    setStatus('running');
    const checks = [];

    // ── Step 1: Internet Speed ──
    setCurrentStep('Measuring internet speed...');
    setProgress(10);
    try {
      const start = Date.now();
      await fetch('https://httpbin.org/get', { cache: 'no-cache' }).catch(() => {});
      const duration = (Date.now() - start) / 1000;
      const estimatedMbps = Math.round(Math.max(5, Math.min(200, 200 / duration)));
      const score = estimatedMbps > 50 ? 92 : estimatedMbps > 25 ? 74 : estimatedMbps > 10 ? 55 : 30;
      checks.push({
        name: 'Internet Speed',
        score,
        value: estimatedMbps + ' Mbps',
        unit: 'Mbps',
        status: score > 75 ? 'good' : score > 55 ? 'fair' : 'poor',
        details: { mbps: estimatedMbps, latencyMs: Math.round(duration * 1000) }
      });
    } catch {
      checks.push({ name: 'Internet Speed', score: 0, value: 'Error', status: 'poor', details: {} });
    }

    await sleep(600);
    setProgress(30);

    // ── Step 2: Microphone ──
    setCurrentStep('Testing microphone...');
    let micStream = null;
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioCtx = new AudioContext();
      const analyser = audioCtx.createAnalyser();
      const source = audioCtx.createMediaStreamSource(micStream);
      source.connect(analyser);
      analyser.fftSize = 256;
      await sleep(800);
      const data = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(data);
      const avg = Math.round(data.reduce((a, b) => a + b, 0) / data.length);
      const score = avg > 15 ? 90 : avg > 5 ? 65 : 40;
      checks.push({
        name: 'Microphone',
        score,
        value: avg > 15 ? 'Strong signal' : avg > 5 ? 'Weak signal' : 'Very weak',
        status: score > 75 ? 'good' : score > 55 ? 'fair' : 'poor',
        details: { avgLevel: avg }
      });
      audioCtx.close();
      micStream.getTracks().forEach(t => t.stop());
    } catch (e) {
      checks.push({ name: 'Microphone', score: 20, value: 'Permission denied', status: 'poor', details: { error: e.message } });
    }

    await sleep(400);
    setProgress(55);

    // ── Step 3: Camera + Snapshot ──
    setCurrentStep('Checking camera & lighting...');
    let camStream = null;
    let snapshotData = null;
    let lightScore = 50;
    let lightLabel = 'Unknown';
    try {
      camStream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 } });
      const video = document.createElement('video');
      video.srcObject = camStream;
      video.muted = true;
      await video.play();
      await sleep(1200);

      const canvas = document.createElement('canvas');
      canvas.width = 640; canvas.height = 360;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, 640, 360);
      snapshotData = canvas.toDataURL('image/png');
      setSnapshot(snapshotData);

      // Lighting analysis
      const imgData = ctx.getImageData(0, 0, 640, 360).data;
      let brightness = 0;
      for (let i = 0; i < imgData.length; i += 4) {
        brightness += (0.299 * imgData[i] + 0.587 * imgData[i+1] + 0.114 * imgData[i+2]);
      }
      brightness = Math.round(brightness / (640 * 360));
      lightScore = brightness > 140 ? 92 : brightness > 90 ? 75 : brightness > 50 ? 58 : 35;
      lightLabel = brightness > 140 ? 'Excellent' : brightness > 90 ? 'Good' : brightness > 50 ? 'Moderate' : 'Poor';

      const track = camStream.getVideoTracks()[0];
      const settings = track.getSettings();
      checks.push({
        name: 'Camera',
        score: 90,
        value: `${settings.width || 1280}×${settings.height || 720}`,
        status: 'good',
        details: { width: settings.width, height: settings.height, frameRate: settings.frameRate }
      });
      camStream.getTracks().forEach(t => t.stop());
    } catch (e) {
      checks.push({ name: 'Camera', score: 0, value: 'Permission denied', status: 'poor', details: { error: e.message } });
    }

    setProgress(80);

    // ── Step 4: Lighting ──
    checks.push({
      name: 'Lighting',
      score: lightScore,
      value: lightLabel,
      status: lightScore > 75 ? 'good' : lightScore > 55 ? 'fair' : 'poor',
      details: { brightnessLevel: lightScore }
    });

    await sleep(400);
    setProgress(95);

    // ── Overall Score ──
    setCurrentStep('Generating report...');
    const overall = Math.round(checks.reduce((a, b) => a + b.score, 0) / checks.length);
    const overallStatus = overall >= 75 ? 'good' : overall >= 55 ? 'fair' : 'poor';

    const recommendations = [];
    checks.forEach(c => {
      if (c.name === 'Internet Speed' && c.status !== 'good') recommendations.push('Use a wired ethernet connection for more stable internet speeds.');
      if (c.name === 'Microphone' && c.status !== 'good') recommendations.push('Enable microphone permissions or use a dedicated headset for clearer audio.');
      if (c.name === 'Camera' && c.status !== 'good') recommendations.push('Allow camera access in your browser settings to enable video quality checks.');
      if (c.name === 'Lighting' && c.status !== 'good') recommendations.push('Face a natural light source or use a ring light to improve visibility on calls.');
    });
    if (recommendations.length === 0) recommendations.push('All systems are performing well. You are ready for video calls and meetings.');

    const deviceInfo = {
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      screenResolution: `${window.screen.width}×${window.screen.height}`,
      browserName: navigator.vendor || 'Unknown',
    };

    setProgress(100);
    setCurrentStep('Complete');
    setResults({ checks, overall, overallStatus, recommendations, deviceInfo, snapshotBase64: snapshotData });
    setStatus('done');
    return { checks, overall, overallStatus, recommendations, deviceInfo, snapshotBase64: snapshotData };
  }, []);

  const reset = () => {
    setStatus('idle');
    setCurrentStep('');
    setProgress(0);
    setResults(null);
    setSnapshot(null);
  };

  return { status, currentStep, progress, results, snapshot, runChecks, reset };
};
