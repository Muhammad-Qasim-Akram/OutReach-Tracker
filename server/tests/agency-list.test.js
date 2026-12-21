jest.mock('../src/models/Agency', () => ({ find: jest.fn(), countDocuments: jest.fn() }));
jest.mock('../src/models/User', () => ({ findById: jest.fn() }));

const jwt = require('jsonwebtoken');
const request = require('supertest');
const Agency = require('../src/models/Agency');
const User = require('../src/models/User');
const app = require('../src/app');

const secret = 'agency-list-test-secret-with-enough-entropy';
const associate = { _id: '64b000000000000000000001', role: 'associate', isActive: true };
const lead = { _id: '64b000000000000000000002', role: 'lead', isActive: true };
const otherOwner = '64b000000000000000000003';

function headers(user) {
  User.findById.mockReturnValue({ select: jest.fn().mockResolvedValue(user) });
  return { Authorization: `Bearer ${jwt.sign({ sub: user._id }, secret, { expiresIn: '10m' })}` };
}

function query(data = []) {
  return {
    sort: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    populate: jest.fn().mockResolvedValue(data),
  };
}

describe('agency list search, filtering, and pagination', () => {
  beforeAll(() => { process.env.JWT_SECRET = secret; });
  beforeEach(() => {
    jest.clearAllMocks();
    Agency.find.mockReturnValue(query());
    Agency.countDocuments.mockResolvedValue(0);
  });

  test.each(['name', 'website', 'contactName', 'contactEmail'])('search covers %s with trimmed, case-insensitive literal matching', async (field) => {
    const response = await request(app).get('/api/agencies').query({ search: '  ACME.*  ' }).set(headers(associate));
    expect(response.status).toBe(200);
    const filter = Agency.find.mock.calls[0][0];
    expect(filter.$or.map((condition) => Object.keys(condition)[0])).toEqual(['name', 'website', 'contactName', 'contactEmail']);
    expect(filter.$or.find((condition) => condition[field])[field].source).toBe('ACME\\.\\*');
    expect(filter.$or[0][field] || filter.$or.find((condition) => condition[field])[field]).toBeInstanceOf(RegExp);
    expect(filter.$or[0][field] || filter.$or.find((condition) => condition[field])[field]).toHaveProperty('ignoreCase', true);
  });

  test('empty search leaves normal list filter and pagination defaults apply', async () => {
    const response = await request(app).get('/api/agencies').query({ search: '  ' }).set(headers(associate));
    expect(response.status).toBe(200);
    expect(Agency.find).toHaveBeenCalledWith({ owner: associate._id });
    expect(response.body.pagination).toEqual({ total: 0, page: 1, limit: 10, totalPages: 0 });
  });

  test('filters stage and country; lead may filter a validated owner', async () => {
    await request(app).get('/api/agencies').query({ stage: 'call', country: '  pAkIsTaN  ', owner: otherOwner }).set(headers(lead));
    const filter = Agency.find.mock.calls[0][0];
    expect(filter.stage).toBe('call');
    expect(filter.country).toBeInstanceOf(RegExp);
    expect(filter.country.test('Pakistan')).toBe(true);
    expect(filter.country.test('Pakistan!')).toBe(false);
    expect(filter.owner).toBe(otherOwner);
  });

  test('associate owner parameter never escapes the authenticated ownership scope', async () => {
    const response = await request(app).get('/api/agencies').query({ owner: ['not-an-object-id', 'other'] }).set(headers(associate));
    expect(response.status).toBe(200);
    expect(Agency.find).toHaveBeenCalledWith({ owner: associate._id });
  });

  test('uses DB sort, skip, limit, and pre-pagination total', async () => {
    const chain = query([{ name: 'row' }]);
    Agency.find.mockReturnValue(chain);
    Agency.countDocuments.mockResolvedValue(17);
    const response = await request(app).get('/api/agencies').query({ page: '3', limit: '5', sortBy: 'createdAt', sortOrder: 'asc' }).set(headers(lead));
    expect(response.status).toBe(200);
    expect(chain.sort).toHaveBeenCalledWith({ createdAt: 1 });
    expect(chain.skip).toHaveBeenCalledWith(10);
    expect(chain.limit).toHaveBeenCalledWith(5);
    expect(response.body).toEqual({ data: [{ name: 'row' }], pagination: { total: 17, page: 3, limit: 5, totalPages: 4 } });
  });

  test('combines search and filters in the scoped query', async () => {
    await request(app).get('/api/agencies').query({ search: ' Acme ', stage: 'found', country: 'US' }).set(headers(associate));
    const filter = Agency.find.mock.calls[0][0];
    expect(filter.owner).toBe(associate._id);
    expect(filter.stage).toBe('found');
    expect(filter.country).toBeInstanceOf(RegExp);
    expect(filter.$or).toHaveLength(4);
    expect(Agency.countDocuments).toHaveBeenCalledWith(filter);
  });

  test.each([
    [{ stage: 'unknown' }, lead],
    [{ owner: 'invalid' }, lead],
    [{ page: '0' }, lead],
    [{ page: '-1' }, lead],
    [{ page: '1.5' }, lead],
    [{ limit: '101' }, lead],
    [{ sortBy: 'name' }, lead],
    [{ sortOrder: 'random' }, lead],
    [{ search: ['first', 'second'] }, lead],
  ])('rejects invalid query %p', async (params, user) => {
    const response = await request(app).get('/api/agencies').query(params).set(headers(user));
    expect(response.status).toBe(400);
    expect(Agency.find).not.toHaveBeenCalled();
    expect(Agency.countDocuments).not.toHaveBeenCalled();
  });

  test('requires authentication', async () => {
    const response = await request(app).get('/api/agencies');
    expect(response.status).toBe(401);
    expect(Agency.find).not.toHaveBeenCalled();
  });
});
