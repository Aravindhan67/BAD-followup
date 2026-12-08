import { useState } from 'react';
import {
  Phone,
  MessageSquare,
  Calendar,
  Clock,
  ChevronDown,
  ChevronUp,
  PlusCircle,
  Trash2,
  User,
} from 'lucide-react';
import {
  formatShortDate,
  formatTime12h,
  getFollowUpUrgency,
  formatPhoneForWhatsApp,
} from '../utils/dateHelpers.js';

const STATUS_BADGE_MAP = {
  Interested: 'badge-indigo',
  'Call Back': 'badge-amber',
  'No Answer': 'badge-slate',
  'Client Meeting': 'badge-blue',
  'Demo Scheduled': 'badge-indigo',
  'Proposal Sent': 'badge-blue',
  'Not Interested': 'badge-muted',
  'Closed Won': 'badge-emerald',
  'Closed Lost': 'badge-rose',
};

export function LeadCard({ lead, onOpenFollowUp, onDelete }) {
  const [expanded, setExpanded] = useState(false);
  const urgency = getFollowUpUrgency(lead.nextFollowUpDate, lead.leadStatus);
  const waNumber = formatPhoneForWhatsApp(lead.contact);
  const isPhone = /\d{7,}/.test(lead.contact || '');

  return (
    <article className={`lead-card urgency-${urgency}`}>
      <div className="lead-card-top">
        <div className="lead-identity">
          <div className="lead-name-row">
            <h3>{lead.clientName}</h3>
            <span className={`status-badge ${STATUS_BADGE_MAP[lead.leadStatus] || 'badge-slate'}`}>
              {lead.leadStatus}
            </span>
          </div>
          <div className="lead-meta-row">
            <span>{lead.contact}</span>
            {lead.company && <span>• {lead.company}</span>}
            <span>• {lead.serviceNeeded}</span>
            <span>• {lead.budgetTier}</span>
          </div>
        </div>

        <div className="lead-urgency-col">
          {urgency === 'overdue' && (
            <span className="urgency-pill pill-overdue">
              Overdue ({formatShortDate(lead.nextFollowUpDate)})
            </span>
          )}
          {urgency === 'today' && (
            <span className="urgency-pill pill-today">
              Due Today{lead.meetingTime ? ` • ${formatTime12h(lead.meetingTime)}` : ''}
            </span>
          )}
          {urgency === 'upcoming' && (
            <span className="urgency-pill pill-upcoming">
              <Calendar size={12} /> {formatShortDate(lead.nextFollowUpDate)}
              {lead.meetingTime ? ` • ${formatTime12h(lead.meetingTime)}` : ''}
            </span>
          )}
          {urgency === 'none' && (
            <span className="urgency-pill pill-none">Closed</span>
          )}
        </div>
      </div>

      {lead.quickNote && (
        <p className="lead-note">“{lead.quickNote}”</p>
      )}

      <div className="lead-footer">
        <div className="lead-bda">
          <User size={13} /> {lead.bdaName || 'BDA Team'}
          {lead.followUpLogs?.length > 0 && (
            <span className="log-count">• {lead.followUpLogs.length} call(s)</span>
          )}
        </div>

        <div className="lead-actions">
          {isPhone && (
            <a href={`tel:${lead.contact}`} className="icon-action" title="Call client">
              <Phone size={15} />
              <span className="hide-xs">Call</span>
            </a>
          )}
          {waNumber && (
            <a
              href={`https://wa.me/${waNumber}`}
              target="_blank"
              rel="noreferrer"
              className="icon-action wa-action"
              title="Message on WhatsApp"
            >
              <MessageSquare size={15} />
              <span className="hide-xs">WhatsApp</span>
            </a>
          )}
          <button
            type="button"
            className="btn-followup"
            onClick={() => onOpenFollowUp(lead)}
          >
            <PlusCircle size={15} />
            Log Follow-up
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setExpanded((v) => !v)}
            title="View call history"
          >
            {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
          <button
            type="button"
            className="icon-btn danger-hover"
            onClick={() => onDelete(lead._id)}
            title="Delete lead"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="lead-history">
          <h4>Call & Follow-up History</h4>
          {!lead.followUpLogs || lead.followUpLogs.length === 0 ? (
            <p className="muted-text">No call logs yet.</p>
          ) : (
            <ul>
              {lead.followUpLogs.map((log) => (
                <li key={log._id || log.loggedAt}>
                  <div className="history-top">
                    <strong>{log.outcome}</strong>
                    <span>
                      <Clock size={12} /> {formatShortDate(log.loggedAt)} • {log.bdaName || 'BDA'}
                    </span>
                  </div>
                  {log.note && <p>{log.note}</p>}
                  {log.nextFollowUpDate && (
                    <span className="history-next">
                      Next follow-up: {formatShortDate(log.nextFollowUpDate)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </article>
  );
}
