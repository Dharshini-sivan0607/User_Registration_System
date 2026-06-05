const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/register
router.post('/register',
  [
    body('name').trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
    body('username').trim().isLength({ min: 3 }).withMessage('Username must be at least 3 characters')
      .matches(/^[a-zA-Z0-9_]+$/).withMessage('Letters, numbers, underscores only'),
    body('email').trim().isEmail().withMessage('Enter a valid email address'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
      .matches(/[A-Z]/).withMessage('Must contain an uppercase letter')
      .matches(/[0-9]/).withMessage('Must contain a number'),
    body('confirmPassword').custom((value, { req }) => {
      if (value !== req.body.password) throw new Error('Passwords do not match');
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
      const { name, username, email, password, bio } = req.body;
      const existing = await User.findOne({
        $or: [{ email: email.toLowerCase() }, { username: username.toLowerCase() }]
      });
      if (existing) {
        const field = existing.email === email.toLowerCase() ? 'email' : 'username';
        return res.status(409).json({
          success: false,
          errors: { [field]: `${field === 'email' ? 'Email' : 'Username'} is already taken` }
        });
      }
      const user = new User({ name, username, email, password, bio: bio || '' });
      await user.save();
      req.session.userId = user._id;
      res.status(201).json({ success: true, message: 'Account created successfully', user });
    } catch (err) {
      res.status(500).json({ success: false, message: 'Server error. Please try again.' });
    }
  }
);

// POST /api/auth/login
router.post('/login',
  [
    body('identifier').trim().notEmpty().withMessage('Username or email is required'),
    body('password').notEmpty().withMessage('Password is required')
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
      const { identifier, password } = req.body;
      const user = await User.findOne({
        $or: [{ email: identifier.toLowerCase() }, { username: identifier.toLowerCase() }]
      });
      if (!user || !(await user.comparePassword(password))) {
        return res.status(401).json({
          success: false,
          errors: { general: 'Invalid username/email or password' }
        });
      }
      req.session.userId = user._id;
      res.json({ success: true, message: `Welcome back, ${user.name.split(' ')[0]}!`, user });
    } catch (err) {
      res.status(500).json({ success: false, message: 'Server error. Please try again.' });
    }
  }
);

// POST /api/auth/logout
router.post('/logout', requireAuth, (req, res) => {
  req.session.destroy((err) => {
    if (err) return res.status(500).json({ success: false, message: 'Could not log out' });
    res.clearCookie('connect.sid');
    res.json({ success: true, message: 'Logged out successfully' });
  });
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.session.userId);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;