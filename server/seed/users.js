require('dotenv').config();

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { connectDatabase } = require('../src/config/database');
const User = require('../src/models/User');

const seedAccounts = [
  {
    name: 'Associate One',
    email: 'associate.one@example.test',
    password: 'AssociateDemo#2026',
    role: 'associate',
  },
  {
    name: 'Associate Two',
    email: 'associate.two@example.test',
    password: 'AssociateDemo2#2026',
    role: 'associate',
  },
  {
    name: 'Development Lead',
    email: 'lead@example.test',
    password: 'LeadDemo#2026',
    role: 'lead',
  },
];

async function seedUsers() {
  let created = 0;
  let existing = 0;

  for (const account of seedAccounts) {
    if (await User.exists({ email: account.email })) {
      existing += 1;
      continue;
    }

    const passwordHash = await bcrypt.hash(account.password, 12);
    try {
      await User.create({
        name: account.name,
        email: account.email,
        passwordHash,
        role: account.role,
      });
      created += 1;
    } catch (err) {
      if (err.code === 11000) {
        existing += 1;
        continue;
      }
      throw err;
    }
  }

  return { created, existing };
}

async function runSeed() {
  await connectDatabase();
  try {
    const result = await seedUsers();
    console.log(`User seed complete: ${result.created} created, ${result.existing} already present.`);
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  runSeed().catch((err) => {
    console.error('User seed failed; check the database configuration and available server logs.');
    process.exitCode = 1;
  });
}

module.exports = { runSeed, seedUsers };
