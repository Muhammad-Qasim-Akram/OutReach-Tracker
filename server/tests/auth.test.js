jest.mock('../src/models/User', () => ({
  findOne: jest.fn(),
  findById: jest.fn(),
}));

const bcrypt = require('bcryptjs');
const express = require('express');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const User = require('../src/models/User');
const app = require('../src/app');
const { requireAuth, requireAssociate, requireLead } = require('../src/middleware/auth');

const secret = 'test-only-secret-with-enough-entropy';
const activeAssociate = {
  _id: 'associate-id',
  name: 'A. User',
  email: 'a.user@example.test',
  role: 'associate',
  isActive: true,
  passwordHash: '',
};

function dbUserResult(user) {
  return { select: jest.fn().mockResolvedValue(user) };
}

function tokenFor(userId = activeAssociate._id) {
  return jwt.sign({ sub: userId }, secret, { expiresIn: '10m' });
}

describe('authentication and role authorization', () => {
  beforeAll(() => {
    process.env.JWT_SECRET = secret;
    process.env.JWT_EXPIRES_IN = '10m';
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('login validates input and returns an expiring token with safe user fields', async () => {
    const user = { ...activeAssociate, passwordHash: await bcrypt.hash('correct-password', 4) };
    User.findOne.mockReturnValue(dbUserResult(user));

    const response = await request(app).post('/api/auth/login').send({
      email: ' A.USER@EXAMPLE.TEST ',
      password: 'correct-password',
      role: 'lead',
    });

    expect(response.status).toBe(200);
    expect(User.findOne).toHaveBeenCalledWith({ email: 'a.user@example.test' });
    expect(response.body.user).toEqual({
      id: activeAssociate._id,
      name: activeAssociate.name,
      email: activeAssociate.email,
      role: 'associate',
    });
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');
    expect(jwt.verify(response.body.token, secret).sub).toBe(activeAssociate._id);
    expect(jwt.verify(response.body.token, secret).exp).toBeDefined();
  });

  test('login rejects invalid input and invalid credentials without leaking account details', async () => {
    const invalidInput = await request(app).post('/api/auth/login').send({ email: 'bad', password: '' });
    expect(invalidInput.status).toBe(400);
    expect(User.findOne).not.toHaveBeenCalled();

    User.findOne.mockReturnValue(dbUserResult({ ...activeAssociate, passwordHash: 'not-a-match' }));
    const invalidCredentials = await request(app).post('/api/auth/login').send({
      email: activeAssociate.email,
      password: 'wrong-password',
    });
    expect(invalidCredentials.status).toBe(401);
    expect(invalidCredentials.body).toEqual({ error: 'Invalid email or password' });
  });

  test('database errors return a generic response without exposing internals', async () => {
    User.findOne.mockImplementation(() => {
      throw new Error('private database detail');
    });

    const response = await request(app).post('/api/auth/login').send({
      email: activeAssociate.email,
      password: 'password',
    });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: 'Internal server error' });
    expect(JSON.stringify(response.body)).not.toContain('private database detail');
  });

  test('me rejects missing and invalid tokens, and returns only safe fields for a valid token', async () => {
    const missing = await request(app).get('/api/auth/me');
    expect(missing.status).toBe(401);

    const invalid = await request(app).get('/api/auth/me').set('Authorization', 'Bearer invalid-token');
    expect(invalid.status).toBe(401);

    User.findById.mockReturnValue(dbUserResult(activeAssociate));
    const valid = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${tokenFor()}`);
    expect(valid.status).toBe(200);
    expect(valid.body.user).toEqual({
      id: activeAssociate._id,
      name: activeAssociate.name,
      email: activeAssociate.email,
      role: 'associate',
    });
    expect(JSON.stringify(valid.body)).not.toContain('passwordHash');
    expect(User.findById.mock.results[0].value.select).toHaveBeenCalledWith('name email role +isActive');

    const expiredToken = jwt.sign({ sub: activeAssociate._id }, secret, { expiresIn: -10 });
    const expired = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${expiredToken}`);
    expect(expired.status).toBe(401);
  });

  test('middleware rejects missing and inactive database users', async () => {
    User.findById.mockReturnValue(dbUserResult(null));
    const missingUser = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${tokenFor()}`);
    expect(missingUser.status).toBe(401);

    User.findById.mockReturnValue(dbUserResult({ ...activeAssociate, isActive: false }));
    const inactiveUser = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${tokenFor()}`);
    expect(inactiveUser.status).toBe(401);
  });

  test('associate and lead guards enforce their roles on protected routes', async () => {
    const roleApp = express();
    roleApp.get('/associate', requireAuth, requireAssociate, (req, res) => res.json({ ok: true }));
    roleApp.get('/lead', requireAuth, requireLead, (req, res) => res.json({ ok: true }));
    User.findById.mockReturnValue(dbUserResult(activeAssociate));

    const associateAllowed = await request(roleApp).get('/associate').set('Authorization', `Bearer ${tokenFor()}`);
    const associateDenied = await request(roleApp).get('/lead').set('Authorization', `Bearer ${tokenFor()}`);
    expect(associateAllowed.status).toBe(200);
    expect(associateDenied.status).toBe(403);

    const lead = { ...activeAssociate, role: 'lead' };
    User.findById.mockReturnValue(dbUserResult(lead));
    const leadAllowed = await request(roleApp).get('/lead').set('Authorization', `Bearer ${tokenFor()}`);
    const leadDenied = await request(roleApp).get('/associate').set('Authorization', `Bearer ${tokenFor()}`);
    expect(leadAllowed.status).toBe(200);
    expect(leadDenied.status).toBe(403);
  });

  test('logout makes no revocation claim and signup is not exposed', async () => {
    const logout = await request(app).post('/api/auth/logout');
    expect(logout.status).toBe(200);
    expect(logout.body.message).toMatch(/discard the bearer token/i);
    const signup = await request(app).post('/api/auth/register').send({ role: 'lead' });
    expect(signup.status).toBe(404);
  });
});
