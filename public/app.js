const state = {
  user: null,
  latestResult: null,
  adminSubmissions: [],
  adminPollTimer: null,
  lastAdminSyncAt: null,
  authConfig: {
    ssoEnabled: false,
    ssoProviderName: "Medblocks SSO",
    employeeRegistrationEnabled: true,
    employeePasswordLoginEnabled: true,
  },
};

const authView = document.querySelector("#auth-view");
const employeeView = document.querySelector("#employee-view");
const adminView = document.querySelector("#admin-view");
const loginForm = document.querySelector("#login-form");
const registerForm = document.querySelector("#register-form");
const showLoginButton = document.querySelector("#show-login");
const showRegisterButton = document.querySelector("#show-register");
const ssoPanel = document.querySelector("#sso-panel");
const ssoTitle = document.querySelector("#sso-title");
const ssoLoginButton = document.querySelector("#sso-login-button");
const authError = document.querySelector("#auth-error");
const statusLog = document.querySelector("#status-log");
const scoreOutput = document.querySelector("#score-output");
const submitButton = document.querySelector("#submit-check");
const notesField = document.querySelector("#session-notes");
const employeeSubmissions = document.querySelector("#employee-submissions");
const adminSubmissions = document.querySelector("#admin-submissions");
const adminSummary = document.querySelector("#admin-summary");
const adminHealthMix = document.querySelector("#admin-health-mix");
const adminDepartmentBoard = document.querySelector("#admin-department-board");
const adminRiskBoard = document.querySelector("#admin-risk-board");
const adminActivityFeed = document.querySelector("#admin-activity-feed");
const adminLiveSync = document.querySelector("#admin-live-sync");
const adminFilterSummary = document.querySelector("#admin-filter-summary");
const adminSearch = document.querySelector("#admin-search");
const adminDepartmentFilter = document.querySelector("#admin-department-filter");
const adminStatusFilter = document.querySelector("#admin-status-filter");
const adminSortFilter = document.querySelector("#admin-sort-filter");
const liveStatusText = document.querySelector("#live-status-text");
const cameraPreview = document.querySelector("#camera-preview");
const screenPreview = document.querySelector("#screen-preview");

let cameraStream;
let screenStream;
let recorder;
let recordedChunks = [];

function setAuthMode(mode) {
  const showLogin = mode === "login";
  loginForm.classList.toggle("hidden", !showLogin);
  registerForm.classList.toggle("hidden", showLogin);
  showLoginButton.classList.toggle("is-active", showLogin);
  showRegisterButton.classList.toggle("is-active", !showLogin);
  authError.textContent = "";
}

function applyAuthConfig() {
  const config = state.authConfig;
  ssoPanel.classList.toggle("hidden", !config.ssoEnabled);
  ssoTitle.textContent = `Continue with ${config.ssoProviderName}`;
  ssoLoginButton.textContent = `Continue with ${config.ssoProviderName}`;

  showRegisterButton.classList.toggle("hidden", !config.employeeRegistrationEnabled);
  registerForm.classList.toggle("hidden", !config.employeeRegistrationEnabled || !showRegisterButton.classList.contains("is-active"));

  if (!config.employeeRegistrationEnabled && !config.employeePasswordLoginEnabled) {
    showLoginButton.textContent = "Admin login";
  } else {
    showLoginButton.textContent = "Sign in";
  }
}

function logStatus(message) {
  const item = document.createElement("div");
  item.className = "status-item";
  item.textContent = `${new Date().toLocaleTimeString()}: ${message}`;
  statusLog.prepend(item);
}

function statusFromScore(score) {
  if (score >= 80) return "ready";
  if (score >= 60) return "watch";
  return "critical";
}

