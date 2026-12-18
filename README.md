# OpsPulse — API Uptime Monitor & Incident Runbook Tracker

## 1. Project Name & Description

**OpsPulse** is a full-stack API uptime monitoring and incident runbook tracking platform built on the **MERN** stack (MongoDB, Express, React, Node.js). It enables engineering teams to continuously probe HTTP/HTTPS endpoints, visualize 24-hour latency and uptime trends, deduplicate outage alerts into trackable incidents, and document recovery procedures directly in structured runbook notes.

OpsPulse is designed with production-minded backend hygiene: strict Zod request validation, JWT authentication with per-user data isolation, SSRF protection against private/internal IP ranges (IPv4 and IPv6), a background `node-cron` health-check worker, and a clean Express app/server separation for deterministic integration testing.

---

## 2. Features & Functionality

- **Authentication & Multi-Tenant Isolation**
  - User registration, login, and session verification (`POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`)
  - Bcrypt password hashing and stateless JWT bearer authentication
  - All monitors, check logs, and incidents are strictly scoped to the authenticated `ownerId`
- **Live Endpoint Monitoring**
  - Full CRUD for HTTP/HTTPS monitors (`GET`, `HEAD`, `POST`) with configurable check interval, timeout, expected status code, and degraded latency threshold
  - Manual "Check Now" trigger (`POST /api/monitors/:id/check`) and pause/resume toggle
  - Automated background scheduling via `node-cron` (`healthCheckWorker.js`)
  - Status classification: `UP`, `DEGRADED` (latency exceeds `degradedThresholdMs`), `DOWN` (status mismatch, timeout, or network error), `PENDING`, and `PAUSED`
- **SSRF Protection (`urlSafety.js`)**
  - Restricts protocols to `http:` and `https:`
  - Blocks loopback, RFC1918 private, link-local / cloud metadata (`169.254.0.0/16`), multicast, reserved IPv4 CIDRs, and IPv6 equivalents (`::1`, `fc00::/7`, `fe80::/10`, IPv4-mapped/compatible, NAT64, 6to4)
  - Dynamically respects `ALLOW_LOCAL_TARGETS=true` for controlled local testing
- **24-Hour Analytics & History**
  - MongoDB `$facet` aggregation pipeline computing per-monitor and workspace-wide 24-hour uptime percentage and average latency
  - Historical `CheckLog` time-series data for interactive Recharts latency/status visualizations
- **Incident Deduplication & Runbook Tracker**
  - Automatic incident creation on failure transitions; repeated failures on an already-open monitor increment `failureCount` instead of spamming duplicate alerts
  - Automatic resolution on recovery with calculated `durationSeconds`
  - Incident workflow statuses (`OPEN`, `INVESTIGATING`, `RESOLVED`), severity levels, and editable post-mortem/runbook notes
- **API & Operational Readiness**
  - Health endpoint (`GET /api/health`) reporting process uptime and MongoDB connection state
  - Security headers (`helmet`), CORS allowlist, and rate limiting (`express-rate-limit`)
  - Idempotent database seed script and one-command Docker Compose orchestration

---

## 3. Technologies Used

| Layer | Technology | Purpose |
| --- | --- | --- |
| **Frontend** | React 18, Vite 5 | Single-page application shell and fast dev/build pipeline |
| **Routing & State** | React Router 6, React Context | Protected routes, auth state, custom data hooks (`useMonitors`, `useIncidents`) |
| **Styling & UI** | Tailwind CSS 3, Lucide React, React Hot Toast | Responsive UI components, icons, and toast notifications |
| **Data Visualization** | Recharts 2 | 24-hour latency and uptime charts |
| **Backend Runtime** | Node.js 20, Express 4 | REST API server and middleware pipeline |
| **Database & ODM** | MongoDB 7, Mongoose 8 | Document storage, compound indexes, and `$facet` aggregations |
| **Scheduling & HTTP** | `node-cron`, Axios | Background health-check worker and outbound endpoint probes |
| **Validation & Security** | Zod, JWT, `bcryptjs`, Helmet, CORS, `express-rate-limit` | Schema validation, authentication, security headers, rate limiting |
| **Testing** | Jest 29, Supertest 7, `mongodb-memory-server` | Isolated API integration tests with zero external DB dependency |
| **Containerization** | Docker, Docker Compose | Multi-service local orchestration with health checks and persistent volume |

---

## 4. Application Architecture

