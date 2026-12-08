import { useState, useEffect, useCallback } from 'react';
import {
  Users,
  AlertTriangle,
  UserPlus,
  RefreshCw,
  ArrowRightLeft,
  Shield,
  CheckCircle2,
  XCircle,
  Eye,
  FileSpreadsheet,
} from 'lucide-react';
import {
  fetchAdminOverview,
  fetchAdminEmployeeData,
  fetchAdminUsers,
  createAdminUser,
  toggleAdminUser,
  reassignLead,
} from '../api/leadsApi.js';
import { formatShortDate, formatTime12h } from '../utils/dateHelpers.js';
import { exportLeadsToExcel } from '../utils/exportExcel.js';

export function AdminPanel({ currentUser, onLeadsChanged }) {
  const [overview, setOverview] = useState({ teamStats: [], overdueLeads: [], totalLeads: 0 });
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Individual employee viewer state
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [empData, setEmpData] = useState(null);
  const [empLoading, setEmpLoading] = useState(false);
  const [empStatusFilter, setEmpStatusFilter] = useState('');

  // Add Employee form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [designation, setDesignation] = useState('BDA');
  const [role, setRole] = useState('bda');
  const [creating, setCreating] = useState(false);
  const [userMsg, setUserMsg] = useState('');

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ov, us] = await Promise.all([fetchAdminOverview(), fetchAdminUsers()]);
      setOverview(ov);
      setUsers(us.users || []);
    } catch (err) {
      setError(err.message || 'Failed to load admin data.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadEmployeeData = useCallback(async (empName) => {
    if (!empName) {
      setEmpData(null);
      return;
    }
    setEmpLoading(true);
    setError('');
    try {
      const data = await fetchAdminEmployeeData(empName);
      setEmpData(data);
    } catch (err) {
      setError(err.message || 'Failed to load employee data.');
    } finally {
      setEmpLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  function handleSelectEmployee(empName) {
    setSelectedEmployee(empName);
    setEmpStatusFilter('');
    loadEmployeeData(empName);
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    setError('');
    setUserMsg('');
    setCreating(true);
    try {
      await createAdminUser({ name, email, password, phone, designation, role });
      setName('');
      setEmail('');
      setPassword('');
      setPhone('');
      setDesignation('BDA');
      setRole('bda');
      setUserMsg('Employee added successfully! They can now log in.');
      await loadAdminData();
    } catch (err) {
      setError(err.message || 'Could not add employee.');
    } finally {
      setCreating(false);
    }
  }

  async function handleToggleUser(id) {
    setError('');
    try {
      await toggleAdminUser(id);
      await loadAdminData();
    } catch (err) {
      setError(err.message || 'Failed to update user.');
    }
  }

  async function handleReassign(leadId, targetBda) {
    if (!targetBda) return;
    setError('');
    try {
      await reassignLead(leadId, targetBda);
      await loadAdminData();
      if (onLeadsChanged) onLeadsChanged();
    } catch (err) {
      setError(err.message || 'Failed to reassign lead.');
    }
  }

  const activeBdas = users.filter((u) => u.active);

  return (
    <div className="admin-shell">
      <div className="admin-header-row">
        <div>
          <div className="eyebrow">
            <Shield size={14} /> Manager Control Center
          </div>
          <h2>Team Accountability &amp; Admin Panel</h2>
        </div>
        <button type="button" className="btn-secondary btn-sm" onClick={loadAdminData}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {userMsg && <div className="alert alert-success">{userMsg}</div>}

      {/* 1. BDA Accountability Table */}
      <section className="card admin-section">
        <div className="section-title">
          <Users size={18} />
          <h3>BDA Performance &amp; Follow-up Compliance</h3>
        </div>

        {loading ? (
          <p className="muted-text">Loading team stats...</p>
        ) : (
          <div className="table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>BDA / Member</th>
                  <th>Total Leads</th>
                  <th>Due Today</th>
                  <th>Overdue</th>
                  <th>Logged Today</th>
                  <th>Closed Won</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {overview.teamStats.map((row) => (
                  <tr
                    key={row.name}
                    className={selectedEmployee === row.name ? 'row-selected' : ''}
                  >
                    <td>
                      <div className="table-user">
                        <strong>{row.name}</strong>
                        <span className="role-tag">{row.role}</span>
                      </div>
                    </td>
                    <td>{row.total}</td>
                    <td>
                      <span className="pill-mini indigo">{row.dueToday}</span>
                    </td>
                    <td>
                      <span className={`pill-mini ${row.overdue > 0 ? 'danger' : 'neutral'}`}>
                        {row.overdue}
                      </span>
                    </td>
                    <td>{row.loggedToday}</td>
                    <td>
                      <span className="pill-mini emerald">{row.closedWon}</span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-view-emp"
                        onClick={() => handleSelectEmployee(row.name)}
                      >
                        <Eye size={14} /> View Data
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 1b. Individual Employee Data Viewer */}
      <section className="card admin-section">
        <div className="emp-viewer-header">
          <div className="section-title">
            <Eye size={18} />
            <h3>Individual Employee Data</h3>
          </div>

          <div className="emp-viewer-controls">
            <select
              aria-label="Select Employee"
              className="bda-select"
              value={selectedEmployee}
              onChange={(e) => handleSelectEmployee(e.target.value)}
            >
              <option value="">Select an employee...</option>
              {overview.teamStats.map((row) => (
                <option key={row.name} value={row.name}>
                  {row.name} ({row.total} leads)
                </option>
              ))}
            </select>

            {empData && (
              <>
                <select
                  aria-label="Filter employee leads by status"
                  className="bda-select"
                  value={empStatusFilter}
                  onChange={(e) => setEmpStatusFilter(e.target.value)}
                >
                  <option value="">All Statuses</option>
                  <option value="Interested">Interested</option>
                  <option value="Call Back">Call Back</option>
                  <option value="No Answer">No Answer</option>
                  <option value="Client Meeting">Client Meeting</option>
                  <option value="Demo Scheduled">Demo Scheduled</option>
                  <option value="Proposal Sent">Proposal Sent</option>
                  <option value="Not Interested">Not Interested</option>
                  <option value="Closed Won">Closed Won</option>
                  <option value="Closed Lost">Closed Lost</option>
                </select>

                <button
                  type="button"
                  className="btn-excel"
                  disabled={!empData.leads?.length}
                  onClick={() => {
                    const list = empStatusFilter
                      ? empData.leads.filter((l) => l.leadStatus === empStatusFilter)
                      : empData.leads;
                    const slug = selectedEmployee.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                    exportLeadsToExcel(list, `employee-${slug}`);
                  }}
                >
                  <FileSpreadsheet size={16} />
                  <span>Export Excel</span>
                </button>
              </>
            )}
          </div>
        </div>

        {!selectedEmployee ? (
          <p className="muted-text">
            Select an employee above or click <strong>View Data</strong> on any row to inspect their individual leads, notes, and follow-up stats.
          </p>
        ) : empLoading ? (
          <p className="muted-text">Loading {selectedEmployee}&apos;s data...</p>
        ) : empData ? (
          <>
            <div className="emp-mini-stats">
              <div className="emp-mini-box">
                <span>Total</span>
                <strong>{empData.stats.total}</strong>
              </div>
              <div className="emp-mini-box">
                <span>Due Today</span>
                <strong>{empData.stats.dueToday}</strong>
              </div>
              <div className="emp-mini-box danger">
                <span>Overdue</span>
                <strong>{empData.stats.overdue}</strong>
              </div>
              <div className="emp-mini-box">
                <span>Logged Today</span>
                <strong>{empData.stats.loggedToday}</strong>
              </div>
              <div className="emp-mini-box emerald">
                <span>Closed Won</span>
                <strong>{empData.stats.closedWon}</strong>
              </div>
            </div>

            {(() => {
              const filteredEmpLeads = empStatusFilter
                ? empData.leads.filter((l) => l.leadStatus === empStatusFilter)
                : empData.leads;

              if (filteredEmpLeads.length === 0) {
                return <p className="muted-text">No leads found for this filter.</p>;
              }

              return (
                <div className="emp-leads-grid">
                  {filteredEmpLeads.map((lead) => (
                    <div key={lead._id} className="emp-lead-item">
                      <div className="emp-lead-top">
                        <div>
                          <strong>{lead.clientName}</strong>
                          <span className="muted-text"> • {lead.contact}</span>
                        </div>
                        <span className="pill-mini indigo">{lead.leadStatus}</span>
                      </div>
                      <div className="muted-text">
                        {lead.serviceNeeded} • {lead.budgetTier}
                        {lead.nextFollowUpDate
                          ? ` • Next Follow-up: ${formatShortDate(lead.nextFollowUpDate)}${
                              lead.meetingTime ? ` (${formatTime12h(lead.meetingTime)})` : ''
                            }`
                          : ''}
                      </div>
                      {lead.quickNote && <div className="emp-lead-note">“{lead.quickNote}”</div>}
                    </div>
                  ))}
                </div>
              );
            })()}
          </>
        ) : null}
      </section>

      {/* 2. Overdue Leads & 1-Tap Reassignment */}
      <section className="card admin-section">
        <div className="section-title">
          <AlertTriangle size={18} className="text-danger" />
          <h3>Overdue Follow-ups ({overview.overdueLeads.length}) — Reassign Unworked Leads</h3>
        </div>

        {overview.overdueLeads.length === 0 ? (
          <p className="muted-text">No overdue follow-ups across the team right now.</p>
        ) : (
          <div className="overdue-list">
            {overview.overdueLeads.map((lead) => (
              <div key={lead._id} className="overdue-item">
                <div className="overdue-info">
                  <strong>{lead.clientName}</strong>
                  <span>
                    {lead.contact} • {lead.serviceNeeded} • Owner: <b>{lead.bdaName}</b> • Due{' '}
                    <b className="text-danger">{formatShortDate(lead.nextFollowUpDate)}</b>
                  </span>
                </div>
                <div className="reassign-control">
                  <ArrowRightLeft size={14} />
                  <select
                    aria-label={`Reassign ${lead.clientName}`}
                    defaultValue=""
                    onChange={(e) => handleReassign(lead._id, e.target.value)}
                  >
                    <option value="" disabled>
                      Reassign to...
                    </option>
                    {activeBdas.map((u) => (
                      <option key={u._id} value={u.name}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Manage Employees */}
      <div className="admin-two-col">
        <section className="card admin-section">
          <div className="section-title">
            <UserPlus size={18} />
            <h3>Add Employee</h3>
          </div>
          <form onSubmit={handleCreateUser} className="quick-form">
            <div className="field-row">
              <div className="field-group">
                <label htmlFor="newUserName">Employee Name</label>
                <input
                  id="newUserName"
                  type="text"
                  placeholder="e.g. Karthik"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="field-group">
                <label htmlFor="newUserPhone">Phone (Optional)</label>
                <input
                  id="newUserPhone"
                  type="tel"
                  placeholder="e.g. 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>
            <div className="field-group">
              <label htmlFor="newUserEmail">Work Email (Login ID)</label>
              <input
                id="newUserEmail"
                type="email"
                placeholder="karthik@jacmedia.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="field-row">
              <div className="field-group">
                <label htmlFor="newUserDesignation">Designation</label>
                <select
                  id="newUserDesignation"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                >
                  <option value="BDA">BDA</option>
                  <option value="Senior BDA">Senior BDA</option>
                  <option value="Sales Executive">Sales Executive</option>
                  <option value="Team Lead">Team Lead</option>
                  <option value="Manager">Manager</option>
                </select>
              </div>
              <div className="field-group">
                <label htmlFor="newUserRole">Access Role</label>
                <select
                  id="newUserRole"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                >
                  <option value="bda">Employee (BDA)</option>
                  <option value="admin">Admin / Manager</option>
                </select>
              </div>
            </div>
            <div className="field-group">
              <label htmlFor="newUserPass">Login Password</label>
              <input
                id="newUserPass"
                type="password"
                placeholder="Min 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>
            <button type="submit" className="btn-primary" disabled={creating}>
              {creating ? 'Adding Employee...' : 'Add Employee'}
            </button>
          </form>
        </section>

        <section className="card admin-section">
          <div className="section-title">
            <Users size={18} />
            <h3>Employees ({users.length})</h3>
          </div>
          <div className="users-list">
            {users.map((u) => {
              const isSelf = String(u._id) === String(currentUser._id);
              return (
                <div key={u._id} className="user-row">
                  <div>
                    <div className="table-user">
                      <strong>{u.name}</strong>
                      <span className="role-tag">{u.designation || u.role}</span>
                      <span className="role-tag">{u.role}</span>
                    </div>
                    <div className="muted-text">
                      {u.email}
                      {u.phone ? ` • ${u.phone}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isSelf}
                    onClick={() => handleToggleUser(u._id)}
                    className={`status-toggle ${u.active ? 'active' : 'inactive'}`}
                    title={isSelf ? 'Cannot deactivate yourself' : 'Toggle active status'}
                  >
                    {u.active ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                    {u.active ? 'Active' : 'Disabled'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
