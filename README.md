# Medblocks — Device Quality Checker

A full-stack web application that allows employees to log in and run a comprehensive device setup check — testing internet speed, microphone quality, camera, and lighting — generating a scored report and proof snapshot stored for HR compliance.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, React Router v6, Axios |
| Backend | Node.js, Express.js |
| Database | MongoDB (via Mongoose) |
| Auth | JWT (JSON Web Tokens) + bcrypt |
| File Storage | Local filesystem (upgradeable to AWS S3) |
| Fonts | Syne (display) + DM Sans (body) + DM Mono |

---

## Project Structure

```
device-checker/
├── backend/
│   ├── src/
│   │   ├── server.js           # Express app entry
│   │   ├── models/
│   │   │   ├── User.js         # User schema
│   │   │   └── Session.js      # Session/results schema
│   │   ├── routes/
│   │   │   ├── auth.js         # Login, register, me
│   │   │   ├── sessions.js     # Save, fetch, submit sessions
│   │   │   └── users.js        # Profile, HR stats
│   │   └── middleware/
│   │       └── auth.js         # JWT protect + role guard
│   ├── uploads/                # Stored session snapshots
│   ├── .env.example
│   └── package.json
│
└── frontend/
    ├── public/
    │   └── index.html
    └── src/
        ├── App.js              # Routing
        ├── index.js
        ├── index.css           # Global styles + CSS vars
        ├── hooks/
        │   ├── useAuth.js      # Auth context + login/logout
        │   └── useDeviceChecker.js  # All media tests logic
        ├── components/
        │   └── Layout.js       # Sidebar navigation
        └── pages/
            ├── LoginPage.js
            ├── RegisterPage.js
            ├── DashboardPage.js
            ├── CheckerPage.js      # Run checks UI
            ├── ResultsPage.js      # Full report + proof
            ├── HistoryPage.js      # Session history + HR dashboard
            └── HRDashboardPage.js
```

---

## Setup & Installation

### Prerequisites
- Node.js v18+
- MongoDB running locally or MongoDB Atlas URI
- npm or yarn

### 1. Backend

```bash
cd backend
cp .env.example .env
# Edit .env with your MONGO_URI and JWT_SECRET
npm install
npm run dev
# Server runs on http://localhost:5000
```

### 2. Frontend

```bash
cd frontend
npm install
npm start
# App runs on http://localhost:3000
```

---

## Environment Variables (Backend)

| Variable | Description | Default |
|---|---|---|
| `PORT` | Server port | `5000` |
| `MONGO_URI` | MongoDB connection string | `mongodb://localhost:27017/device-checker` |
| `JWT_SECRET` | Secret key for JWT signing | — (required) |
| `JWT_EXPIRES_IN` | Token expiry | `7d` |
| `FRONTEND_URL` | CORS allowed origin | `http://localhost:3000` |

---

## API Endpoints

### Auth
| Method | Route | Description |
|---|---|---|
| POST | `/api/auth/register` | Register new employee |
| POST | `/api/auth/login` | Login + receive JWT |
| GET | `/api/auth/me` | Get current user |
| PATCH | `/api/auth/password` | Update password |

### Sessions
| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/api/sessions` | Employee | Save a new session |
| GET | `/api/sessions/my` | Employee | Get own sessions |
| GET | `/api/sessions/:id` | Employee/HR | Get single session |
| PATCH | `/api/sessions/:id/submit` | Employee | Submit session to HR |
| GET | `/api/sessions` | HR/Admin | Get all sessions |
| PATCH | `/api/sessions/:id/notes` | HR/Admin | Add HR notes |

### Users
| Method | Route | Access | Description |
|---|---|---|---|
| GET | `/api/users` | HR/Admin | All users |
| GET | `/api/users/profile` | Employee | Own profile + stats |
| PATCH | `/api/users/profile` | Employee | Update profile |
| GET | `/api/users/stats/overview` | HR/Admin | Aggregate dashboard stats |

---

## User Roles

| Role | Access |
|---|---|
| `employee` | Login, run checks, view own history, submit to HR |
| `hr` | All employee access + HR dashboard, all sessions, add notes |
| `admin` | All HR access + user management, deactivate accounts |

---

## Device Checks Performed

| Check | Method | Score Criteria |
|---|---|---|
| Internet Speed | fetch timing estimation | >50 Mbps = Good, >25 = Fair, else Poor |
| Microphone | Web Audio API (getUserMedia) | Signal level analysis |
| Camera | getUserMedia (video) | Access + resolution check |
| Lighting | Canvas pixel brightness analysis from camera feed | Avg brightness > 140 = Excellent |

---

## Production Upgrades

- **File Storage**: Replace local `uploads/` with AWS S3 or Cloudflare R2
- **Speed Test**: Integrate Cloudflare Speed Test API for more accurate measurements
- **Video Recording**: Add MediaRecorder API to capture full session video (not just snapshot)
- **Email Notifications**: Send session summary emails via SendGrid or Postmark
- **Scheduled Checks**: Add cron-based reminders for employees to run monthly checks
- **Analytics**: Add charts to HR dashboard using Recharts or Chart.js

---

## License

Internal use — Medblocks Inc. © 2026
