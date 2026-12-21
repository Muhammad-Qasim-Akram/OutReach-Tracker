jest.mock('../src/models/Agency', () => ({
  find: jest.fn(),
  create: jest.fn(),
  findOne: jest.fn(),
  findOneAndUpdate: jest.fn(),
  findOneAndDelete: jest.fn(),
  countDocuments: jest.fn(),
}));
jest.mock('../src/models/User', () => ({ findById: jest.fn() }));

const express = require('express');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const Agency = require('../src/models/Agency');
const User = require('../src/models/User');
const app = require('../src/app');

const secret = 'agency-test-secret-with-enough-entropy';
const associate = {
  _id: '64b000000000000000000001',
  name: 'Associate One',
  email: 'associate@example.test',
  role: 'associate',
  isActive: true,
};
const lead = {
  _id: '64b000000000000000000002',
  name: 'Lead User',
  email: 'lead@example.test',
  role: 'lead',
  isActive: true,
};
const agencyId = '64c000000000000000000001';
const agencyInput = {
  name: 'Example Agency',
  website: 'https://www.example.com/',
  country: 'Pakistan',
  contactName: 'Test Contact',
  contactEmail: 'CONTACT@EXAMPLE.TEST',
};

function tokenFor(user) {
  return jwt.sign({ sub: user._id }, secret, { expiresIn: '10m' });
}

function asUser(user) {
  User.findById.mockReturnValue({ select: jest.fn().mockResolvedValue(user) });
  return { Authorization: `Bearer ${tokenFor(user)}` };
}

function populatedQuery(value) {
  return { populate: jest.fn().mockResolvedValue(value) };
}

