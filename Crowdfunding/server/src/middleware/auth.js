import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { getDb } from '../db/database.js';

export function signToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

function resolveUserFromHeader(authHeader) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  const payload = jwt.verify(token, config.jwtSecret);
  const db = getDb();
  const user = db
    .prepare('SELECT id, name, email, role, bio, avatar_url, created_at FROM users WHERE id = ?')
    .get(payload.sub);

  return user || null;
}

export function authenticate(req, res, next) {
  try {
    const user = resolveUserFromHeader(req.headers.authorization);
    if (!user) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token.' });
  }
}

export function optionalAuth(req, _res, next) {
  try {
    const user = resolveUserFromHeader(req.headers.authorization);
    if (user) {
      req.user = user;
    }
  } catch {
    // Ignore invalid optional token and treat request as anonymous
  }
  next();
}
