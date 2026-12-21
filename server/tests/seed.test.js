jest.mock('../src/config/database', () => ({ connectDatabase: jest.fn() }));
jest.mock('../src/models/User', () => ({
  exists: jest.fn(),
  create: jest.fn(),
}));

const bcrypt = require('bcryptjs');
const User = require('../src/models/User');
const { seedUsers } = require('../seed/users');

describe('user seed', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    User.exists.mockResolvedValue(null);
    User.create.mockResolvedValue({});
  });

  test('creates two associates and one lead with bcrypt password hashes', async () => {
    const result = await seedUsers();

    expect(result).toEqual({ created: 3, existing: 0 });
    expect(User.create).toHaveBeenCalledTimes(3);

    const accounts = User.create.mock.calls.map(([user]) => user);
    expect(accounts.map(({ role }) => role).sort()).toEqual(['associate', 'associate', 'lead']);
    for (const account of accounts) {
      expect(account.passwordHash).not.toMatch(/Demo/);
      const seedEmail = account.email;
      const seedAccount = {
        'associate.one@example.test': 'AssociateDemo#2026',
        'associate.two@example.test': 'AssociateDemo2#2026',
        'lead@example.test': 'LeadDemo#2026',
      }[seedEmail];
      expect(await bcrypt.compare(seedAccount, account.passwordHash)).toBe(true);
    }
  });

  test('skips users that already exist', async () => {
    User.exists.mockResolvedValue({ _id: 'existing-user' });

    const result = await seedUsers();

    expect(result).toEqual({ created: 0, existing: 3 });
    expect(User.create).not.toHaveBeenCalled();
  });
});
