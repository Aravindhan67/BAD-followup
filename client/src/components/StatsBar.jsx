import { AlertTriangle, CalendarCheck, CheckCircle2, PhoneCall } from 'lucide-react';

export function StatsBar({ stats, activeFilter, onSelectFilter }) {
  const cards = [
    {
      id: 'today',
      label: 'Due Today',
      value: stats.dueToday,
      icon: CalendarCheck,
      tone: 'indigo',
    },
    {
      id: 'overdue',
      label: 'Overdue',
      value: stats.overdue,
      icon: AlertTriangle,
      tone: stats.overdue > 0 ? 'danger' : 'neutral',
    },
    {
      id: 'all',
      label: 'Logged Today',
      value: stats.loggedToday,
      icon: PhoneCall,
      tone: 'emerald',
    },
    {
      id: 'closed',
      label: 'Closed Won',
      value: stats.closedWon,
      icon: CheckCircle2,
      tone: 'amber',
    },
  ];

  return (
    <div className="stats-grid">
      {cards.map((card) => {
        const Icon = card.icon;
        const isActive = activeFilter === card.id;
        return (
          <button
            key={card.label}
            type="button"
            onClick={() => onSelectFilter(card.id)}
            className={`stat-card stat-${card.tone} ${isActive ? 'stat-active' : ''}`}
          >
            <div className="stat-top">
              <span className="stat-label">{card.label}</span>
              <Icon size={18} />
            </div>
            <div className="stat-value">{card.value}</div>
          </button>
        );
      })}
    </div>
  );
}
