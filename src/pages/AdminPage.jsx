import React, { useEffect, useState } from 'react';
import { Shield, Download, Upload, KeyRound, UserPlus, History, Edit3, LockKeyhole } from 'lucide-react';
import { apiFetch, getToken } from '../api';
import { PageHeader, Modal, StatusBadge, InputField, SelectField, ErrorBanner } from '../components/UI';

const ALL_PERMISSIONS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'patients', label: 'Patients' },
  { id: 'doctors', label: 'Doctors & Schedules' },
  { id: 'appointments', label: 'Appointments' },
  { id: 'emr', label: 'EMR (Clinical)' },
  { id: 'admissions', label: 'Admissions' },
  { id: 'laboratory', label: 'Laboratory' },
  { id: 'pharmacy', label: 'Pharmacy' },
  { id: 'billing', label: 'Billing & Payments' },
  { id: 'staff', label: 'Staff Management' },
  { id: 'reports', label: 'Reports' }
];

export default function AdminPage({ user }) {
  const [overview, setOverview] = useState(null);
  const [userModal, setUserModal] = useState(false);
  const [editUserTarget, setEditUserTarget] = useState(null);
  const [editRoleTarget, setEditRoleTarget] = useState(null);
  const [restoreModal, setRestoreModal] = useState(false);
  const [restoreFile, setRestoreFile] = useState(null);
  const [restoreMsg, setRestoreMsg] = useState('');
  const [pwModal, setPwModal] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [pwMsg, setPwMsg] = useState('');
  const [error, setError] = useState('');
  const [userForm, setUserForm] = useState({
    username: '',
    password: '',
    full_name: '',
    email: '',
    phone: '',
    role_id: '4',
    department_id: ''
  });

  const isAdmin = user.role_name === 'Administrator';

  async function load() {
    if (isAdmin) {
      const ov = await apiFetch('/api/admin/overview');
      setOverview(ov);
    }
  }

  useEffect(() => {
    load();
  }, [isAdmin]);

  async function handleCreateUser(e) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/admin/users', { method: 'POST', body: JSON.stringify(userForm) });
      setUserModal(false);
      setUserForm({ username: '', password: '', full_name: '', email: '', phone: '', role_id: '4', department_id: '' });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpdateUser(e) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch(`/api/admin/users/${editUserTarget.user_id}`, {
        method: 'PUT',
        body: JSON.stringify(editUserTarget)
      });
      setEditUserTarget(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  function toggleRolePermission(permId) {
    if (!editRoleTarget) return;
    if (editRoleTarget.permissions === '*') return;
    const current = (editRoleTarget.permissions || '').split(',').map((s) => s.trim()).filter(Boolean);
    const next = current.includes(permId) ? current.filter((p) => p !== permId) : [...current, permId];
    setEditRoleTarget({ ...editRoleTarget, permissions: next.join(',') });
  }

  async function handleUpdateRole(e) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch(`/api/admin/roles/${editRoleTarget.role_id}`, {
        method: 'PUT',
        body: JSON.stringify({
          description: editRoleTarget.description,
          permissions: editRoleTarget.permissions
        })
      });
      setEditRoleTarget(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPwMsg('');
    try {
      const res = await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(pwForm)
      });
      setPwMsg(res.message);
      setPwForm({ currentPassword: '', newPassword: '' });
    } catch (err) {
      setPwMsg(err.message);
    }
  }

  async function handleDownloadBackup() {
    const token = getToken();
    const res = await fetch('/api/admin/backup', {
      headers: { Authorization: `Bearer ${token}` }
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hms_mariadb_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }


  async function handleRestoreBackup(e) {
    e.preventDefault();
    if (!restoreFile) return;
    setError('');
    setRestoreMsg('');
    try {
      const text = await restoreFile.text();
      const json = JSON.parse(text);
      const res = await apiFetch('/api/admin/restore', {
        method: 'POST',
        body: JSON.stringify(json)
      });
      setRestoreMsg(res.message);
      setRestoreFile(null);
      load();
    } catch (err) {
      setError(err.message || 'Invalid backup JSON file');
    }
  }

  return (
    <div>
      <PageHeader
        title={isAdmin ? 'Security, User Roles & Backup' : 'Password Management'}
        subtitle={
          isAdmin
            ? 'Password management, user roles & access control (RBAC), audit trail logs, and database backup & recovery.'
            : 'Manage your account credentials and password security.'
        }
        action={
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setPwModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold cursor-pointer"
            >
              <KeyRound className="w-4 h-4" /> Change My Password
            </button>
            {isAdmin && (
              <>
                <button
                  onClick={handleDownloadBackup}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-teal-200 bg-teal-50 text-teal-800 text-sm font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4" /> Download Backup
                </button>
                <button
                  onClick={() => {
                    setError('');
                    setRestoreMsg('');
                    setRestoreModal(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-sky-200 bg-sky-50 text-sky-800 text-sm font-semibold cursor-pointer"
                >
                  <Upload className="w-4 h-4" /> Restore Backup
                </button>
                <button
                  onClick={() => {
                    setError('');
                    setUserModal(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" /> Add User
                </button>
              </>
            )}
          </div>
        }
      />

      {!isAdmin ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-xl">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-xl bg-teal-50 text-teal-600">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">Account Security & Password</h3>
              <p className="text-xs text-slate-500">
                Signed in as <strong>{user.full_name}</strong> ({user.role_name})
              </p>
            </div>
          </div>
          <form onSubmit={handleChangePassword} autoComplete="off" className="space-y-4">
            {pwMsg && <div className="p-3 rounded-xl bg-teal-50 text-teal-800 text-xs font-semibold">{pwMsg}</div>}
            <InputField label="Current Password" type="password" required autoComplete="current-password" value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} />
            <InputField label="New Password (min 6 chars)" type="password" required autoComplete="new-password" value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} />
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer">
              Update Password
            </button>
          </form>
        </div>
      ) : (
        overview && (
          <div className="space-y-6">
            {/* Users Table */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h2 className="text-base font-bold text-slate-900">System Users ({overview.users.length})</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 font-semibold">
                    <tr>
                      <th className="px-6 py-3">Username</th>
                      <th className="px-6 py-3">Full Name</th>
                      <th className="px-6 py-3">Role</th>
                      <th className="px-6 py-3">Department</th>
                      <th className="px-6 py-3">Last Login</th>
                      <th className="px-6 py-3">Status</th>
                      <th className="px-6 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {overview.users.map((u) => (
                      <tr key={u.user_id}>
                        <td className="px-6 py-3.5 font-semibold text-teal-700">{u.username}</td>
                        <td className="px-6 py-3.5 font-medium text-slate-900">{u.full_name}</td>
                        <td className="px-6 py-3.5 text-slate-700">{u.role_name}</td>
                        <td className="px-6 py-3.5 text-slate-600">{u.department_name || 'All'}</td>
                        <td className="px-6 py-3.5 text-xs text-slate-500">{u.last_login || 'Never'}</td>
                        <td className="px-6 py-3.5"><StatusBadge status={u.status} /></td>
                        <td className="px-6 py-3.5 text-right">
                          <button
                            onClick={() => {
                              setError('');
                              setEditUserTarget({ ...u, department_id: u.department_id || '', new_password: '' });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Manage
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Roles & Access Control (RBAC) */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
                <LockKeyhole className="w-4 h-4 text-teal-600" />
                <h2 className="text-base font-bold text-slate-900">User Roles & Access Control (RBAC)</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 font-semibold">
                    <tr>
                      <th className="px-6 py-3">Role</th>
                      <th className="px-6 py-3">Description</th>
                      <th className="px-6 py-3">Module Permissions</th>
                      <th className="px-6 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {overview.roles.map((r) => (
                      <tr key={r.role_id}>
                        <td className="px-6 py-3.5 font-bold text-slate-900">{r.role_name}</td>
                        <td className="px-6 py-3.5 text-xs text-slate-600">{r.description}</td>
                        <td className="px-6 py-3.5">
                          <div className="flex flex-wrap gap-1">
                            {r.permissions === '*' ? (
                              <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 text-[11px] font-semibold border border-teal-200">
                                Full Access (*)
                              </span>
                            ) : (
                              (r.permissions || '').split(',').filter(Boolean).map((p) => (
                                <span key={p} className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-medium">
                                  {p.trim()}
                                </span>
                              ))
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <button
                            onClick={() => {
                              setError('');
                              setEditRoleTarget({ ...r });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 text-xs font-semibold cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Access Control
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Audit Trail */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
                <History className="w-4 h-4 text-teal-600" />
                <h2 className="text-base font-bold text-slate-900">Security Audit Trail (Latest 50 Actions)</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-500 font-semibold">
                    <tr>
                      <th className="px-6 py-3">Timestamp</th>
                      <th className="px-6 py-3">User</th>
                      <th className="px-6 py-3">Action</th>
                      <th className="px-6 py-3">Module</th>
                      <th className="px-6 py-3">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {overview.auditLogs.map((log) => (
                      <tr key={log.log_id}>
                        <td className="px-6 py-3 text-slate-500">{log.created_at}</td>
                        <td className="px-6 py-3 font-semibold text-slate-800">{log.username} ({log.role_name})</td>
                        <td className="px-6 py-3 font-semibold text-teal-700">{log.action}</td>
                        <td className="px-6 py-3 text-slate-700">{log.module}</td>
                        <td className="px-6 py-3 text-slate-600">{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )
      )}

      {/* Add User Modal */}
      <Modal open={userModal} onClose={() => setUserModal(false)} title="Create System User" maxWidth="max-w-md">
        <ErrorBanner message={error} onClose={() => setError('')} />
        <form onSubmit={handleCreateUser} autoComplete="off" className="space-y-4">
          <InputField label="Username" required autoComplete="off" placeholder="e.g., dr.kamal" value={userForm.username} onChange={(e) => setUserForm({ ...userForm, username: e.target.value })} />
          <InputField label="Initial Password" type="password" required autoComplete="new-password" placeholder="e.g., Min 6 characters" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} />
          <InputField label="Full Name" required placeholder="e.g., Dr. Kamal Perera" value={userForm.full_name} onChange={(e) => setUserForm({ ...userForm, full_name: e.target.value })} />
          <InputField label="Email" type="email" placeholder="e.g., user@hms-care.org" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} />
          <SelectField label="Role" value={userForm.role_id} onChange={(e) => setUserForm({ ...userForm, role_id: e.target.value })}>
            {overview?.roles.map((r) => (
              <option key={r.role_id} value={r.role_id}>{r.role_name}</option>
            ))}
          </SelectField>
          <SelectField label="Department (Optional)" value={userForm.department_id} onChange={(e) => setUserForm({ ...userForm, department_id: e.target.value })}>
            <option value="">All / General</option>
            {overview?.departments?.map((d) => (
              <option key={d.department_id} value={d.department_id}>{d.department_name}</option>
            ))}
          </SelectField>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setUserModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">Create User</button>
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal open={!!editUserTarget} onClose={() => setEditUserTarget(null)} title={`Manage User — ${editUserTarget?.username}`} maxWidth="max-w-md">
        {editUserTarget && (
          <form onSubmit={handleUpdateUser} className="space-y-4">
            <ErrorBanner message={error} onClose={() => setError('')} />
            <InputField label="Full Name" required value={editUserTarget.full_name} onChange={(e) => setEditUserTarget({ ...editUserTarget, full_name: e.target.value })} />
            <SelectField label="Assigned Role" value={editUserTarget.role_id} onChange={(e) => setEditUserTarget({ ...editUserTarget, role_id: e.target.value })}>
              {overview?.roles.map((r) => (
                <option key={r.role_id} value={r.role_id}>{r.role_name}</option>
              ))}
            </SelectField>
            <SelectField label="Department" value={editUserTarget.department_id} onChange={(e) => setEditUserTarget({ ...editUserTarget, department_id: e.target.value })}>
              <option value="">All / General</option>
              {overview?.departments?.map((d) => (
                <option key={d.department_id} value={d.department_id}>{d.department_name}</option>
              ))}
            </SelectField>
            <SelectField label="Account Status" value={editUserTarget.status} onChange={(e) => setEditUserTarget({ ...editUserTarget, status: e.target.value })}>
              <option>Active</option>
              <option>Inactive</option>
            </SelectField>
            <InputField label="Reset Password (Optional)" type="password" autoComplete="new-password" placeholder="Leave blank to keep unchanged" value={editUserTarget.new_password} onChange={(e) => setEditUserTarget({ ...editUserTarget, new_password: e.target.value })} />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditUserTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm cursor-pointer">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">Save User</button>
            </div>
          </form>
        )}
      </Modal>

      {/* Edit Role Access Control Modal */}
      <Modal open={!!editRoleTarget} onClose={() => setEditRoleTarget(null)} title={`Access Control — ${editRoleTarget?.role_name}`} maxWidth="max-w-lg">
        {editRoleTarget && (
          <form onSubmit={handleUpdateRole} className="space-y-4">
            <ErrorBanner message={error} onClose={() => setError('')} />
            <InputField label="Role Description" value={editRoleTarget.description || ''} onChange={(e) => setEditRoleTarget({ ...editRoleTarget, description: e.target.value })} />
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">Module Permissions</label>
              {editRoleTarget.permissions === '*' ? (
                <p className="text-xs text-teal-700 bg-teal-50 p-3 rounded-xl border border-teal-200 font-medium">
                  Administrator has unrestricted access (*) to all hospital modules.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {ALL_PERMISSIONS.map((perm) => {
                    const checked = (editRoleTarget.permissions || '').split(',').map((s) => s.trim()).includes(perm.id);
                    return (
                      <label key={perm.id} className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRolePermission(perm.id)}
                          className="rounded text-teal-600 focus:ring-teal-500"
                        />
                        {perm.label}
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditRoleTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm cursor-pointer">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">Update Access Control</button>
            </div>
          </form>
        )}
      </Modal>

      {/* Restore / Recovery Modal */}
      <Modal open={restoreModal} onClose={() => setRestoreModal(false)} title="Database Recovery (Restore Snapshot)" maxWidth="max-w-md">
        <ErrorBanner message={error} onClose={() => setError('')} />
        <form onSubmit={handleRestoreBackup} className="space-y-4">
          {restoreMsg && <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-semibold">{restoreMsg}</div>}
          <p className="text-xs text-slate-600">
            Select a previously exported JSON backup file (<code className="text-teal-700">hms_mariadb_backup_*.json</code>) to recover and restore database records.
          </p>
          <input
            type="file"
            accept=".json,application/json"
            required
            onChange={(e) => setRestoreFile(e.target.files[0])}
            className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-teal-50 file:text-teal-700 hover:file:bg-teal-100"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRestoreModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm cursor-pointer">Close</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">Restore Database</button>
          </div>
        </form>
      </Modal>

      {/* Change Password Modal */}
      <Modal open={pwModal} onClose={() => setPwModal(false)} title="Password Management" maxWidth="max-w-md">
        <form onSubmit={handleChangePassword} autoComplete="off" className="space-y-4">
          {pwMsg && <div className="p-3 rounded-xl bg-teal-50 text-teal-800 text-xs font-semibold">{pwMsg}</div>}
          <InputField label="Current Password" type="password" required autoComplete="current-password" value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} />
          <InputField label="New Password (min 6 chars)" type="password" required autoComplete="new-password" value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPwModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm cursor-pointer">Close</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">Update Password</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
