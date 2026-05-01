const express = require('express');
const User = require('../models/User');
const Session = require('../models/Session');
const { protect, requireRole } = require('../middleware/auth');
const router = express.Router();

// Get all users (HR/Admin only)
router.get('/', protect, requireRole('hr', 'admin'), async (req, res) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get user profile
router.get('/profile', protect, async (req, res) => {
  try {
    const user = req.user;
    const sessionCount = await Session.countDocuments({ user: user._id });
    const lastSession = await Session.findOne({ user: user._id }).sort({ createdAt: -1 });
    res.json({ ...user.toObject(), sessionCount, lastSession });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Update profile
router.patch('/profile', protect, async (req, res) => {
  try {
    const { name, department, employeeId } = req.body;
    const user = await User.findByIdAndUpdate(req.user._id, { name, department, employeeId }, { new: true, runValidators: true });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Deactivate user (Admin only)
router.patch('/:id/deactivate', protect, requireRole('admin'), async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ message: 'User deactivated', user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// HR Dashboard stats
router.get('/stats/overview', protect, requireRole('hr', 'admin'), async (req, res) => {
  try {
    const totalUsers = await User.countDocuments({ isActive: true });
    const totalSessions = await Session.countDocuments();
    const submittedSessions = await Session.countDocuments({ submittedToHR: true });
    const goodSessions = await Session.countDocuments({ overallStatus: 'good' });
    const fairSessions = await Session.countDocuments({ overallStatus: 'fair' });
    const poorSessions = await Session.countDocuments({ overallStatus: 'poor' });
    const avgScoreResult = await Session.aggregate([{ $group: { _id: null, avg: { $avg: '$overallScore' } } }]);
    const avgScore = avgScoreResult.length ? Math.round(avgScoreResult[0].avg) : 0;
    res.json({ totalUsers, totalSessions, submittedSessions, goodSessions, fairSessions, poorSessions, avgScore });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
