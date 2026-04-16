// Authentication routes — all mounted under /api/auth
// POST /register  — create a new account with email + password
// POST /login     — sign in with email + password, returns JWT
// POST /google    — sign in or register via Google OAuth ID token
// GET  /me        — returns the currently authenticated user (protected)
const express = require('express');
const router = express.Router();
const {
  register,
  login,
  googleAuth,
  getMe,
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

router.post('/register', register);
router.post('/login', login);
router.post('/google', googleAuth);

router.get('/me', protect, getMe);

module.exports = router;
