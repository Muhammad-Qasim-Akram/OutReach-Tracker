const User = require('../src/models/User');

describe('User model', () => {
  test('normalizes email, restricts roles, and enables timestamps', () => {
    const user = new User({
      name: ' Test User ',
      email: ' TEST@EXAMPLE.TEST ',
      passwordHash: 'hashed-password',
      role: 'associate',
    });

    expect(user.email).toBe('test@example.test');
    expect(user.name).toBe('Test User');
    expect(User.schema.path('email').options.unique).toBe(true);
    expect(User.schema.options.timestamps).toBe(true);
    expect(user.isActive).toBe(true);
    expect(user.toJSON()).not.toHaveProperty('passwordHash');
    expect(user.toJSON()).not.toHaveProperty('isActive');
  });

  test('rejects roles outside associate and lead', async () => {
    const user = new User({
      name: 'Test User',
      email: 'test@example.test',
      passwordHash: 'hashed-password',
      role: 'admin',
    });

    await expect(user.validate()).rejects.toHaveProperty('errors.role');
  });
});