function statusLabel(score) {
  const status = statusFromScore(score);
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function relativeTime(dateLike) {
  const diffMs = Date.now() - new Date(dateLike).getTime();
  const minutes = Math.max(0, Math.round(diffMs / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderMetrics(target, metrics) {
  const cards = [
    ["Internet", `${metrics.speedMbps} Mbps`, "Measured download throughput"],
    ["Audio", `${metrics.audioScore}/100`, "Microphone stability and level"],
    ["Video", `${metrics.videoScore}/100`, "Resolution and frame performance"],
    ["Lighting", `${metrics.lightScore}/100`, "Brightness quality estimate"],
    ["Total", `${metrics.totalScore}/100`, "Overall readiness score"],
  ];

  target.innerHTML = cards.map(([label, value, description]) => `
    <article class="metric-card">
      <span class="metric-label">${label}</span>
      <strong>${value}</strong>
      <p>${description}</p>
    </article>
  `).join("");
}

function clearAdminPolling() {
  if (state.adminPollTimer) {
    clearInterval(state.adminPollTimer);
    state.adminPollTimer = null;
  }
}

function startAdminPolling() {
  clearAdminPolling();
  state.adminPollTimer = setInterval(() => {
    if (state.user?.role === "admin") {
      loadAdminSubmissions({ silent: true }).catch(() => {
        liveStatusText.textContent = "Sync delayed";
      });
    }
  }, 15000);
}

function setView() {
  authView.classList.toggle("hidden", Boolean(state.user));
  employeeView.classList.toggle("hidden", state.user?.role !== "employee");
  adminView.classList.toggle("hidden", state.user?.role !== "admin");

  if (state.user?.role === "admin") {
    startAdminPolling();
  } else {
    clearAdminPolling();
    setAuthMode("login");
  }
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Request failed");
  }
  return data;
}

async function refreshUser() {
  try {
    state.authConfig = await api("/api/config");
  } catch (error) {
    state.authConfig = {
      ssoEnabled: false,
      ssoProviderName: "Medblocks SSO",
      employeeRegistrationEnabled: true,
      employeePasswordLoginEnabled: true,
    };
  }
  applyAuthConfig();
  const { user } = await api("/api/me");
  state.user = user;
  setView();
  if (user?.role === "employee") {
    await loadEmployeeSubmissions();
  }
  if (user?.role === "admin") {
    await loadAdminSubmissions();
  }
}

function stopStreams() {
  [cameraStream, screenStream].forEach((stream) => {
    stream?.getTracks().forEach((track) => track.stop());
  });
  cameraStream = null;
  screenStream = null;
}

async function measureInternetSpeed() {
  const start = performance.now();
  const response = await fetch(`/api/speed-test?t=${Date.now()}`, { cache: "no-store" });
  const blob = await response.blob();
  const durationSeconds = (performance.now() - start) / 1000;
  const bits = blob.size * 8;
  return Number((bits / durationSeconds / 1000000).toFixed(2));
}

async function measureAudioScore(stream) {
  const audioContext = new AudioContext();
  const source = audioContext.createMediaStreamSource(stream);
  const analyser = audioContext.createAnalyser();
  analyser.fftSize = 2048;
  source.connect(analyser);

  const data = new Uint8Array(analyser.fftSize);
  let total = 0;
  for (let index = 0; index < 24; index += 1) {
    await new Promise((resolve) => setTimeout(resolve, 80));
    analyser.getByteTimeDomainData(data);
    const rms = Math.sqrt(
      data.reduce((sum, value) => {
        const normalized = (value - 128) / 128;
        return sum + normalized * normalized;
      }, 0) / data.length
    );
    total += rms;
  }

  await audioContext.close();
  const averageRms = total / 24;
  const micLevel = Math.min(100, Math.round(averageRms * 950));
  const audioScore = Math.max(25, Math.min(100, Math.round(averageRms * 1800)));
  return { audioScore, micLevel };
}

async function measureVideoAndLight(video, track) {
  await new Promise((resolve) => {
    if (video.readyState >= 2) {
      resolve();
      return;
    }
    video.onloadeddata = () => resolve();
  });

  const settings = track.getSettings();
  const width = settings.width || video.videoWidth || 640;
  const height = settings.height || video.videoHeight || 480;
  const frameRate = Math.round(settings.frameRate || 24);

  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = 90;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  let brightnessSum = 0;
  for (let index = 0; index < data.length; index += 4) {
    brightnessSum += (data[index] + data[index + 1] + data[index + 2]) / 3;
  }

  const averageBrightness = brightnessSum / (data.length / 4);
  const resolutionScore = width >= 1280 && height >= 720 ? 100 : width >= 960 ? 75 : 45;
  const fpsScore = frameRate >= 24 ? 100 : frameRate >= 15 ? 70 : 40;
  const lightScore = averageBrightness >= 150 ? 100 : averageBrightness >= 110 ? 75 : averageBrightness >= 85 ? 55 : 30;
  const videoScore = Math.round((resolutionScore * 0.65) + (fpsScore * 0.35));

  return {
    videoScore,
    lightScore,
    averageBrightness,
    cameraResolution: `${width}x${height}`,
    cameraFrameRate: `${frameRate} fps`,
  };
}

async function captureScreenPreview(stream) {
  const track = stream.getVideoTracks()[0];
  const screenVideo = document.createElement("video");
  screenVideo.srcObject = stream;
  screenVideo.muted = true;
  screenVideo.playsInline = true;
  await screenVideo.play();
  await new Promise((resolve) => setTimeout(resolve, 300));

  const settings = track.getSettings();
  const canvas = document.createElement("canvas");
  canvas.width = settings.width || 1280;
  canvas.height = settings.height || 720;
  canvas.getContext("2d").drawImage(screenVideo, 0, 0, canvas.width, canvas.height);
  const screenshotDataUrl = canvas.toDataURL("image/png");
  screenPreview.src = screenshotDataUrl;
  return screenshotDataUrl;
}

async function recordShortClip(stream) {
  recordedChunks = [];
  recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
  recorder.ondataavailable = (event) => {
    if (event.data.size) {
      recordedChunks.push(event.data);
    }
  };
  recorder.start();
  await new Promise((resolve) => setTimeout(resolve, 3500));
  recorder.stop();
  await new Promise((resolve) => {
    recorder.onstop = resolve;
  });
  const blob = new Blob(recordedChunks, { type: "video/webm" });
  return blobToDataUrl(blob);
}

function blobToDataUrl(blob) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  });
}

