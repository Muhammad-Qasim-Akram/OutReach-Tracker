require('dotenv').config();

const mongoose = require('mongoose');
const Agency = require('../src/models/Agency');
const User = require('../src/models/User');
const { connectDatabase } = require('../src/config/database');
const { normalizeWebsite } = require('../src/utils/normalizeWebsite');

const associateEmails = [
  'associate.one@example.test',
  'associate.two@example.test',
];

const agencySeed = [
  {
    name: 'Northstar Brand Studio', website: 'https://www.northstarbrand.example/', country: 'Canada',
    contactName: 'Emily Chen', contactEmail: 'emily.chen@northstarbrand.example', ownerEmail: associateEmails[0],
    stage: 'contacted', followUpDate: '2027-01-12T00:00:00.000Z',
  },
  {
    name: 'Willow & Finch Creative', website: 'https://willowfinch.example/', country: 'United Kingdom',
    contactName: 'Oliver Bennett', contactEmail: 'oliver.bennett@willowfinch.example', ownerEmail: associateEmails[0],
    stage: 'replied', followUpDate: null,
  },
  {
    name: 'Harborlight Digital', website: 'https://harborlightdigital.example/', country: 'United States',
    contactName: 'Maya Brooks', contactEmail: 'maya.brooks@harborlightdigital.example', ownerEmail: associateEmails[0],
    stage: 'call', followUpDate: '2027-01-08T00:00:00.000Z',
  },
  {
    name: 'Juniper Lane Marketing', website: 'https://juniperlanemarketing.example/', country: 'Australia',
    contactName: 'Noah Patel', contactEmail: 'noah.patel@juniperlanemarketing.example', ownerEmail: associateEmails[0],
    stage: 'client', followUpDate: null,
  },
  {
    name: 'Copperline Communications', website: 'https://copperlinecomms.example/', country: 'Ireland',
    contactName: 'Sofia Murphy', contactEmail: 'sofia.murphy@copperlinecomms.example', ownerEmail: associateEmails[0],
    stage: 'lost', followUpDate: '2026-10-21T00:00:00.000Z',
  },
  {
    name: 'Brightwell Growth Partners', website: 'https://brightwellgrowth.example/', country: 'Germany',
    contactName: 'Lena Fischer', contactEmail: 'lena.fischer@brightwellgrowth.example', ownerEmail: associateEmails[0],
    stage: 'found', followUpDate: '2026-12-29T00:00:00.000Z',
  },
  {
    name: 'Mosaic Field Agency', website: 'https://mosaicfield.example/', country: 'Netherlands',
    contactName: 'Daan de Vries', contactEmail: 'daan.devries@mosaicfield.example', ownerEmail: associateEmails[0],
    stage: 'contacted', followUpDate: null,
  },
  {
    name: 'Evergreen Story Co.', website: 'https://evergreenstory.example/', country: 'New Zealand',
    contactName: 'Aria Thompson', contactEmail: 'aria.thompson@evergreenstory.example', ownerEmail: associateEmails[0],
    stage: 'replied', followUpDate: '2026-11-18T00:00:00.000Z',
  },
  {
    name: 'Redwood & River Media', website: 'https://redwoodriver.example/', country: 'United States',
    contactName: 'Ethan Rivera', contactEmail: 'ethan.rivera@redwoodriver.example', ownerEmail: associateEmails[1],
    stage: 'found', followUpDate: null,
  },
  {
    name: 'Bluebird Strategy House', website: 'https://bluebirdstrategy.example/', country: 'Singapore',
    contactName: 'Aisha Rahman', contactEmail: 'aisha.rahman@bluebirdstrategy.example', ownerEmail: associateEmails[1],
    stage: 'contacted', followUpDate: '2027-01-16T00:00:00.000Z',
  },
  {
    name: 'Cedar & Coast Collective', website: 'https://cedarcoast.example/', country: 'Canada',
    contactName: 'Lucas Martin', contactEmail: 'lucas.martin@cedarcoast.example', ownerEmail: associateEmails[1],
    stage: 'replied', followUpDate: null,
  },
  {
    name: 'Atlas Orchard Creative', website: 'https://atlasorchard.example/', country: 'France',
    contactName: 'Camille Laurent', contactEmail: 'camille.laurent@atlasorchard.example', ownerEmail: associateEmails[1],
    stage: 'call', followUpDate: '2026-11-05T00:00:00.000Z',
  },
  {
    name: 'Paper Kite Digital', website: 'https://paperkitedigital.example/', country: 'Sweden',
    contactName: 'Freja Andersson', contactEmail: 'freja.andersson@paperkitedigital.example', ownerEmail: associateEmails[1],
    stage: 'client', followUpDate: '2027-02-02T00:00:00.000Z',
  },
  {
    name: 'Goodwell Public Relations', website: 'https://goodwellpr.example/', country: 'United Kingdom',
    contactName: 'Amara Okafor', contactEmail: 'amara.okafor@goodwellpr.example', ownerEmail: associateEmails[1],
    stage: 'lost', followUpDate: null,
  },
  {
    name: 'Sundial Works Agency', website: 'https://sundialworks.example/', country: 'Japan',
    contactName: 'Hana Sato', contactEmail: 'hana.sato@sundialworks.example', ownerEmail: associateEmails[1],
    stage: 'found', followUpDate: '2026-12-30T00:00:00.000Z',
  },
];

async function seedAgencies() {
  const associates = await User.find({ email: { $in: associateEmails }, role: 'associate' })
    .select('_id email');
  const ownerByEmail = new Map(associates.map((associate) => [associate.email, associate._id]));
  const missing = associateEmails.filter((email) => !ownerByEmail.has(email));
  if (missing.length) throw new Error('Both associate accounts are required; run npm run seed first.');

  const seenWebsites = new Set();
  let created = 0;
  let existing = 0;

  for (const agency of agencySeed) {
    const normalizedWebsite = normalizeWebsite(agency.website);
    if (seenWebsites.has(normalizedWebsite)) {
      throw new Error(`Duplicate website in agency seed data: ${normalizedWebsite}`);
    }
    seenWebsites.add(normalizedWebsite);

    if (await Agency.exists({ normalizedWebsite })) {
      existing += 1;
      continue;
    }

    const { ownerEmail, ...agencyFields } = agency;
    try {
      await Agency.create({ ...agencyFields, normalizedWebsite, owner: ownerByEmail.get(ownerEmail) });
      created += 1;
    } catch (error) {
      if (error.code === 11000) {
        existing += 1;
        continue;
      }
      throw error;
    }
  }

  const ownership = await Promise.all(associateEmails.map(async (email) => {
    const ownerId = ownerByEmail.get(email);
    return { email, count: await Agency.countDocuments({ owner: ownerId }) };
  }));

  return {
    created,
    existing,
    totalAgencies: await Agency.countDocuments(),
    ownership,
  };
}

async function runSeed() {
  await connectDatabase();
  try {
    const result = await seedAgencies();
    console.log(`Agency seed complete: ${result.created} created, ${result.existing} already present.`);
    console.log(`Total agencies: ${result.totalAgencies}`);
    for (const owner of result.ownership) console.log(`${owner.email}: ${owner.count} agencies`);
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  runSeed().catch((error) => {
    console.error(`Agency seed failed: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { runSeed, seedAgencies, agencySeed };
