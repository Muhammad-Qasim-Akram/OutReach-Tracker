const mongoose = require('mongoose');
const agencyStages = require('../utils/agencyStages');

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const stageHistorySchema = new mongoose.Schema(
  {
    from: { type: String, enum: agencyStages, required: true },
    to: { type: String, enum: agencyStages, required: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    changedAt: { type: Date, default: Date.now, required: true },
  },
  { _id: true },
);
const noteSchema = new mongoose.Schema(
  {
    content: { type: String, required: true, trim: true, maxlength: 2000 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    createdAt: { type: Date, default: Date.now, required: true },
  },
  { _id: true },
);

const agencySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    website: { type: String, required: true, trim: true },
    normalizedWebsite: { type: String, required: true, unique: true },
    country: { type: String, required: true, trim: true },
    contactName: { type: String, required: true, trim: true },
    contactEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: emailPattern,
    },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    stage: { type: String, enum: agencyStages, default: 'found', required: true },
    stageHistory: { type: [stageHistorySchema], default: [] },
    notes: { type: [noteSchema], default: [] },
    followUpDate: { type: Date, default: null },
  },
  { timestamps: true },
);

module.exports = mongoose.models.Agency || mongoose.model('Agency', agencySchema);