async function runDiagnostic() {
  submitButton.disabled = true;
  scoreOutput.innerHTML = "";
  statusLog.innerHTML = "";
  stopStreams();

  try {
    logStatus("Requesting camera and microphone access.");
    cameraStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    cameraPreview.srcObject = cameraStream;
    await cameraPreview.play();

    logStatus("Requesting screen capture for proof.");
    screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });

    logStatus("Measuring internet speed.");
    const speedMbps = await measureInternetSpeed();

    logStatus("Checking microphone signal levels.");
    const audioMetrics = await measureAudioScore(cameraStream);

    logStatus("Evaluating video sharpness and room lighting.");
    const videoTrack = cameraStream.getVideoTracks()[0];
    const videoMetrics = await measureVideoAndLight(cameraPreview, videoTrack);

    logStatus("Capturing screen snapshot.");
    const screenshotDataUrl = await captureScreenPreview(screenStream);

    logStatus("Recording a short proof clip.");
    const recordingDataUrl = await recordShortClip(screenStream);

    const metrics = {
      speedMbps,
      ...audioMetrics,
      ...videoMetrics,
    };

    metrics.totalScore = Math.round(
      ((metrics.speedMbps >= 20 ? 100 : metrics.speedMbps >= 8 ? 70 : 35) * 0.3) +
      (metrics.audioScore * 0.2) +
      (metrics.videoScore * 0.3) +
      (metrics.lightScore * 0.2)
    );

    state.latestResult = {
      metrics: {
        speedMbps: Number(metrics.speedMbps.toFixed(2)),
        audioScore: metrics.audioScore,
        videoScore: metrics.videoScore,
        lightScore: metrics.lightScore,
        totalScore: metrics.totalScore,
        cameraResolution: metrics.cameraResolution,
        cameraFrameRate: metrics.cameraFrameRate,
        averageBrightness: metrics.averageBrightness,
        micLevel: metrics.micLevel,
      },
      evidence: {
        screenshotDataUrl,
        recordingDataUrl,
      },
    };

    renderMetrics(scoreOutput, state.latestResult.metrics);
    submitButton.disabled = false;
    logStatus("Diagnostic complete. Review the score and submit when ready.");
  } catch (error) {
    logStatus(error.message);
  } finally {
    stopStreams();
  }
}

