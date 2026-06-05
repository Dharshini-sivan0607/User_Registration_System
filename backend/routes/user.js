const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// GET /api/user/profile
router.get('/profile', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.session.userId);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// PUT /api/user/profile
router.put('/profile', requireAuth,
  [
    body('name').trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
    body('bio').optional().isLength({ max: 300 }).withMessage('Bio cannot exceed 300 characters')
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array().reduce((acc, e) => { acc[e.path] = e.msg; return acc; }, {})
      });
    }
    try {
      const user = await User.findByIdAndUpdate(
        req.session.userId,
        { name: req.body.name, bio: req.body.bio },
        { new: true, runValidators: true }
      );
      res.json({ success: true, message: 'Profile updated', user });
    } catch (err) {
      res.status(500).json({ success: false, message: 'Server error' });
    }
  }
);

// PUT /api/user/password
router.put('/password', requireAuth,
  [
    body('currentPassword').notEmpty().withMessage('Current password is required'),
    body('newPassword').isLength({ min: 8 }).withMessage('Min 8 characters')
      .matches(/[A-Z]/).withMessage('Must contain an uppercase letter')
      .matches(/[0-9]/).withMessage('Must contain a number'),
    body('confirmPassword').custom((value, { req }) => {
      if (value !== req.body.newPassword) throw new Error('Passwords do not match');
      return true;
    })
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array().reduce((acc, e) => { acc[e.path] = e.msg; return acc; }, {})
      });
    }
    try {
      const user = await User.findById(req.session.userId);
      if (!(await user.comparePassword(req.body.currentPassword))) {
        return res.status(401).json({
          success: false,
          errors: { currentPassword: 'Current password is incorrect' }
        });
      }
      user.password = req.body.newPassword;
      await user.save();
      res.json({ success: true, message: 'Password changed successfully' });
    } catch (err) {
      res.status(500).json({ success: false, message: 'Server error' });
    }
  }
);

module.exports = router;