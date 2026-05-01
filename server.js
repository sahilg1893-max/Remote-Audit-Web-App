const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { URL } = require("url");

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || "0.0.0.0";
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, "public");
const DATA_DIR = path.join(ROOT, "data");
const STORAGE_DIR = path.join(ROOT, "storage");
const EVIDENCE_DIR = path.join(STORAGE_DIR, "evidence");
const USERS_FILE = path.join(DATA_DIR, "users.json");
const SUBMISSIONS_FILE = path.join(STORAGE_DIR, "submissions.json");
const MEDBLOCKS_EMAIL_PATTERN = /@medblocks\.com$/i;
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@medblocks.com";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";
const ADMIN_NAME = process.env.ADMIN_NAME || "Medblocks Admin";
const APP_BASE_URL = process.env.APP_BASE_URL || "";
const ENABLE_SSO = process.env.ENABLE_SSO === "true";
const OIDC_ISSUER_URL = process.env.OIDC_ISSUER_URL || "";
const OIDC_CLIENT_ID = process.env.OIDC_CLIENT_ID || "";
const OIDC_CLIENT_SECRET = process.env.OIDC_CLIENT_SECRET || "";
const OIDC_SCOPES = process.env.OIDC_SCOPES || "openid profile email";
const OIDC_PROVIDER_NAME = process.env.OIDC_PROVIDER_NAME || "Medblocks SSO";
const PASSWORD_ITERATIONS = 100000;
const PASSWORD_KEYLEN = 64;
const PASSWORD_DIGEST = "sha512";

const sessions = new Map();
const oidcStates = new Map();
const oidcCache = {
  discovery: null,
  jwks: null,
  jwksFetchedAt: 0,
};

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webm": "video/webm",
  ".svg": "image/svg+xml",
};

function ensureStorage() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(STORAGE_DIR, { recursive: true });
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
  if (!fs.existsSync(USERS_FILE)) {
    fs.writeFileSync(USERS_FILE, "[]");
  }
  if (!fs.existsSync(SUBMISSIONS_FILE)) {
    fs.writeFileSync(SUBMISSIONS_FILE, "[]");
  }
  ensureAdminUser();
}

function isSsoEnabled() {
  return Boolean(ENABLE_SSO && OIDC_ISSUER_URL && OIDC_CLIENT_ID && OIDC_CLIENT_SECRET);
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.pbkdf2Sync(password, salt, PASSWORD_ITERATIONS, PASSWORD_KEYLEN, PASSWORD_DIGEST).toString("hex");
  return `pbkdf2$${PASSWORD_DIGEST}$${PASSWORD_ITERATIONS}$${salt}$${hash}`;
}

function verifyPassword(password, user) {
  if (user.passwordHash) {
    const [, digest, iterationsText, salt, originalHash] = user.passwordHash.split("$");
    const iterations = Number(iterationsText);
    const candidateHash = crypto.pbkdf2Sync(password, salt, iterations, PASSWORD_KEYLEN, digest).toString("hex");
    return crypto.timingSafeEqual(Buffer.from(candidateHash, "hex"), Buffer.from(originalHash, "hex"));
  }
  return user.password === password;
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function sanitizeName(name) {
  return String(name || "").trim().replace(/\s+/g, " ");
}

function sanitizeDepartment(department) {
  return String(department || "").trim().replace(/\s+/g, " ");
}

function isStrongPassword(password) {
  return typeof password === "string" && password.length >= 8;
}

function getBaseUrl(req) {
  if (APP_BASE_URL) {
    return APP_BASE_URL.replace(/\/$/, "");
  }
  return `http://${req.headers.host}`;
}

function getSsoCallbackUrl(req) {
  return `${getBaseUrl(req)}/api/sso/callback`;
}

function ensureAdminUser() {
  const users = readJson(USERS_FILE, []);
  const adminIndex = users.findIndex((user) => user.role === "admin");
  const nextAdmin = {
    id: adminIndex >= 0 ? users[adminIndex].id : "admin-1",
    name: ADMIN_NAME,
    email: normalizeEmail(ADMIN_EMAIL),
    role: "admin",
    department: "Operations",
    passwordHash: hashPassword(ADMIN_PASSWORD),
  };

  if (adminIndex >= 0) {
    users[adminIndex] = nextAdmin;
  } else {
    users.unshift(nextAdmin);
  }

  const filtered = users.filter((user, index) => !(user.role === "admin" && index !== users.findIndex((entry) => entry.role === "admin")));
  writeJson(USERS_FILE, filtered);
}

function readJson(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    return fallback;
  }
}

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2));
}

