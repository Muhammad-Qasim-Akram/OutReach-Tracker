jest.mock('../src/models/Agency', () => ({
  distinct: jest.fn(),
  create: jest.fn(),
}));
jest.mock('../src/models/User', () => ({ findById: jest.fn() }));

const fs = require('fs/promises');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const Agency = require('../src/models/Agency');
const User = require('../src/models/User');
const app = require('../src/app');
const { uploadDirectory, maxCsvSize } = require('../src/middleware/csvUpload');

const secret = 'import-test-secret-with-enough-entropy';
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

const headers = 'name,website,country,contactName,contactEmail';

function authHeader(user) {
  User.findById.mockReturnValue({ select: jest.fn().mockResolvedValue(user) });
  const token = jwt.sign({ sub: user._id }, secret, { expiresIn: '10m' });
  return { Authorization: `Bearer ${token}` };
}

async function expectUploadDirectoryEmpty() {
  const files = await fs.readdir(uploadDirectory);
  expect(files).toEqual([]);
}

describe('agency CSV import', () => {
  beforeAll(async () => {
    process.env.JWT_SECRET = secret;
    await fs.mkdir(uploadDirectory, { recursive: true });
  });

  beforeEach(() => {
    jest.clearAllMocks();
    Agency.distinct.mockResolvedValue([]);
    Agency.create.mockResolvedValue({});
  });

  test('imports valid rows, reports DB/intra-file duplicates and invalid rows, and cleans the temp file', async () => {
    Agency.distinct.mockResolvedValue(['taken.example']);
    const csv = [
      headers,
      'New Agency,https://www.new.example/,Pakistan,Alex Smith,alex@example.test',
      'Existing Agency,https://taken.example,Pakistan,Sam Smith,sam@example.test',
      'Duplicate Agency,http://new.example,Pakistan,Pat Smith,pat@example.test',
      'Bad Email,https://bad-email.example,Pakistan,Jamie Smith,not-an-email',
      'Missing Country,https://missing-country.example,,Chris Smith,chris@example.test',
    ].join('\n');

    const response = await request(app).post('/api/agencies/import')
      .set(authHeader(associate))
      .attach('file', Buffer.from(csv), { filename: 'agencies.csv', contentType: 'text/csv' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      message: 'Import completed',
      summary: { total: 5, added: 1, skipped: 2, invalid: 2 },
      errors: [
        { row: 3, reason: 'Duplicate website already exists' },
        { row: 4, reason: 'Duplicate website in this file' },
        { row: 5, reason: 'Invalid contact email' },
        { row: 6, reason: 'Missing required field: country' },
      ],
    });
    expect(Agency.distinct).toHaveBeenCalledWith('normalizedWebsite', {
      normalizedWebsite: { $in: ['new.example', 'taken.example'] },
    });
    expect(Agency.create).toHaveBeenCalledTimes(1);
    expect(Agency.create).toHaveBeenCalledWith({
      name: 'New Agency',
      website: 'https://www.new.example/',
      country: 'Pakistan',
      contactName: 'Alex Smith',
      contactEmail: 'alex@example.test',
      normalizedWebsite: 'new.example',
      owner: associate._id,
    });
    await expectUploadDirectoryEmpty();
  });

  test('assigns imported lead rows to the lead and leaves stage at its model default', async () => {
    const csv = `${headers}\nLead Import,https://lead.example,Pakistan,Lead Contact,lead-contact@example.test`;

    const response = await request(app).post('/api/agencies/import')
      .set(authHeader(lead))
      .attach('file', Buffer.from(csv), { filename: 'lead.csv', contentType: 'text/csv' });

    expect(response.status).toBe(200);
    expect(Agency.create).toHaveBeenCalledWith(expect.objectContaining({ owner: lead._id }));
    expect(Agency.create.mock.calls[0][0]).not.toHaveProperty('stage');
    await expectUploadDirectoryEmpty();
  });

  test('returns 401 before upload processing when unauthenticated', async () => {
    const response = await request(app).post('/api/agencies/import')
      .attach('file', Buffer.from(`${headers}\n`), { filename: 'agencies.csv', contentType: 'text/csv' });

    expect(response.status).toBe(401);
    expect(Agency.create).not.toHaveBeenCalled();
    await expectUploadDirectoryEmpty();
  });

  test('rejects missing and invalid files', async () => {
    const missing = await request(app).post('/api/agencies/import').set(authHeader(associate));
    const invalidType = await request(app).post('/api/agencies/import')
      .set(authHeader(associate))
      .attach('file', Buffer.from('not csv'), { filename: 'agencies.txt', contentType: 'text/plain' });

    expect(missing.status).toBe(400);
    expect(invalidType.status).toBe(415);
    expect(Agency.create).not.toHaveBeenCalled();
    await expectUploadDirectoryEmpty();
  });

  test('rejects uploads over the configured file-size limit and removes partial files', async () => {
    const response = await request(app).post('/api/agencies/import')
      .set(authHeader(associate))
      .attach('file', Buffer.alloc(maxCsvSize + 1, 'x'), {
        filename: 'large.csv',
        contentType: 'text/csv',
      });

    expect(response.status).toBe(413);
    expect(response.body.error).toMatch(/5 MB/);
    await expectUploadDirectoryEmpty();
  });

  test('rejects bad headers, protected fields, and malformed CSV and cleans files', async () => {
    const badHeaders = await request(app).post('/api/agencies/import')
      .set(authHeader(associate))
      .attach('file', Buffer.from('name,website\nA,https://a.example'), {
        filename: 'headers.csv', contentType: 'text/csv',
      });
    const protectedHeader = await request(app).post('/api/agencies/import')
      .set(authHeader(associate))
      .attach('file', Buffer.from(`${headers},owner\nA,https://a.example,PK,Alex,a@example.test,owner-id`), {
        filename: 'protected.csv', contentType: 'text/csv',
      });
    const malformed = await request(app).post('/api/agencies/import')
      .set(authHeader(associate))
      .attach('file', Buffer.from(`${headers}\n"unfinished,https://a.example,PK,Alex,a@example.test`), {
        filename: 'malformed.csv', contentType: 'text/csv',
      });

    expect(badHeaders.status).toBe(400);
    expect(protectedHeader.status).toBe(400);
    expect(malformed.status).toBe(400);
    expect(malformed.body.error).toBe('Malformed CSV file');
    expect(Agency.create).not.toHaveBeenCalled();
    await expectUploadDirectoryEmpty();
  });

  test('counts row column mismatches as invalid and skips a unique-index race cleanly', async () => {
    const duplicateError = new Error('duplicate key');
    duplicateError.code = 11000;
    Agency.create.mockRejectedValue(duplicateError);
    const csv = [
      headers,
      'Racing Agency,https://race.example,PK,Alex,alex@example.test',
      'Short Row,https://short.example,PK,Alex',
    ].join('\n');

    const response = await request(app).post('/api/agencies/import')
      .set(authHeader(associate))
      .attach('file', Buffer.from(csv), { filename: 'race.csv', contentType: 'text/csv' });

    expect(response.status).toBe(200);
    expect(response.body.summary).toEqual({ total: 2, added: 0, skipped: 1, invalid: 1 });
    expect(response.body.errors).toContainEqual({ row: 2, reason: 'Duplicate website already exists' });
    expect(response.body.errors).toContainEqual({ row: 3, reason: 'Column count does not match the header' });
    await expectUploadDirectoryEmpty();
  });
});
