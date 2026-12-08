import mongoose from 'mongoose';

export const SERVICES = [
  'Web Development',
  'Digital Marketing',
  'SEO / Ads',
  'Social Media',
  'Branding / Design',
  'Video Production',
  'Content / Copywriting',
  'Mobile App',
  'Consulting',
  'Other',
];

export const BUDGET_TIERS = [
  'Basic Plan (₹9,999)',
  'Pro Plan (₹19,999)',
  'Premium Plan (₹34,999)',
  'Custom / Combo (₹35k+)',
  'Not Disclosed',
];

export const LEAD_STATUSES = [
  'Interested',
  'Call Back',
  'No Answer',
  'Client Meeting',
  'Demo Scheduled',
  'Proposal Sent',
  'Not Interested',
  'Closed Won',
  'Closed Lost',
];

const followUpLogSchema = new mongoose.Schema(
  {
    outcome: {
      type: String,
      enum: LEAD_STATUSES,
      required: true,
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
    bdaName: {
      type: String,
      trim: true,
      default: 'BDA Team',
    },
    nextFollowUpDate: {
      type: Date,
      default: null,
    },
    meetingTime: {
      type: String,
      trim: true,
      default: '',
    },
    loggedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const leadSchema = new mongoose.Schema(
  {
    clientName: {
      type: String,
      required: [true, 'Client Name is required'],
      trim: true,
    },
    contact: {
      type: String,
      required: [true, 'Contact (Phone or Email) is required'],
      trim: true,
    },
    company: {
      type: String,
      trim: true,
      default: '',
    },
    serviceNeeded: {
      type: String,
      required: [true, 'At least one Service Needed is required'],
      trim: true,
    },
    servicesNeeded: {
      type: [String],
      enum: SERVICES,
      default: [],
    },
    budgetTier: {
      type: String,
      enum: BUDGET_TIERS,
      required: [true, 'Budget Tier is required'],
    },
    leadStatus: {
      type: String,
      enum: LEAD_STATUSES,
      required: [true, 'Lead Status is required'],
    },
    nextFollowUpDate: {
      type: Date,
      default: null,
    },
    meetingTime: {
      type: String,
      trim: true,
      default: '',
    },
    bdaName: {
      type: String,
      trim: true,
      default: 'BDA Team',
    },
    quickNote: {
      type: String,
      trim: true,
      default: '',
    },
    followUpLogs: {
      type: [followUpLogSchema],
      default: [],
    },
  },
  { timestamps: true }
);

export const Lead = mongoose.model('Lead', leadSchema);
