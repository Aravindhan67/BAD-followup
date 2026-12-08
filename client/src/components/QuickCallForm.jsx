import { useState } from 'react';
import { Mic, MicOff, Zap, ChevronDown, ChevronUp, Check } from 'lucide-react';
import { useVoiceInput } from '../hooks/useVoiceInput.js';
import { addDaysInputValue } from '../utils/dateHelpers.js';

const TERMINAL_STATUSES = ['Closed Won', 'Closed Lost', 'Not Interested'];
const MEETING_STATUSES = ['Client Meeting', 'Demo Scheduled'];

export function QuickCallForm({ meta, bdaName, onBdaNameChange, onSubmit, isSubmitting }) {
  const [clientName, setClientName] = useState('');
  const [contact, setContact] = useState('');
  const [selectedServices, setSelectedServices] = useState([
    meta.services[0] || 'Web Development',
  ]);
  const [budgetTier, setBudgetTier] = useState(
    meta.budgetTiers[1] || 'Pro Plan (₹19,999)'
  );
  const [leadStatus, setLeadStatus] = useState('Interested');
  const [nextFollowUpDate, setNextFollowUpDate] = useState(() => addDaysInputValue(1));
  const [meetingTime, setMeetingTime] = useState('11:00');
  const [quickNote, setQuickNote] = useState('');
  const [company, setCompany] = useState('');
  const [showOptional, setShowOptional] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const { isSupported, isListening, voiceError, toggleListening } = useVoiceInput({
    onTranscript: (text) => {
      setQuickNote((prev) => (prev ? `${prev} ${text}` : text));
    },
  });

  const isTerminal = TERMINAL_STATUSES.includes(leadStatus);
  const needsMeetingTime = MEETING_STATUSES.includes(leadStatus);

  const completedMandatory = [
    clientName.trim(),
    contact.trim(),
    selectedServices.length > 0 && budgetTier,
    leadStatus,
    isTerminal || nextFollowUpDate,
  ].filter(Boolean).length;

  function toggleService(service) {
    setSelectedServices((prev) =>
      prev.includes(service)
        ? prev.filter((item) => item !== service)
        : [...prev, service]
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!clientName.trim()) {
      setError('Client Name is required.');
      return;
    }
    if (!contact.trim()) {
      setError('Contact (Phone or Email) is required.');
      return;
    }
    if (selectedServices.length === 0) {
      setError('Please select at least one Service Needed.');
      return;
    }
    if (!isTerminal && !nextFollowUpDate) {
      setError('Please pick a Next Follow-up Date.');
      return;
    }

    try {
      await onSubmit({
        clientName: clientName.trim(),
        contact: contact.trim(),
        company: company.trim(),
        serviceNeeded: selectedServices.join(', '),
        servicesNeeded: selectedServices,
        budgetTier,
        leadStatus,
        nextFollowUpDate: isTerminal ? null : nextFollowUpDate,
        meetingTime: needsMeetingTime ? meetingTime : '',
        bdaName: bdaName.trim() || 'BDA Team',
        quickNote: quickNote.trim(),
      });

      setClientName('');
      setContact('');
      setCompany('');
      setQuickNote('');
      setSelectedServices([meta.services[0] || 'Web Development']);
      setLeadStatus('Interested');
      setNextFollowUpDate(addDaysInputValue(1));
      setSuccessMsg('Logged in seconds! Ready for the next call.');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to save lead.');
    }
  }

  return (
    <section className="card form-card" aria-label="30-Second Quick Call Logger">
      <div className="card-header">
        <div>
          <div className="eyebrow">
            <Zap size={14} /> 30-Second Logger
          </div>
          <h2>New Call / Lead Note</h2>
        </div>
        <span className="progress-pill">
          {completedMandatory}/5 required
        </span>
      </div>

      <form onSubmit={handleSubmit} className="quick-form">
        {/* 1. Client Name */}
        <div className="field-group">
          <label htmlFor="clientName">
            1. Client Name <span className="req">*</span>
          </label>
          <input
            id="clientName"
            type="text"
            placeholder="e.g. Rahul Sharma"
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            autoComplete="name"
            required
          />
        </div>

        {/* 2. Contact */}
        <div className="field-group">
          <label htmlFor="contact">
            2. Phone or Email <span className="req">*</span>
          </label>
          <input
            id="contact"
            type="text"
            placeholder="e.g. +91 98765 43210"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            inputMode="tel"
            required
          />
        </div>

        {/* 3a. Services Needed (Multi-select chips) */}
        <div className="field-group">
          <div className="label-row">
            <label>
              3a. Services Needed <span className="req">*</span>
            </label>
            <span className="muted-text">{selectedServices.length} selected</span>
          </div>
          <div className="chip-grid" role="group" aria-label="Services Needed">
            {meta.services.map((service) => {
              const active = selectedServices.includes(service);
              return (
                <button
                  key={service}
                  type="button"
                  className={`chip ${active ? 'chip-selected' : ''}`}
                  onClick={() => toggleService(service)}
                >
                  {active && <Check size={14} />}
                  {service}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3b. Budget Tier */}
        <div className="field-group">
          <label htmlFor="budgetTier">
            3b. Budget Tier <span className="req">*</span>
          </label>
          <select
            id="budgetTier"
            value={budgetTier}
            onChange={(e) => setBudgetTier(e.target.value)}
          >
            {meta.budgetTiers.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        {/* 4. Lead Status / Outcome (1-Tap Chips) */}
        <div className="field-group">
          <label>
            4. Call Outcome / Lead Status <span className="req">*</span>
          </label>
          <div className="chip-grid" role="radiogroup" aria-label="Lead Status">
            {meta.leadStatuses.map((status) => (
              <button
                key={status}
                type="button"
                className={`chip ${leadStatus === status ? 'chip-selected' : ''}`}
                onClick={() => setLeadStatus(status)}
              >
                {leadStatus === status && <Check size={14} />}
                {status}
              </button>
            ))}
          </div>
        </div>

        {/* 5. Next Follow-up Date (1-Tap Quick Picks + Date Input) */}
        {!isTerminal && (
          <div className="field-group">
            <label htmlFor="nextFollowUpDate">
              5. {needsMeetingTime ? 'Meeting Date & Time' : 'Next Follow-up Date'}{' '}
              <span className="req">*</span>
            </label>
            <div className="quick-date-row">
              <button
                type="button"
                className={`date-chip ${nextFollowUpDate === addDaysInputValue(0) ? 'active' : ''}`}
                onClick={() => setNextFollowUpDate(addDaysInputValue(0))}
              >
                Today
              </button>
              <button
                type="button"
                className={`date-chip ${nextFollowUpDate === addDaysInputValue(1) ? 'active' : ''}`}
                onClick={() => setNextFollowUpDate(addDaysInputValue(1))}
              >
                Tomorrow
              </button>
              <button
                type="button"
                className={`date-chip ${nextFollowUpDate === addDaysInputValue(2) ? 'active' : ''}`}
                onClick={() => setNextFollowUpDate(addDaysInputValue(2))}
              >
                In 2 Days
              </button>
              <button
                type="button"
                className={`date-chip ${nextFollowUpDate === addDaysInputValue(7) ? 'active' : ''}`}
                onClick={() => setNextFollowUpDate(addDaysInputValue(7))}
              >
                Next Week
              </button>
            </div>
            <input
              id="nextFollowUpDate"
              type="date"
              value={nextFollowUpDate}
              onChange={(e) => setNextFollowUpDate(e.target.value)}
              required={!isTerminal}
            />

            {needsMeetingTime && (
              <div className="field-group" style={{ marginTop: 8 }}>
                <label htmlFor="meetingTime">
                  Meeting Time <span className="req">*</span>
                </label>
                <div className="quick-date-row">
                  {[
                    { label: '11:00 AM', val: '11:00' },
                    { label: '2:00 PM', val: '14:00' },
                    { label: '4:00 PM', val: '16:00' },
                    { label: '6:00 PM', val: '18:00' },
                  ].map((slot) => (
                    <button
                      key={slot.val}
                      type="button"
                      className={`date-chip ${meetingTime === slot.val ? 'active' : ''}`}
                      onClick={() => setMeetingTime(slot.val)}
                    >
                      {slot.label}
                    </button>
                  ))}
                </div>
                <input
                  id="meetingTime"
                  type="time"
                  value={meetingTime}
                  onChange={(e) => setMeetingTime(e.target.value)}
                  required
                />
              </div>
            )}
          </div>
        )}

        {/* Voice-to-Text Quick Note */}
        <div className="field-group">
          <div className="label-row">
            <label htmlFor="quickNote">Voice / Quick Note (Optional)</label>
            <button
              type="button"
              onClick={toggleListening}
              className={`mic-btn ${isListening ? 'mic-listening' : ''}`}
              title={isSupported ? 'Dictate 15-second voice note' : 'Voice input not supported in this browser'}
            >
              {isListening ? <MicOff size={15} /> : <Mic size={15} />}
              {isListening ? 'Listening… Tap to stop' : 'Voice Note'}
            </button>
          </div>
          <textarea
            id="quickNote"
            rows={2}
            placeholder="Tap 'Voice Note' and speak, or type key takeaway (e.g. Wants quote by Friday)..."
            value={quickNote}
            onChange={(e) => setQuickNote(e.target.value)}
          />
          {voiceError && <p className="hint-error">{voiceError}</p>}
        </div>

        {/* Optional Details Toggle */}
        <button
          type="button"
          className="toggle-optional-btn"
          onClick={() => setShowOptional((v) => !v)}
        >
          {showOptional ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          {showOptional ? 'Hide optional details' : 'Optional: Company & BDA Name'}
        </button>

        {showOptional && (
          <div className="field-row">
            <div className="field-group">
              <label htmlFor="company">Company</label>
              <input
                id="company"
                type="text"
                placeholder="e.g. Acme Studio"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label htmlFor="bdaName">Your BDA Name</label>
              <input
                id="bdaName"
                type="text"
                placeholder="e.g. Priya"
                value={bdaName}
                onChange={(e) => onBdaNameChange(e.target.value)}
              />
            </div>
          </div>
        )}

        {error && <div className="alert alert-error">{error}</div>}
        {successMsg && <div className="alert alert-success">{successMsg}</div>}

        <button type="submit" className="btn-primary btn-block" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : 'Save Call & Set Follow-up'}
        </button>
      </form>
    </section>
  );
}