function formatSubmission(submission, isAdmin = false) {
  const status = statusFromScore(submission.totalScore);
  const screenshotAvailable = Boolean(submission.evidence?.screenshotAvailable ?? submission.evidence?.screenshotUrl);
  const recordingAvailable = Boolean(submission.evidence?.recordingAvailable ?? submission.evidence?.recordingUrl);
  const evidenceReady = screenshotAvailable && recordingAvailable;
  const evidencePartial = screenshotAvailable || recordingAvailable;
  const evidenceLinks = [
    submission.evidence.screenshotUrl
      ? `<a href="${submission.evidence.screenshotUrl}" target="_blank" rel="noreferrer">Open screenshot</a>`
      : "",
    submission.evidence.recordingUrl
      ? `<a href="${submission.evidence.recordingUrl}" target="_blank" rel="noreferrer">Open recording</a>`
      : "",
  ].filter(Boolean).join("");

  return `
    <article class="submission-card">
      <div class="submission-header">
        <div>
          <h3>${escapeHtml(isAdmin ? submission.employeeName : "Self-check submission")}</h3>
          <p class="muted">${new Date(submission.createdAt).toLocaleString()} · ${relativeTime(submission.createdAt)}</p>
        </div>
        <div class="submission-status-group">
          ${isAdmin ? `<span class="status-chip evidence-chip ${evidenceReady ? "ready" : evidencePartial ? "watch" : "critical"}">${evidenceReady ? "Evidence complete" : evidencePartial ? "Evidence partial" : "Evidence missing"}</span>` : ""}
          <span class="status-chip ${status}">${statusLabel(submission.totalScore)} · ${submission.totalScore}/100</span>
        </div>
      </div>
      <div class="submission-meta">
        <span class="pill">Internet ${submission.metrics.speedMbps} Mbps</span>
        <span class="pill">Audio ${submission.metrics.audioScore}</span>
        <span class="pill">Video ${submission.metrics.videoScore}</span>
        <span class="pill">Lighting ${submission.metrics.lightScore}</span>
        <span class="pill">Camera ${escapeHtml(submission.metrics.cameraResolution)}</span>
        <span class="pill">FPS ${escapeHtml(submission.metrics.cameraFrameRate)}</span>
        <span class="pill">Mic Level ${submission.metrics.micLevel}</span>
        ${isAdmin ? `<span class="pill evidence-pill ${screenshotAvailable ? "available" : "missing"}">Screenshot ${screenshotAvailable ? "available" : "missing"}</span>` : ""}
        ${isAdmin ? `<span class="pill evidence-pill ${recordingAvailable ? "available" : "missing"}">Recording ${recordingAvailable ? "available" : "missing"}</span>` : ""}
      </div>
      ${isAdmin ? `<p><strong>${escapeHtml(submission.employeeEmail)}</strong> · ${escapeHtml(submission.department || "Unknown department")}</p>` : ""}
      <p class="submission-notes">${escapeHtml(submission.notes || "No notes were provided for this session.")}</p>
      <div class="link-row">${evidenceLinks || `<span class="muted">No media evidence uploaded in this submission.</span>`}</div>
    </article>
  `;
}

function renderEmptyState(target, message) {
  target.innerHTML = `<div class="empty-state">${message}</div>`;
}

async function loadEmployeeSubmissions() {
  const { submissions } = await api("/api/submissions");
  employeeSubmissions.innerHTML = submissions.length
    ? submissions.map((submission) => formatSubmission(submission)).join("")
    : "";

  if (!submissions.length) {
    renderEmptyState(employeeSubmissions, "No submissions yet. Run your first diagnostic above.");
  }
}

