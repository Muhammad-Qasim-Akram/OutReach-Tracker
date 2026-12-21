jest.mock('../src/models/Agency', () => ({
  find: jest.fn(),
  findOne: jest.fn(),
  findOneAndUpdate: jest.fn(),
}));
jest.mock('../src/models/User', () => ({ findById: jest.fn() }));

const jwt = require('jsonwebtoken');
const request = require('supertest');
const Agency = require('../src/models/Agency');
const User = require('../src/models/User');
const app = require('../src/app');

const secret = 'notes-test-secret-with-enough-entropy';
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

function authHeader(user) {
  User.findById.mockReturnValue({ select: jest.fn().mockResolvedValue(user) });
  const token = jwt.sign({ sub: user._id }, secret, { expiresIn: '10m' });
  return { Authorization: `Bearer ${token}` };
}

function populatedQuery(value) {
  return { populate: jest.fn().mockResolvedValue(value) };
}

describe('notes and follow-up APIs', () => {
  beforeAll(() => {
    process.env.JWT_SECRET = secret;
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('appends a trimmed note with the authenticated creator and preserves earlier notes', async () => {
    const priorNote = { content: 'Earlier note', createdBy: '64b000000000000000000003' };
    const newNote = { content: 'Call next week', createdBy: associate._id, createdAt: new Date() };
    Agency.findOneAndUpdate.mockResolvedValue({ notes: [priorNote, newNote] });

    const response = await request(app).post(`/api/agencies/${agencyId}/notes`)
      .set(authHeader(associate))
      .send({ content: '  Call next week  ' });

    expect(response.status).toBe(201);
    expect(Agency.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: agencyId, owner: associate._id },
      { $push: { notes: { content: 'Call next week', createdBy: associate._id } } },
      { new: true, runValidators: true },
    );
    expect(response.body.note.content).toBe('Call next week');
    expect(response.body.note.createdBy).toBe(associate._id);
    expect(response.body.note.createdBy).not.toBe('64b000000000000000000003');
    expect(response.body.note.createdAt).toBeDefined();
  });

  test('lead can append a note without an owner restriction', async () => {
    Agency.findOneAndUpdate.mockResolvedValue({
      notes: [{ content: 'Lead note', createdBy: lead._id, createdAt: new Date() }],
    });

    const response = await request(app).post(`/api/agencies/${agencyId}/notes`)
      .set(authHeader(lead)).send({ content: 'Lead note' });

    expect(response.status).toBe(201);
    expect(Agency.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: agencyId },
      { $push: { notes: { content: 'Lead note', createdBy: lead._id } } },
      { new: true, runValidators: true },
    );
  });

  test('lists existing notes and returns 404 for another associate agency', async () => {
    const notes = [{ content: 'Earlier note', createdBy: associate._id, createdAt: new Date() }];
    Agency.findOne.mockResolvedValueOnce({ notes }).mockResolvedValueOnce(null);

    const headers = authHeader(associate);
    const list = await request(app).get(`/api/agencies/${agencyId}/notes`).set(headers);
    const crossAssociate = await request(app).get(`/api/agencies/${agencyId}/notes`).set(headers);

    expect(list.status).toBe(200);
    expect(list.body.notes).toHaveLength(1);
    expect(Agency.findOne).toHaveBeenNthCalledWith(1, { _id: agencyId, owner: associate._id });
    expect(crossAssociate.status).toBe(404);
  });

  test('lists an empty note array for a lead-accessible legacy agency', async () => {
    Agency.findOne.mockResolvedValue({});

    const response = await request(app).get(`/api/agencies/${agencyId}/notes`).set(authHeader(lead));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ notes: [] });
    expect(Agency.findOne).toHaveBeenCalledWith({ _id: agencyId });
  });

  test('rejects empty, overlong, or client-attributed notes', async () => {
    const headers = authHeader(associate);
    const empty = await request(app).post(`/api/agencies/${agencyId}/notes`).set(headers)
      .send({ content: '   ' });
    const tooLong = await request(app).post(`/api/agencies/${agencyId}/notes`).set(headers)
      .send({ content: 'a'.repeat(2001) });
    const forgedCreator = await request(app).post(`/api/agencies/${agencyId}/notes`).set(headers)
      .send({ content: 'Note', createdBy: lead._id });

    expect(empty.status).toBe(400);
    expect(tooLong.status).toBe(400);
    expect(forgedCreator.status).toBe(400);
    expect(Agency.findOneAndUpdate).not.toHaveBeenCalled();
  });

  test('notes return 404 for another associate agency', async () => {
    Agency.findOneAndUpdate.mockResolvedValue(null);

    const response = await request(app).post(`/api/agencies/${agencyId}/notes`)
      .set(authHeader(associate)).send({ content: 'Private note' });

    expect(response.status).toBe(404);
    expect(Agency.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: agencyId, owner: associate._id },
      expect.any(Object),
      expect.any(Object),
    );
  });

  test('sets, updates, and clears follow-up dates using only the followUpDate field', async () => {
    Agency.findOneAndUpdate
      .mockReturnValueOnce(populatedQuery({ followUpDate: new Date('2030-04-05T12:00:00.000Z') }))
      .mockReturnValueOnce(populatedQuery({ followUpDate: new Date('2030-04-06T12:00:00.000Z') }))
      .mockReturnValueOnce(populatedQuery({ followUpDate: null }));

    const headers = authHeader(associate);
    const set = await request(app).patch(`/api/agencies/${agencyId}/follow-up`).set(headers)
      .send({ followUpDate: '2030-04-05T12:00:00.000Z' });
    const update = await request(app).patch(`/api/agencies/${agencyId}/follow-up`).set(headers)
      .send({ followUpDate: '2030-04-06T12:00:00.000Z' });
    const clear = await request(app).patch(`/api/agencies/${agencyId}/follow-up`).set(headers)
      .send({ followUpDate: null });

    expect(set.status).toBe(200);
    expect(update.status).toBe(200);
    expect(clear.status).toBe(200);
    expect(Agency.findOneAndUpdate).toHaveBeenNthCalledWith(
      1,
      { _id: agencyId, owner: associate._id },
      { $set: { followUpDate: new Date('2030-04-05T12:00:00.000Z') } },
      { new: true, runValidators: true },
    );
    expect(Agency.findOneAndUpdate).toHaveBeenNthCalledWith(
      3,
      { _id: agencyId, owner: associate._id },
      { $set: { followUpDate: null } },
      { new: true, runValidators: true },
    );
  });

  test('lead can update a follow-up without an owner restriction', async () => {
    Agency.findOneAndUpdate.mockReturnValue(populatedQuery({ followUpDate: null }));

    const response = await request(app).patch(`/api/agencies/${agencyId}/follow-up`)
      .set(authHeader(lead)).send({ followUpDate: null });

    expect(response.status).toBe(200);
    expect(Agency.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: agencyId },
      { $set: { followUpDate: null } },
      { new: true, runValidators: true },
    );
  });

  test('rejects missing, invalid, and extra follow-up fields', async () => {
    const headers = authHeader(associate);
    const missing = await request(app).patch(`/api/agencies/${agencyId}/follow-up`).set(headers).send({});
    const invalid = await request(app).patch(`/api/agencies/${agencyId}/follow-up`).set(headers)
      .send({ followUpDate: 'not-a-date' });
    const wrongType = await request(app).patch(`/api/agencies/${agencyId}/follow-up`).set(headers)
      .send({ followUpDate: 123 });
    const impossibleDate = await request(app).patch(`/api/agencies/${agencyId}/follow-up`).set(headers)
      .send({ followUpDate: '2030-02-30' });
    const extra = await request(app).patch(`/api/agencies/${agencyId}/follow-up`).set(headers)
      .send({ followUpDate: null, owner: lead._id });

    expect(missing.status).toBe(400);
    expect(invalid.status).toBe(400);
    expect(wrongType.status).toBe(400);
    expect(impossibleDate.status).toBe(400);
    expect(extra.status).toBe(400);
    expect(Agency.findOneAndUpdate).not.toHaveBeenCalled();
  });

  test('follow-up update returns 404 for another associate agency', async () => {
    Agency.findOneAndUpdate.mockReturnValue(populatedQuery(null));

    const response = await request(app).patch(`/api/agencies/${agencyId}/follow-up`)
      .set(authHeader(associate)).send({ followUpDate: null });

    expect(response.status).toBe(404);
    expect(Agency.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: agencyId, owner: associate._id },
      { $set: { followUpDate: null } },
      { new: true, runValidators: true },
    );
  });

  test('overdue query scopes associates, includes all stages, and sorts oldest first', async () => {
    const overdueAgencies = [
      { stage: 'client', followUpDate: new Date('2028-01-01T00:00:00.000Z') },
      { stage: 'lost', followUpDate: new Date('2028-02-01T00:00:00.000Z') },
    ];
    const overdueQuery = () => ({
      sort: jest.fn().mockReturnThis(),
      populate: jest.fn().mockResolvedValue(overdueAgencies),
    });
    Agency.find.mockReturnValueOnce(overdueQuery()).mockReturnValueOnce(overdueQuery());

    const associateResponse = await request(app).get('/api/agencies/overdue').set(authHeader(associate));
    const associateFilter = Agency.find.mock.calls[0][0];
    const leadResponse = await request(app).get('/api/agencies/overdue').set(authHeader(lead));
    const leadFilter = Agency.find.mock.calls[1][0];

    expect(associateResponse.status).toBe(200);
    expect(associateResponse.body.agencies.map(({ stage }) => stage)).toEqual(['client', 'lost']);
    expect(associateFilter.owner).toBe(associate._id);
    expect(associateFilter.followUpDate.$lt).toBeInstanceOf(Date);
    expect(leadResponse.status).toBe(200);
    expect(leadFilter.owner).toBeUndefined();
    expect(leadFilter.followUpDate.$lt).toBeInstanceOf(Date);
    expect(Agency.find.mock.results[0].value.sort).toHaveBeenCalledWith({ followUpDate: 1 });
  });

  test('overdue endpoint returns an empty array when no records match', async () => {
    Agency.find.mockReturnValue({
      sort: jest.fn().mockReturnThis(),
      populate: jest.fn().mockResolvedValue([]),
    });

    const response = await request(app).get('/api/agencies/overdue').set(authHeader(associate));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ agencies: [] });
  });

  test('notes, follow-up, and overdue routes all require authentication', async () => {
    const note = await request(app).post(`/api/agencies/${agencyId}/notes`).send({ content: 'Note' });
    const followUp = await request(app).patch(`/api/agencies/${agencyId}/follow-up`)
      .send({ followUpDate: null });
    const overdue = await request(app).get('/api/agencies/overdue');

    expect(note.status).toBe(401);
    expect(followUp.status).toBe(401);
    expect(overdue.status).toBe(401);
    expect(Agency.find).not.toHaveBeenCalled();
    expect(Agency.findOneAndUpdate).not.toHaveBeenCalled();
  });
});
