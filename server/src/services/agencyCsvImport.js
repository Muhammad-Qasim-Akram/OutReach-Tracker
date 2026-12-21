const { parse } = require('csv-parse/sync');
const Agency = require('../models/Agency');
const { normalizeWebsite } = require('../utils/normalizeWebsite');

const requiredHeaders = ['name', 'website', 'country', 'contactName', 'contactEmail'];
const protectedHeaders = new Set(['_id', 'owner', 'normalizedWebsite', 'stageHistory', 'notes', 'followUpDate', 'stage']);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseCsv(content) {
  let records;
  try {
    records = parse(content, {
      bom: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    });
  } catch (err) {
    return { error: 'Malformed CSV file' };
  }

  if (!records.length || !records[0].length) return { error: 'CSV header row is required' };

  const headers = records[0].map((header) => String(header).trim());
  if (new Set(headers).size !== headers.length) return { error: 'CSV contains duplicate headers' };

  const protectedHeader = headers.find((header) => protectedHeaders.has(header));
  if (protectedHeader) return { error: `CSV cannot set the ${protectedHeader} field` };

  const missingHeaders = requiredHeaders.filter((header) => !headers.includes(header));
  if (missingHeaders.length) return { error: `CSV is missing required headers: ${missingHeaders.join(', ')}` };

  return { headers, rows: records.slice(1) };
}

function validateRow(row, headers) {
  if (row.length !== headers.length) return { error: 'Column count does not match the header' };

  const fields = Object.fromEntries(headers.map((header, index) => [header, String(row[index] ?? '').trim()]));
  for (const field of requiredHeaders) {
    if (!fields[field]) return { error: `Missing required field: ${field}` };
  }
  fields.contactEmail = fields.contactEmail.toLowerCase();
  if (!emailPattern.test(fields.contactEmail)) return { error: 'Invalid contact email' };

  try {
    fields.normalizedWebsite = normalizeWebsite(fields.website);
  } catch (err) {
    return { error: 'Invalid website URL' };
  }
  return { fields };
}

async function importAgencyCsv(content, owner) {
  const parsed = parseCsv(content);
  if (parsed.error) return { error: parsed.error };

  const summary = { total: parsed.rows.length, added: 0, skipped: 0, invalid: 0 };
  const errors = [];
  const candidates = [];
  const seenWebsites = new Set();

  for (let index = 0; index < parsed.rows.length; index += 1) {
    const rowNumber = index + 2;
    const validated = validateRow(parsed.rows[index], parsed.headers);
    if (validated.error) {
      summary.invalid += 1;
      errors.push({ row: rowNumber, reason: validated.error });
      continue;
    }

    const website = validated.fields.normalizedWebsite;
    if (seenWebsites.has(website)) {
      summary.skipped += 1;
      errors.push({ row: rowNumber, reason: 'Duplicate website in this file' });
      continue;
    }
    seenWebsites.add(website);
    candidates.push({ row: rowNumber, fields: validated.fields });
  }

  const normalizedWebsites = candidates.map(({ fields }) => fields.normalizedWebsite);
  const existingWebsites = normalizedWebsites.length
    ? new Set(await Agency.distinct('normalizedWebsite', { normalizedWebsite: { $in: normalizedWebsites } }))
    : new Set();

  for (const candidate of candidates) {
    if (existingWebsites.has(candidate.fields.normalizedWebsite)) {
      summary.skipped += 1;
      errors.push({ row: candidate.row, reason: 'Duplicate website already exists' });
      continue;
    }

    const { normalizedWebsite, ...agencyFields } = candidate.fields;
    try {
      await Agency.create({
        ...agencyFields,
        normalizedWebsite,
        owner,
      });
      summary.added += 1;
    } catch (err) {
      if (err.code !== 11000) throw err;
      summary.skipped += 1;
      errors.push({ row: candidate.row, reason: 'Duplicate website already exists' });
    }
  }

  errors.sort((left, right) => left.row - right.row);
  return { summary, errors };
}

module.exports = { importAgencyCsv };