function calculateAdminInsights(submissions) {
  const counts = { ready: 0, watch: 0, critical: 0 };
  const issueCounts = {
    lowInternet: 0,
    lowAudio: 0,
    lowVideo: 0,
    lowLighting: 0,
  };
  const departmentMap = new Map();

  for (const submission of submissions) {
    const status = statusFromScore(submission.totalScore);
    counts[status] += 1;

    if (Number(submission.metrics.speedMbps) < 10) issueCounts.lowInternet += 1;
    if (submission.metrics.audioScore < 65) issueCounts.lowAudio += 1;
    if (submission.metrics.videoScore < 70) issueCounts.lowVideo += 1;
    if (submission.metrics.lightScore < 70) issueCounts.lowLighting += 1;

    const department = submission.department || "Unknown";
    const record = departmentMap.get(department) || { name: department, totalScore: 0, count: 0 };
    record.totalScore += submission.totalScore;
    record.count += 1;
    departmentMap.set(department, record);
  }

  const avgScore = submissions.length
    ? Math.round(submissions.reduce((sum, item) => sum + item.totalScore, 0) / submissions.length)
    : 0;
  const avgSpeed = submissions.length
    ? (submissions.reduce((sum, item) => sum + Number(item.metrics.speedMbps || 0), 0) / submissions.length).toFixed(1)
    : "0.0";

  return {
    counts,
    avgScore,
    avgSpeed,
    readyRate: submissions.length ? Math.round((counts.ready / submissions.length) * 100) : 0,
    departmentScores: [...departmentMap.values()]
      .map((item) => ({ ...item, average: Math.round(item.totalScore / item.count) }))
      .sort((a, b) => b.average - a.average),
    issueCounts,
  };
}

function renderAdminSummary(submissions, insights) {
  const cards = [
    {
      label: "Total submissions",
      value: submissions.length,
      description: "All employee checks captured in the current review window.",
      status: "",
    },
    {
      label: "Average readiness",
      value: `${insights.avgScore}/100`,
      description: "Blended score across internet, audio, video, and lighting quality.",
      status: statusFromScore(insights.avgScore),
    },
    {
      label: "Ready sessions",
      value: `${insights.readyRate}%`,
      description: "Share of sessions likely to pass quality review without intervention.",
      status: "ready",
    },
    {
      label: "Average internet",
      value: `${insights.avgSpeed} Mbps`,
      description: "Useful proxy for video-call reliability across current submissions.",
      status: "",
    },
  ];

  adminSummary.innerHTML = cards.map((card) => `
    <article class="metric-card ${card.status ? `status-${card.status}` : ""}">
      <span class="metric-label">${card.label}</span>
      <strong>${card.value}</strong>
      <p>${card.description}</p>
    </article>
  `).join("");
}

