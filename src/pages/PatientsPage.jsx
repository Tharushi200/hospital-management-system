import React, { useEffect, useState } from 'react';
import { UserPlus, Search, FileText, Upload, Edit3, Eye, Paperclip } from 'lucide-react';
import { apiFetch } from '../api';
import { PageHeader, Modal, StatusBadge, InputField, SelectField, ErrorBanner } from '../components/UI';

const emptyForm = {
  full_name: '',
  date_of_birth: '',
  gender: 'Male',
  blood_group: 'O+',
  phone: '',
  email: '',
  address: '',
  emergency_contact: '',
  patient_type: 'Outpatient',
  allergies: 'None'
};

export default function PatientsPage({ user }) {
  const role = user?.role_name || '';
  const canRegister = role === 'Receptionists';
  const canEdit = role === 'Receptionists' || role === 'Nurses';
  const canUploadDocs = role === 'Receptionists';
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyData, setHistoryData] = useState(null);
  const [docTitle, setDocTitle] = useState('');
  const [docFile, setDocFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  async function loadPatients(q = search) {
    try {
      const rows = await apiFetch(`/api/patients?search=${encodeURIComponent(q)}`);
      setPatients(rows);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadPatients('');
  }, []);

  function openAdd() {
    setError('');
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  }

  function openEdit(p) {
    setError('');
    setEditing(p);
    setForm({
      full_name: p.full_name,
      date_of_birth: p.date_of_birth,
      gender: p.gender,
      blood_group: p.blood_group || '',
      phone: p.phone,
      email: p.email || '',
      address: p.address || '',
      emergency_contact: p.emergency_contact || '',
      patient_type: p.patient_type || 'Outpatient',
      allergies: p.allergies || 'None'
    });
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    try {
      if (editing) {
        await apiFetch(`/api/patients/${editing.patient_id}`, {
          method: 'PUT',
          body: JSON.stringify(form)
        });
      } else {
        await apiFetch('/api/patients', {
          method: 'POST',
          body: JSON.stringify(form)
        });
      }
      setModalOpen(false);
      loadPatients();
    } catch (err) {
      setError(err.message);
    }
  }

  async function openHistory(patientId) {
    const data = await apiFetch(`/api/patients/${patientId}/history`);
    setHistoryData(data);
    setHistoryOpen(true);
  }

  async function handleUpload(e) {
    e.preventDefault();
    if (!docFile || !historyData) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('title', docTitle || docFile.name);
      fd.append('document', docFile);
      await apiFetch(`/api/patients/${historyData.patient.patient_id}/documents`, {
        method: 'POST',
        body: fd
      });
      setDocTitle('');
      setDocFile(null);
      await openHistory(historyData.patient.patient_id);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Patient Management"
        subtitle="Register patients, update records, search profiles, view medical history, and upload clinical documents."
        bannerImage="/images/medical-team.jpg"
        action={
          canRegister ? (
            <button
              onClick={openAdd}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-sm transition cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              Add Patient
            </button>
          ) : null
        }
      />

      {/* Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 mb-6 flex flex-col sm:flex-row gap-3 items-center justify-between shadow-xs">
        <div className="relative w-full sm:max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              loadPatients(e.target.value);
            }}
            placeholder="Search patient by name, code (PAT-...), or phone..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:border-teal-500 focus:outline-none"
          />
        </div>
        <span className="text-xs font-medium text-slate-500">Showing {patients.length} registered patients</span>
      </div>

      {/* Patient Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 font-semibold">
              <tr>
                <th className="px-6 py-3.5">Patient ID</th>
                <th className="px-6 py-3.5">Full Name</th>
                <th className="px-6 py-3.5">Gender / Blood</th>
                <th className="px-6 py-3.5">Contact</th>
                <th className="px-6 py-3.5">Type</th>
                <th className="px-6 py-3.5">Allergies</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {patients.map((p) => (
                <tr key={p.patient_id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-4 font-semibold text-teal-700">{p.patient_code}</td>
                  <td className="px-6 py-4">
                    <div className="font-semibold text-slate-900">{p.full_name}</div>
                    <div className="text-xs text-slate-500">DOB: {p.date_of_birth}</div>
                  </td>
                  <td className="px-6 py-4 text-slate-700">
                    {p.gender} • <span className="font-semibold text-rose-600">{p.blood_group || 'N/A'}</span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-slate-800">{p.phone}</div>
                    <div className="text-xs text-slate-500">{p.email}</div>
                  </td>
                  <td className="px-6 py-4">
                    <StatusBadge status={p.patient_type} />
                  </td>
                  <td className="px-6 py-4 text-xs text-slate-600">{p.allergies || 'None'}</td>
                  <td className="px-6 py-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        onClick={() => openHistory(p.patient_id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 text-teal-700 hover:bg-teal-100 text-xs font-semibold transition cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" /> View History
                      </button>
                      {canEdit && (
                        <button
                          onClick={() => openEdit(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-semibold transition cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Patient Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Patient — ${editing.patient_code}` : 'Register New Patient'}
        subtitle="Section 3.2 Patient Management"
      >
        <ErrorBanner message={error} onClose={() => setError('')} />
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <InputField label="Full Name" required placeholder="e.g., Kasun Perera" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          <InputField label="Date of Birth" type="date" required value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} />
          <SelectField label="Gender" required value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
            <option>Male</option>
            <option>Female</option>
            <option>Other</option>
          </SelectField>
          <SelectField label="Blood Group" value={form.blood_group} onChange={(e) => setForm({ ...form, blood_group: e.target.value })}>
            {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
              <option key={bg}>{bg}</option>
            ))}
          </SelectField>
          <InputField label="Phone" required placeholder="e.g., +94 77 123 4567" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <InputField label="Email" type="email" placeholder="e.g., patient@email.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <SelectField label="Patient Type" value={form.patient_type} onChange={(e) => setForm({ ...form, patient_type: e.target.value })}>
            <option>Outpatient</option>
            <option>Inpatient</option>
          </SelectField>
          <InputField label="Known Allergies" placeholder="e.g., Penicillin, None" value={form.allergies} onChange={(e) => setForm({ ...form, allergies: e.target.value })} />
          <div className="sm:col-span-2">
            <InputField label="Address" placeholder="e.g., 42 Galle Road, Colombo 03" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <InputField label="Emergency Contact" placeholder="e.g., Nimali Perera (+94 77 987 6543)" value={form.emergency_contact} onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })} />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer">
              {editing ? 'Update Patient' : 'Register Patient'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Medical History & Upload Documents Modal */}
      <Modal
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title={historyData ? `${historyData.patient.full_name} (${historyData.patient.patient_code})` : 'Patient History'}
        subtitle="Medical History, Lab Results, Admissions & Clinical Documents"
        maxWidth="max-w-4xl"
      >
        {historyData && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-100 text-xs">
              <div><span className="text-slate-500 block">Blood Group</span><strong className="text-rose-600">{historyData.patient.blood_group}</strong></div>
              <div><span className="text-slate-500 block">Phone</span><strong>{historyData.patient.phone}</strong></div>
              <div><span className="text-slate-500 block">Type</span><strong>{historyData.patient.patient_type}</strong></div>
              <div><span className="text-slate-500 block">Allergies</span><strong>{historyData.patient.allergies || 'None'}</strong></div>
            </div>

            {/* Medical Records */}
            <div>
              <h4 className="text-sm font-bold text-slate-900 mb-2 flex items-center gap-2">
                <FileText className="w-4 h-4 text-teal-600" /> Electronic Medical Records ({historyData.medicalRecords.length})
              </h4>
              {historyData.medicalRecords.length === 0 ? (
                <p className="text-xs text-slate-500">No medical records yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {historyData.medicalRecords.map((r) => (
                    <div key={r.record_id} className="p-3.5 rounded-xl border border-slate-200 bg-white text-xs space-y-1">
                      <div className="flex justify-between font-semibold text-slate-900">
                        <span>{r.diagnosis}</span>
                        <span className="text-slate-500">{r.visit_date} • {r.doctor_name}</span>
                      </div>
                      <p className="text-slate-600"><strong>Prescriptions:</strong> {r.prescriptions}</p>
                      <p className="text-slate-600"><strong>Treatment Plan:</strong> {r.treatment_plan}</p>
                      <p className="text-slate-600"><strong>Vitals:</strong> {r.vital_signs}</p>
                      {r.report_notes && <p className="text-slate-600"><strong>Report Notes:</strong> {r.report_notes}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Lab Results Summary */}
            {historyData.labTests?.length > 0 && (
              <div>
                <h4 className="text-sm font-bold text-slate-900 mb-2">Laboratory Reports ({historyData.labTests.length})</h4>
                <div className="space-y-2">
                  {historyData.labTests.map((t) => (
                    <div key={t.test_id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs flex items-center justify-between">
                      <div>
                        <strong className="text-slate-900">{t.test_name}</strong> ({t.test_code}) — {t.request_date}
                        <div className="text-slate-600">{t.result_value ? `Result: ${t.result_value} (Ref: ${t.normal_range})` : 'Pending result'}</div>
                      </div>
                      <StatusBadge status={t.status} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Clinical Documents */}
            <div className="border-t border-slate-100 pt-4">
              <h4 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                <Upload className="w-4 h-4 text-teal-600" /> Clinical Documents (Reports / Scans / ID)
              </h4>
              {canUploadDocs && (
                <form onSubmit={handleUpload} className="flex flex-col sm:flex-row gap-3 items-end">
                  <div className="flex-1 w-full">
                    <InputField
                      label="Document Title"
                      placeholder="e.g., ECG Report, Blood Test Scan"
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                    />
                  </div>
                  <div className="flex-1 w-full">
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Select File</label>
                    <input
                      type="file"
                      required
                      onChange={(e) => setDocFile(e.target.files[0])}
                      className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-teal-50 file:text-teal-700 hover:file:bg-teal-100"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={uploading}
                    className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer shrink-0"
                  >
                    {uploading ? 'Uploading...' : 'Upload Document'}
                  </button>
                </form>
              )}

              {historyData.documents.length > 0 ? (
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {historyData.documents.map((doc) => (
                    <a
                      key={doc.document_id}
                      href={doc.file_path}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 hover:border-teal-400 bg-slate-50 text-xs transition"
                    >
                      <span className="flex items-center gap-2 font-medium text-slate-800 truncate">
                        <Paperclip className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                        {doc.title}
                      </span>
                      <span className="text-slate-400 shrink-0 ml-2">Open</span>
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 mt-2">No uploaded documents yet.</p>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