```mermaid
flowchart LR
    User["Browser / Operator"] --> Client["React + Vite Client<br/>(:5173)"]
    Client -->|"REST /api/* + Bearer JWT"| API["Express API Server<br/>(app.js / :5000)"]
    API --> MW["Middleware Pipeline<br/>Helmet · CORS · Rate Limit · Auth · Zod"]
    MW --> Services["Services Layer<br/>auth · monitor · incident · pinger"]
    Worker["node-cron Worker<br/>(healthCheckWorker.js)"] --> Services
    Services -->|"SSRF Guard (urlSafety.js)"| Targets["External HTTP/HTTPS<br/>Target Endpoints"]
    Services --> Models["Mongoose Models<br/>User · Monitor · CheckLog · Incident"]
    Models --> Mongo["MongoDB 7<br/>(:27017 / mongo_data)"]
```

### `app.js` vs `server.js` Separation

OpsPulse cleanly separates Express application configuration from process lifecycle management:

- [`server/src/app.js`](server/src/app.js) builds and exports the Express instance (`helmet`, `cors`, JSON parser, rate limiter, `/api` routes, `notFoundHandler`, and global `errorHandler`). It does **not** connect to MongoDB, start cron jobs, or bind a TCP port. This lets Jest + Supertest import `app` directly against an in-memory MongoDB instance with no port collisions or hanging handles.
- [`server/src/server.js`](server/src/server.js) is the runtime entrypoint. It connects to MongoDB, starts `healthCheckWorker` (skipped when `NODE_ENV=test`), calls `app.listen(env.PORT)`, and registers graceful `SIGINT`/`SIGTERM` shutdown handlers (stopping the worker, closing the HTTP server, disconnecting Mongoose).

### Layered Folder Structure

```text
opspulse/
├── docker-compose.yml            # mongo:7 + server (:5000) + client (:5173)
├── .env.example                  # Root environment variable template
├── docs/
│   └── screenshots/              # README showcase screenshots
├── server/
│   ├── Dockerfile                # node:20-alpine production image
│   ├── package.json
│   ├── src/
│   │   ├── app.js                # Pure Express app (no DB/listen/cron)
│   │   ├── server.js             # Bootstraps DB, cron worker, HTTP & shutdown
│   │   ├── config/               # env.js, db.js
│   │   ├── routes/               # index.js, authRoutes, monitorRoutes, incidentRoutes
│   │   ├── controllers/          # HTTP request/response handlers
│   │   ├── services/             # Business logic (auth, monitor, incident, pinger)
│   │   ├── models/               # Mongoose schemas (User, Monitor, CheckLog, Incident)
│   │   ├── validators/           # Zod request schemas
│   │   ├── middlewares/          # authMiddleware, validateRequest, rateLimiter, errorHandler
│   │   ├── jobs/                 # healthCheckWorker.js (node-cron)
│   │   └── utils/                # AppError, asyncHandler, urlSafety (SSRF), seed.js
│   └── tests/
│       ├── setup.js              # mongodb-memory-server test lifecycle
│       ├── auth.test.js
│       ├── monitors.test.js
│       └── incidents.test.js
└── client/
    ├── Dockerfile                # node:20-alpine Vite dev server (--host 0.0.0.0)
    ├── package.json
    └── src/
        ├── api/                  # axiosClient, authApi, monitorApi, incidentApi
        ├── components/           # layout/ (AppShell, Sidebar, Topbar, ProtectedRoute) & ui/
        ├── context/              # AuthContext.jsx
        ├── hooks/                # useMonitors.js, useIncidents.js
        ├── pages/                # LoginPage, RegisterPage, Dashboard & detail views
        └── utils/                # formatters.js
```

---

## 5. Setup & Installation Instructions

### Option A: Docker Compose (Recommended — 1-Command Startup)

**Prerequisites:** Docker Desktop (or Docker Engine with Compose v2).

1. From the `opspulse` directory, start the entire stack:

   ```bash
   cd opspulse
   docker compose up --build
   ```

   Docker Compose orchestrates three services with health-check ordering:
   - `mongo` (`mongo:7`, port `27017`, persistent `mongo_data` volume, `mongosh` ping healthcheck)
   - `server` (port `5000`, waits for `mongo` `service_healthy`, `/api/health` healthcheck)
   - `client` (port `5173`, waits for `server` `service_healthy`, `VITE_API_URL=http://localhost:5000/api`, Vite bound to `--host 0.0.0.0`)