describe('agency API', () => {
  beforeAll(() => {
    process.env.JWT_SECRET = secret;
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('creates an agency with normalized website, server-assigned owner, and default stage', async () => {
    const created = {
      _id: agencyId,
      ...agencyInput,
      normalizedWebsite: 'example.com',
      contactEmail: 'contact@example.test',
      owner: associate._id,
      stage: 'found',
    };
    Agency.create.mockResolvedValue({ populate: jest.fn().mockResolvedValue(created) });

    const response = await request(app)
      .post('/api/agencies')
      .set(asUser(associate))
      .send(agencyInput);

    expect(response.status).toBe(201);
    expect(Agency.create).toHaveBeenCalledWith({
      ...agencyInput,
      contactEmail: 'contact@example.test',
      normalizedWebsite: 'example.com',
      owner: associate._id,
    });
    expect(response.body.agency.stage).toBe('found');
    expect(response.body.agency.owner).toBe(associate._id);
  });

  test('lead-created agencies default to the lead as owner', async () => {
    const created = { _id: agencyId, ...agencyInput, owner: lead._id, stage: 'found' };
    Agency.create.mockResolvedValue({ populate: jest.fn().mockResolvedValue(created) });

    const response = await request(app).post('/api/agencies').set(asUser(lead)).send(agencyInput);

    expect(response.status).toBe(201);
    expect(Agency.create).toHaveBeenCalledWith(expect.objectContaining({ owner: lead._id }));
    expect(response.body.agency.owner).toBe(lead._id);
  });

  test('associates list only their agencies while leads list team agencies', async () => {
    Agency.find.mockReturnValue({
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      populate: jest.fn().mockResolvedValue([]),
    });
    Agency.countDocuments.mockResolvedValue(0);

    const associateResponse = await request(app).get('/api/agencies').set(asUser(associate));
    expect(associateResponse.status).toBe(200);
    expect(associateResponse.body).toEqual({ data: [], pagination: { total: 0, page: 1, limit: 10, totalPages: 0 } });
    expect(Agency.find).toHaveBeenLastCalledWith({ owner: associate._id });

    const leadResponse = await request(app).get('/api/agencies').set(asUser(lead));
    expect(leadResponse.status).toBe(200);
    expect(Agency.find).toHaveBeenLastCalledWith({});
  });

  test('associates receive 404 for another associate agency read, update, and delete', async () => {
    Agency.findOne.mockReturnValue(populatedQuery(null));
    Agency.findOneAndUpdate.mockReturnValue(populatedQuery(null));
    Agency.findOneAndDelete.mockResolvedValue(null);

    const headers = asUser(associate);
    const read = await request(app).get(`/api/agencies/${agencyId}`).set(headers);
    const update = await request(app).put(`/api/agencies/${agencyId}`).set(headers).send(agencyInput);
    const remove = await request(app).delete(`/api/agencies/${agencyId}`).set(headers);

    expect(read.status).toBe(404);
    expect(update.status).toBe(404);
    expect(remove.status).toBe(404);
    expect(Agency.findOne).toHaveBeenCalledWith({ _id: agencyId, owner: associate._id });
    expect(Agency.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: agencyId, owner: associate._id },
      expect.objectContaining({ name: agencyInput.name }),
      { new: true, runValidators: true },
    );
    expect(Agency.findOneAndDelete).toHaveBeenCalledWith({ _id: agencyId, owner: associate._id });
  });

  test('lead can update and delete an agency without an owner restriction', async () => {
    Agency.findOneAndUpdate.mockReturnValue(populatedQuery({ _id: agencyId, ...agencyInput }));
    Agency.findOneAndDelete.mockResolvedValue({ _id: agencyId });

    const headers = asUser(lead);
    const update = await request(app).put(`/api/agencies/${agencyId}`).set(headers).send(agencyInput);
    const remove = await request(app).delete(`/api/agencies/${agencyId}`).set(headers);

    expect(update.status).toBe(200);
    expect(remove.status).toBe(200);
    expect(Agency.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: agencyId },
      expect.objectContaining({ name: agencyInput.name }),
      { new: true, runValidators: true },
    );
    expect(Agency.findOneAndDelete).toHaveBeenCalledWith({ _id: agencyId });
  });

  test('lead can read an agency without an owner restriction', async () => {
    Agency.findOne.mockReturnValue(populatedQuery({ _id: agencyId, ...agencyInput }));

    const response = await request(app).get(`/api/agencies/${agencyId}`).set(asUser(lead));

    expect(response.status).toBe(200);
    expect(Agency.findOne).toHaveBeenCalledWith({ _id: agencyId });
  });

  test('associate and lead transitions atomically record stage, actor, and time', async () => {
    Agency.findOne
      .mockResolvedValueOnce({ stage: 'found' })
      .mockResolvedValueOnce({ stage: 'replied' });
    Agency.findOneAndUpdate
      .mockReturnValueOnce(populatedQuery({ stage: 'contacted' }))
      .mockReturnValueOnce(populatedQuery({ stage: 'call' }));

    const associateResponse = await request(app).patch(`/api/agencies/${agencyId}/stage`)
      .set(asUser(associate)).send({ stage: 'contacted' });
    const leadResponse = await request(app).patch(`/api/agencies/${agencyId}/stage`)
      .set(asUser(lead)).send({ stage: 'call' });

    expect(associateResponse.status).toBe(200);
    expect(leadResponse.status).toBe(200);
    expect(Agency.findOneAndUpdate).toHaveBeenNthCalledWith(
      1,
      { _id: agencyId, owner: associate._id, stage: 'found' },
      {
        $set: { stage: 'contacted' },
        $push: { stageHistory: expect.objectContaining({
          from: 'found', to: 'contacted', changedBy: associate._id, changedAt: expect.any(Date),
        }) },
      },
      { new: true, runValidators: true },
    );
    expect(Agency.findOneAndUpdate).toHaveBeenNthCalledWith(
      2,
      { _id: agencyId, stage: 'replied' },
      {
        $set: { stage: 'call' },
        $push: { stageHistory: expect.objectContaining({
          from: 'replied', to: 'call', changedBy: lead._id, changedAt: expect.any(Date),
        }) },
      },
      { new: true, runValidators: true },
    );
  });

  test('stage transition rejects missing, invalid, and same-stage requests', async () => {
    Agency.findOne
      .mockResolvedValueOnce({ stage: 'found' })
      .mockResolvedValueOnce({ stage: 'found' })
      .mockResolvedValueOnce({ stage: 'found' });

    const headers = asUser(associate);
    const missing = await request(app).patch(`/api/agencies/${agencyId}/stage`).set(headers).send({});
    const invalid = await request(app).patch(`/api/agencies/${agencyId}/stage`)
      .set(headers).send({ stage: 'meeting' });
    const sameStage = await request(app).patch(`/api/agencies/${agencyId}/stage`)
      .set(headers).send({ stage: 'found' });

    expect(missing.status).toBe(400);
    expect(invalid.status).toBe(400);
    expect(sameStage.status).toBe(400);
    expect(Agency.findOneAndUpdate).not.toHaveBeenCalled();
  });

  test('stage transition returns 404 for another associate and 401 without auth', async () => {
    Agency.findOne.mockResolvedValue(null);
    const crossAssociate = await request(app).patch(`/api/agencies/${agencyId}/stage`)
      .set(asUser(associate)).send({ stage: 'contacted' });
    const unauthenticated = await request(app).patch(`/api/agencies/${agencyId}/stage`)
      .send({ stage: 'contacted' });

    expect(crossAssociate.status).toBe(404);
    expect(Agency.findOne).toHaveBeenCalledWith({ _id: agencyId, owner: associate._id });
    expect(unauthenticated.status).toBe(401);
    expect(Agency.findOneAndUpdate).not.toHaveBeenCalled();
  });

  test('stale concurrent transition returns 409 and only updates when the expected stage matches', async () => {
    Agency.findOne.mockResolvedValue({ stage: 'found' });
    Agency.findOneAndUpdate.mockReturnValue(populatedQuery(null));

    const response = await request(app).patch(`/api/agencies/${agencyId}/stage`)
      .set(asUser(associate)).send({ stage: 'contacted' });

    expect(response.status).toBe(409);
    expect(Agency.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: agencyId, owner: associate._id, stage: 'found' },
      expect.objectContaining({ $set: { stage: 'contacted' }, $push: expect.any(Object) }),
      { new: true, runValidators: true },
    );
  });

  test('history endpoint scopes access and returns an empty history for legacy records', async () => {
    Agency.findOne.mockResolvedValueOnce({ stage: 'found' })
      .mockResolvedValueOnce(null);

    const headers = asUser(associate);
    const legacy = await request(app).get(`/api/agencies/${agencyId}/history`).set(headers);
    const crossAssociate = await request(app).get(`/api/agencies/${agencyId}/history`).set(headers);

    expect(legacy.status).toBe(200);
    expect(legacy.body).toEqual({ history: [] });
    expect(crossAssociate.status).toBe(404);
  });

  test('duplicate normalized website returns 409', async () => {
    const duplicateError = new Error('duplicate key');
    duplicateError.code = 11000;
    Agency.create.mockRejectedValue(duplicateError);

    const response = await request(app).post('/api/agencies').set(asUser(associate)).send(agencyInput);

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ error: 'An agency with this normalized website already exists' });
  });

  test('rejects invalid fields, bad ids, and server-managed updates', async () => {
    const headers = asUser(associate);
    const invalidEmail = await request(app).post('/api/agencies').set(headers)
      .send({ ...agencyInput, contactEmail: 'bad-email' });
    const missingName = await request(app).post('/api/agencies').set(headers)
      .send({ ...agencyInput, name: '  ' });
    const invalidWebsite = await request(app).post('/api/agencies').set(headers)
      .send({ ...agencyInput, website: 'not a URL' });
    const invalidId = await request(app).get('/api/agencies/not-an-object-id').set(headers);
    const ownerUpdate = await request(app).put(`/api/agencies/${agencyId}`).set(headers)
      .send({ ...agencyInput, owner: lead._id });
    const normalizedUpdate = await request(app).put(`/api/agencies/${agencyId}`).set(headers)
      .send({ ...agencyInput, normalizedWebsite: 'attacker.example' });
    const idUpdate = await request(app).put(`/api/agencies/${agencyId}`).set(headers)
      .send({ ...agencyInput, _id: lead._id });
    const historyUpdate = await request(app).put(`/api/agencies/${agencyId}`).set(headers)
      .send({ ...agencyInput, stageHistory: [] });
    const notesUpdate = await request(app).put(`/api/agencies/${agencyId}`).set(headers)
      .send({ ...agencyInput, notes: [{ content: 'Forged' }] });
    const followUpUpdate = await request(app).put(`/api/agencies/${agencyId}`).set(headers)
      .send({ ...agencyInput, followUpDate: '2030-04-05T12:00:00.000Z' });
    const ownerCreate = await request(app).post('/api/agencies').set(headers)
      .send({ ...agencyInput, owner: lead._id });

    expect(invalidEmail.status).toBe(400);
    expect(missingName.status).toBe(400);
    expect(invalidWebsite.status).toBe(400);
    expect(invalidId.status).toBe(400);
    expect(ownerUpdate.status).toBe(400);
    expect(normalizedUpdate.status).toBe(400);
    expect(idUpdate.status).toBe(400);
    expect(historyUpdate.status).toBe(400);
    expect(notesUpdate.status).toBe(400);
    expect(followUpUpdate.status).toBe(400);
    expect(ownerCreate.status).toBe(400);
    expect(Agency.create).not.toHaveBeenCalled();
    expect(Agency.findOneAndUpdate).not.toHaveBeenCalled();
  });

  test('requires authentication for agency routes', async () => {
    const response = await request(app).get('/api/agencies');

    expect(response.status).toBe(401);
    expect(Agency.find).not.toHaveBeenCalled();
  });
});
