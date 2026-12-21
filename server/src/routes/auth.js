const bcrypt = require('bcryptjs');
const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function safeUser(user) {
  return {
    id: String(user._id || user.id),
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

router.post('/login', async (req, res, next) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = req.body?.password;

  if (!emailPattern.test(email) || typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'Valid email and password are required' });
  }

  const secret = process.env.JWT_SECRET;
  const expiresIn = process.env.JWT_EXPIRES_IN;
  if (!secret || !expiresIn) {
    return res.status(500).json({ error: 'Authentication is not configured' });
  }

  try {
    const user = await User.findOne({ email }).select('+passwordHash +isActive');
    const validPassword = user && user.isActive && await bcrypt.compare(password, user.passwordHash);

    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign({ sub: String(user._id) }, secret, { expiresIn });
    return res.json({
      token,
      tokenType: 'Bearer',
      expiresIn,
      user: safeUser(user),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: safeUser(req.user) });
});

router.post('/logout', (req, res) => {
  return res.json({ message: 'Logged out. Discard the bearer token on the client.' });
});

module.exports = router;
