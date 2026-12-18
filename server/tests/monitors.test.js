const http = require('node:http');
const request = require('supertest');
const app = require('../src/app');
const Monitor = require('../src/models/Monitor');
const CheckLog = require('../src/models/CheckLog');
const Incident = require('../src/models/Incident');
const healthCheckWorker = require('../src/jobs/healthCheckWorker');

async function registerUser(email, name = 'Test Operator') {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'Password@123',
  });
  return {
    token: res.body.data.token,
    user: res.body.data.user,
  };
}

describe('Monitors, SSRF, Health Classification & 24h Aggregation API', () => {
  let targetServer;
  let targetPort;
  let requestCounts;

  beforeAll(async () => {
    requestCounts = { up: 0, slow: 0, status: 0, redirect: 0, hang: 0 };

    targetServer = http.createServer((req, res) => {
      const parsed = new URL(req.url, 'http://127.0.0.1');
      const pathname = parsed.pathname;

      if (pathname === '/up') {
        requestCounts.up += 1;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        if (req.method === 'HEAD') {
          res.end();
        } else {
          res.end(JSON.stringify({ ok: true }));
        }
        return;
      }

      if (pathname === '/slow') {
        requestCounts.slow += 1;
        const delayMs = Number(parsed.searchParams.get('ms') || '180');
        const timer = setTimeout(() => {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ slow: true }));
        }, delayMs);
        req.on('close', () => clearTimeout(timer));
        return;
      }

      if (pathname.startsWith('/status/')) {
        requestCounts.status += 1;
        const code = Number(pathname.split('/')[2]) || 200;
        res.writeHead(code, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ code }));
        return;
      }

      if (pathname === '/redirect-ssrf') {
        requestCounts.redirect += 1;
        res.writeHead(302, {
          Location: 'http://169.254.169.254/latest/meta-data/',
        });
        res.end();
        return;
      }

      if (pathname === '/hang') {
        requestCounts.hang += 1;
        req.on('close', () => {
          // client aborted/timed out
        });
        return;
      }

      res.writeHead(404);
      res.end();
    });

    await new Promise((resolve) => {
      targetServer.listen(0, '127.0.0.1', () => {
        targetPort = targetServer.address().port;
        resolve();
      });
    });
  });

  afterAll(async () => {
    if (targetServer) {
      targetServer.closeAllConnections?.();
      await new Promise((resolve) => targetServer.close(resolve));
    }
  });

  describe('Auth, Validation & Worker Guard', () => {
    it('disables cron scheduling when NODE_ENV=test', () => {
      expect(healthCheckWorker.start()).toBeNull();
      expect(healthCheckWorker.getStatus().isScheduled).toBe(false);
    });

    it('rejects unauthenticated requests with 401 UNAUTHORIZED', async () => {
      const getRes = await request(app).get('/api/monitors');
      expect(getRes.status).toBe(401);
      expect(getRes.body.error.code).toBe('UNAUTHORIZED');

      const postRes = await request(app).post('/api/monitors').send({
        name: 'No Auth',
        url: 'https://example.com',
      });
      expect(postRes.status).toBe(401);
      expect(postRes.body.error.code).toBe('UNAUTHORIZED');
    });

    it('creates monitor with default values and enforces Zod validation rules', async () => {
      const { token } = await registerUser('val@opspulse.dev');

      const created = await request(app)
        .post('/api/monitors')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Public API',
          url: 'https://example.com/health',
        });

      expect(created.status).toBe(201);
      expect(created.body.success).toBe(true);
      expect(created.body.data.monitor).toEqual(
        expect.objectContaining({
          name: 'Public API',
          url: 'https://example.com/health',
          method: 'GET',
          intervalSeconds: 60,
          timeoutMs: 5000,
          expectedStatus: 200,
          degradedThresholdMs: 1500,
          status: 'PENDING',
          isActive: true,
        })
      );

      const monitorId = created.body.data.monitor._id;

      const invalidPayloads = [
        { name: '', url: 'https://example.com' },
        { name: 'a'.repeat(101), url: 'https://example.com' },
        { name: 'Bad Method', url: 'https://example.com', method: 'POST' },
        { name: 'Bad Interval', url: 'https://example.com', intervalSeconds: 45 },
        { name: 'Low Timeout', url: 'https://example.com', timeoutMs: 500 },
        { name: 'High Timeout', url: 'https://example.com', timeoutMs: 20000 },
        { name: 'Low Status', url: 'https://example.com', expectedStatus: 99 },
        { name: 'High Status', url: 'https://example.com', expectedStatus: 600 },
        { name: 'Low Threshold', url: 'https://example.com', degradedThresholdMs: 10 },
      ];

      for (const payload of invalidPayloads) {
        const res = await request(app)
          .post('/api/monitors')
          .set('Authorization', `Bearer ${token}`)
          .send(payload);
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }

      const emptyPatch = await request(app)
        .patch(`/api/monitors/${monitorId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({});
      expect(emptyPatch.status).toBe(400);
      expect(emptyPatch.body.error.code).toBe('VALIDATION_ERROR');

      const badId = await request(app)
        .get('/api/monitors/bad-id')
        .set('Authorization', `Bearer ${token}`);
      expect(badId.status).toBe(400);
      expect(badId.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('SSRF Guard (ALLOW_LOCAL_TARGETS false vs true)', () => {
    it('blocks unsafe protocols, localhost, loopback, metadata, and RFC1918 ranges when ALLOW_LOCAL_TARGETS=false', async () => {
      const { token } = await registerUser('ssrf@opspulse.dev');
      process.env.ALLOW_LOCAL_TARGETS = 'false';

      const unsafeUrls = [
        'ftp://example.com',
        'javascript:alert(1)',
        'http://localhost:5000',
        'http://127.0.0.1:5000',
        'http://0.0.0.0:5000',
        'http://[::1]:5000',
        'http://10.0.0.1',
        'http://169.254.169.254/latest/meta-data/',
        'http://192.168.1.1',
        'http://172.16.0.1',
        'http://172.31.255.254',
        'http://[::ffff:127.0.0.1]',
      ];

      for (const url of unsafeUrls) {
        const res = await request(app)
          .post('/api/monitors')
          .set('Authorization', `Bearer ${token}`)
          .send({ name: 'Unsafe Target', url });

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('UNSAFE_URL');
      }

      const publicBoundary = await request(app)
        .post('/api/monitors')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Boundary Public IP', url: 'http://172.32.0.1/health' });
      expect(publicBoundary.status).toBe(201);

      const patchUnsafe = await request(app)
        .patch(`/api/monitors/${publicBoundary.body.data.monitor._id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ url: 'http://169.254.169.254/latest/meta-data/' });
      expect(patchUnsafe.status).toBe(400);
      expect(patchUnsafe.body.error.code).toBe('UNSAFE_URL');
    });

    it('allows http://127.0.0.1 when ALLOW_LOCAL_TARGETS=true while still blocking ftp://', async () => {
      const { token } = await registerUser('ssrf-local@opspulse.dev');
      process.env.ALLOW_LOCAL_TARGETS = 'true';

      const okLocal = await request(app)
        .post('/api/monitors')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Local Probe', url: `http://127.0.0.1:${targetPort}/up` });
      expect(okLocal.status).toBe(201);

      const badProtocol = await request(app)
        .post('/api/monitors')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'FTP Local', url: 'ftp://127.0.0.1/test' });
      expect(badProtocol.status).toBe(400);
      expect(badProtocol.body.error.code).toBe('UNSAFE_URL');
    });
  });

  describe('Multi-Tenant Isolation & Cascade Delete', () => {
    it('isolates monitors across users with 404 and cascades CheckLog + Incident deletes', async () => {
      const userA = await registerUser('usera@opspulse.dev', 'User A');
      const userB = await registerUser('userb@opspulse.dev', 'User B');

      const created = await request(app)
        .post('/api/monitors')
        .set('Authorization', `Bearer ${userA.token}`)
        .send({ name: 'Tenant A Monitor', url: 'https://example.com/a' });

      const monitorId = created.body.data.monitor._id;
      const ownerAId = userA.user._id || userA.user.id;

      await CheckLog.create({
        monitorId,
        ownerId: ownerAId,
        status: 'DOWN',
        statusCode: 503,
        latencyMs: 120,
        errorMessage: 'Outage',
      });
      await Incident.create({
        monitorId,
        ownerId: ownerAId,
        status: 'OPEN',
        severity: 'CRITICAL',
        errorSummary: 'Outage',
        failureCount: 1,
      });

      const listB = await request(app)
        .get('/api/monitors')
        .set('Authorization', `Bearer ${userB.token}`);
      expect(listB.status).toBe(200);
      expect(listB.body.data.monitors).toEqual([]);
      expect(listB.body.data.kpis.totalMonitors).toBe(0);

      for (const reqCall of [
        request(app).get(`/api/monitors/${monitorId}`),
        request(app).patch(`/api/monitors/${monitorId}`).send({ name: 'Hijack' }),
        request(app).delete(`/api/monitors/${monitorId}`),
        request(app).post(`/api/monitors/${monitorId}/ping`),
      ]) {
        const res = await reqCall.set('Authorization', `Bearer ${userB.token}`);
        expect(res.status).toBe(404);
        expect(res.body.error.code).toBe('NOT_FOUND');
      }

      const stillExists = await Monitor.findById(monitorId);
      expect(stillExists).not.toBeNull();

      const delA = await request(app)
        .delete(`/api/monitors/${monitorId}`)
        .set('Authorization', `Bearer ${userA.token}`);
      expect(delA.status).toBe(200);
      expect(String(delA.body.data.deletedId)).toBe(String(monitorId));

      expect(await CheckLog.countDocuments({ monitorId })).toBe(0);
      expect(await Incident.countDocuments({ monitorId })).toBe(0);
    });
  });

  describe('Pause/Resume Sync & Search/Status Filtering', () => {
    it('syncs isActive with PAUSED/PENDING and filters by search and status', async () => {
      const { token } = await registerUser('filter@opspulse.dev');

      const m1 = await request(app)
        .post('/api/monitors')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Billing Gateway', url: 'https://billing.example.com/health' });
      const m2 = await request(app)
        .post('/api/monitors')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Search Engine', url: 'https://search.example.com/ping' });

      const m1Id = m1.body.data.monitor._id;
      const m2Id = m2.body.data.monitor._id;

      const paused = await request(app)
        .patch(`/api/monitors/${m1Id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ isActive: false });
      expect(paused.status).toBe(200);
      expect(paused.body.data.monitor.isActive).toBe(false);
      expect(paused.body.data.monitor.status).toBe('PAUSED');

      const pausedList = await request(app)
        .get('/api/monitors?status=PAUSED')
        .set('Authorization', `Bearer ${token}`);
      expect(pausedList.status).toBe(200);
      expect(pausedList.body.data.monitors).toHaveLength(1);
      expect(pausedList.body.data.monitors[0]._id).toBe(m1Id);

      const searchList = await request(app)
        .get('/api/monitors?search=search.example')
        .set('Authorization', `Bearer ${token}`);
      expect(searchList.status).toBe(200);
      expect(searchList.body.data.monitors).toHaveLength(1);
      expect(searchList.body.data.monitors[0]._id).toBe(m2Id);

      const resumed = await request(app)
        .patch(`/api/monitors/${m1Id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ isActive: true });
      expect(resumed.status).toBe(200);
      expect(resumed.body.data.monitor.isActive).toBe(true);
      expect(resumed.body.data.monitor.status).toBe('PENDING');
    });
  });

  describe('Health Classification via POST /api/monitors/:id/ping', () => {
    it('classifies UP, HEAD, custom expectedStatus, DEGRADED, DOWN (503/timeout/302), and dynamic SSRF block', async () => {
      const { token } = await registerUser('pinger@opspulse.dev');
      process.env.ALLOW_LOCAL_TARGETS = 'true';

      // 1. GET /up -> UP
      const upMon = await request(app)
        .post('/api/monitors')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Up Service', url: `http://127.0.0.1:${targetPort}/up` });
      const upPing = await request(app)
        .post(`/api/monitors/${upMon.body.data.monitor._id}/ping`)
        .set('Authorization', `Bearer ${token}`);
      expect(upPing.status).toBe(200);
      expect(upPing.body.data.monitor.status).toBe('UP');
      expect(upPing.body.data.checkLog.status).toBe('UP');
      expect(upPing.body.data.checkLog.statusCode).toBe(200);
      expect(upPing.body.data.incident).toBeNull();

      // 2. HEAD /up & GET /status/204 -> UP
      const headMon = await request(app)
        .post('/api/monitors')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Head Service',
          url: `http://127.0.0.1:${targetPort}/up`,
          method: 'HEAD',
        });
      const headPing = await request(app)
        .post(`/api/monitors/${headMon.body.data.monitor._id}/ping`)
        .set('Authorization', `Bearer ${token}`);
      expect(headPing.body.data.monitor.status).toBe('UP');

      const mon204 = await request(app)
        .post('/api/monitors')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: '204 Service',
          url: `http://127.0.0.1:${targetPort}/status/204`,
          expectedStatus: 204,
        });
      const ping204 = await request(app)
        .post(`/api/monitors/${mon204.body.data.monitor._id}/ping`)
        .set('Authorization', `Bearer ${token}`);
      expect(ping204.body.data.monitor.status).toBe('UP');
      expect(ping204.body.data.checkLog.statusCode).toBe(204);

      // 3. GET /slow?ms=180 (threshold 50ms) -> DEGRADED
      const slowMon = await request(app)
        .post('/api/monitors')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Slow Service',
          url: `http://127.0.0.1:${targetPort}/slow?ms=180`,
          degradedThresholdMs: 50,
          timeoutMs: 3000,
        });
      const slowPing = await request(app)
        .post(`/api/monitors/${slowMon.body.data.monitor._id}/ping`)
        .set('Authorization', `Bearer ${token}`);
      expect(slowPing.body.data.monitor.status).toBe('DEGRADED');
      expect(slowPing.body.data.checkLog.status).toBe('DEGRADED');
      expect(slowPing.body.data.checkLog.latencyMs).toBeGreaterThan(50);

      // 4. GET /status/503 -> DOWN + OPEN incident
      const errMon = await request(app)
        .post('/api/monitors')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: '503 Service',
          url: `http://127.0.0.1:${targetPort}/status/503`,
        });
      const errPing = await request(app)
        .post(`/api/monitors/${errMon.body.data.monitor._id}/ping`)
        .set('Authorization', `Bearer ${token}`);
      expect(errPing.body.data.monitor.status).toBe('DOWN');
      expect(errPing.body.data.checkLog.statusCode).toBe(503);
      expect(errPing.body.data.incident).toEqual(
        expect.objectContaining({
          status: 'OPEN',
          failureCount: 1,
        })
      );

      // 5. GET /hang (timeoutMs: 1000) -> DOWN with null statusCode & errorMessage
      const hangMon = await request(app)
        .post('/api/monitors')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Hang Service',
          url: `http://127.0.0.1:${targetPort}/hang`,
          timeoutMs: 1000,
        });
      const hangPing = await request(app)
        .post(`/api/monitors/${hangMon.body.data.monitor._id}/ping`)
        .set('Authorization', `Bearer ${token}`);
      expect(hangPing.body.data.monitor.status).toBe('DOWN');
      expect(hangPing.body.data.checkLog.statusCode).toBeNull();
      expect(hangPing.body.data.checkLog.errorMessage).toBeTruthy();

      // 6. GET /redirect-ssrf -> maxRedirects: 0 -> DOWN with statusCode 302
      const redirMon = await request(app)
        .post('/api/monitors')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Redirect SSRF Service',
          url: `http://127.0.0.1:${targetPort}/redirect-ssrf`,
        });
      const redirPing = await request(app)
        .post(`/api/monitors/${redirMon.body.data.monitor._id}/ping`)
        .set('Authorization', `Bearer ${token}`);
      expect(redirPing.body.data.monitor.status).toBe('DOWN');
      expect(redirPing.body.data.checkLog.statusCode).toBe(302);

      // 7. Dynamic SSRF re-check: flip ALLOW_LOCAL_TARGETS='false' before pinging
      const hitsBefore = requestCounts.up;
      process.env.ALLOW_LOCAL_TARGETS = 'false';
      const blockedPing = await request(app)
        .post(`/api/monitors/${upMon.body.data.monitor._id}/ping`)
        .set('Authorization', `Bearer ${token}`);
      expect(blockedPing.status).toBe(200);
      expect(requestCounts.up).toBe(hitsBefore);
      expect(blockedPing.body.data.monitor.status).toBe('DOWN');
      expect(blockedPing.body.data.checkLog.statusCode).toBeNull();
      expect(blockedPing.body.data.checkLog.errorMessage).toMatch(/SSRF/i);
    });
  });

  describe('24h MongoDB Aggregation & KPIs', () => {
    it('returns non-NaN defaults for 0-log PENDING monitors and computes 24h uptime/latency excluding >24h logs', async () => {
      const { token, user } = await registerUser('agg@opspulse.dev');
      const ownerId = user._id || user.id;

      const emptyMonRes = await request(app)
        .post('/api/monitors')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Empty Monitor', url: 'https://example.com/empty' });
      const emptyId = emptyMonRes.body.data.monitor._id;

      const emptyDetail = await request(app)
        .get(`/api/monitors/${emptyId}`)
        .set('Authorization', `Bearer ${token}`);
      expect(emptyDetail.status).toBe(200);
      expect(emptyDetail.body.data.stats24h).toEqual({
        uptime24h: null,
        avgLatency24h: null,
        minLatency24h: null,
        maxLatency24h: null,
        totalChecks24h: 0,
      });

      const activeMonRes = await request(app)
        .post('/api/monitors')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Active Monitor', url: 'https://example.com/active' });
      const activeId = activeMonRes.body.data.monitor._id;

      await Monitor.updateOne({ _id: activeId }, { $set: { status: 'UP' } });

      const now = Date.now();
      await CheckLog.insertMany([
        {
          monitorId: activeId,
          ownerId,
          status: 'UP',
          statusCode: 200,
          latencyMs: 100,
          checkedAt: new Date(now - 60 * 60 * 1000),
        },
        {
          monitorId: activeId,
          ownerId,
          status: 'UP',
          statusCode: 200,
          latencyMs: 200,
          checkedAt: new Date(now - 50 * 60 * 1000),
        },
        {
          monitorId: activeId,
          ownerId,
          status: 'DEGRADED',
          statusCode: 200,
          latencyMs: 600,
          checkedAt: new Date(now - 40 * 60 * 1000),
        },
        {
          monitorId: activeId,
          ownerId,
          status: 'DOWN',
          statusCode: 503,
          latencyMs: 300,
          errorMessage: '503',
          checkedAt: new Date(now - 30 * 60 * 1000),
        },
        {
          monitorId: activeId,
          ownerId,
          status: 'DOWN',
          statusCode: 500,
          latencyMs: 9000,
          errorMessage: 'Old log outside 24h window',
          checkedAt: new Date(now - 26 * 60 * 60 * 1000),
        },
      ]);

      const listRes = await request(app)
        .get('/api/monitors')
        .set('Authorization', `Bearer ${token}`);
      expect(listRes.status).toBe(200);

      const activeRow = listRes.body.data.monitors.find((m) => m._id === activeId);
      expect(activeRow.totalChecks24h).toBe(4);
      expect(activeRow.uptime24h).toBe(75);
      expect(activeRow.avgLatency24h).toBe(300);

      expect(listRes.body.data.kpis).toEqual({
        totalMonitors: 2,
        upCount: 1,
        avgUptime24h: 75,
        avgLatency24h: 300,
        openIncidents: 0,
      });

      const detailRes = await request(app)
        .get(`/api/monitors/${activeId}`)
        .set('Authorization', `Bearer ${token}`);
      expect(detailRes.status).toBe(200);
      expect(detailRes.body.data.stats24h).toEqual({
        uptime24h: 75,
        avgLatency24h: 300,
        minLatency24h: 100,
        maxLatency24h: 600,
        totalChecks24h: 4,
      });
      // recentLogs ordered newest-first
      const logs = detailRes.body.data.recentLogs;
      expect(logs).toHaveLength(5);
      expect(new Date(logs[0].checkedAt).getTime()).toBeGreaterThanOrEqual(
        new Date(logs[1].checkedAt).getTime()
      );
    });
  });
});
