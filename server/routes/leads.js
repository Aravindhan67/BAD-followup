import express from 'express';
import {
  SERVICES,
  BUDGET_TIERS,
  LEAD_STATUSES,
} from '../models/Lead.js';
import {
  listLeads,
  createLead,
  addFollowUpLog,
  deleteLead,
} from '../utils/leadStore.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

const TERMINAL_STATUSES = new Set(['Closed Won', 'Closed Lost', 'Not Interested']);

function isSameDay(dateA, dateB) {
  return (
    dateA.getFullYear() === dateB.getFullYear() &&
    dateA.getMonth() === dateB.getMonth() &&
    dateA.getDate() === dateB.getDate()
  );
}

function getStartOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

// GET /api/leads/meta - dropdown options
router.get('/meta', (_req, res) => {
  res.json({
    services: SERVICES,
    budgetTiers: BUDGET_TIERS,
    leadStatuses: LEAD_STATUSES,
    terminalStatuses: Array.from(TERMINAL_STATUSES),
  });
});

// GET /api/leads - list leads with optional filter, status, bda & search
router.get('/', async (req, res, next) => {
  try {
    const { filter = 'all', status = '', search = '', bda = '' } = req.query;
    const allLeads = await listLeads();
    const now = new Date();
    const startOfToday = getStartOfDay(now);

    let filtered = allLeads;

    // BDAs see their own leads; Admins can view all or filter by BDA
    if (req.user.role !== 'admin') {
      const me = (req.user.name || '').toLowerCase();
      filtered = filtered.filter((l) => (l.bdaName || '').toLowerCase() === me);
    } else if (bda.trim()) {
      const target = bda.trim().toLowerCase();
      filtered = filtered.filter((l) => (l.bdaName || '').toLowerCase() === target);
    }

    if (status.trim()) {
      filtered = filtered.filter((l) => l.leadStatus === status.trim());
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      filtered = filtered.filter(
        (l) =>
          (l.clientName || '').toLowerCase().includes(q) ||
          (l.contact || '').toLowerCase().includes(q) ||
          (l.company || '').toLowerCase().includes(q) ||
          (l.serviceNeeded || '').toLowerCase().includes(q) ||
          (l.quickNote || '').toLowerCase().includes(q)
      );
    }

    if (filter === 'today') {
      filtered = filtered.filter((l) => {
        if (TERMINAL_STATUSES.has(l.leadStatus) || !l.nextFollowUpDate) return false;
        return isSameDay(new Date(l.nextFollowUpDate), now);
      });
    } else if (filter === 'overdue') {
      filtered = filtered.filter((l) => {
        if (TERMINAL_STATUSES.has(l.leadStatus) || !l.nextFollowUpDate) return false;
        return getStartOfDay(new Date(l.nextFollowUpDate)) < startOfToday;
      });
    } else if (filter === 'upcoming') {
      filtered = filtered.filter((l) => {
        if (TERMINAL_STATUSES.has(l.leadStatus) || !l.nextFollowUpDate) return false;
        return getStartOfDay(new Date(l.nextFollowUpDate)) > startOfToday;
      });
    } else if (filter === 'closed') {
      filtered = filtered.filter((l) => TERMINAL_STATUSES.has(l.leadStatus));
    }

    // Compute summary stats across scoped leads
    const statsBase =
      req.user.role !== 'admin'
        ? allLeads.filter(
            (l) => (l.bdaName || '').toLowerCase() === (req.user.name || '').toLowerCase()
          )
        : bda.trim()
        ? allLeads.filter((l) => (l.bdaName || '').toLowerCase() === bda.trim().toLowerCase())
        : allLeads;

    let dueToday = 0;
    let overdue = 0;
    let loggedToday = 0;
    let closedWon = 0;

    for (const l of statsBase) {
      if (l.leadStatus === 'Closed Won') closedWon += 1;
      if (!TERMINAL_STATUSES.has(l.leadStatus) && l.nextFollowUpDate) {
        const fuDate = new Date(l.nextFollowUpDate);
        if (isSameDay(fuDate, now)) dueToday += 1;
        else if (getStartOfDay(fuDate) < startOfToday) overdue += 1;
      }
      const updated = new Date(l.updatedAt || l.createdAt);
      if (isSameDay(updated, now)) loggedToday += 1;
    }

    res.json({
      leads: filtered,
      stats: {
        total: statsBase.length,
        dueToday,
        overdue,
        loggedToday,
        closedWon,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/leads - 30-second quick lead + initial call note creation
router.post('/', async (req, res, next) => {
  try {
    const {
      clientName,
      contact,
      company = '',
      serviceNeeded,
      servicesNeeded,
      budgetTier,
      leadStatus,
      nextFollowUpDate,
      meetingTime = '',
      bdaName = 'BDA Team',
      quickNote = '',
    } = req.body;

    // Support both multi-select array (servicesNeeded) and single string (serviceNeeded)
    const rawServices = Array.isArray(servicesNeeded)
      ? servicesNeeded
      : typeof serviceNeeded === 'string' && serviceNeeded.trim()
      ? serviceNeeded.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    const uniqueServices = Array.from(new Set(rawServices));

    // Enforce 5 mandatory fields
    if (!clientName?.trim()) {
      return res.status(400).json({ error: 'Client Name is required.' });
    }
    if (!contact?.trim()) {
      return res.status(400).json({ error: 'Contact (Phone or Email) is required.' });
    }
    if (
      uniqueServices.length === 0 ||
      uniqueServices.some((s) => !SERVICES.includes(s))
    ) {
      return res.status(400).json({ error: 'Please select at least one valid Service Needed.' });
    }
    if (!BUDGET_TIERS.includes(budgetTier)) {
      return res.status(400).json({ error: 'Please select a valid Budget Tier.' });
    }
    if (!LEAD_STATUSES.includes(leadStatus)) {
      return res.status(400).json({ error: 'Please select a valid Lead Status.' });
    }
    if (!TERMINAL_STATUSES.has(leadStatus) && !nextFollowUpDate) {
      return res.status(400).json({
        error: 'Next Follow-up Date is mandatory for active leads.',
      });
    }

    const effectiveBdaName =
      req.user.role === 'admin' && bdaName?.trim() ? bdaName.trim() : req.user.name;

    const effectiveMeetingTime =
      leadStatus === 'Client Meeting' || leadStatus === 'Demo Scheduled'
        ? String(meetingTime || '').trim()
        : '';

    const initialLog = {
      outcome: leadStatus,
      note: quickNote.trim(),
      bdaName: effectiveBdaName,
      nextFollowUpDate: nextFollowUpDate || null,
      meetingTime: effectiveMeetingTime,
      loggedAt: new Date(),
    };

    const created = await createLead({
      clientName: clientName.trim(),
      contact: contact.trim(),
      company: company.trim(),
      serviceNeeded: uniqueServices.join(', '),
      servicesNeeded: uniqueServices,
      budgetTier,
      leadStatus,
      nextFollowUpDate: nextFollowUpDate || null,
      meetingTime: effectiveMeetingTime,
      bdaName: effectiveBdaName,
      quickNote: quickNote.trim(),
      followUpLogs: [initialLog],
    });

    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/leads/:id/followup - 1-tap post-call follow-up log
router.patch('/:id/followup', async (req, res, next) => {
  try {
    const {
      outcome,
      note = '',
      nextFollowUpDate,
      meetingTime = '',
      bdaName = 'BDA Team',
    } = req.body;

    if (!LEAD_STATUSES.includes(outcome)) {
      return res.status(400).json({ error: 'Please select a valid Outcome / Status.' });
    }
    if (!TERMINAL_STATUSES.has(outcome) && !nextFollowUpDate) {
      return res.status(400).json({
        error: 'Next Follow-up Date is mandatory unless the lead is closed/not interested.',
      });
    }

    const effectiveMeetingTime =
      outcome === 'Client Meeting' || outcome === 'Demo Scheduled'
        ? String(meetingTime || '').trim()
        : '';

    const updated = await addFollowUpLog(
      req.params.id,
      {
        outcome,
        note: note.trim(),
        bdaName: req.user.name || bdaName.trim() || 'BDA Team',
        nextFollowUpDate: nextFollowUpDate || null,
        meetingTime: effectiveMeetingTime,
      },
      outcome,
      nextFollowUpDate || null
    );

    if (!updated) {
      return res.status(404).json({ error: 'Lead not found.' });
    }

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/leads/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const ok = await deleteLead(req.params.id);
    if (!ok) return res.status(404).json({ error: 'Lead not found.' });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;
