import React, { useEffect, useState } from 'react';
import { Calendar as CalendarIcon, List, Plus, RefreshCw, XCircle, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../api';
import { PageHeader, Modal, StatusBadge, InputField, SelectField, ErrorBanner } from '../components/UI';

export default function AppointmentsPage({ user }) {
  const role = user?.role_name || '';
  const canBook = role === 'Receptionists';
  const canManageStatus = role === 'Receptionists' || role === 'Doctors';
  const canRescheduleOrCancel = role === 'Receptionists';
  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'calendar'
  const [modalOpen, setModalOpen] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [error, setError] = useState('');

  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    patient_id: '',
    doctor_id: '',
    appointment_date: today,
    appointment_time: '09:30',
    reason: '',
    notes: ''
  });

  async function load() {
    try {
      const [apts, pats, docs] = await Promise.all([
        apiFetch('/api/appointments'),
        apiFetch('/api/patients'),
        apiFetch('/api/doctors')
      ]);
      setAppointments(apts);
      setPatients(pats);
      setDoctors(docs);
      if (!form.patient_id && pats[0]) setForm((f) => ({ ...f, patient_id: pats[0].patient_id }));
      if (!form.doctor_id && docs[0]) setForm((f) => ({ ...f, doctor_id: docs[0].doctor_id }));
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleBook(e) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/appointments', { method: 'POST', body: JSON.stringify(form) });
      setModalOpen(false);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function updateStatus(id, status) {
    try {
      await apiFetch(`/api/appointments/${id}`, { method: 'PUT', body: JSON.stringify({ status }) });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleReschedule(e) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch(`/api/appointments/${rescheduleTarget.appointment_id}`, {
        method: 'PUT',
        body: JSON.stringify({
          appointment_date: rescheduleTarget.appointment_date,
          appointment_time: rescheduleTarget.appointment_time,
          doctor_id: rescheduleTarget.doctor_id,
          status: 'Scheduled'
        })
      });
      setRescheduleTarget(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  // Group appointments by date for Calendar View
  const groupedByDate = appointments.reduce((acc, apt) => {
    acc[apt.appointment_date] = acc[apt.appointment_date] || [];
    acc[apt.appointment_date].push(apt);
    return acc;
  }, {});

  return (
    <div>
      <PageHeader
        title="Appointment Scheduling"
        subtitle="Schedule appointments, switch to calendar view, select specialist doctors, and track statuses."
        action={
          <>
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
              <button
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  viewMode === 'list' ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <List className="w-3.5 h-3.5" /> List
              </button>
              <button
                onClick={() => setViewMode('calendar')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  viewMode === 'calendar' ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <CalendarIcon className="w-3.5 h-3.5" /> Calendar View
              </button>
            </div>
            {canBook && (
              <button
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Book Appointment
              </button>
            )}
          </>
        }
      />

      {viewMode === 'calendar' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Object.entries(groupedByDate).map(([date, list]) => (
            <div key={date} className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 bg-teal-50/70 border-b border-teal-100 flex items-center justify-between">
                <span className="font-bold text-teal-900 text-sm flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4 text-teal-600" /> {date}
                </span>
                <span className="text-xs font-semibold text-teal-700 bg-white px-2 py-0.5 rounded-full border border-teal-200">
                  {list.length} slots
                </span>
              </div>
              <div className="p-4 space-y-3">
                {list.map((a) => (
                  <div key={a.appointment_id} className="p-3 rounded-xl border border-slate-100 bg-slate-50/70 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-teal-700">{a.appointment_time} • {a.appointment_code}</span>
                      <StatusBadge status={a.status} />
                    </div>
                    <p className="text-sm font-semibold text-slate-900">{a.patient_name}</p>
                    <p className="text-xs text-slate-600">{a.doctor_name} ({a.department_name})</p>
                    <p className="text-xs text-slate-500">{a.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 font-semibold">
                <tr>
                  <th className="px-6 py-3.5">Code</th>
                  <th className="px-6 py-3.5">Patient</th>
                  <th className="px-6 py-3.5">Doctor & Dept</th>
                  <th className="px-6 py-3.5">Date & Time</th>
                  <th className="px-6 py-3.5">Reason</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {appointments.map((a) => (
                  <tr key={a.appointment_id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4 font-semibold text-teal-700">{a.appointment_code}</td>
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900">{a.patient_name}</div>
                      <div className="text-xs text-slate-500">{a.patient_code}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-medium text-slate-800">{a.doctor_name}</div>
                      <div className="text-xs text-slate-500">{a.department_name}</div>
                    </td>
                    <td className="px-6 py-4 text-slate-700">{a.appointment_date} • {a.appointment_time}</td>
                    <td className="px-6 py-4 text-xs text-slate-600 max-w-xs truncate">{a.reason}</td>
                    <td className="px-6 py-4"><StatusBadge status={a.status} /></td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {a.status !== 'Completed' && a.status !== 'Cancelled' && (
                          <>
                            {canManageStatus && (
                              <button
                                onClick={() => updateStatus(a.appointment_id, 'Completed')}
                                title="Mark Completed"
                                className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </button>
                            )}
                            {canRescheduleOrCancel && (
                              <>
                                <button
                                  onClick={() => setRescheduleTarget({ ...a })}
                                  title="Reschedule"
                                  className="p-1.5 rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
                                >
                                  <RefreshCw className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => updateStatus(a.appointment_id, 'Cancelled')}
                                  title="Cancel Appointment"
                                  className="p-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                                >
                                  <XCircle className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Book Appointment Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Schedule New Appointment">
        <ErrorBanner message={error} onClose={() => setError('')} />
        <form onSubmit={handleBook} className="space-y-4">
          <SelectField label="Select Patient" required value={form.patient_id} onChange={(e) => setForm({ ...form, patient_id: e.target.value })}>
            {patients.map((p) => (
              <option key={p.patient_id} value={p.patient_id}>{p.patient_code} — {p.full_name}</option>
            ))}
          </SelectField>
          <SelectField label="Doctor Selection" required value={form.doctor_id} onChange={(e) => setForm({ ...form, doctor_id: e.target.value })}>
            {doctors.map((d) => (
              <option key={d.doctor_id} value={d.doctor_id}>{d.full_name} ({d.department_name})</option>
            ))}
          </SelectField>
          <div className="grid grid-cols-2 gap-4">
            <InputField label="Appointment Date" type="date" required value={form.appointment_date} onChange={(e) => setForm({ ...form, appointment_date: e.target.value })} />
            <InputField label="Time Slot" type="time" required value={form.appointment_time} onChange={(e) => setForm({ ...form, appointment_time: e.target.value })} />
          </div>
          <InputField label="Reason for Visit" required placeholder="e.g., Routine Cardiac Checkup" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          <InputField label="Clinical Notes" placeholder="e.g., Bring previous ECG or lab reports" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">Book Appointment</button>
          </div>
        </form>
      </Modal>

      {/* Reschedule Modal */}
      <Modal open={!!rescheduleTarget} onClose={() => setRescheduleTarget(null)} title="Reschedule Appointment" maxWidth="max-w-md">
        {rescheduleTarget && (
          <form onSubmit={handleReschedule} className="space-y-4">
            <SelectField label="Doctor" value={rescheduleTarget.doctor_id} onChange={(e) => setRescheduleTarget({ ...rescheduleTarget, doctor_id: e.target.value })}>
              {doctors.map((d) => (
                <option key={d.doctor_id} value={d.doctor_id}>{d.full_name} ({d.department_name})</option>
              ))}
            </SelectField>
            <InputField label="New Date" type="date" required value={rescheduleTarget.appointment_date} onChange={(e) => setRescheduleTarget({ ...rescheduleTarget, appointment_date: e.target.value })} />
            <InputField label="New Time" type="time" required value={rescheduleTarget.appointment_time} onChange={(e) => setRescheduleTarget({ ...rescheduleTarget, appointment_time: e.target.value })} />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRescheduleTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium cursor-pointer">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">Confirm Reschedule</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