function renderAdminHealthMix(submissions, insights) {
  const rows = [
    ["Ready", insights.counts.ready, "ready", "High-confidence setups suitable for live sessions."],
    ["Watch", insights.counts.watch, "watch", "Usable setups with one or more weak signals to monitor."],
    ["Critical", insights.counts.critical, "critical", "Submissions needing follow-up before the next session."],
  ];

  adminHealthMix.innerHTML = `
    <div class="progress-list">
      ${rows.map(([label, count, tone, description]) => {
        const width = submissions.length ? Math.max(8, Math.round((count / submissions.length) * 100)) : 0;
        return `
          <div class="progress-row">
            <div class="progress-row-top">
              <div>
                <span class="progress-label">${label}</span>
                <strong>${count} submissions</strong>
              </div>
              <span class="status-chip ${tone}">${submissions.length ? width : 0}%</span>
            </div>
            <div class="progress-track">
              <div class="progress-bar ${tone}" style="width:${width}%"></div>
            </div>
            <p class="muted">${description}</p>
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function renderDepartmentBoard(insights) {
  const departments = insights.departmentScores.slice(0, 5);
  if (!departments.length) {
    renderEmptyState(adminDepartmentBoard, "Department analytics will appear once submissions begin coming in.");
    return;
  }

  adminDepartmentBoard.innerHTML = `
    <div class="leaderboard-list">
      ${departments.map((department) => `
        <div class="leaderboard-row">
          <div class="leaderboard-row-top">
            <div>
              <span class="mini-label">${escapeHtml(department.name)}</span>
              <strong>${department.count} submissions</strong>
            </div>
            <span class="leaderboard-score">${department.average}/100</span>
          </div>
          <div class="progress-track">
            <div class="progress-bar ${statusFromScore(department.average)}" style="width:${department.average}%"></div>
          </div>
        </div>
      `).join("")}
    </div>
  `;
}

function renderRiskBoard(insights) {
  const risks = [
    ["Internet below 10 Mbps", insights.issueCounts.lowInternet, "Prioritize bandwidth support for these sessions."],
    ["Audio under 65", insights.issueCounts.lowAudio, "Likely mic level or noise clarity issues."],
    ["Video under 70", insights.issueCounts.lowVideo, "Camera resolution or frame rate is holding quality back."],
    ["Lighting under 70", insights.issueCounts.lowLighting, "Users may need better front lighting before going live."],
  ].sort((a, b) => b[1] - a[1]);

  adminRiskBoard.innerHTML = `
    <div class="risk-list">
      ${risks.map(([label, count, description]) => `
        <div class="risk-row">
          <div class="risk-row-top">
            <div>
              <span class="mini-label">${label}</span>
              <strong>${count} flagged sessions</strong>
            </div>
            <span class="risk-count">${count}</span>
          </div>
          <p class="muted">${description}</p>
        </div>
      `).join("")}
    </div>
  `;
}

function renderActivityFeed(submissions) {
  const recent = submissions.slice(0, 5);
  if (!recent.length) {
    renderEmptyState(adminActivityFeed, "The activity feed updates automatically when new employee checks arrive.");
    return;
  }

  adminActivityFeed.innerHTML = `
    <div class="activity-list">
      ${recent.map((submission) => `
        <div class="activity-row">
          <div class="activity-row-top">
            <div>
              <span class="mini-label">${escapeHtml(submission.employeeName)}</span>
              <strong>${escapeHtml(submission.department || "Unknown department")}</strong>
            </div>
            <span class="activity-time">${relativeTime(submission.createdAt)}</span>
          </div>
          <p class="muted">${escapeHtml(submission.employeeEmail)}</p>
          <span class="status-chip ${statusFromScore(submission.totalScore)}">${submission.totalScore}/100</span>
        </div>
      `).join("")}
    </div>
  `;
}

function populateDepartmentFilter(submissions) {
  const current = adminDepartmentFilter.value || "all";
  const departments = [...new Set(submissions.map((submission) => submission.department).filter(Boolean))].sort();
  adminDepartmentFilter.innerHTML = [
    `<option value="all">All departments</option>`,
    ...departments.map((department) => `<option value="${escapeHtml(department)}">${escapeHtml(department)}</option>`),
  ].join("");
  if ([...adminDepartmentFilter.options].some((option) => option.value === current)) {
    adminDepartmentFilter.value = current;
  }
}

function getFilteredAdminSubmissions() {
  const searchTerm = adminSearch.value.trim().toLowerCase();
  const department = adminDepartmentFilter.value;
  const status = adminStatusFilter.value;
  const sort = adminSortFilter.value;

  let filtered = state.adminSubmissions.filter((submission) => {
    const matchesSearch = !searchTerm
      || submission.employeeName.toLowerCase().includes(searchTerm)
      || submission.employeeEmail.toLowerCase().includes(searchTerm);
    const matchesDepartment = department === "all" || submission.department === department;
    const matchesStatus = status === "all" || statusFromScore(submission.totalScore) === status;
    return matchesSearch && matchesDepartment && matchesStatus;
  });

  filtered = filtered.sort((left, right) => {
    if (sort === "highest") return right.totalScore - left.totalScore;
    if (sort === "lowest") return left.totalScore - right.totalScore;
    return new Date(right.createdAt) - new Date(left.createdAt);
  });

  const activeParts = [
    searchTerm ? `Search: ${searchTerm}` : "",
    department !== "all" ? department : "",
    status !== "all" ? statusLabel(status === "ready" ? 80 : status === "watch" ? 60 : 0) : "",
  ].filter(Boolean);
  adminFilterSummary.textContent = activeParts.length ? activeParts.join(" · ") : "All submissions";

  return filtered;
}

function renderAdminSubmissionList() {
  const filtered = getFilteredAdminSubmissions();
  adminSubmissions.innerHTML = filtered.length
    ? filtered.map((submission) => formatSubmission(submission, true)).join("")
    : "";

  if (!filtered.length) {
    renderEmptyState(adminSubmissions, "No submissions match the current filters.");
  }
}

async function loadAdminSubmissions({ silent = false } = {}) {
  const { submissions } = await api("/api/submissions");
  state.adminSubmissions = submissions;
  state.lastAdminSyncAt = new Date();
  liveStatusText.textContent = "Live monitoring";
  adminLiveSync.textContent = `Last synced ${state.lastAdminSyncAt.toLocaleTimeString()}`;
  populateDepartmentFilter(submissions);

  const insights = calculateAdminInsights(submissions);
  renderAdminSummary(submissions, insights);
  renderAdminHealthMix(submissions, insights);
  renderDepartmentBoard(insights);
  renderRiskBoard(insights);
  renderActivityFeed(submissions);
  renderAdminSubmissionList();

  if (!silent) {
    adminFilterSummary.textContent = "All submissions";
  }
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  authError.textContent = "";
  const formData = new FormData(loginForm);
  try {
    const { user } = await api("/api/login", {
      method: "POST",
      body: JSON.stringify({
        email: formData.get("email"),
        password: formData.get("password"),
      }),
    });
    state.user = user;
    setView();
    if (user.role === "employee") {
      await loadEmployeeSubmissions();
    } else {
      await loadAdminSubmissions();
    }
  } catch (error) {
    authError.textContent = error.message;
  }
});

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  authError.textContent = "";
  const formData = new FormData(registerForm);
  try {
    const { user } = await api("/api/register", {
      method: "POST",
      body: JSON.stringify({
        name: formData.get("name"),
        email: formData.get("email"),
        department: formData.get("department"),
        password: formData.get("password"),
      }),
    });
    state.user = user;
    registerForm.reset();
    setView();
    await loadEmployeeSubmissions();
  } catch (error) {
    authError.textContent = error.message;
  }
});

