import React, { useEffect, useState } from 'react';
import { Stethoscope, Plus, Edit3, Building2, Clock } from 'lucide-react';
import { apiFetch } from '../api';
import { PageHeader, Modal, StatusBadge, InputField, SelectField, ErrorBanner } from '../components/UI';

const emptyDoc = {
  user_id: '',
  username: '',
  password: '',
  full_name: '',
  specialization: '',
  department_id: '',
  qualification: '',
  phone: '',
  email: '',
  consultation_fee: '2500',
  schedule_days: 'Mon - Fri',
  schedule_hours: '09:00 AM - 02:00 PM',
  status: 'Available'
};

export default function DoctorsPage({ user }) {
  const isAdmin = user?.role_name === 'Administrator';
  const isDoctor = user?.role_name === 'Doctors';
  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [doctorUsers, setDoctorUsers] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyDoc);
  const [deptForm, setDeptForm] = useState({ department_name: '', head_of_department: '', location: '', contact_ext: '' });
  const [error, setError] = useState('');

  async function load() {
    try {
      const [docs, depts, docUsers] = await Promise.all([
        apiFetch('/api/doctors'),
        apiFetch('/api/departments'),
        isAdmin ? apiFetch('/api/doctors/users').catch(() => []) : Promise.resolve([])
      ]);
      setDoctors(docs);
      setDepartments(depts);
      setDoctorUsers(docUsers);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function openAdd() {
    setError('');
    setEditing(null);
    setForm({ ...emptyDoc, department_id: departments[0]?.department_id || '' });
    setModalOpen(true);
  }

  function openEdit(d) {
    setError('');
    setEditing(d);
    setForm({
      user_id: d.user_id || '',
      full_name: d.full_name,
      specialization: d.specialization,
      department_id: d.department_id,
      qualification: d.qualification || '',
      phone: d.phone,
      email: d.email || '',
      consultation_fee: d.consultation_fee,
      schedule_days: d.schedule_days,
      schedule_hours: d.schedule_hours,
      status: d.status
    });
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    try {
      if (editing) {
        await apiFetch(`/api/doctors/${editing.doctor_id}`, { method: 'PUT', body: JSON.stringify(form) });
      } else {
        await apiFetch('/api/doctors', { method: 'POST', body: JSON.stringify(form) });
      }
      setModalOpen(false);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAddDept(e) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/departments', { method: 'POST', body: JSON.stringify(deptForm) });
      setDeptModalOpen(false);
      setDeptForm({ department_name: '', head_of_department: '', location: '', contact_ext: '' });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  const visibleDoctors = isDoctor
    ? doctors.filter((d) => d.user_id === user?.user_id || d.full_name?.toLowerCase() === user?.full_name?.toLowerCase())
    : doctors;

  return (
    <div>
      <PageHeader
        title={isDoctor ? 'My Consultation Schedule' : 'Doctor & Department Management'}
        subtitle={
          isDoctor
            ? 'View and update your personal consultation days, hours, and availability status.'
            : isAdmin
              ? 'Add doctors, update details, assign departments, and manage schedules.'
              : 'Browse specialist doctors, departments, and availability for appointment selection.'
        }
        action={
          isAdmin ? (
            <>
              <button
                onClick={() => setDeptModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold transition cursor-pointer"
              >
                <Building2 className="w-4 h-4" /> Add Department
              </button>
              <button
                onClick={openAdd}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-sm transition cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add Doctor
              </button>
            </>
          ) : null
        }
      />

      {/* Doctor Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 mb-8">
        {visibleDoctors.map((d) => (
          <div key={d.doctor_id} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center text-teal-700 font-bold text-base">
                    <Stethoscope className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900">{d.full_name}</h3>
                    <p className="text-xs font-medium text-teal-700">{d.specialization}</p>
                  </div>
                </div>
                <StatusBadge status={d.status} />
              </div>

              <div className="mt-4 space-y-2 text-xs text-slate-600 bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                <div className="flex justify-between"><span>Department:</span><strong className="text-slate-900">{d.department_name}</strong></div>
                <div className="flex justify-between"><span>Qualification:</span><strong className="text-slate-900">{d.qualification || 'MBBS'}</strong></div>
                <div className="flex justify-between"><span>Consultation Fee:</span><strong className="text-slate-900">LKR {Number(d.consultation_fee).toLocaleString()}</strong></div>
                <div className="flex items-center gap-1.5 pt-1 text-slate-700">
                  <Clock className="w-3.5 h-3.5 text-teal-600" />
                  <span>{d.schedule_days} • {d.schedule_hours}</span>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500">{d.phone}</span>
              {(isAdmin || (isDoctor && d.user_id === user?.user_id)) && (
                <button
                  onClick={() => openEdit(d)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" /> {isAdmin ? 'Update Details' : 'Manage My Schedule'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Departments Directory (Admin & Receptionist only) */}
      {!isDoctor && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">Hospital Departments</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 font-semibold">
                <tr>
                  <th className="px-6 py-3">Department</th>
                  <th className="px-6 py-3">Head of Department</th>
                  <th className="px-6 py-3">Location</th>
                  <th className="px-6 py-3">Contact Ext.</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {departments.map((dept) => (
                  <tr key={dept.department_id}>
                    <td className="px-6 py-3.5 font-semibold text-slate-900">{dept.department_name}</td>
                    <td className="px-6 py-3.5 text-slate-700">{dept.head_of_department}</td>
                    <td className="px-6 py-3.5 text-slate-600">{dept.location}</td>
                    <td className="px-6 py-3.5 text-slate-600">{dept.contact_ext}</td>
                    <td className="px-6 py-3.5"><StatusBadge status={dept.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Doctor Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? (isDoctor ? 'Manage My Schedule' : 'Update Doctor Details') : 'Add New Doctor'}>
        <ErrorBanner message={error} onClose={() => setError('')} />
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {isAdmin && (
            <>
              <InputField label="Full Name" required placeholder="e.g., Dr. Samantha Silva" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
              <InputField label="Specialization" required placeholder="e.g., Consultant Cardiologist" value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} />
              <SelectField label="Department" required value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })}>
                {departments.map((d) => (
                  <option key={d.department_id} value={d.department_id}>{d.department_name}</option>
                ))}
              </SelectField>
              <InputField label="Qualification" placeholder="e.g., MBBS, MD (Cardiology)" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} />
              <InputField label="Phone" required placeholder="e.g., +94 77 200 3000" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              <InputField label="Consultation Fee (LKR)" type="number" required placeholder="e.g., 3500" value={form.consultation_fee} onChange={(e) => setForm({ ...form, consultation_fee: e.target.value })} />
              <SelectField label="Linked Login Account (Optional)" value={form.user_id} onChange={(e) => setForm({ ...form, user_id: e.target.value })}>
                <option value="">Not linked / Create new below</option>
                {doctorUsers.map((u) => (
                  <option key={u.user_id} value={u.user_id}>{u.full_name} (@{u.username})</option>
                ))}
              </SelectField>
              {!editing && !form.user_id && (
                <>
                  <InputField label="Create Login Username (Optional)" autoComplete="off" placeholder="e.g., dr.samantha" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
                  <InputField label="Create Login Password (Optional)" type="password" autoComplete="new-password" placeholder="Min 6 characters" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                </>
              )}
            </>
          )}
          <InputField label="Schedule Days" required placeholder="e.g., Mon, Wed, Fri" value={form.schedule_days} onChange={(e) => setForm({ ...form, schedule_days: e.target.value })} />
          <InputField label="Schedule Hours" required placeholder="e.g., 08:30 AM - 02:00 PM" value={form.schedule_hours} onChange={(e) => setForm({ ...form, schedule_hours: e.target.value })} />
          <SelectField label="Availability Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option>Available</option>
            <option>On Rounds</option>
            <option>On Leave</option>
          </SelectField>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer">
              {editing ? 'Save Changes' : 'Add Doctor'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Department Modal */}
      <Modal open={deptModalOpen} onClose={() => setDeptModalOpen(false)} title="Add Department" maxWidth="max-w-lg">
        <ErrorBanner message={error} onClose={() => setError('')} />
        <form onSubmit={handleAddDept} className="space-y-4">
          <InputField label="Department Name" required placeholder="e.g., Orthopedics" value={deptForm.department_name} onChange={(e) => setDeptForm({ ...deptForm, department_name: e.target.value })} />
          <InputField label="Head of Department" placeholder="e.g., Dr. Roshan Silva" value={deptForm.head_of_department} onChange={(e) => setDeptForm({ ...deptForm, head_of_department: e.target.value })} />
          <InputField label="Location" placeholder="e.g., Block B - Floor 3" value={deptForm.location} onChange={(e) => setDeptForm({ ...deptForm, location: e.target.value })} />
          <InputField label="Contact Extension" placeholder="e.g., Ext. 305" value={deptForm.contact_ext} onChange={(e) => setDeptForm({ ...deptForm, contact_ext: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setDeptModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">Create Department</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
