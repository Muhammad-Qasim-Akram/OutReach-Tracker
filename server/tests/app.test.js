const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');

describe('backend foundation', () => {
  afterAll(async () => {
    await mongoose.disconnect();
  });

  test('health reports database availability', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ status: 'unavailable', database: 'disconnected' });
  });

  test('JSON parsing and CORS are configured', async () => {
    const malformedJson = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{');
    const response = await request(app)
      .options('/api/health')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'GET');

    expect(malformedJson.status).toBe(400);
    expect(malformedJson.body).toEqual({ error: 'Invalid request' });
    expect(response.headers['access-control-allow-origin']).toBe('*');
    expect(response.status).toBe(204);
  });

  test('unknown routes return the centralized 404 response', async () => {
    const response = await request(app).get('/missing');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Not found' });
  });
});