function parseCookies(req) {
  const header = req.headers.cookie || "";
  return header.split(";").reduce((acc, part) => {
    const [rawKey, ...rest] = part.trim().split("=");
    if (!rawKey) return acc;
    acc[rawKey] = decodeURIComponent(rest.join("="));
    return acc;
  }, {});
}

function getSessionUser(req) {
  const cookies = parseCookies(req);
  const session = sessions.get(cookies.sid);
  if (!session) return null;
  const users = readJson(USERS_FILE, []);
  return users.find((user) => user.id === session.userId) || null;
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function sendFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = mimeTypes[ext] || "application/octet-stream";
  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    res.writeHead(200, { "Content-Type": contentType });
    res.end(data);
  });
}

function collectBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 80 * 1024 * 1024) {
        reject(new Error("Payload too large"));
        req.destroy();
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function withoutPassword(user) {
  if (!user) return null;
  const { password, passwordHash, ...safeUser } = user;
  return safeUser;
}

function createEmployeeAccount(payload) {
  const name = sanitizeName(payload.name);
  const email = normalizeEmail(payload.email);
  const department = sanitizeDepartment(payload.department);
  const password = String(payload.password || "");
  const users = readJson(USERS_FILE, []);

  if (!name) {
    throw new Error("Full name is required.");
  }
  if (!MEDBLOCKS_EMAIL_PATTERN.test(email)) {
    throw new Error("Only Medblocks email addresses can create employee accounts.");
  }
  if (!department) {
    throw new Error("Department is required.");
  }
  if (!isStrongPassword(password)) {
    throw new Error("Password must be at least 8 characters long.");
  }
  if (users.some((user) => normalizeEmail(user.email) === email)) {
    throw new Error("An account already exists for this email.");
  }

  const user = {
    id: crypto.randomUUID(),
    name,
    email,
    role: "employee",
    department,
    passwordHash: hashPassword(password),
  };

  users.push(user);
  writeJson(USERS_FILE, users);
  return user;
}

function createSession(res, user, statusCode = 200) {
  const sid = crypto.randomUUID();
  sessions.set(sid, { userId: user.id, createdAt: Date.now() });
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Set-Cookie": `sid=${encodeURIComponent(sid)}; HttpOnly; Path=/; SameSite=Lax`,
  });
  res.end(JSON.stringify({ user: withoutPassword(user) }));
}

function createRedirectSession(res, user, location) {
  const sid = crypto.randomUUID();
  sessions.set(sid, { userId: user.id, createdAt: Date.now() });
  res.writeHead(302, {
    Location: location,
    "Set-Cookie": `sid=${encodeURIComponent(sid)}; HttpOnly; Path=/; SameSite=Lax`,
  });
  res.end();
}

function redirect(res, location) {
  res.writeHead(302, { Location: location });
  res.end();
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return response.json();
}

async function getOidcDiscovery() {
  if (oidcCache.discovery) return oidcCache.discovery;
  const issuer = OIDC_ISSUER_URL.replace(/\/$/, "");
  oidcCache.discovery = await fetchJson(`${issuer}/.well-known/openid-configuration`);
  return oidcCache.discovery;
}

async function getOidcJwks() {
  const now = Date.now();
  if (oidcCache.jwks && now - oidcCache.jwksFetchedAt < 15 * 60 * 1000) {
    return oidcCache.jwks;
  }
  const discovery = await getOidcDiscovery();
  oidcCache.jwks = await fetchJson(discovery.jwks_uri);
  oidcCache.jwksFetchedAt = now;
  return oidcCache.jwks;
}

