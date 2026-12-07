import React, { useEffect, useState } from 'react';
import { FileHeart, BedDouble, Plus, LogOut, Edit3, Pill, ClipboardCheck, Printer, FileText } from 'lucide-react';
import { apiFetch } from '../api';
import { PageHeader, Modal, StatusBadge, InputField, SelectField, ErrorBanner } from '../components/UI';

export default function EMRPage({ user }) {
  const role = user?.role_name || '';
  const perms = (user?.permissions || '').split(',').map((s) => s.trim());
  const hasEmr = perms.includes('emr');
  const hasAdmissions = perms.includes('admissions') || role === 'Nurses';

  const canCreateEmr = role === 'Doctors';
  const canUpdateTreatment = role === 'Doctors' || role === 'Nurses';
  const canAdmit = role === 'Nurses' || role === 'Receptionists';
  const canDischarge = role === 'Nurses';

  const [tab, setTab] = useState(hasEmr ? 'emr' : 'admissions');
  const [records, setRecords] = useState([]);
  const [admissions, setAdmissions] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [emrModal, setEmrModal] = useState(false);
  const [rxModal, setRxModal] = useState(false);
  const [editEmrTarget, setEditEmrTarget] = useState(null);
  const [printRxTarget, setPrintRxTarget] = useState(null);
  const [printReportTarget, setPrintReportTarget] = useState(null);
  const [admModal, setAdmModal] = useState(false);
  const [selectedPatientReportId, setSelectedPatientReportId] = useState('');
  const [patientHistory, setPatientHistory] = useState(null);
  const [error, setError] = useState('');

  const [rxBuilder, setRxBuilder] = useState({ medicine_name: '', dosage: '1 tab TDS', duration: '5 days' });

  const today = new Date().toISOString().slice(0, 10);
  const [emrForm, setEmrForm] = useState({
    patient_id: '',
    doctor_id: '',
    visit_date: today,
    diagnosis: '',
    symptoms: '',
    prescriptions: '',
    treatment_plan: '',
    vital_signs: '',
    report_notes: ''
  });
  const [admForm, setAdmForm] = useState({
    patient_id: '',
    doctor_id: '',
    ward_name: 'General Ward A',
    bed_number: 'GA-05',
    admission_date: today,
    diagnosis_summary: '',
    daily_rate: '5500'
  });

  const myDoctor = role === 'Doctors'
    ? doctors.find((d) => d.user_id === user?.user_id || d.full_name?.toLowerCase() === user?.full_name?.toLowerCase())
    : null;

  async function load() {
    const [recs, adms, pats, docs, meds] = await Promise.all([
      hasEmr ? apiFetch('/api/medical-records') : Promise.resolve([]),
      hasAdmissions ? apiFetch('/api/admissions') : Promise.resolve([]),
      apiFetch('/api/patients'),
      apiFetch('/api/doctors'),
      role === 'Doctors' ? apiFetch('/api/pharmacy').catch(() => []) : Promise.resolve([])
    ]);
    setRecords(recs);
    setAdmissions(adms);
    setPatients(pats);
    setDoctors(docs);
    setMedicines(meds);
    if (meds[0] && !rxBuilder.medicine_name) {
      setRxBuilder((b) => ({ ...b, medicine_name: meds[0].medicine_name }));
    }
    const ownDoc = role === 'Doctors'
      ? docs.find((d) => d.user_id === user?.user_id || d.full_name?.toLowerCase() === user?.full_name?.toLowerCase())
      : null;

    if (!emrForm.patient_id && pats[0]) {
      setEmrForm((f) => ({ ...f, patient_id: pats[0].patient_id }));
      setAdmForm((f) => ({ ...f, patient_id: pats[0].patient_id }));
      setSelectedPatientReportId(String(pats[0].patient_id));
    }
    if (ownDoc) {
      setEmrForm((f) => ({ ...f, doctor_id: ownDoc.doctor_id }));
    } else if (!emrForm.doctor_id && docs[0]) {
      setEmrForm((f) => ({ ...f, doctor_id: docs[0].doctor_id }));
      setAdmForm((f) => ({ ...f, doctor_id: docs[0].doctor_id }));
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (tab === 'reports' && selectedPatientReportId) {
      apiFetch(`/api/patients/${selectedPatientReportId}/history`)
        .then(setPatientHistory)
        .catch(() => setPatientHistory(null));
    }
  }, [tab, selectedPatientReportId]);

  function appendRxItem() {
    if (!rxBuilder.medicine_name) return;
    const entry = `${rxBuilder.medicine_name} (${rxBuilder.dosage} x ${rxBuilder.duration})`;
    setEmrForm((f) => ({
      ...f,
      prescriptions: f.prescriptions ? `${f.prescriptions}, ${entry}` : entry
    }));
  }

  async function handleSaveEmr(e) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/medical-records', {
        method: 'POST',
        body: JSON.stringify({
          ...emrForm,
          doctor_id: myDoctor ? myDoctor.doctor_id : emrForm.doctor_id
        })
      });
      setEmrModal(false);
      setRxModal(false);
      setEmrForm((f) => ({ ...f, diagnosis: '', symptoms: '', prescriptions: '', treatment_plan: '', vital_signs: '', report_notes: '' }));
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleUpdateEmr(e) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch(`/api/medical-records/${editEmrTarget.record_id}`, {
        method: 'PUT',
        body: JSON.stringify(editEmrTarget)
      });
      setEditEmrTarget(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAdmit(e) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/admissions', { method: 'POST', body: JSON.stringify(admForm) });
      setAdmModal(false);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDischarge(id) {
    await apiFetch(`/api/admissions/${id}/discharge`, { method: 'PUT' });
    load();
  }

  const prescriptionRecords = records.filter((r) => r.prescriptions && r.prescriptions.trim());

  return (
    <div>
      <PageHeader
        title={hasEmr ? 'Electronic Medical Records & Prescriptions' : 'Patient Admissions Management'}
        subtitle={
          hasEmr
            ? 'Manage patient diagnoses, prescriptions, treatment history, and medical reports.'
            : 'Register inpatient admissions and track ward & bed assignments.'
        }
        action={
          <>
            {canAdmit && hasAdmissions && (
              <button
                onClick={() => setAdmModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer"
              >
                <BedDouble className="w-4 h-4" /> Register Admission
              </button>
            )}
            {canCreateEmr && hasEmr && (
              <>
                <button
                  onClick={() => {
                    setError('');
                    setRxModal(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-sm font-semibold cursor-pointer"
                >
                  <Pill className="w-4 h-4" /> Write Prescription
                </button>
                <button
                  onClick={() => {
                    setError('');
                    setEmrModal(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-sm cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Add Diagnosis / EMR
                </button>
              </>
            )}
          </>
        }
      />

      <div className="flex flex-wrap gap-2 mb-6">
        {hasEmr && (
          <>
            <button
              onClick={() => setTab('emr')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${tab === 'emr' ? 'bg-teal-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
            >
              Diagnoses & EMR ({records.length})
            </button>
            <button
              onClick={() => setTab('prescriptions')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer inline-flex items-center gap-1.5 ${tab === 'prescriptions' ? 'bg-teal-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
            >
              <Pill className="w-4 h-4" /> Prescriptions ({prescriptionRecords.length})
            </button>
            <button
              onClick={() => setTab('reports')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer inline-flex items-center gap-1.5 ${tab === 'reports' ? 'bg-teal-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
            >
              <ClipboardCheck className="w-4 h-4" /> Treatment History & Medical Reports
            </button>
          </>
        )}
        {hasAdmissions && (
          <button
            onClick={() => setTab('admissions')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${tab === 'admissions' ? 'bg-teal-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
          >
            Inpatient Admissions ({admissions.length})
          </button>
        )}
      </div>

      {tab === 'emr' && hasEmr && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {records.length === 0 ? (
            <div className="col-span-full bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              No medical records found for your patients.
            </div>
          ) : (
            records.map((r) => (
              <div key={r.record_id} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-teal-50 text-teal-600">
                      <FileHeart className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900">{r.diagnosis}</h3>
                      <p className="text-xs text-slate-500">{r.patient_name} ({r.patient_code}) • {r.visit_date}</p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-full">{r.doctor_name}</span>
                </div>
                <div className="text-xs space-y-1.5 bg-slate-50 p-3.5 rounded-xl border border-slate-100 text-slate-700">
                  <p><strong>Symptoms:</strong> {r.symptoms}</p>
                  <p><strong>Vital Signs:</strong> {r.vital_signs}</p>
                  <p><strong>Prescriptions:</strong> {r.prescriptions}</p>
                  <p><strong>Treatment History / Plan:</strong> {r.treatment_plan}</p>
                  {r.report_notes && <p><strong>Medical Report Notes:</strong> {r.report_notes}</p>}
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setPrintReportTarget(r)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 text-xs font-semibold cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> Medical Report
                  </button>
                  {canUpdateTreatment && (
                    <button
                      onClick={() => {
                        setError('');
                        setEditEmrTarget({ ...r });
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> {role === 'Nurses' ? 'Update Treatment / Vitals' : 'Edit EMR / Treatment'}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'prescriptions' && hasEmr && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 font-semibold">
                <tr>
                  <th className="px-6 py-3.5">Visit Date</th>
                  <th className="px-6 py-3.5">Patient</th>
                  <th className="px-6 py-3.5">Diagnosis</th>
                  <th className="px-6 py-3.5">Prescribed Medications</th>
                  <th className="px-6 py-3.5">Pharmacy Status</th>
                  <th className="px-6 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {prescriptionRecords.map((r) => (
                  <tr key={r.record_id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4 text-xs text-slate-600">{r.visit_date}</td>
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900">{r.patient_name}</div>
                      <div className="text-xs text-slate-500">{r.patient_code}</div>
                    </td>
                    <td className="px-6 py-4 text-xs font-medium text-slate-800">{r.diagnosis}</td>
                    <td className="px-6 py-4 text-xs text-slate-800 max-w-md">{r.prescriptions}</td>
                    <td className="px-6 py-4">
                      <StatusBadge status={r.prescription_status === 'Dispensed' ? 'Completed' : 'Pending'} />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => setPrintRxTarget(r)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 text-xs font-semibold cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" /> Print Rx
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'reports' && hasEmr && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="w-full sm:max-w-sm">
              <SelectField
                label="Select Patient for Treatment History & Medical Reports"
                value={selectedPatientReportId}
                onChange={(e) => setSelectedPatientReportId(e.target.value)}
              >
                {patients.map((p) => (
                  <option key={p.patient_id} value={p.patient_id}>{p.patient_code} — {p.full_name}</option>
                ))}
              </SelectField>
            </div>
            {patientHistory && (
              <div className="text-xs text-slate-600 flex flex-wrap gap-4">
                <span>Blood: <strong className="text-rose-600">{patientHistory.patient.blood_group}</strong></span>
                <span>Type: <strong>{patientHistory.patient.patient_type}</strong></span>
                <span>Allergies: <strong>{patientHistory.patient.allergies || 'None'}</strong></span>
              </div>
            )}
          </div>

          {patientHistory && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <FileHeart className="w-4 h-4 text-teal-600" /> Treatment History ({patientHistory.medicalRecords.length})
                </h3>
                {patientHistory.medicalRecords.map((r) => (
                  <div key={r.record_id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                    <div className="flex justify-between font-bold text-slate-900">
                      <span>{r.diagnosis}</span>
                      <span className="text-slate-500">{r.visit_date} • {r.doctor_name}</span>
                    </div>
                    <p><strong>Treatment Plan:</strong> {r.treatment_plan}</p>
                    <p><strong>Vitals:</strong> {r.vital_signs}</p>
                    <p><strong>Prescriptions:</strong> {r.prescriptions}</p>
                    {r.report_notes && <p><strong>Medical Report:</strong> {r.report_notes}</p>}
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm mb-2 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-teal-600" /> Lab & Diagnostic Reports ({patientHistory.labTests.length})
                  </h3>
                  <div className="space-y-2">
                    {patientHistory.labTests.map((t) => (
                      <div key={t.test_id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex justify-between items-center">
                        <div>
                          <strong className="text-slate-900">{t.test_name}</strong> ({t.test_code})
                          <div className="text-slate-600">{t.result_value ? `Result: ${t.result_value} (Ref: ${t.normal_range})` : 'Pending'}</div>
                        </div>
                        <StatusBadge status={t.status} />
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm mb-2">Uploaded Medical Documents ({patientHistory.documents.length})</h3>
                  {patientHistory.documents.length === 0 ? (
                    <p className="text-xs text-slate-500">No uploaded documents.</p>
                  ) : (
                    <div className="space-y-2">
                      {patientHistory.documents.map((d) => (
                        <a key={d.document_id} href={d.file_path} target="_blank" rel="noreferrer" className="block p-2.5 rounded-xl bg-teal-50/60 border border-teal-100 text-xs font-semibold text-teal-800 hover:bg-teal-100">
                          {d.title} ({d.file_name})
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'admissions' && hasAdmissions && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 font-semibold">
                <tr>
                  <th className="px-6 py-3.5">Admission #</th>
                  <th className="px-6 py-3.5">Patient</th>
                  <th className="px-6 py-3.5">Ward & Bed</th>
                  <th className="px-6 py-3.5">Attending Doctor</th>
                  <th className="px-6 py-3.5">Dates</th>
                  <th className="px-6 py-3.5">Status</th>
                  {canDischarge && <th className="px-6 py-3.5 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {admissions.map((ad) => (
                  <tr key={ad.admission_id}>
                    <td className="px-6 py-4 font-semibold text-teal-700">{ad.admission_code}</td>
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900">{ad.patient_name}</div>
                      <div className="text-xs text-slate-500">{ad.diagnosis_summary}</div>
                    </td>
                    <td className="px-6 py-4 text-slate-700">{ad.ward_name} • <strong>{ad.bed_number}</strong></td>
                    <td className="px-6 py-4 text-slate-700">{ad.doctor_name}</td>
                    <td className="px-6 py-4 text-xs text-slate-600">
                      In: {ad.admission_date}<br />
                      {ad.discharge_date ? `Out: ${ad.discharge_date}` : `LKR ${ad.daily_rate.toLocaleString()}/day`}
                    </td>
                    <td className="px-6 py-4"><StatusBadge status={ad.status} /></td>
                    {canDischarge && (
                      <td className="px-6 py-4 text-right">
                        {ad.status === 'Admitted' && (
                          <button
                            onClick={() => handleDischarge(ad.admission_id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                          >
                            <LogOut className="w-3.5 h-3.5" /> Discharge
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add EMR Modal */}
      <Modal open={emrModal} onClose={() => setEmrModal(false)} title="New Electronic Medical Record">
        <ErrorBanner message={error} onClose={() => setError('')} />
        <form onSubmit={handleSaveEmr} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <SelectField label="Patient" required value={emrForm.patient_id} onChange={(e) => setEmrForm({ ...emrForm, patient_id: e.target.value })}>
            {patients.map((p) => <option key={p.patient_id} value={p.patient_id}>{p.patient_code} — {p.full_name}</option>)}
          </SelectField>
          {myDoctor ? (
            <InputField label="Attending Doctor" value={myDoctor.full_name} readOnly />
          ) : (
            <SelectField label="Doctor" required value={emrForm.doctor_id} onChange={(e) => setEmrForm({ ...emrForm, doctor_id: e.target.value })}>
              {doctors.map((d) => <option key={d.doctor_id} value={d.doctor_id}>{d.full_name}</option>)}
            </SelectField>
          )}
          <InputField label="Visit Date" type="date" required value={emrForm.visit_date} onChange={(e) => setEmrForm({ ...emrForm, visit_date: e.target.value })} />
          <InputField label="Diagnosis" required placeholder="e.g., Acute Bronchitis" value={emrForm.diagnosis} onChange={(e) => setEmrForm({ ...emrForm, diagnosis: e.target.value })} />
          <InputField label="Symptoms" placeholder="e.g., Fever, persistent cough" value={emrForm.symptoms} onChange={(e) => setEmrForm({ ...emrForm, symptoms: e.target.value })} />
          <InputField label="Vital Signs" placeholder="e.g., BP: 120/80 mmHg, HR: 78 bpm" value={emrForm.vital_signs} onChange={(e) => setEmrForm({ ...emrForm, vital_signs: e.target.value })} />

          {medicines.length > 0 && (
            <div className="sm:col-span-2 p-3 rounded-xl bg-teal-50/70 border border-teal-100 space-y-2">
              <label className="block text-xs font-bold text-teal-900">Prescription Medicine Helper</label>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <select value={rxBuilder.medicine_name} onChange={(e) => setRxBuilder({ ...rxBuilder, medicine_name: e.target.value })} className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs">
                  {medicines.map((m) => <option key={m.medicine_id} value={m.medicine_name}>{m.medicine_name} ({m.stock_quantity} left)</option>)}
                </select>
                <input value={rxBuilder.dosage} onChange={(e) => setRxBuilder({ ...rxBuilder, dosage: e.target.value })} placeholder="Dosage (e.g., 1 tab TDS)" className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs" />
                <input value={rxBuilder.duration} onChange={(e) => setRxBuilder({ ...rxBuilder, duration: e.target.value })} placeholder="Duration (e.g., 5 days)" className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs" />
                <button type="button" onClick={appendRxItem} className="px-3 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold cursor-pointer">+ Add to Rx</button>
              </div>
            </div>
          )}

          <div className="sm:col-span-2">
            <InputField label="Prescriptions" placeholder="e.g., Amoxicillin 500mg TDS for 5 days" value={emrForm.prescriptions} onChange={(e) => setEmrForm({ ...emrForm, prescriptions: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <InputField label="Treatment Plan" placeholder="e.g., Rest, hydration, review in 1 week" value={emrForm.treatment_plan} onChange={(e) => setEmrForm({ ...emrForm, treatment_plan: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <InputField label="Medical Report Notes" placeholder="e.g., Clinical summary and follow-up instructions" value={emrForm.report_notes} onChange={(e) => setEmrForm({ ...emrForm, report_notes: e.target.value })} />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEmrModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">Save Medical Record</button>
          </div>
        </form>
      </Modal>

      {/* Dedicated Write Prescription Modal */}
      <Modal open={rxModal} onClose={() => setRxModal(false)} title="Write Patient Prescription">
        <ErrorBanner message={error} onClose={() => setError('')} />
        <form onSubmit={handleSaveEmr} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField label="Patient" required value={emrForm.patient_id} onChange={(e) => setEmrForm({ ...emrForm, patient_id: e.target.value })}>
              {patients.map((p) => <option key={p.patient_id} value={p.patient_id}>{p.patient_code} — {p.full_name}</option>)}
            </SelectField>
            <InputField label="Diagnosis / Indication" required placeholder="e.g., Acute Pharyngitis" value={emrForm.diagnosis} onChange={(e) => setEmrForm({ ...emrForm, diagnosis: e.target.value })} />
          </div>
          {medicines.length > 0 && (
            <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-100 space-y-2">
              <label className="block text-xs font-bold text-teal-900">Select Medicine from Pharmacy Inventory</label>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <select value={rxBuilder.medicine_name} onChange={(e) => setRxBuilder({ ...rxBuilder, medicine_name: e.target.value })} className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs">
                  {medicines.map((m) => <option key={m.medicine_id} value={m.medicine_name}>{m.medicine_name} ({m.stock_quantity} left)</option>)}
                </select>
                <input value={rxBuilder.dosage} onChange={(e) => setRxBuilder({ ...rxBuilder, dosage: e.target.value })} placeholder="Dosage (e.g., 1 tab BD)" className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs" />
                <input value={rxBuilder.duration} onChange={(e) => setRxBuilder({ ...rxBuilder, duration: e.target.value })} placeholder="Duration (e.g., 7 days)" className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs" />
                <button type="button" onClick={appendRxItem} className="px-3 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold cursor-pointer">+ Add Medicine</button>
              </div>
            </div>
          )}
          <InputField label="Prescription Details (Sent to Pharmacy)" required placeholder="e.g., Amoxicillin 500mg (1 tab TDS x 5 days)" value={emrForm.prescriptions} onChange={(e) => setEmrForm({ ...emrForm, prescriptions: e.target.value })} />
          <InputField label="Treatment Instructions" placeholder="e.g., Take after meals" value={emrForm.treatment_plan} onChange={(e) => setEmrForm({ ...emrForm, treatment_plan: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRxModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">Save & Send Prescription</button>
          </div>
        </form>
      </Modal>

      {/* Update EMR / Treatment History Modal */}
      <Modal open={!!editEmrTarget} onClose={() => setEditEmrTarget(null)} title={role === 'Nurses' ? 'Update Treatment History & Vitals' : 'Update Medical Record'}>
        {editEmrTarget && (
          <form onSubmit={handleUpdateEmr} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ErrorBanner message={error} onClose={() => setError('')} />
            {role !== 'Nurses' && (
              <>
                <InputField label="Diagnosis" required value={editEmrTarget.diagnosis} onChange={(e) => setEditEmrTarget({ ...editEmrTarget, diagnosis: e.target.value })} />
                <InputField label="Symptoms" value={editEmrTarget.symptoms || ''} onChange={(e) => setEditEmrTarget({ ...editEmrTarget, symptoms: e.target.value })} />
                <div className="sm:col-span-2">
                  <InputField label="Prescriptions" value={editEmrTarget.prescriptions || ''} onChange={(e) => setEditEmrTarget({ ...editEmrTarget, prescriptions: e.target.value })} />
                </div>
              </>
            )}
            <div className="sm:col-span-2">
              <InputField label="Vital Signs" value={editEmrTarget.vital_signs || ''} onChange={(e) => setEditEmrTarget({ ...editEmrTarget, vital_signs: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <InputField label="Treatment History / Plan" value={editEmrTarget.treatment_plan || ''} onChange={(e) => setEditEmrTarget({ ...editEmrTarget, treatment_plan: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <InputField label="Medical Report / Nursing Notes" value={editEmrTarget.report_notes || ''} onChange={(e) => setEditEmrTarget({ ...editEmrTarget, report_notes: e.target.value })} />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditEmrTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm cursor-pointer">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">Save Update</button>
            </div>
          </form>
        )}
      </Modal>

      {/* Printable Prescription Modal */}
      <Modal open={!!printRxTarget} onClose={() => setPrintRxTarget(null)} title="Official Medical Prescription" maxWidth="max-w-lg">
        {printRxTarget && (
          <div className="space-y-4 text-sm">
            <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-teal-800">CarePulse HMS — Rx Prescription</h3>
                <p className="text-xs text-slate-500">Prescribed by {printRxTarget.doctor_name}</p>
              </div>
              <Pill className="w-7 h-7 text-teal-600" />
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div><span className="text-slate-500">Patient:</span> <strong>{printRxTarget.patient_name}</strong></div>
              <div><span className="text-slate-500">Patient Code:</span> <strong>{printRxTarget.patient_code}</strong></div>
              <div><span className="text-slate-500">Date:</span> <strong>{printRxTarget.visit_date}</strong></div>
              <div><span className="text-slate-500">Diagnosis:</span> <strong>{printRxTarget.diagnosis}</strong></div>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
              <div className="font-bold text-slate-900">Rx (Medications):</div>
              <div className="text-slate-800 text-sm font-medium">{printRxTarget.prescriptions}</div>
              {printRxTarget.treatment_plan && (
                <div className="pt-2 border-t border-slate-200"><strong>Instructions:</strong> {printRxTarget.treatment_plan}</div>
              )}
            </div>
            <div className="flex justify-end no-print">
              <button onClick={() => window.print()} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold cursor-pointer">
                <Printer className="w-4 h-4" /> Print Prescription
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Printable Medical Report Modal */}
      <Modal open={!!printReportTarget} onClose={() => setPrintReportTarget(null)} title="Clinical Medical Report" maxWidth="max-w-lg">
        {printReportTarget && (
          <div className="space-y-4 text-sm">
            <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-teal-800">CarePulse Hospital Medical Report</h3>
                <p className="text-xs text-slate-500">Attending Physician: {printReportTarget.doctor_name}</p>
              </div>
              <FileHeart className="w-7 h-7 text-teal-600" />
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div><span className="text-slate-500">Patient:</span> <strong>{printReportTarget.patient_name}</strong></div>
              <div><span className="text-slate-500">Code:</span> <strong>{printReportTarget.patient_code}</strong></div>
              <div><span className="text-slate-500">Visit Date:</span> <strong>{printReportTarget.visit_date}</strong></div>
              <div><span className="text-slate-500">Diagnosis:</span> <strong>{printReportTarget.diagnosis}</strong></div>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
              <p><strong>Symptoms:</strong> {printReportTarget.symptoms}</p>
              <p><strong>Vital Signs:</strong> {printReportTarget.vital_signs}</p>
              <p><strong>Prescriptions:</strong> {printReportTarget.prescriptions}</p>
              <p><strong>Treatment Plan:</strong> {printReportTarget.treatment_plan}</p>
              <p><strong>Medical Report Notes:</strong> {printReportTarget.report_notes || 'N/A'}</p>
            </div>
            <div className="flex justify-end no-print">
              <button onClick={() => window.print()} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold cursor-pointer">
                <Printer className="w-4 h-4" /> Print Medical Report
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Admit Inpatient Modal */}
      <Modal open={admModal} onClose={() => setAdmModal(false)} title="Register Admission (Inpatient)">
        <ErrorBanner message={error} onClose={() => setError('')} />
        <form onSubmit={handleAdmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <SelectField label="Patient" required value={admForm.patient_id} onChange={(e) => setAdmForm({ ...admForm, patient_id: e.target.value })}>
            {patients.map((p) => <option key={p.patient_id} value={p.patient_id}>{p.patient_code} — {p.full_name}</option>)}
          </SelectField>
          <SelectField label="Attending Doctor" required value={admForm.doctor_id} onChange={(e) => setAdmForm({ ...admForm, doctor_id: e.target.value })}>
            {doctors.map((d) => <option key={d.doctor_id} value={d.doctor_id}>{d.full_name}</option>)}
          </SelectField>
          <InputField label="Ward Name" required placeholder="e.g., Cardiac ICU / Ward A" value={admForm.ward_name} onChange={(e) => setAdmForm({ ...admForm, ward_name: e.target.value })} />
          <InputField label="Bed Number" required placeholder="e.g., GA-05" value={admForm.bed_number} onChange={(e) => setAdmForm({ ...admForm, bed_number: e.target.value })} />
          <InputField label="Admission Date" type="date" required value={admForm.admission_date} onChange={(e) => setAdmForm({ ...admForm, admission_date: e.target.value })} />
          <InputField label="Daily Ward Rate (LKR)" type="number" required placeholder="e.g., 5500" value={admForm.daily_rate} onChange={(e) => setAdmForm({ ...admForm, daily_rate: e.target.value })} />
          <div className="sm:col-span-2">
            <InputField label="Diagnosis Summary" placeholder="e.g., Post-operative observation" value={admForm.diagnosis_summary} onChange={(e) => setAdmForm({ ...admForm, diagnosis_summary: e.target.value })} />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAdmModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">Confirm Admission</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
