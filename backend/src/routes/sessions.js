const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const Session = require('../models/Session');
const { protect, requireRole } = require('../middleware/auth');
const router = express.Router();

// Multer storage for snapshots
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '..', '..', 'uploads', 'snapshots');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.png';
    cb(null, `session_${req.user._id}_${Date.now()}${ext}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 } });

// Save a new session (with optional snapshot upload as base64)
router.post('/', protect, async (req, res) => {
  try {
    const { checks, overallScore, overallStatus, recommendations, deviceInfo, duration, snapshotBase64 } = req.body;
    const sessionId = 'MB-' + new Date().getFullYear() + '-' + uuidv4().slice(0, 8).toUpperCase();

    let snapshotPath = null;
    let snapshotUrl = null;

    if (snapshotBase64) {
      const base64Data = snapshotBase64.replace(/^data:image\/\w+;base64,/, '');
      const dir = path.join(__dirname, '..', '..', 'uploads', 'snapshots');
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const filename = `session_${req.user._id}_${Date.now()}.png`;
      const filepath = path.join(dir, filename);
      fs.writeFileSync(filepath, base64Data, 'base64');
      snapshotPath = filepath;
      snapshotUrl = `/uploads/snapshots/${filename}`;
    }

    const session = await Session.create({
      sessionId,
      user: req.user._id,
      overallScore,
      overallStatus,
      checks,
      recommendations,
      deviceInfo,
      duration,
      snapshotPath,
      snapshotUrl,
    });

    res.status(201).json(session);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get my sessions
router.get('/my', protect, async (req, res) => {
  try {
    const sessions = await Session.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(20);
    res.json(sessions);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get single session
router.get('/:id', protect, async (req, res) => {
  try {
    const session = await Session.findOne({ sessionId: req.params.id }).populate('user', 'name email employeeId department');
    if (!session) return res.status(404).json({ message: 'Session not found' });
    if (session.user._id.toString() !== req.user._id.toString() && !['hr', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }
    res.json(session);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Submit session to HR
router.patch('/:id/submit', protect, async (req, res) => {
  try {
    const session = await Session.findOne({ sessionId: req.params.id });
    if (!session) return res.status(404).json({ message: 'Session not found' });
    if (session.user.toString() !== req.user._id.toString()) return res.status(403).json({ message: 'Access denied' });
    session.submittedToHR = true;
    session.submittedAt = new Date();
    await session.save();
    res.json({ message: 'Submitted to HR successfully', session });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// HR: Get all sessions
router.get('/', protect, requireRole('hr', 'admin'), async (req, res) => {
  try {
    const { page = 1, limit = 20, status, userId } = req.query;
    const filter = {};
    if (status) filter.overallStatus = status;
    if (userId) filter.user = userId;
    const sessions = await Session.find(filter)
      .populate('user', 'name email employeeId department')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));
    const total = await Session.countDocuments(filter);
    res.json({ sessions, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// HR: Add notes to session
router.patch('/:id/notes', protect, requireRole('hr', 'admin'), async (req, res) => {
  try {
    const session = await Session.findOneAndUpdate(
      { sessionId: req.params.id },
      { hrNotes: req.body.notes },
      { new: true }
    );
    if (!session) return res.status(404).json({ message: 'Session not found' });
    res.json(session);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