function base64UrlDecode(value) {
  const padding = "=".repeat((4 - (value.length % 4 || 4)) % 4);
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/") + padding;
  return Buffer.from(normalized, "base64");
}

function parseJwt(token) {
  const [headerRaw, payloadRaw, signatureRaw] = token.split(".");
  if (!headerRaw || !payloadRaw || !signatureRaw) {
    throw new Error("Invalid identity token.");
  }
  return {
    header: JSON.parse(base64UrlDecode(headerRaw).toString("utf8")),
    payload: JSON.parse(base64UrlDecode(payloadRaw).toString("utf8")),
    signedPart: `${headerRaw}.${payloadRaw}`,
    signature: base64UrlDecode(signatureRaw),
  };
}

function jwkToPemLikeKeyData(jwk) {
  return {
    kty: jwk.kty,
    n: jwk.n,
    e: jwk.e,
    alg: jwk.alg || "RS256",
    ext: true,
  };
}

async function verifyIdToken(idToken) {
  const { header, payload, signedPart, signature } = parseJwt(idToken);
  const jwks = await getOidcJwks();
  const jwk = (jwks.keys || []).find((entry) => entry.kid === header.kid);
  if (!jwk) {
    throw new Error("Unable to find signing key for identity token.");
  }

  const key = await crypto.webcrypto.subtle.importKey(
    "jwk",
    jwkToPemLikeKeyData(jwk),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );

  const verified = await crypto.webcrypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    signature,
    new TextEncoder().encode(signedPart)
  );

  if (!verified) {
    throw new Error("Identity token signature verification failed.");
  }

  const issuer = OIDC_ISSUER_URL.replace(/\/$/, "");
  if (payload.iss !== issuer) {
    throw new Error("Unexpected token issuer.");
  }
  if (payload.aud !== OIDC_CLIENT_ID && !(Array.isArray(payload.aud) && payload.aud.includes(OIDC_CLIENT_ID))) {
    throw new Error("Unexpected token audience.");
  }
  if (payload.exp && Date.now() / 1000 >= payload.exp) {
    throw new Error("Identity token has expired.");
  }

  return payload;
}

function findOrCreateSsoUser(claims) {
  const email = normalizeEmail(claims.email);
  if (!MEDBLOCKS_EMAIL_PATTERN.test(email)) {
    throw new Error("Only Medblocks accounts can sign in.");
  }

  const users = readJson(USERS_FILE, []);
  const existing = users.find((user) => normalizeEmail(user.email) === email);
  if (existing) {
    return existing;
  }

  const user = {
    id: crypto.randomUUID(),
    name: sanitizeName(claims.name || claims.preferred_username || email.split("@")[0]),
    email,
    role: email === normalizeEmail(ADMIN_EMAIL) ? "admin" : "employee",
    department: "Medblocks",
    authProvider: "oidc",
  };

  users.push(user);
  writeJson(USERS_FILE, users);
  return user;
}

async function startSso(req, res) {
  if (!isSsoEnabled()) {
    sendJson(res, 400, { error: "SSO is not configured." });
    return;
  }

  const discovery = await getOidcDiscovery();
  const state = crypto.randomUUID();
  const nonce = crypto.randomUUID();
  oidcStates.set(state, { nonce, createdAt: Date.now() });

  const authUrl = new URL(discovery.authorization_endpoint);
  authUrl.searchParams.set("client_id", OIDC_CLIENT_ID);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", OIDC_SCOPES);
  authUrl.searchParams.set("redirect_uri", getSsoCallbackUrl(req));
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("nonce", nonce);

  redirect(res, authUrl.toString());
}

