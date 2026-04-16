const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config();
const User = require('../models/User');
const express = require('express');
const { OAuth2Client } = require('google-auth-library');

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const salt = parseInt(process.env.SALT);

// Registers a new user with email/password credentials.
// Validates that the email and username are not already taken, hashes the
// password with bcrypt, generates a UUID for the new user, and inserts the
// record into the database. Returns 201 on success.
exports.register = async (request, response) => {
  const { username, email, password, first_name, last_name } = request.body;

  console.log('--- Incoming Registration Data ---');
  console.log(request.body);
  console.log(`${email}, ${username}`);

  try {
    if (await User.findByEmail(email)) {
      return response.status(400).json({ error: 'Email already in use!' });
    }

    if (await User.ensureUniqueUsername(username)) {
      return response.status(400).json({ error: 'Username already in use!' });
    }

    const hashedPassword = await bcrypt.hash(
      password,
      await bcrypt.genSalt(salt),
    );

    const userId = uuidv4();

    const newUserData = {
      id: userId,
      username: username,
      email: email,
      password_hash: hashedPassword,
      first_name: first_name,
      last_name: last_name,
      google_id: null,
    };

    console.log('--- Object Sent to User.create ---');
    console.table(newUserData);

    await User.create({
      id: userId,
      username: username,
      email: email,
      password_hash: hashedPassword,
      first_name: first_name,
      last_name: last_name,
    });

    response.status(201).json({ message: 'User registered successfully!' });
  } catch (err) {
    console.error('Register error: ', err);
    response.status(500).json({ error: `Server error. Status 500. ${err}` });
  }
};

// Authenticates a user with email and password.
// Looks up the user by email, compares the provided password against the stored
// bcrypt hash, and on success returns a signed JWT (valid for 1 day) along with
// basic user info. Returns 400 for invalid credentials.
exports.login = async (request, response) => {
  const { email, password } = request.body;

  try {
    const user = await User.findByEmail(email);
    if (!user)
      return response.status(400).json({ error: 'Invalid credentials' });

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch)
      return response.status(400).json({ error: 'Invalid credentials' });

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '1d' },
    );

    response.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        avatar_url: user.avatar_url || null,
      },
    });
  } catch (err) {
    console.error('Login error: ', err);
    response.status(500).json({ error: 'Server error' });
  }
};

// Handles Google OAuth sign-in and sign-up in a single flow.
// Verifies the Google ID token, then either finds the existing user by Google ID,
// links the Google ID to an existing email account, or creates a brand-new user.
// Returns a signed JWT and user info identical to the standard login response.
exports.googleAuth = async (req, res) => {
  const { token } = req.body;

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const {
      sub: googleId,
      email,
      given_name,
      family_name,
    } = ticket.getPayload();

    let user = await User.findByGoogleId(googleId);

    if (!user) {
      user = await User.findByEmail(email);

      if (user) {
        await User.updateGoogleId(email, googleId);
        user = await User.findByGoogleId(googleId);
      } else {
        const newId = uuidv4();
        const username = email.split('@')[0] + Math.floor(Math.random() * 1000);

        await User.create({
          id: newId,
          username: username,
          email: email,
          password_hash: null, // No password
          first_name: given_name,
          last_name: family_name,
          google_id: googleId,
        });

        user = await User.findByEmail(email);
      }
    }

    const jwtToken = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '1d' },
    );

    res.json({
      token: jwtToken,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        avatar_url: user.avatar_url || null,
      },
    });
  } catch (err) {
    console.error('Google Auth Error:', err);
    res.status(401).json({ error: 'Google authentication failed' });
  }
};

// Returns the currently authenticated user's basic info (id, username, role).
// The user data is sourced from the JWT payload attached to req.user by the
// protect middleware, so no additional DB query is needed.
exports.getMe = async (req, res) => {
  const user = {
    id: req.user.id,
    username: req.user.username,
    role: req.user.role,
  };
  res.json(user);
};
