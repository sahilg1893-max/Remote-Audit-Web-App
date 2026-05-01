const mongoose = require('mongoose');

const checkSchema = new mongoose.Schema({
  name: String,
  score: Number,
  value: String,
  unit: String,
  status: { type: String, enum: ['good', 'fair', 'poor'] },
  details: mongoose.Schema.Types.Mixed,
}, { _id: false });

const sessionSchema = new mongoose.Schema({
  sessionId: { type: String, required: true, unique: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  overallScore: { type: Number, required: true },
  overallStatus: { type: String, enum: ['good', 'fair', 'poor'] },
  checks: [checkSchema],
  recommendations: [String],
  snapshotPath: { type: String },
  snapshotUrl: { type: String },
  deviceInfo: {
    userAgent: String,
    platform: String,
    screenResolution: String,
    browserName: String,
  },
  duration: { type: Number },
  submittedToHR: { type: Boolean, default: false },
  submittedAt: { type: Date },
  hrNotes: { type: String },
}, { timestamps: true });

module.exports = mongoose.model('Session', sessionSchema);