async function finishSso(req, res, url) {
  const stateKey = url.searchParams.get("state");
  const code = url.searchParams.get("code");
  const stateRecord = oidcStates.get(stateKey);

  if (!stateKey || !code || !stateRecord) {
    redirect(res, "/?authError=sso");
    return;
  }

  oidcStates.delete(stateKey);
  const discovery = await getOidcDiscovery();
  const tokenPayload = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: getSsoCallbackUrl(req),
    client_id: OIDC_CLIENT_ID,
    client_secret: OIDC_CLIENT_SECRET,
  });

  const tokenResponse = await fetch(discovery.token_endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: tokenPayload.toString(),
  });

  if (!tokenResponse.ok) {
    redirect(res, "/?authError=sso");
    return;
  }

  const tokenJson = await tokenResponse.json();
  const claims = await verifyIdToken(tokenJson.id_token);
  if (claims.nonce !== stateRecord.nonce) {
    redirect(res, "/?authError=sso");
    return;
  }

  const user = findOrCreateSsoUser(claims);
  createRedirectSession(res, user, "/");
}

function saveDataUrl(dataUrl, submissionId, label) {
  if (!dataUrl || typeof dataUrl !== "string" || !dataUrl.startsWith("data:")) {
    return null;
  }

  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;

  const mime = match[1];
  const base64 = match[2];
  const ext = mime.includes("webm")
    ? ".webm"
    : mime.includes("png")
      ? ".png"
      : mime.includes("jpeg") || mime.includes("jpg")
        ? ".jpg"
        : ".bin";

  const filename = `${submissionId}-${label}${ext}`;
  const outputPath = path.join(EVIDENCE_DIR, filename);
  fs.writeFileSync(outputPath, Buffer.from(base64, "base64"));
  return `/evidence/${filename}`;
}

function scoreFromRange(value, good, okay) {
  if (value >= good) return 100;
  if (value >= okay) return 70;
  return 35;
}

function computeTotalScore(metrics) {
  const speed = scoreFromRange(metrics.speedMbps || 0, 20, 8);
  const audio = metrics.audioScore || 0;
  const video = metrics.videoScore || 0;
  const light = metrics.lightScore || 0;
  return Math.round((speed * 0.3) + (audio * 0.2) + (video * 0.3) + (light * 0.2));
}

function createSubmission(user, payload) {
  const submissions = readJson(SUBMISSIONS_FILE, []);
  const submissionId = crypto.randomUUID();
  const metrics = payload.metrics || {};
  const totalScore = computeTotalScore(metrics);
  const screenshotUrl = saveDataUrl(payload.evidence?.screenshotDataUrl, submissionId, "screen");
  const recordingUrl = saveDataUrl(payload.evidence?.recordingDataUrl, submissionId, "recording");

  const submission = {
    id: submissionId,
    employeeId: user.id,
    employeeName: user.name,
    employeeEmail: user.email,
    department: user.department,
    createdAt: new Date().toISOString(),
    notes: payload.notes || "",
    metrics: {
      speedMbps: Number(metrics.speedMbps || 0).toFixed(2),
      audioScore: Math.round(Number(metrics.audioScore || 0)),
      videoScore: Math.round(Number(metrics.videoScore || 0)),
      lightScore: Math.round(Number(metrics.lightScore || 0)),
      cameraResolution: metrics.cameraResolution || "Unknown",
      cameraFrameRate: metrics.cameraFrameRate || "Unknown",
      averageBrightness: Math.round(Number(metrics.averageBrightness || 0)),
      micLevel: Math.round(Number(metrics.micLevel || 0)),
    },
    totalScore,
    evidence: {
      screenshotUrl,
      recordingUrl,
    },
  };

  submissions.unshift(submission);
  writeJson(SUBMISSIONS_FILE, submissions);
  return submission;
}

