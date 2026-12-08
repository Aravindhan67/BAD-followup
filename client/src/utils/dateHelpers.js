export function toDateInputValue(date) {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysInputValue(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toDateInputValue(d);
}

export function formatShortDate(dateValue) {
  if (!dateValue) return 'None';
  const d = new Date(dateValue);
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

export function formatTime12h(timeValue) {
  if (!timeValue) return '';
  const [hStr, mStr] = String(timeValue).split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return timeValue;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 || 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function getFollowUpUrgency(dateValue, leadStatus) {
  const terminal = ['Closed Won', 'Closed Lost', 'Not Interested'];
  if (terminal.includes(leadStatus) || !dateValue) return 'none';

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(dateValue);
  const targetStart = new Date(target.getFullYear(), target.getMonth(), target.getDate());

  if (targetStart < todayStart) return 'overdue';
  if (targetStart.getTime() === todayStart.getTime()) return 'today';
  return 'upcoming';
}

export function formatPhoneForWhatsApp(contact) {
  const digits = (contact || '').replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11) return digits;
  return '';
}