document.querySelector("#run-check").addEventListener("click", runDiagnostic);

submitButton.addEventListener("click", async () => {
  if (!state.latestResult) return;
  try {
    await api("/api/submissions", {
      method: "POST",
      body: JSON.stringify({
        metrics: state.latestResult.metrics,
        evidence: state.latestResult.evidence,
        notes: notesField.value.trim(),
      }),
    });
    notesField.value = "";
    submitButton.disabled = true;
    logStatus("Submission saved successfully.");
    await loadEmployeeSubmissions();
  } catch (error) {
    logStatus(error.message);
  }
});

document.querySelector("#refresh-employee").addEventListener("click", loadEmployeeSubmissions);
document.querySelector("#refresh-admin").addEventListener("click", () => loadAdminSubmissions());
document.querySelector("#logout-employee").addEventListener("click", logout);
document.querySelector("#logout-admin").addEventListener("click", logout);

[adminSearch, adminDepartmentFilter, adminStatusFilter, adminSortFilter].forEach((element) => {
  element.addEventListener("input", renderAdminSubmissionList);
  element.addEventListener("change", renderAdminSubmissionList);
});

showLoginButton.addEventListener("click", () => setAuthMode("login"));
showRegisterButton.addEventListener("click", () => setAuthMode("register"));
ssoLoginButton.addEventListener("click", () => {
  window.location.href = "/api/sso/start";
});

async function logout() {
  await api("/api/logout", { method: "POST", body: "{}" });
  state.user = null;
  state.latestResult = null;
  state.adminSubmissions = [];
  clearAdminPolling();
  stopStreams();
  setView();
}

refreshUser().catch(() => {
  const params = new URLSearchParams(window.location.search);
  if (params.get("authError") === "sso") {
    authError.textContent = "SSO sign-in failed. Please try again or use the admin fallback.";
    window.history.replaceState({}, "", window.location.pathname);
  }
  setAuthMode("login");
  setView();
});
