const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const User = require('../src/models/User');

describe('Health & Auth API', () => {
  describe('GET /api/health & 404 envelope', () => {
    it('returns 200 health status with connected dbState', async () => {
      const res = await request(app).get('/api/health');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toEqual(
        expect.objectContaining({
          status: 'ok',
          dbState: 'connected',
        })
      );
      expect(typeof res.body.data.uptimeSeconds).toBe('number');
      expect(typeof res.body.message).toBe('string');
    });

    it('returns standardized 404 NOT_FOUND envelope for unknown routes', async () => {
      const res = await request(app).get('/api/does-not-exist');

      expect(res.status).toBe(404);
      expect(res.body).toEqual({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: expect.any(String),
          details: null,
        },
      });
    });
  });

  describe('POST /api/auth/register', () => {
    it('registers a new user, normalizes email, omits passwordHash, and returns JWT', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice Ops',
        email: 'Alice@Example.COM',
        password: 'Secret@123',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(typeof res.body.message).toBe('string');
      expect(res.body.data.token).toBeTruthy();
      expect(res.body.data.user).toEqual(
        expect.objectContaining({
          name: 'Alice Ops',
          email: 'alice@example.com',
        })
      );
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it('rejects duplicate email registration (case-insensitive) with 409 CONFLICT', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'Secret@123',
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice Two',
        email: 'ALICE@example.com',
        password: 'Secret@123',
      });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('returns 400 VALIDATION_ERROR on invalid email, short password, missing fields, or malformed JSON', async () => {
      const badEmail = await request(app).post('/api/auth/register').send({
        name: 'Bob',
        email: 'not-an-email',
        password: 'Secret@123',
      });
      expect(badEmail.status).toBe(400);
      expect(badEmail.body.error.code).toBe('VALIDATION_ERROR');
      expect(Array.isArray(badEmail.body.error.details)).toBe(true);
      expect(badEmail.body.error.details.length).toBeGreaterThan(0);

      const shortPass = await request(app).post('/api/auth/register').send({
        email: 'bob@example.com',
        password: '123',
      });
      expect(shortPass.status).toBe(400);
      expect(shortPass.body.error.code).toBe('VALIDATION_ERROR');

      const missingPass = await request(app).post('/api/auth/register').send({
        email: 'bob@example.com',
      });
      expect(missingPass.status).toBe(400);
      expect(missingPass.body.error.code).toBe('VALIDATION_ERROR');

      const malformedJson = await request(app)
        .post('/api/auth/register')
        .set('Content-Type', 'application/json')
        .send('{"email": "broken');
      expect(malformedJson.status).toBe(400);
      expect(malformedJson.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Demo User',
        email: 'user@opspulse.dev',
        password: 'Password@123',
      });
    });

    it('authenticates valid credentials and omits passwordHash', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'USER@opspulse.dev',
        password: 'Password@123',
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeTruthy();
      expect(res.body.data.user.email).toBe('user@opspulse.dev');
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it('returns 401 UNAUTHORIZED for wrong password or unknown email', async () => {
      const wrongPass = await request(app).post('/api/auth/login').send({
        email: 'user@opspulse.dev',
        password: 'WrongPassword',
      });
      expect(wrongPass.status).toBe(401);
      expect(wrongPass.body.error.code).toBe('UNAUTHORIZED');

      const unknownEmail = await request(app).post('/api/auth/login').send({
        email: 'missing@opspulse.dev',
        password: 'Password@123',
      });
      expect(unknownEmail.status).toBe(401);
      expect(unknownEmail.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns 400 VALIDATION_ERROR on invalid email format or missing password', async () => {
      const badEmail = await request(app).post('/api/auth/login').send({
        email: 'bad-email',
        password: 'Password@123',
      });
      expect(badEmail.status).toBe(400);
      expect(badEmail.body.error.code).toBe('VALIDATION_ERROR');

      const missingPass = await request(app).post('/api/auth/login').send({
        email: 'user@opspulse.dev',
      });
      expect(missingPass.status).toBe(400);
      expect(missingPass.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns current authenticated user when provided valid Bearer JWT', async () => {
      const reg = await request(app).post('/api/auth/register').send({
        name: 'Me User',
        email: 'me@opspulse.dev',
        password: 'Password@123',
      });

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${reg.body.data.token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('me@opspulse.dev');
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it('rejects missing header, non-Bearer scheme, tampered JWT, expired JWT, and deleted user JWT with 401', async () => {
      const reg = await request(app).post('/api/auth/register').send({
        name: 'Temp User',
        email: 'temp@opspulse.dev',
        password: 'Password@123',
      });
      const userId = reg.body.data.user._id || reg.body.data.user.id;
      const validToken = reg.body.data.token;

      const missing = await request(app).get('/api/auth/me');
      expect(missing.status).toBe(401);
      expect(missing.body.error.code).toBe('UNAUTHORIZED');

      const basic = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Basic abc123');
      expect(basic.status).toBe(401);
      expect(basic.body.error.code).toBe('UNAUTHORIZED');

      const tampered = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(tampered.status).toBe(401);
      expect(tampered.body.error.code).toBe('UNAUTHORIZED');

      const expiredToken = jwt.sign(
        { sub: userId, email: 'temp@opspulse.dev' },
        process.env.JWT_SECRET,
        { expiresIn: -10 }
      );
      const expired = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(expired.status).toBe(401);
      expect(expired.body.error.code).toBe('UNAUTHORIZED');

      await User.deleteOne({ _id: userId });
      const deleted = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${validToken}`);
      expect(deleted.status).toBe(401);
      expect(deleted.body.error.code).toBe('UNAUTHORIZED');
    });
  });
});
