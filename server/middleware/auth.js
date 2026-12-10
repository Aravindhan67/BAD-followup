import jwt from 'jsonwebtoken';
import { findUserById, sanitizeUser } from '../utils/userStore.js';

export function getJwtSecret() {
  return process.env.JWT_SECRET || 'bda-quicklog-dev-secret-change-me';
}

export function signToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      name: user.name,
      email: user.email,
    },
    getJwtSecret(),
    { expiresIn: '4h' }
  );
}

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    if (!token) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    const user = await findUserById(decoded.sub);
    if (!user || !user.active) {
      return res.status(401).json({ error: 'Account not found or deactivated.' });
    }

    req.user = sanitizeUser(user);
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session. Please log in again.' });
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  next();
}