2. Access the application:
   - Frontend: <http://localhost:5173>
   - Backend API Health Check: <http://localhost:5000/api/health>

3. *(Optional)* Customize environment variables by copying `.env.example` to `.env` before running `docker compose up --build`.

4. To stop and remove containers (preserving MongoDB data):

   ```bash
   docker compose down
   ```

### Option B: Manual Local Setup (Node.js & MongoDB)

**Prerequisites:** Node.js `>= 20.0.0`, npm, and a running MongoDB instance (`mongodb://127.0.0.1:27017/opspulse`).

1. **Install backend dependencies and configure environment:**

   ```bash
   cd opspulse/server
   npm install
   ```

   Create `opspulse/server/.env` with:

   ```env
   NODE_ENV=development
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/opspulse
   JWT_SECRET=your-local-dev-secret
   JWT_EXPIRES_IN=7d
   CLIENT_URL=http://localhost:5173
   ALLOW_LOCAL_TARGETS=false
   ```

2. **Install frontend dependencies:**

   ```bash
   cd ../client
   npm install
   ```

   Create `opspulse/client/.env` (optional; defaults to `http://localhost:5000/api`):

   ```env
   VITE_API_URL=http://localhost:5000/api
   ```

---

## 6. Running, Seeding & Testing the Application

### Running Locally

Start the backend and frontend in separate terminals:

```bash
# Terminal 1 — Backend API (:5000)
cd opspulse/server
npm run dev

# Terminal 2 — Frontend UI (:5173)
cd opspulse/client
npm run dev
```

### Seeding Demo Data

The seed script (`server/src/utils/seed.js`) is **idempotent** — running it multiple times resets only the demo user's records and produces a clean snapshot without touching other accounts.

```bash
# Manual local setup
cd opspulse/server
npm run seed

# Or inside the running Docker container
docker compose exec server npm run seed
```

**Demo Credentials:**
- **Email:** `demo@opspulse.dev`
- **Password:** `DemoPass@123`

What `npm run seed` creates:
- **5 sample monitors:** 3 `UP` (`Core Auth API`, `Public Posts Catalog`, `Edge Status Probe`), 1 `DEGRADED` (`Analytics Pipeline Webhook`), and 1 `DOWN` (`Payment Gateway Callback`)
- **150 `CheckLog` records:** 30 time-spaced samples per monitor spanning ~24 hours
- **2 incidents:** 1 `OPEN` (`CRITICAL`, `failureCount: 3` on `Payment Gateway Callback`) and 1 historical `RESOLVED` (`HIGH`, `failureCount: 2` on `Public Posts Catalog` with multi-step runbook notes)

### Running Automated Tests

The backend test suite uses **Jest + Supertest + `mongodb-memory-server`**, so no running local MongoDB server is required:

```bash
cd opspulse/server
npm test
```

Latest verified test run:

```text
> opspulse-server@1.0.0 test
> jest --runInBand --forceExit

PASS tests/monitors.test.js (6.7 s)
PASS tests/auth.test.js
PASS tests/incidents.test.js

Test Suites: 3 passed, 3 total
Tests:       21 passed, 21 total
Snapshots:   0 total
Time:        12.443 s
Ran all test suites.
```

---

## 7. Screenshots

| View | Screenshot |
| --- | --- |
| **Dashboard Overview** | <img width="1517" height="130" alt="image" src="https://github.com/user-attachments/assets/63c6219e-5928-4813-8f7f-1d0c637248d8" />

|
| **Monitor Detail & 24h Latency Chart** | <img width="1583" height="948" alt="image" src="https://github.com/user-attachments/assets/e06b9a04-02ea-48c6-b08f-0b0fd56c0da4" />

 |
| **Incident Drawer & Runbook Notes** | <img width="1917" height="945" alt="image" src="https://github.com/user-attachments/assets/e8b4ff5c-48b7-4b51-8bf0-d1479e8e5894" />
|
| **Backend Jest Tests Passing** | <img width="1386" height="297" alt="image" src="https://github.com/user-attachments/assets/bf31d748-7b93-47b0-9071-2e93b2d43149" />

 |

---

## 8. AI Development Experience

Throughout the build, AI coding assistance accelerated boilerplate scaffolding, edge-case hardening, and test generation, while architecture decisions, security boundaries, and verification remained human-directed.

