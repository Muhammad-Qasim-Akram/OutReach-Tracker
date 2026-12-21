const mongoose = require('mongoose');
const Agency = require('../models/Agency');
const agencyStages = require('../utils/agencyStages');
const { normalizeWebsite } = require('../utils/normalizeWebsite');
const fs = require('fs/promises');
const { importAgencyCsv } = require('../services/agencyCsvImport');

const agencyFields = ['name', 'website', 'country', 'contactName', 'contactEmail'];
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function invalid(res, message) {
  return res.status(400).json({ error: message });
}

function validateAgencyInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Agency details are required' };
  }

  const unsupported = Object.keys(body).find((key) => !agencyFields.includes(key));
  if (unsupported) {
    return { error: `Unsupported or server-managed field: ${unsupported}` };
  }

  const values = {};
  for (const field of agencyFields) {
    if (typeof body[field] !== 'string' || !body[field].trim()) {
      return { error: `${field} is required` };
    }
    values[field] = body[field].trim();
  }

  values.contactEmail = values.contactEmail.toLowerCase();
  if (!emailPattern.test(values.contactEmail)) {
    return { error: 'contactEmail must be a valid email address' };
  }

  try {
    values.normalizedWebsite = normalizeWebsite(values.website);
  } catch (err) {
    return { error: err.message };
  }

  return { values };
}

function ownerFilter(req) {
  return req.user.role === 'lead' ? {} : { owner: req.user._id };
}

function validId(id) {
  return mongoose.isObjectIdOrHexString(id);
}

