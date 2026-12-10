import { useState, useEffect, useCallback } from 'react';
import {
  Search,
  RefreshCw,
  Plus,
  ListTodo,
  Database,
  LogOut,
  FileSpreadsheet,
} from 'lucide-react';
import { exportLeadsToExcel } from './utils/exportExcel.js';
import {
  getStoredToken,
  getStoredUser,
  setStoredToken,
  clearSession,
  fetchCurrentUser,
  fetchHealth,
  fetchMeta,
  fetchLeads,
  createLead,
  logFollowUp,
  deleteLead,
} from './api/leadsApi.js';
import { LoginPage } from './components/LoginPage.jsx';
import { AdminPanel } from './components/AdminPanel.jsx';
import { StatsBar } from './components/StatsBar.jsx';
import { QuickCallForm } from './components/QuickCallForm.jsx';
import { LeadCard } from './components/LeadCard.jsx';
import { FollowUpModal } from './components/FollowUpModal.jsx';

const DEFAULT_META = {
  services: [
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
  ],
  budgetTiers: [
    'Basic Plan (₹9,999)',
    'Pro Plan (₹19,999)',
    'Premium Plan (₹34,999)',
    'Custom / Combo (₹35k+)',
    'Not Disclosed',
  ],
  leadStatuses: [
    'Interested',
    'Call Back',
    'No Answer',
    'Client Meeting',
    'Demo Scheduled',
    'Proposal Sent',
    'Not Interested',
    'Closed Won',
    'Closed Lost',
  ],
};

