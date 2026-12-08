import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { isMongoConnected } from '../config/db.js';
import { Lead } from '../models/Lead.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
const DATA_FILE = path.join(DATA_DIR, 'leads.json');

async function readLocalLeads() {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

async function writeLocalLeads(leads) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(leads, null, 2), 'utf8');
}

export async function listLeads() {
  if (isMongoConnected()) {
    return Lead.find().sort({ nextFollowUpDate: 1, updatedAt: -1 }).lean();
  }
  const leads = await readLocalLeads();
  return leads.sort((a, b) => {
    const da = a.nextFollowUpDate ? new Date(a.nextFollowUpDate).getTime() : Infinity;
    const db = b.nextFollowUpDate ? new Date(b.nextFollowUpDate).getTime() : Infinity;
    if (da !== db) return da - db;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}

export async function createLead(payload) {
  if (isMongoConnected()) {
    const lead = await Lead.create(payload);
    return lead.toObject();
  }
  const leads = await readLocalLeads();
  const now = new Date().toISOString();
  const newLead = {
    _id: crypto.randomUUID(),
    clientName: payload.clientName,
    contact: payload.contact,
    company: payload.company || '',
    serviceNeeded: payload.serviceNeeded,
    servicesNeeded: payload.servicesNeeded || [],
    budgetTier: payload.budgetTier,
    leadStatus: payload.leadStatus,
    nextFollowUpDate: payload.nextFollowUpDate ? new Date(payload.nextFollowUpDate).toISOString() : null,
    meetingTime: payload.meetingTime || '',
    bdaName: payload.bdaName || 'BDA Team',
    quickNote: payload.quickNote || '',
    followUpLogs: (payload.followUpLogs || []).map((log) => ({
      _id: crypto.randomUUID(),
      ...log,
      loggedAt: log.loggedAt || now,
    })),
    createdAt: now,
    updatedAt: now,
  };
  leads.unshift(newLead);
  await writeLocalLeads(leads);
  return newLead;
}

export async function addFollowUpLog(id, logEntry, newStatus, nextFollowUpDate) {
  if (isMongoConnected()) {
    const lead = await Lead.findById(id);
    if (!lead) return null;
    lead.leadStatus = newStatus;
    lead.nextFollowUpDate = nextFollowUpDate ? new Date(nextFollowUpDate) : null;
    lead.meetingTime = logEntry.meetingTime || '';
    if (logEntry.note) {
      lead.quickNote = logEntry.note;
    }
    lead.followUpLogs.unshift(logEntry);
    await lead.save();
    return lead.toObject();
  }

  const leads = await readLocalLeads();
  const idx = leads.findIndex((l) => l._id === id);
  if (idx === -1) return null;

  const now = new Date().toISOString();
  leads[idx].leadStatus = newStatus;
  leads[idx].nextFollowUpDate = nextFollowUpDate ? new Date(nextFollowUpDate).toISOString() : null;
  leads[idx].meetingTime = logEntry.meetingTime || '';
  if (logEntry.note) {
    leads[idx].quickNote = logEntry.note;
  }
  leads[idx].followUpLogs = [
    {
      _id: crypto.randomUUID(),
      ...logEntry,
      loggedAt: now,
    },
    ...(leads[idx].followUpLogs || []),
  ];
  leads[idx].updatedAt = now;
  await writeLocalLeads(leads);
  return leads[idx];
}

export async function deleteLead(id) {
  if (isMongoConnected()) {
    const deleted = await Lead.findByIdAndDelete(id).lean();
    return Boolean(deleted);
  }
  const leads = await readLocalLeads();
  const filtered = leads.filter((l) => l._id !== id);
  if (filtered.length === leads.length) return false;
  await writeLocalLeads(filtered);
  return true;
}

export async function reassignLead(id, bdaName) {
  if (isMongoConnected()) {
    const lead = await Lead.findByIdAndUpdate(
      id,
      { bdaName: bdaName.trim() },
      { new: true }
    ).lean();
    return lead;
  }
  const leads = await readLocalLeads();
  const idx = leads.findIndex((l) => l._id === id);
  if (idx === -1) return null;
  leads[idx].bdaName = bdaName.trim();
  leads[idx].updatedAt = new Date().toISOString();
  await writeLocalLeads(leads);
  return leads[idx];
}