> **Note on `frigga.code0`:** During the assessment window, access to **`frigga.code0`** encountered a subscription requirement that prevented using it directly in the IDE. I documented the AI-assisted workflow transparently below and am happy to demonstrate the same workflow live using **`frigga.code0`** if an evaluation or trial key is provided.

Key takeaways from working with AI on OpsPulse:
- **High leverage on well-scoped specs:** Providing explicit constraints (e.g., `app.js` vs `server.js` separation, CIDR blocks for SSRF defense, exact API envelope shape) produced clean, idiomatic code on the first pass.
- **Verification is non-negotiable:** Every security rule (IPv4-mapped IPv6 bypasses, `ownerId` scoping), MongoDB aggregation field, and Docker healthcheck was independently verified through automated tests and CLI inspection.
- **Faster iteration on documentation & DX:** AI helped generate consistent Zod validators, structured seed fixtures, and clear Mermaid architecture diagrams while keeping naming aligned across client and server.

---

## 9. AI-Assisted Development Tasks

| # | Development Activity | How AI Assisted | What I Independently Verified | Final Outcome |
| --- | --- | --- | --- | --- |
| 1 | **Mongoose schemas & indexes** | Drafted `User`, `Monitor`, `CheckLog`, and `Incident` schemas with status enums, timestamps, and compound indexes for `ownerId` + time-range queries. | Checked field constraints, unique email index, enum consistency across validators/services, and confirmed idempotent upsert/cleanup in `seed.js`. | Clean, normalized data model supporting fast per-user queries and 24h rollups. |
| 2 | **Live pinger & SSRF guard** | Generated `pingerService.js` probe execution and `urlSafety.js` IPv4/IPv6 CIDR parsing (including `::ffff:0:0/96`, NAT64, 6to4, and cloud metadata blocks). | Reviewed `ALLOW_LOCAL_TARGETS` dynamic env lookup, protocol restriction (`http:`/`https:`), and blocked host edge cases (`localhost`, `169.254.169.254`, private CIDRs). | Outbound probes safely handle timeouts/errors while blocking internal network targets. |
| 3 | **Incident deduplication state machine** | Implemented logic to open an incident on failure, increment `failureCount` on consecutive failures without creating duplicates, and auto-resolve with `durationSeconds` on recovery. | Verified transitions via `incidents.test.js` covering repeated failures, status updates (`OPEN` → `INVESTIGATING` → `RESOLVED`), and runbook note persistence. | Reliable incident lifecycle preventing alert fatigue during sustained outages. |
| 4 | **MongoDB 24h uptime aggregation** | Authored the `$facet` pipeline in `monitorService.js` calculating per-monitor and overall `uptime24h` and `avgLatency24h` alongside open incident counts. | Confirmed `ObjectId` casting in `$match`, `DEGRADED` treated as reachable (`['UP', 'DEGRADED']`), and `null` handling when a monitor has zero checks in the window. | Single-round-trip analytics powering dashboard KPIs and monitor cards. |
| 5 | **Jest/Supertest & Docker setup** | Scaffolded `tests/setup.js` (`mongodb-memory-server`), 3 integration test suites, multi-service `docker-compose.yml`, and Alpine Dockerfiles. | Ran `npm test` (3/3 suites, 21/21 tests passed in 12.443 s), ran `docker compose config` (exit code 0), and checked `.gitignore`, healthchecks, and `--host 0.0.0.0` binding. | Reproducible test suite and validated 1-command containerized startup. |

### Known Limitations & Future Improvements

- **Single-node scheduler:** `node-cron` runs inside the API process. For horizontal scaling across multiple replicas, move scheduling to a dedicated worker backed by Redis/BullMQ with distributed locking.
- **DNS rebinding defense:** `urlSafety.js` validates literal IPs and hostnames before request dispatch; a production hardening step would resolve DNS prior to connection and pin the validated IP on a custom HTTP/HTTPS agent.
- **Alert notifications:** Incidents are tracked in-app only; future iterations can add webhook, Slack, email, and PagerDuty alert dispatchers on state transitions.
- **Log retention (TTL):** `CheckLog` documents grow indefinitely; adding a MongoDB TTL index (e.g., 30-day expiry) or rolling archive strategy will bound storage in long-running deployments.
- **Production frontend build:** `client/Dockerfile` runs the Vite dev server for streamlined local Compose DX. For production deployment, switch to a multi-stage build serving `client/dist` via Nginx.