function parseFollowUpDate(value) {
  if (typeof value !== 'string') return null;

  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))?$/);
  if (!match) return null;

  const [, year, month, day] = match;
  const calendarDate = new Date(`${year}-${month}-${day}T00:00:00.000Z`);
  if (calendarDate.getUTCFullYear() !== Number(year)
    || calendarDate.getUTCMonth() !== Number(month) - 1
    || calendarDate.getUTCDate() !== Number(day)) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getQueryString(query, key) {
  if (!Object.hasOwn(query, key)) return { value: undefined };
  if (typeof query[key] !== 'string') return { error: `${key} must be a string` };
  return { value: query[key].trim() };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parsePositiveInteger(query, key, defaultValue, max = Number.MAX_SAFE_INTEGER) {
  const result = getQueryString(query, key);
  if (result.error) return result;
  if (result.value === undefined) return { value: defaultValue };
  if (!/^\d+$/.test(result.value)) return { error: `${key} must be a positive integer` };

  const value = Number(result.value);
  if (!Number.isSafeInteger(value) || value < 1 || value > max) {
    return { error: `${key} must be between 1 and ${max}` };
  }
  return { value };
}

async function listAgencies(req, res, next) {
  const search = getQueryString(req.query, 'search');
  const stage = getQueryString(req.query, 'stage');
  const country = getQueryString(req.query, 'country');
  const owner = req.user.role === 'lead'
    ? getQueryString(req.query, 'owner')
    : { value: undefined };
  const page = parsePositiveInteger(req.query, 'page', 1);
  const limit = parsePositiveInteger(req.query, 'limit', 10, 100);
  const sortBy = getQueryString(req.query, 'sortBy');
  const sortOrder = getQueryString(req.query, 'sortOrder');
  const invalidQuery = [search, stage, country, owner, page, limit, sortBy, sortOrder]
    .find((result) => result.error);
  if (invalidQuery) return invalid(res, invalidQuery.error);

  const sortField = sortBy.value === undefined ? 'createdAt' : sortBy.value;
  const direction = sortOrder.value === undefined ? 'desc' : sortOrder.value;
  if (sortField !== 'createdAt') return invalid(res, 'sortBy must be createdAt');
  if (!['asc', 'desc'].includes(direction)) return invalid(res, 'sortOrder must be asc or desc');
  if (stage.value !== undefined && !agencyStages.includes(stage.value)) {
    return invalid(res, 'Invalid stage');
  }
  if (req.user.role === 'lead' && owner.value !== undefined
    && !mongoose.isObjectIdOrHexString(owner.value)) {
    return invalid(res, 'Invalid owner id');
  }

  const filter = { ...ownerFilter(req) };
  if (stage.value !== undefined) filter.stage = stage.value;
  if (country.value) filter.country = new RegExp(`^${escapeRegex(country.value)}$`, 'i');
  if (req.user.role === 'lead' && owner.value !== undefined) filter.owner = owner.value;
  if (search.value) {
    const expression = new RegExp(escapeRegex(search.value), 'i');
    filter.$or = ['name', 'website', 'contactName', 'contactEmail']
      .map((field) => ({ [field]: expression }));
  }

  const skip = (page.value - 1) * limit.value;
  if (!Number.isSafeInteger(skip)) return invalid(res, 'page is too large');

  try {
    const [data, total] = await Promise.all([
      Agency.find(filter)
        .sort({ [sortField]: direction === 'asc' ? 1 : -1 })
        .skip(skip)
        .limit(limit.value)
        .populate('owner', 'name email role'),
      Agency.countDocuments(filter),
    ]);
    return res.json({
      data,
      pagination: {
        total,
        page: page.value,
        limit: limit.value,
        totalPages: Math.ceil(total / limit.value),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function createAgency(req, res, next) {
  const result = validateAgencyInput(req.body);
  if (result.error) return invalid(res, result.error);

  try {
    const created = await Agency.create({ ...result.values, owner: req.user._id });
    const agency = await created.populate('owner', 'name email role');
    return res.status(201).json({ agency });
  } catch (err) {
    return next(err);
  }
}

async function getAgency(req, res, next) {
  if (!validId(req.params.id)) return invalid(res, 'Invalid agency id');

  try {
    const agency = await Agency.findOne({ _id: req.params.id, ...ownerFilter(req) })
      .populate('owner', 'name email role');
    if (!agency) return res.status(404).json({ error: 'Agency not found' });
    return res.json({ agency });
  } catch (err) {
    return next(err);
  }
}

async function updateAgency(req, res, next) {
  if (!validId(req.params.id)) return invalid(res, 'Invalid agency id');
  const result = validateAgencyInput(req.body);
  if (result.error) return invalid(res, result.error);

  try {
    const agency = await Agency.findOneAndUpdate(
      { _id: req.params.id, ...ownerFilter(req) },
      result.values,
      { new: true, runValidators: true },
    ).populate('owner', 'name email role');
    if (!agency) return res.status(404).json({ error: 'Agency not found' });
    return res.json({ agency });
  } catch (err) {
    return next(err);
  }
}

async function deleteAgency(req, res, next) {
  if (!validId(req.params.id)) return invalid(res, 'Invalid agency id');

  try {
    const agency = await Agency.findOneAndDelete({ _id: req.params.id, ...ownerFilter(req) });
    if (!agency) return res.status(404).json({ error: 'Agency not found' });
    return res.json({ message: 'Agency deleted' });
  } catch (err) {
    return next(err);
  }
}

async function changeAgencyStage(req, res, next) {
  if (!validId(req.params.id)) return invalid(res, 'Invalid agency id');

  try {
    const filter = { _id: req.params.id, ...ownerFilter(req) };
    const current = await Agency.findOne(filter);
    if (!current) return res.status(404).json({ error: 'Agency not found' });

    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)
      || Object.keys(body).some((key) => key !== 'stage')
      || typeof body.stage !== 'string' || !agencyStages.includes(body.stage)) {
      return invalid(res, 'A valid stage is required');
    }
    if (body.stage === current.stage) {
      return invalid(res, 'Agency is already in that stage');
    }

    const changedAt = new Date();
    const agency = await Agency.findOneAndUpdate(
      { ...filter, stage: current.stage },
      {
        $set: { stage: body.stage },
        $push: {
          stageHistory: {
            from: current.stage,
            to: body.stage,
            changedBy: req.user._id,
            changedAt,
          },
        },
      },
      { new: true, runValidators: true },
    ).populate('owner', 'name email role');

    if (!agency) {
      return res.status(409).json({ error: 'Agency stage changed concurrently; reload and retry' });
    }
    return res.json({ agency });
  } catch (err) {
    return next(err);
  }
}

async function getAgencyHistory(req, res, next) {
  if (!validId(req.params.id)) return invalid(res, 'Invalid agency id');

  try {
    const agency = await Agency.findOne({ _id: req.params.id, ...ownerFilter(req) });
    if (!agency) return res.status(404).json({ error: 'Agency not found' });
    return res.json({ history: agency.stageHistory || [] });
  } catch (err) {
    return next(err);
  }
}

async function addAgencyNote(req, res, next) {
  if (!validId(req.params.id)) return invalid(res, 'Invalid agency id');
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)
    || Object.keys(body).length !== 1 || !Object.hasOwn(body, 'content')
    || typeof body.content !== 'string') {
    return invalid(res, 'A note content string is required');
  }

  const content = body.content.trim();
  if (!content) return invalid(res, 'Note content cannot be empty');
  if (content.length > 2000) return invalid(res, 'Note content cannot exceed 2000 characters');

  try {
    const agency = await Agency.findOneAndUpdate(
      { _id: req.params.id, ...ownerFilter(req) },
      { $push: { notes: { content, createdBy: req.user._id } } },
      { new: true, runValidators: true },
    );
    if (!agency) return res.status(404).json({ error: 'Agency not found' });
    return res.status(201).json({ note: agency.notes[agency.notes.length - 1] });
  } catch (err) {
    return next(err);
  }
}

async function listAgencyNotes(req, res, next) {
  if (!validId(req.params.id)) return invalid(res, 'Invalid agency id');

  try {
    const agency = await Agency.findOne({ _id: req.params.id, ...ownerFilter(req) });
    if (!agency) return res.status(404).json({ error: 'Agency not found' });
    return res.json({ notes: agency.notes || [] });
  } catch (err) {
    return next(err);
  }
}

async function updateAgencyFollowUp(req, res, next) {
  if (!validId(req.params.id)) return invalid(res, 'Invalid agency id');
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)
    || Object.keys(body).length !== 1 || !Object.hasOwn(body, 'followUpDate')) {
    return invalid(res, 'followUpDate must be a valid date or null');
  }

  let followUpDate = null;
  if (body.followUpDate !== null) {
    followUpDate = parseFollowUpDate(body.followUpDate);
    if (!followUpDate) {
      return invalid(res, 'followUpDate must be a valid date or null');
    }
  }

  try {
    const agency = await Agency.findOneAndUpdate(
      { _id: req.params.id, ...ownerFilter(req) },
      { $set: { followUpDate } },
      { new: true, runValidators: true },
    ).populate('owner', 'name email role');
    if (!agency) return res.status(404).json({ error: 'Agency not found' });
    return res.json({ agency });
  } catch (err) {
    return next(err);
  }
}

async function listOverdueAgencies(req, res, next) {
  try {
    const agencies = await Agency.find({
      ...ownerFilter(req),
      followUpDate: { $lt: new Date() },
    })
      .sort({ followUpDate: 1 })
      .populate('owner', 'name email role');
    return res.json({ agencies });
  } catch (err) {
    return next(err);
  }
}

async function importAgencies(req, res, next) {
  if (!req.file) return invalid(res, 'CSV file is required');

  let result;
  let importError;
  try {
    const content = await fs.readFile(req.file.path, 'utf8');
    result = await importAgencyCsv(content, req.user._id);
  } catch (err) {
    importError = err;
  }

  try {
    await fs.rm(req.file.path, { force: true });
  } catch (err) {
    return next(err);
  }

  if (importError) return next(importError);
  if (result.error) return invalid(res, result.error);
  return res.json({ message: 'Import completed', ...result });
}

module.exports = {
  listAgencies,
  createAgency,
  getAgency,
  updateAgency,
  deleteAgency,
  changeAgencyStage,
  getAgencyHistory,
  addAgencyNote,
  listAgencyNotes,
  updateAgencyFollowUp,
  listOverdueAgencies,
  importAgencies,
};
