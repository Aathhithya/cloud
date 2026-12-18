const http = require('node:http');
const request = require('supertest');
const app = require('../src/app');
const Incident = require('../src/models/Incident');

async function registerUser(email, name = 'Incident Tester') {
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

describe('Incidents Deduplication, Auto-Resolution & Runbook API', () => {
  let targetServer;
  let targetPort;
  let mode = 'up';

  beforeAll(async () => {
    targetServer = http.createServer((req, res) => {
      if (mode === 'down') {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Service Unavailable' }));
        return;
      }

      if (mode === 'degraded') {
        const timer = setTimeout(() => {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, slow: true }));
        }, 140);
        req.on('close', () => clearTimeout(timer));
        return;
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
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

  beforeEach(() => {
    mode = 'up';
  });

  it('deduplicates consecutive DOWN probes across OPEN and INVESTIGATING and auto-resolves on UP and DEGRADED', async () => {
    const { token } = await registerUser('dedup@opspulse.dev');
    process.env.ALLOW_LOCAL_TARGETS = 'true';

    const monRes = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Checkout Service',
        url: `http://127.0.0.1:${targetPort}/health`,
        degradedThresholdMs: 50,
        timeoutMs: 3000,
      });
    const monitorId = monRes.body.data.monitor._id;

    // Ping 1 (DOWN) -> creates OPEN incident with failureCount: 1
    mode = 'down';
    const ping1 = await request(app)
      .post(`/api/monitors/${monitorId}/ping`)
      .set('Authorization', `Bearer ${token}`);
    expect(ping1.status).toBe(200);
    expect(ping1.body.data.incident).toEqual(
      expect.objectContaining({
        status: 'OPEN',
        severity: 'CRITICAL',
        failureCount: 1,
        resolvedAt: null,
        durationSeconds: null,
      })
    );
    const incidentId = ping1.body.data.incident._id;

    // Ping 2 (DOWN) -> increments failureCount to 2 on same incident
    const ping2 = await request(app)
      .post(`/api/monitors/${monitorId}/ping`)
      .set('Authorization', `Bearer ${token}`);
    expect(ping2.body.data.incident._id).toBe(incidentId);
    expect(ping2.body.data.incident.failureCount).toBe(2);

    // Transition to INVESTIGATING
    const ack = await request(app)
      .patch(`/api/incidents/${incidentId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'INVESTIGATING' });
    expect(ack.status).toBe(200);
    expect(ack.body.data.incident.status).toBe('INVESTIGATING');

    // Ping 3 (DOWN) -> still 1 active incident (INVESTIGATING, failureCount: 3)
    const ping3 = await request(app)
      .post(`/api/monitors/${monitorId}/ping`)
      .set('Authorization', `Bearer ${token}`);
    expect(ping3.body.data.incident._id).toBe(incidentId);
    expect(ping3.body.data.incident.status).toBe('INVESTIGATING');
    expect(ping3.body.data.incident.failureCount).toBe(3);
    expect(await Incident.countDocuments({ monitorId })).toBe(1);

    // Ping 4 (UP) -> auto-resolves incident
    mode = 'up';
    const ping4 = await request(app)
      .post(`/api/monitors/${monitorId}/ping`)
      .set('Authorization', `Bearer ${token}`);
    expect(ping4.body.data.monitor.status).toBe('UP');
    expect(ping4.body.data.incident.status).toBe('RESOLVED');
    expect(ping4.body.data.incident.resolvedAt).toBeTruthy();
    expect(ping4.body.data.incident.durationSeconds).toBeGreaterThanOrEqual(0);

    // Ping 5 (DOWN) -> opens a second incident, leaving first RESOLVED untouched
    mode = 'down';
    const ping5 = await request(app)
      .post(`/api/monitors/${monitorId}/ping`)
      .set('Authorization', `Bearer ${token}`);
    expect(ping5.body.data.incident._id).not.toBe(incidentId);
    expect(ping5.body.data.incident.status).toBe('OPEN');
    expect(ping5.body.data.incident.failureCount).toBe(1);
    expect(await Incident.countDocuments({ monitorId })).toBe(2);

    // Ping 6 (DEGRADED) -> auto-resolves second incident
    mode = 'degraded';
    const ping6 = await request(app)
      .post(`/api/monitors/${monitorId}/ping`)
      .set('Authorization', `Bearer ${token}`);
    expect(ping6.body.data.monitor.status).toBe('DEGRADED');
    expect(ping6.body.data.incident.status).toBe('RESOLVED');
    expect(ping6.body.data.incident.resolvedAt).not.toBeNull();
    expect(ping6.body.data.incident.durationSeconds).toBeGreaterThanOrEqual(0);
  });

  it('enforces tenant isolation, populates monitorId, supports filters, and handles runbook updates/reopen/validation', async () => {
    const userA = await registerUser('inca@opspulse.dev', 'Owner A');
    const userB = await registerUser('incb@opspulse.dev', 'Owner B');
    process.env.ALLOW_LOCAL_TARGETS = 'true';

    const monRes = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        name: 'Payments API',
        url: `http://127.0.0.1:${targetPort}/payments`,
      });
    const monitorId = monRes.body.data.monitor._id;

    mode = 'down';
    const pingDown = await request(app)
      .post(`/api/monitors/${monitorId}/ping`)
      .set('Authorization', `Bearer ${userA.token}`);
    const incidentId = pingDown.body.data.incident._id;

    // Tenant B isolation
    const listB = await request(app)
      .get('/api/incidents')
      .set('Authorization', `Bearer ${userB.token}`);
    expect(listB.status).toBe(200);
    expect(listB.body.data.incidents).toEqual([]);

    const getB = await request(app)
      .get(`/api/incidents/${incidentId}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(getB.status).toBe(404);
    expect(getB.body.error.code).toBe('NOT_FOUND');

    const patchB = await request(app)
      .patch(`/api/incidents/${incidentId}`)
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ runbookNotes: 'Unauthorized edit' });
    expect(patchB.status).toBe(404);
    expect(patchB.body.error.code).toBe('NOT_FOUND');

    // Population & query filters
    const listA = await request(app)
      .get(`/api/incidents?status=OPEN&monitorId=${monitorId}`)
      .set('Authorization', `Bearer ${userA.token}`);
    expect(listA.status).toBe(200);
    expect(listA.body.data.incidents).toHaveLength(1);
    expect(listA.body.data.incidents[0].monitorId).toEqual(
      expect.objectContaining({
        name: 'Payments API',
        method: 'GET',
        status: 'DOWN',
      })
    );

    const listResolvedEmpty = await request(app)
      .get('/api/incidents?status=RESOLVED')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(listResolvedEmpty.status).toBe(200);
    expect(listResolvedEmpty.body.data.incidents).toEqual([]);

    // Manual runbook update & resolve
    const resolved = await request(app)
      .patch(`/api/incidents/${incidentId}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        severity: 'HIGH',
        runbookNotes: 'Restarted upstream worker',
        status: 'RESOLVED',
      });
    expect(resolved.status).toBe(200);
    expect(resolved.body.data.incident.severity).toBe('HIGH');
    expect(resolved.body.data.incident.runbookNotes).toBe('Restarted upstream worker');
    expect(resolved.body.data.incident.status).toBe('RESOLVED');
    expect(resolved.body.data.incident.resolvedAt).toBeTruthy();
    expect(resolved.body.data.incident.durationSeconds).toBeGreaterThanOrEqual(0);

    // Reopen clears resolvedAt & durationSeconds
    const reopened = await request(app)
      .patch(`/api/incidents/${incidentId}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ status: 'OPEN' });
    expect(reopened.status).toBe(200);
    expect(reopened.body.data.incident.status).toBe('OPEN');
    expect(reopened.body.data.incident.resolvedAt).toBeNull();
    expect(reopened.body.data.incident.durationSeconds).toBeNull();

    // Validation & Auth errors
    const emptyPatch = await request(app)
      .patch(`/api/incidents/${incidentId}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({});
    expect(emptyPatch.status).toBe(400);
    expect(emptyPatch.body.error.code).toBe('VALIDATION_ERROR');

    const badStatus = await request(app)
      .patch(`/api/incidents/${incidentId}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ status: 'CLOSED' });
    expect(badStatus.status).toBe(400);
    expect(badStatus.body.error.code).toBe('VALIDATION_ERROR');

    const badSeverity = await request(app)
      .patch(`/api/incidents/${incidentId}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ severity: 'URGENT' });
    expect(badSeverity.status).toBe(400);
    expect(badSeverity.body.error.code).toBe('VALIDATION_ERROR');

    const badId = await request(app)
      .get('/api/incidents/not-an-object-id')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(badId.status).toBe(400);
    expect(badId.body.error.code).toBe('VALIDATION_ERROR');

    const noAuth = await request(app).get('/api/incidents');
    expect(noAuth.status).toBe(401);
    expect(noAuth.body.error.code).toBe('UNAUTHORIZED');
  });
});
