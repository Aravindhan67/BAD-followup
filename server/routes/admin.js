import express from 'express';
import bcrypt from 'bcryptjs';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { listUsers, createUser, toggleUserActive } from '../utils/userStore.js';
import { listLeads, reassignLead } from '../utils/leadStore.js';

const router = express.Router();
const TERMINAL_STATUSES = new Set(['Closed Won', 'Closed Lost', 'Not Interested']);

function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function getStartOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

router.use(requireAuth, requireAdmin);

// GET /api/admin/overview - Team accountability metrics + overdue leads
router.get('/overview', async (_req, res, next) => {
  try {
    const [users, leads] = await Promise.all([listUsers(), listLeads()]);
    const now = new Date();
    const todayStart = getStartOfDay(now);

    const bdaMap = new Map();
    for (const u of users) {
      bdaMap.set(u.name.toLowerCase(), {
        name: u.name,
        email: u.email,
        role: u.role,
        active: u.active,
        total: 0,
        dueToday: 0,
        overdue: 0,
        loggedToday: 0,
        closedWon: 0,
      });
    }

    const overdueLeads = [];

    for (const lead of leads) {
      const ownerName = (lead.bdaName || 'Unassigned').trim();
      const key = ownerName.toLowerCase();
      if (!bdaMap.has(key)) {
        bdaMap.set(key, {
          name: ownerName,
          email: '',
          role: 'bda',
          active: true,
          total: 0,
          dueToday: 0,
          overdue: 0,
          loggedToday: 0,
          closedWon: 0,
        });
      }

      const bucket = bdaMap.get(key);
      bucket.total += 1;
      if (lead.leadStatus === 'Closed Won') bucket.closedWon += 1;

      const updated = new Date(lead.updatedAt || lead.createdAt);
      if (isSameDay(updated, now)) bucket.loggedToday += 1;

      if (!TERMINAL_STATUSES.has(lead.leadStatus) && lead.nextFollowUpDate) {
        const fuDate = new Date(lead.nextFollowUpDate);
        if (isSameDay(fuDate, now)) {
          bucket.dueToday += 1;
        } else if (getStartOfDay(fuDate) < todayStart) {
          bucket.overdue += 1;
          overdueLeads.push(lead);
        }
      }
    }

    const teamStats = Array.from(bdaMap.values()).sort((a, b) => b.overdue - a.overdue);

    res.json({
      teamStats,
      overdueLeads,
      totalLeads: leads.length,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/employees/:name - Individual employee's stats & leads
router.get('/employees/:name', async (req, res, next) => {
  try {
    const targetName = decodeURIComponent(req.params.name || '').trim();
    if (!targetName) {
      return res.status(400).json({ error: 'Employee name is required.' });
    }

    const allLeads = await listLeads();
    const targetLower = targetName.toLowerCase();
    const empLeads = allLeads.filter(
      (l) => (l.bdaName || '').trim().toLowerCase() === targetLower
    );

    const now = new Date();
    const todayStart = getStartOfDay(now);
    let dueToday = 0;
    let overdue = 0;
    let loggedToday = 0;
    let closedWon = 0;

    for (const lead of empLeads) {
      if (lead.leadStatus === 'Closed Won') closedWon += 1;
      const updated = new Date(lead.updatedAt || lead.createdAt);
      if (isSameDay(updated, now)) loggedToday += 1;
      if (!TERMINAL_STATUSES.has(lead.leadStatus) && lead.nextFollowUpDate) {
        const fuDate = new Date(lead.nextFollowUpDate);
        if (isSameDay(fuDate, now)) dueToday += 1;
        else if (getStartOfDay(fuDate) < todayStart) overdue += 1;
      }
    }

    res.json({
      employeeName: targetName,
      stats: {
        total: empLeads.length,
        dueToday,
        overdue,
        loggedToday,
        closedWon,
      },
      leads: empLeads,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/users
router.get('/users', async (_req, res, next) => {
  try {
    const users = await listUsers();
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/users - Add Employee (BDA or Admin)
router.post('/users', async (req, res, next) => {
  try {
    const { name, email, password, role = 'bda', designation = 'BDA', phone = '' } = req.body;
    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    if (!['admin', 'bda'].includes(role)) {
      return res.status(400).json({ error: 'Role must be admin or bda.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await createUser({
      name: name.trim(),
      email: email.trim(),
      passwordHash,
      role,
      designation: designation?.trim() || (role === 'admin' ? 'Manager' : 'BDA'),
      phone: phone?.trim() || '',
      active: true,
    });
    res.status(201).json({ user: created });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'An employee with this email already exists.' });
    }
    next(err);
  }
});

// PATCH /api/admin/users/:id/toggle
router.patch('/users/:id/toggle', async (req, res, next) => {
  try {
    if (String(req.user._id) === req.params.id) {
      return res.status(400).json({ error: 'You cannot deactivate your own account.' });
    }
    const updated = await toggleUserActive(req.params.id);
    if (!updated) return res.status(404).json({ error: 'User not found.' });
    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/leads/:id/reassign
router.patch('/leads/:id/reassign', async (req, res, next) => {
  try {
    const { bdaName } = req.body;
    if (!bdaName?.trim()) {
      return res.status(400).json({ error: 'Target BDA name is required.' });
    }
    const updated = await reassignLead(req.params.id, bdaName);
    if (!updated) return res.status(404).json({ error: 'Lead not found.' });
    res.json({ lead: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
