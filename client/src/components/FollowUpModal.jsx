import { useState } from 'react';
import { X, Mic, MicOff, Check } from 'lucide-react';
import { useVoiceInput } from '../hooks/useVoiceInput.js';
import { addDaysInputValue } from '../utils/dateHelpers.js';

const TERMINAL_STATUSES = ['Closed Won', 'Closed Lost', 'Not Interested'];
const MEETING_STATUSES = ['Client Meeting', 'Demo Scheduled'];

export function FollowUpModal({ lead, meta, bdaName, onClose, onSave }) {
  const [outcome, setOutcome] = useState(lead.leadStatus || 'Call Back');
  const [nextFollowUpDate, setNextFollowUpDate] = useState(() => addDaysInputValue(1));
  const [meetingTime, setMeetingTime] = useState(lead.meetingTime || '11:00');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const { isSupported, isListening, voiceError, toggleListening } = useVoiceInput({
    onTranscript: (text) => {
      setNote((prev) => (prev ? `${prev} ${text}` : text));
    },
  });

  const isTerminal = TERMINAL_STATUSES.includes(outcome);
  const needsMeetingTime = MEETING_STATUSES.includes(outcome);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!isTerminal && !nextFollowUpDate) {
      setError('Next Follow-up Date is mandatory for active leads.');
      return;
    }

    setSaving(true);
    try {
      await onSave(lead._id, {
        outcome,
        note: note.trim(),
        nextFollowUpDate: isTerminal ? null : nextFollowUpDate,
        meetingTime: needsMeetingTime ? meetingTime : '',
        bdaName: bdaName.trim() || 'BDA Team',
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Could not log follow-up.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-sheet">
        <div className="modal-header">
          <div>
            <span className="eyebrow">Post-Call Update</span>
            <h3>{lead.clientName}</h3>
            <p className="muted-text">{lead.contact} • {lead.serviceNeeded}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="quick-form">
          <div className="field-group">
            <label>
              Call Outcome <span className="req">*</span>
            </label>
            <div className="chip-grid">
              {meta.leadStatuses.map((status) => (
                <button
                  key={status}
                  type="button"
                  className={`chip ${outcome === status ? 'chip-selected' : ''}`}
                  onClick={() => setOutcome(status)}
                >
                  {outcome === status && <Check size={14} />}
                  {status}
                </button>
              ))}
            </div>
          </div>

          {!isTerminal && (
            <div className="field-group">
              <label htmlFor="modalFollowUpDate">
                Next Follow-up Date <span className="req">*</span>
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
                  className={`date-chip ${nextFollowUpDate === addDaysInputValue(3) ? 'active' : ''}`}
                  onClick={() => setNextFollowUpDate(addDaysInputValue(3))}
                >
                  In 3 Days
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
                id="modalFollowUpDate"
                type="date"
                value={nextFollowUpDate}
                onChange={(e) => setNextFollowUpDate(e.target.value)}
                required={!isTerminal}
              />

              {needsMeetingTime && (
                <div className="field-group" style={{ marginTop: 8 }}>
                  <label htmlFor="modalMeetingTime">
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
                    id="modalMeetingTime"
                    type="time"
                    value={meetingTime}
                    onChange={(e) => setMeetingTime(e.target.value)}
                    required
                  />
                </div>
              )}
            </div>
          )}

          <div className="field-group">
            <div className="label-row">
              <label htmlFor="modalNote">Voice / Call Summary</label>
              <button
                type="button"
                onClick={toggleListening}
                className={`mic-btn ${isListening ? 'mic-listening' : ''}`}
                title={isSupported ? 'Dictate call note' : 'Voice input unsupported'}
              >
                {isListening ? <MicOff size={15} /> : <Mic size={15} />}
                {isListening ? 'Listening…' : 'Voice Note'}
              </button>
            </div>
            <textarea
              id="modalNote"
              rows={3}
              placeholder="What did the client say? Any objection or next step?"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            {voiceError && <p className="hint-error">{voiceError}</p>}
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Follow-up'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
