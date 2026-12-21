const Agency = require('../src/models/Agency');

describe('Agency model and website normalization', () => {
  test('declares required fields, valid stages, timestamps, and a unique normalized website index', () => {
    const normalizedIndex = Agency.schema.indexes().find(([fields]) => fields.normalizedWebsite);

    expect(Agency.schema.path('name').isRequired).toBe(true);
    expect(Agency.schema.path('website').isRequired).toBe(true);
    expect(Agency.schema.path('country').isRequired).toBe(true);
    expect(Agency.schema.path('contactName').isRequired).toBe(true);
    expect(Agency.schema.path('contactEmail').isRequired).toBe(true);
    expect(Agency.schema.path('owner').options.ref).toBe('User');
    expect(Agency.schema.path('stage').enumValues).toEqual([
      'found', 'contacted', 'replied', 'call', 'client', 'lost',
    ]);
    expect(Agency.schema.path('stage').defaultValue).toBe('found');
    expect(Agency.schema.options.timestamps).toBe(true);
    expect(normalizedIndex[1]).toMatchObject({ unique: true });
    expect(Agency.schema.path('notes').defaultValue()).toEqual([]);
    expect(Agency.schema.path('followUpDate').defaultValue).toBeNull();
    expect(Agency.schema.path('notes').schema.path('content').isRequired).toBe(true);
    expect(Agency.schema.path('notes').schema.path('content').options.maxlength).toBe(2000);
    expect(Agency.schema.path('notes').schema.path('content').options.trim).toBe(true);
    expect(Agency.schema.path('notes').schema.path('createdBy').options.ref).toBe('User');
    expect(Agency.schema.path('notes').schema.path('createdAt').options.default).toBe(Date.now);
    expect(Agency.schema.path('followUpDate').instance).toBe('Date');
  });

  test('normalizes protocol, www, host casing, and trailing slash while preserving path and query', () => {
    const { normalizeWebsite } = require('../src/utils/normalizeWebsite');

    expect(normalizeWebsite(' HTTPS://WWW.Example.com/Path/?ref=mail#section '))
      .toBe('example.com/Path?ref=mail');
    expect(normalizeWebsite('http://example.com/')).toBe('example.com');
  });

  test('rejects non-HTTP websites', () => {
    const { normalizeWebsite } = require('../src/utils/normalizeWebsite');

    expect(() => normalizeWebsite('javascript:alert(1)')).toThrow('valid HTTP or HTTPS URL');
  });

  test('rejects stages outside the pipeline enum and invalid contact emails', async () => {
    const agency = new Agency({
      name: 'Example Agency',
      website: 'https://example.com',
      normalizedWebsite: 'example.com',
      country: 'Pakistan',
      contactName: 'Test Contact',
      contactEmail: 'invalid-email',
      owner: '64b000000000000000000001',
      stage: 'unknown',
    });

    const validationError = await agency.validate().then(() => null, (error) => error);
    expect(validationError.errors.stage).toBeDefined();
    expect(validationError.errors.contactEmail).toBeDefined();
  });

  test('hydrates legacy agency documents without a stageHistory field', () => {
    const legacy = Agency.hydrate({
      _id: '64c000000000000000000001',
      name: 'Legacy Agency',
      website: 'https://legacy.example.test',
      normalizedWebsite: 'legacy.example.test',
      country: 'Pakistan',
      contactName: 'Legacy Contact',
      contactEmail: 'legacy@example.test',
      owner: '64b000000000000000000001',
      stage: 'found',
    });

    expect(legacy.stage).toBe('found');
    expect(legacy.stageHistory).toEqual([]);
    expect(legacy.notes).toEqual([]);
    expect(legacy.followUpDate).toBeNull();
  });
});
