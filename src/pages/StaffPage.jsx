import React, { useEffect, useState } from 'react';
import { UserCheck, Plus, CalendarOff, Clock, Edit3 } from 'lucide-react';
import { apiFetch } from '../api';
import { PageHeader, Modal, StatusBadge, InputField, SelectField, ErrorBanner } from '../components/UI';

export default function StaffPage() {
  const [tab, setTab] = useState('employees');
  const [data, setData] = useState({ employees: [], attendance: [], leaves: [] });
  const [departments, setDepartments] = useState([]);
  const [empModal, setEmpModal] = useState(false);
  const [editEmpTarget, setEditEmpTarget] = useState(null);
  const [leaveModal, setLeaveModal] = useState(false);
  const [error, setError] = useState('');

  const today = new Date().toISOString().slice(0, 10);
  const [empForm, setEmpForm] = useState({ full_name: '', role_title: '', department_id: '', phone: '', email: '', join_date: today, salary: '85000' });
  const [leaveForm, setLeaveForm] = useState({ employee_id: '', leave_type: 'Annual Leave', start_date: today, end_date: today, reason: '' });

  async function load() {
    const [staffData, depts] = await Promise.all([apiFetch('/api/staff'), apiFetch('/api/departments')]);
    setData(staffData);
    setDepartments(depts);
    if (!empForm.department_id && depts[0]) setEmpForm((f) => ({ ...f, department_id: depts[0].department_id }));
    if (!leaveForm.employee_id && staffData.employees[0]) setLeaveForm((f) => ({ ...f, employee_id: staffData.employees[0].employee_id }));
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAddEmployee(e) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/staff', { method: 'POST', body: JSON.stringify(empForm) });
      setEmpModal(false);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpdateEmployee(e) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch(`/api/staff/${editEmpTarget.employee_id}`, {
        method: 'PUT',
        body: JSON.stringify(editEmpTarget)
      });
      setEditEmpTarget(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function markPresent(employee_id) {
    try {
      await apiFetch('/api/staff/attendance', {
        method: 'POST',
        body: JSON.stringify({ employee_id, attendance_date: today, check_in: new Date().toTimeString().slice(0, 5), status: 'Present' })
      });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddLeave(e) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/staff/leaves', { method: 'POST', body: JSON.stringify(leaveForm) });
      setLeaveModal(false);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function updateLeave(id, status) {
    await apiFetch(`/api/staff/leaves/${id}`, { method: 'PUT', body: JSON.stringify({ status }) });
    load();
  }

  return (
    <div>
      <PageHeader
        title="Staff Management"
        subtitle="Employee registration, daily attendance tracking, department assignments, and leave records."
        action={
          <>
            <button onClick={() => setLeaveModal(true)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold cursor-pointer">
              <CalendarOff className="w-4 h-4" /> Request Leave
            </button>
            <button onClick={() => setEmpModal(true)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">
              <Plus className="w-4 h-4" /> Register Employee
            </button>
          </>
        }
      />

      <div className="flex gap-2 mb-6">
        <button onClick={() => setTab('employees')} className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${tab === 'employees' ? 'bg-teal-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
          Employees ({data.employees.length})
        </button>
        <button onClick={() => setTab('attendance')} className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${tab === 'attendance' ? 'bg-teal-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
          Attendance ({data.attendance.length})
        </button>
        <button onClick={() => setTab('leaves')} className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${tab === 'leaves' ? 'bg-teal-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
          Leave Records ({data.leaves.length})
        </button>
      </div>

      {tab === 'employees' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 font-semibold">
              <tr>
                <th className="px-6 py-3.5">Code</th>
                <th className="px-6 py-3.5">Employee</th>
                <th className="px-6 py-3.5">Role & Department</th>
                <th className="px-6 py-3.5">Join Date</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Attendance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.employees.map((e) => (
                <tr key={e.employee_id}>
                  <td className="px-6 py-4 font-semibold text-teal-700">{e.employee_code}</td>
                  <td className="px-6 py-4">
                    <div className="font-semibold text-slate-900">{e.full_name}</div>
                    <div className="text-xs text-slate-500">{e.phone}</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-slate-800">{e.role_title}</div>
                    <div className="text-xs text-slate-500">{e.department_name || 'General'}</div>
                  </td>
                  <td className="px-6 py-4 text-slate-600">{e.join_date}</td>
                  <td className="px-6 py-4"><StatusBadge status={e.status} /></td>
                  <td className="px-6 py-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          setError('');
                          setEditEmpTarget({ ...e, department_id: e.department_id || '' });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-semibold cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Assign Dept / Edit
                      </button>
                      <button onClick={() => markPresent(e.employee_id)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 text-teal-700 hover:bg-teal-100 text-xs font-semibold cursor-pointer">
                        <UserCheck className="w-3.5 h-3.5" /> Mark Present
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'attendance' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 font-semibold">
              <tr>
                <th className="px-6 py-3.5">Employee</th>
                <th className="px-6 py-3.5">Date</th>
                <th className="px-6 py-3.5">Check-In</th>
                <th className="px-6 py-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.attendance.map((a) => (
                <tr key={a.attendance_id}>
                  <td className="px-6 py-4 font-semibold text-slate-900">{a.full_name} ({a.employee_code})</td>
                  <td className="px-6 py-4 text-slate-600">{a.attendance_date}</td>
                  <td className="px-6 py-4 text-slate-700 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-teal-600" /> {a.check_in}</td>
                  <td className="px-6 py-4"><StatusBadge status={a.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'leaves' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 font-semibold">
              <tr>
                <th className="px-6 py-3.5">Employee</th>
                <th className="px-6 py-3.5">Leave Type</th>
                <th className="px-6 py-3.5">Dates</th>
                <th className="px-6 py-3.5">Reason</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.leaves.map((l) => (
                <tr key={l.leave_id}>
                  <td className="px-6 py-4 font-semibold text-slate-900">{l.full_name}</td>
                  <td className="px-6 py-4 text-slate-700">{l.leave_type}</td>
                  <td className="px-6 py-4 text-xs text-slate-600">{l.start_date} to {l.end_date}</td>
                  <td className="px-6 py-4 text-xs text-slate-600">{l.reason}</td>
                  <td className="px-6 py-4"><StatusBadge status={l.status} /></td>
                  <td className="px-6 py-4 text-right">
                    {l.status === 'Pending' && (
                      <div className="inline-flex gap-2">
                        <button onClick={() => updateLeave(l.leave_id, 'Approved')} className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold cursor-pointer">Approve</button>
                        <button onClick={() => updateLeave(l.leave_id, 'Rejected')} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-semibold cursor-pointer">Reject</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={empModal} onClose={() => setEmpModal(false)} title="Register Hospital Employee">
        <ErrorBanner message={error} onClose={() => setError('')} />
        <form onSubmit={handleAddEmployee} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <InputField label="Full Name" required placeholder="e.g., Nimali Jayawardena" value={empForm.full_name} onChange={(e) => setEmpForm({ ...empForm, full_name: e.target.value })} />
          <InputField label="Role / Job Title" required placeholder="e.g., Senior Nursing Officer" value={empForm.role_title} onChange={(e) => setEmpForm({ ...empForm, role_title: e.target.value })} />
          <SelectField label="Department" value={empForm.department_id} onChange={(e) => setEmpForm({ ...empForm, department_id: e.target.value })}>
            {departments.map((d) => <option key={d.department_id} value={d.department_id}>{d.department_name}</option>)}
          </SelectField>
          <InputField label="Phone" required placeholder="e.g., +94 77 456 7890" value={empForm.phone} onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })} />
          <InputField label="Join Date" type="date" required value={empForm.join_date} onChange={(e) => setEmpForm({ ...empForm, join_date: e.target.value })} />
          <InputField label="Monthly Salary (LKR)" type="number" placeholder="e.g., 85000" value={empForm.salary} onChange={(e) => setEmpForm({ ...empForm, salary: e.target.value })} />
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEmpModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">Register Employee</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!editEmpTarget} onClose={() => setEditEmpTarget(null)} title={`Assign Department / Update — ${editEmpTarget?.employee_code}`}>
        {editEmpTarget && (
          <form onSubmit={handleUpdateEmployee} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ErrorBanner message={error} onClose={() => setError('')} />
            <InputField label="Full Name" required value={editEmpTarget.full_name} onChange={(e) => setEditEmpTarget({ ...editEmpTarget, full_name: e.target.value })} />
            <InputField label="Role / Job Title" required value={editEmpTarget.role_title} onChange={(e) => setEditEmpTarget({ ...editEmpTarget, role_title: e.target.value })} />
            <SelectField label="Assigned Department" value={editEmpTarget.department_id} onChange={(e) => setEditEmpTarget({ ...editEmpTarget, department_id: e.target.value })}>
              <option value="">Unassigned</option>
              {departments.map((d) => <option key={d.department_id} value={d.department_id}>{d.department_name}</option>)}
            </SelectField>
            <InputField label="Phone" required value={editEmpTarget.phone} onChange={(e) => setEditEmpTarget({ ...editEmpTarget, phone: e.target.value })} />
            <InputField label="Monthly Salary (LKR)" type="number" value={editEmpTarget.salary} onChange={(e) => setEditEmpTarget({ ...editEmpTarget, salary: e.target.value })} />
            <SelectField label="Status" value={editEmpTarget.status} onChange={(e) => setEditEmpTarget({ ...editEmpTarget, status: e.target.value })}>
              <option>Active</option>
              <option>Inactive</option>
            </SelectField>
            <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditEmpTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm cursor-pointer">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">Save Assignment</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={leaveModal} onClose={() => setLeaveModal(false)} title="Submit Leave Record" maxWidth="max-w-md">
        <ErrorBanner message={error} onClose={() => setError('')} />
        <form onSubmit={handleAddLeave} className="space-y-4">
          <SelectField label="Employee" required value={leaveForm.employee_id} onChange={(e) => setLeaveForm({ ...leaveForm, employee_id: e.target.value })}>
            {data.employees.map((e) => <option key={e.employee_id} value={e.employee_id}>{e.employee_code} — {e.full_name}</option>)}
          </SelectField>
          <SelectField label="Leave Type" value={leaveForm.leave_type} onChange={(e) => setLeaveForm({ ...leaveForm, leave_type: e.target.value })}>
            <option>Annual Leave</option>
            <option>Medical Leave</option>
            <option>Casual Leave</option>
          </SelectField>
          <div className="grid grid-cols-2 gap-3">
            <InputField label="Start Date" type="date" required value={leaveForm.start_date} onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })} />
            <InputField label="End Date" type="date" required value={leaveForm.end_date} onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })} />
          </div>
          <InputField label="Reason" required placeholder="e.g., Family commitment / Medical" value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setLeaveModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">Submit Leave</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
