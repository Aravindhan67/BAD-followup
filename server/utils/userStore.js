import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';
import { isMongoConnected } from '../config/db.js';
import { User } from '../models/User.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

async function readLocalUsers() {
  try {
    const raw = await fs.readFile(USERS_FILE, 'utf8');
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

async function writeLocalUsers(users) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
}

export function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, ...rest } = user;
  return rest;
}

export async function ensureSeedUsers() {
  const existing = await listUsersRaw();
  if (existing.length > 0) return;

  const adminHash = await bcrypt.hash('admin123', 10);
  const bdaHash = await bcrypt.hash('bda123', 10);

  await createUser({
    name: 'Admin Manager',
    email: 'admin@jacmedia.com',
    passwordHash: adminHash,
    role: 'admin',
    active: true,
  });

  await createUser({
    name: 'Priya (BDA)',
    email: 'priya@jacmedia.com',
    passwordHash: bdaHash,
    role: 'bda',
    active: true,
  });

  console.log('Seeded default accounts: admin@jacmedia.com (admin123) and priya@jacmedia.com (bda123)');
}

async function listUsersRaw() {
  if (isMongoConnected()) {
    return User.find().sort({ createdAt: 1 }).lean();
  }
  return readLocalUsers();
}

export async function listUsers() {
  const users = await listUsersRaw();
  return users.map(sanitizeUser);
}

export async function findUserByEmail(email) {
  const normalized = (email || '').trim().toLowerCase();
  if (isMongoConnected()) {
    return User.findOne({ email: normalized }).lean();
  }
  const users = await readLocalUsers();
  return users.find((u) => u.email === normalized) || null;
}

export async function findUserById(id) {
  if (isMongoConnected()) {
    return User.findById(id).lean();
  }
  const users = await readLocalUsers();
  return users.find((u) => u._id === id) || null;
}

export async function createUser({
  name,
  email,
  passwordHash,
  role = 'bda',
  designation = 'BDA',
  phone = '',
  active = true,
}) {
  const normalizedEmail = email.trim().toLowerCase();
  if (isMongoConnected()) {
    const doc = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role,
      designation: designation.trim() || 'BDA',
      phone: phone.trim(),
      active,
    });
    return sanitizeUser(doc.toObject());
  }

  const users = await readLocalUsers();
  if (users.some((u) => u.email === normalizedEmail)) {
    const err = new Error('Email already exists');
    err.code = 11000;
    throw err;
  }
  const now = new Date().toISOString();
  const newUser = {
    _id: crypto.randomUUID(),
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role,
    designation: designation.trim() || 'BDA',
    phone: phone.trim(),
    active,
    createdAt: now,
    updatedAt: now,
  };
  users.push(newUser);
  await writeLocalUsers(users);
  return sanitizeUser(newUser);
}

export async function toggleUserActive(id) {
  if (isMongoConnected()) {
    const user = await User.findById(id);
    if (!user) return null;
    user.active = !user.active;
    await user.save();
    return sanitizeUser(user.toObject());
  }
  const users = await readLocalUsers();
  const idx = users.findIndex((u) => u._id === id);
  if (idx === -1) return null;
  users[idx].active = !users[idx].active;
  users[idx].updatedAt = new Date().toISOString();
  await writeLocalUsers(users);
  return sanitizeUser(users[idx]);
}