const FILTER_TABS = [
  { id: 'today', label: 'Due Today' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'all', label: 'All Leads' },
  { id: 'closed', label: 'Closed' },
];

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);

  const [meta, setMeta] = useState(DEFAULT_META);
  const [leads, setLeads] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    dueToday: 0,
    overdue: 0,
    loggedToday: 0,
    closedWon: 0,
  });
  const [filter, setFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [bdaFilter, setBdaFilter] = useState('');
  const [bdaName, setBdaName] = useState('');
  const [mobileTab, setMobileTab] = useState('log');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [storageMode, setStorageMode] = useState('');
  const [activeLead, setActiveLead] = useState(null);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    fetchHealth()
      .then((h) => setStorageMode(h.storage || ''))
      .catch(() => {});

    const token = getStoredToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }

    const cachedUser = getStoredUser();
    if (cachedUser) {
      setUser(cachedUser);
      setBdaName(cachedUser.name);
      setAuthChecking(false);
    }

    fetchCurrentUser()
      .then((data) => {
        setStoredToken(token, data.user);
        setUser(data.user);
        setBdaName(data.user.name);
      })
      .catch((err) => {
        // Only clear session on explicit 401/403; keep session on transient network/cold-start errors
        if (err?.status === 401 || err?.status === 403 || !cachedUser) {
          clearSession();
          setUser(null);
        }
      })
      .finally(() => setAuthChecking(false));
  }, []);

  // Enforce 4-hour session expiry across all browsers when tab is active or refocused
  useEffect(() => {
    if (!user) return;
    const checkExpiry = () => {
      if (!getStoredToken()) {
        clearSession();
        setUser(null);
        setLeads([]);
      }
    };
    const intervalId = setInterval(checkExpiry, 60 * 1000);
    window.addEventListener('focus', checkExpiry);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', checkExpiry);
    };
  }, [user]);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setApiError('');
    try {
      const data = await fetchLeads({
        filter,
        status: statusFilter,
        search,
        bda: bdaFilter,
      });
      setLeads(data.leads || []);
      setStats(data.stats || { total: 0, dueToday: 0, overdue: 0, loggedToday: 0, closedWon: 0 });
    } catch (err) {
      setApiError(err.message || 'Cannot reach backend server.');
    } finally {
      setLoading(false);
    }
  }, [user, filter, statusFilter, search, bdaFilter]);

  useEffect(() => {
    if (!user || user.role === 'admin') return;
    fetchMeta().then(setMeta).catch(() => {});
    loadData();
  }, [user, loadData]);

  function handleLoginSuccess({ token, user: loggedInUser }) {
    setStoredToken(token, loggedInUser);
    setUser(loggedInUser);
    setBdaName(loggedInUser.name);
  }

  function handleLogout() {
    clearSession();
    setUser(null);
    setLeads([]);
  }

  async function handleCreateLead(payload) {
    setSubmitting(true);
    try {
      await createLead(payload);
      await loadData();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveFollowUp(id, payload) {
    await logFollowUp(id, payload);
    await loadData();
  }

  async function handleDeleteLead(id) {
    if (!window.confirm('Delete this lead record?')) return;
    await deleteLead(id);
    await loadData();
  }

  if (authChecking) {
    return (
      <div className="login-page">
        <div className="card empty-state">Checking session...</div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  const uniqueBdas = Array.from(new Set(leads.map((l) => l.bdaName).filter(Boolean)));

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <img src="/logo.jpg" alt="JAC MediaLand" className="brand-logo" />
            <div>
              <h1>JAC MediaLand</h1>
              <p>
                Signed in as <strong>{user.name}</strong> ({user.role.toUpperCase()})
              </p>
            </div>
          </div>

          <div className="topbar-right">
            {storageMode && (
              <span className="storage-pill hide-sm" title="Backend storage mode">
                <Database size={13} />
                {storageMode === 'mongodb' ? 'MongoDB' : 'Local Fallback'}
              </span>
            )}

            {user.role !== 'admin' && (
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={loadData}
                title="Refresh leads"
              >
                <RefreshCw size={15} />
                <span className="hide-xs">Refresh</span>
              </button>
            )}

            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={handleLogout}
              title="Sign out"
            >
              <LogOut size={15} />
              <span className="hide-xs">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">
        {user.role === 'admin' ? (
          <AdminPanel currentUser={user} />
        ) : (
          <>
            <StatsBar
              stats={stats}
              activeFilter={filter}
              onSelectFilter={(next) => {
                setFilter(next);
                setMobileTab('queue');
              }}
            />

            <div className="mobile-switcher" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === 'log'}
                className={mobileTab === 'log' ? 'active' : ''}
                onClick={() => setMobileTab('log')}
              >
                <Plus size={16} />
                30s Quick Log
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === 'queue'}
                className={mobileTab === 'queue' ? 'active' : ''}
                onClick={() => setMobileTab('queue')}
              >
                <ListTodo size={16} />
                Follow-ups ({stats.dueToday + stats.overdue})
              </button>
            </div>

            <div className="workspace-grid">
              <div className={`workspace-left ${mobileTab === 'log' ? 'show-mobile' : 'hide-mobile'}`}>
                <QuickCallForm
                  meta={meta}
                  bdaName={bdaName}
                  onBdaNameChange={setBdaName}
                  onSubmit={handleCreateLead}
                  isSubmitting={submitting}
                />
              </div>

              <section
                className={`workspace-right ${mobileTab === 'queue' ? 'show-mobile' : 'hide-mobile'}`}
                aria-label="Follow-up Queue"
              >
                <div className="card queue-toolbar">
                  <div className="toolbar-top">
                    <div className="search-box">
                      <Search size={16} />
                      <input
                        type="search"
                        placeholder="Search client, phone, service, or note..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </div>

                    <select
                      aria-label="Filter by Lead Status"
                      className="bda-select"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                    >
                      <option value="">All Statuses</option>
                      {meta.leadStatuses.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>

                    {user.role === 'admin' && (
                      <select
                        aria-label="Filter by BDA"
                        className="bda-select"
                        value={bdaFilter}
                        onChange={(e) => setBdaFilter(e.target.value)}
                      >
                        <option value="">All BDAs</option>
                        {uniqueBdas.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    )}

                    <button
                      type="button"
                      className="btn-excel"
                      disabled={leads.length === 0}
                      onClick={() => exportLeadsToExcel(leads)}
                      title="Download filtered leads as Excel (.xlsx)"
                    >
                      <FileSpreadsheet size={16} />
                      <span>Export Excel</span>
                    </button>
                  </div>

                  <div className="filter-tabs">
                    {FILTER_TABS.map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        className={`filter-tab ${filter === tab.id ? 'active' : ''}`}
                        onClick={() => setFilter(tab.id)}
                      >
                        {tab.label}
                        {tab.id === 'overdue' && stats.overdue > 0 && (
                          <span className="count-dot">{stats.overdue}</span>
                        )}
                        {tab.id === 'today' && stats.dueToday > 0 && (
                          <span className="count-dot indigo">{stats.dueToday}</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {apiError && <div className="alert alert-error">{apiError}</div>}

                {loading ? (
                  <div className="card empty-state">Loading follow-ups...</div>
                ) : leads.length === 0 ? (
                  <div className="card empty-state">
                    <h3>No leads in this view</h3>
                    <p>
                      {filter === 'overdue'
                        ? 'Great job! No overdue follow-ups right now.'
                        : 'Use the 30-Second Logger to add a client call.'}
                    </p>
                  </div>
                ) : (
                  <div className="leads-list">
                    {leads.map((lead) => (
                      <LeadCard
                        key={lead._id}
                        lead={lead}
                        onOpenFollowUp={setActiveLead}
                        onDelete={handleDeleteLead}
                      />
                    ))}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </main>

      {activeLead && (
        <FollowUpModal
          lead={activeLead}
          meta={meta}
          bdaName={bdaName}
          onClose={() => setActiveLead(null)}
          onSave={handleSaveFollowUp}
        />
      )}
    </div>
  );
}
