import express from 'express';
import bcrypt from 'bcryptjs';
import { getDb } from '../db/database.js';
import { authenticate, signToken } from '../middleware/auth.js';
import { isValidEmail, sanitizeString } from '../utils/validation.js';

const router = express.Router();

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    bio: user.bio || '',
    avatar_url: user.avatar_url || '',
    created_at: user.created_at,
  };
}

router.post('/register', async (req, res) => {
  try {
    const name = sanitizeString(req.body?.name, 80);
    const email = sanitizeString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const bio = sanitizeString(req.body?.bio, 300);

    if (name.length < 2) {
      return res.status(400).json({ error: 'Name must be at least 2 characters long.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    const db = getDb();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = db
      .prepare('INSERT INTO users (name, email, password_hash, bio) VALUES (?, ?, ?, ?)')
      .run(name, email, passwordHash, bio);

    const user = db
      .prepare('SELECT id, name, email, role, bio, avatar_url, created_at FROM users WHERE id = ?')
      .get(Number(result.lastInsertRowid));

    const token = signToken(user);
    return res.status(201).json({ user: publicUser(user), token });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Failed to create account.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const email = sanitizeString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const db = getDb();
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const matches = await bcrypt.compare(password, user.password_hash);
    if (!matches) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(user);
    return res.json({ user: publicUser(user), token });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Failed to sign in.' });
  }
});

router.get('/me', authenticate, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.patch('/me', authenticate, (req, res) => {
  try {
    const name = req.body?.name !== undefined ? sanitizeString(req.body.name, 80) : req.user.name;
    const bio = req.body?.bio !== undefined ? sanitizeString(req.body.bio, 300) : req.user.bio;
    const avatarUrl =
      req.body?.avatar_url !== undefined ? sanitizeString(req.body.avatar_url, 500) : req.user.avatar_url;

    if (name.length < 2) {
      return res.status(400).json({ error: 'Name must be at least 2 characters long.' });
    }

    const db = getDb();
    db.prepare('UPDATE users SET name = ?, bio = ?, avatar_url = ? WHERE id = ?').run(
      name,
      bio,
      avatarUrl,
      req.user.id
    );

    const updated = db
      .prepare('SELECT id, name, email, role, bio, avatar_url, created_at FROM users WHERE id = ?')
      .get(req.user.id);

    res.json({ user: publicUser(updated) });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

export default router;