function handleApi(req, res, url) {
  if (req.method === "GET" && url.pathname === "/api/config") {
    sendJson(res, 200, {
      ssoEnabled: isSsoEnabled(),
      ssoProviderName: OIDC_PROVIDER_NAME,
      employeeRegistrationEnabled: !isSsoEnabled(),
      employeePasswordLoginEnabled: !isSsoEnabled(),
    });
    return true;
  }

  if (req.method === "GET" && url.pathname === "/api/sso/start") {
    startSso(req, res).catch(() => redirect(res, "/?authError=sso"));
    return true;
  }

  if (req.method === "GET" && url.pathname === "/api/sso/callback") {
    finishSso(req, res, url).catch(() => redirect(res, "/?authError=sso"));
    return true;
  }

  if (req.method === "POST" && url.pathname === "/api/login") {
    collectBody(req)
      .then((body) => {
        const { email, password } = JSON.parse(body || "{}");
        const users = readJson(USERS_FILE, []);
        const normalizedEmail = normalizeEmail(email);
        const user = users.find((entry) => normalizeEmail(entry.email) === normalizedEmail);
        if (!user || !verifyPassword(password, user)) {
          sendJson(res, 401, { error: "Invalid email or password." });
          return;
        }
        if (isSsoEnabled() && user.role !== "admin") {
          sendJson(res, 403, { error: "Employees must sign in with Medblocks SSO." });
          return;
        }
        createSession(res, user);
      })
      .catch((error) => sendJson(res, 400, { error: error.message }));
    return true;
  }

  if (req.method === "POST" && url.pathname === "/api/register") {
    if (isSsoEnabled()) {
      sendJson(res, 403, { error: "Employee self-registration is disabled while SSO is enabled." });
      return true;
    }
    collectBody(req)
      .then((body) => {
        const payload = JSON.parse(body || "{}");
        const user = createEmployeeAccount(payload);
        createSession(res, user, 201);
      })
      .catch((error) => sendJson(res, 400, { error: error.message }));
    return true;
  }

  if (req.method === "POST" && url.pathname === "/api/logout") {
    const cookies = parseCookies(req);
    sessions.delete(cookies.sid);
    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Set-Cookie": "sid=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax",
    });
    res.end(JSON.stringify({ ok: true }));
    return true;
  }

  if (req.method === "GET" && url.pathname === "/api/me") {
    const user = getSessionUser(req);
    sendJson(res, 200, { user: withoutPassword(user) });
    return true;
  }

  if (req.method === "GET" && url.pathname === "/api/speed-test") {
    const size = 5 * 1024 * 1024;
    const buffer = Buffer.alloc(size, "a");
    res.writeHead(200, {
      "Content-Type": "application/octet-stream",
      "Content-Length": buffer.length,
      "Cache-Control": "no-store",
    });
    res.end(buffer);
    return true;
  }

  const user = getSessionUser(req);

  if (req.method === "GET" && url.pathname === "/api/submissions") {
    if (!user) {
      sendJson(res, 401, { error: "Authentication required." });
      return true;
    }
    const submissions = readJson(SUBMISSIONS_FILE, []);
    const visible = user.role === "admin"
      ? submissions
      : submissions.filter((submission) => submission.employeeId === user.id);
    sendJson(res, 200, { submissions: visible });
    return true;
  }

  if (req.method === "POST" && url.pathname === "/api/submissions") {
    if (!user) {
      sendJson(res, 401, { error: "Authentication required." });
      return true;
    }
    if (user.role !== "employee") {
      sendJson(res, 403, { error: "Only employees can submit checks." });
      return true;
    }

    collectBody(req)
      .then((body) => {
        const payload = JSON.parse(body || "{}");
        const submission = createSubmission(user, payload);
        sendJson(res, 201, { submission });
      })
      .catch((error) => sendJson(res, 400, { error: error.message }));
    return true;
  }

  return false;
}

function serveStatic(req, res, url) {
  if (url.pathname.startsWith("/evidence/")) {
    const filePath = path.join(EVIDENCE_DIR, path.basename(url.pathname));
    sendFile(res, filePath);
    return;
  }

  let filePath = path.join(PUBLIC_DIR, url.pathname === "/" ? "index.html" : url.pathname);
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(PUBLIC_DIR, "index.html");
  }

  sendFile(res, filePath);
}

ensureStorage();

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname.startsWith("/api/")) {
    const handled = handleApi(req, res, url);
    if (!handled) {
      sendJson(res, 404, { error: "Not found" });
    }
    return;
  }
  serveStatic(req, res, url);
});

server.listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT}`);
});
