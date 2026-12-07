import React, { useEffect, useState } from 'react';
import { FlaskConical, Plus, TestTube2, FileCheck2, Printer } from 'lucide-react';
import { apiFetch } from '../api';
import { PageHeader, Modal, StatusBadge, InputField, SelectField, ErrorBanner } from '../components/UI';

export default function LaboratoryPage({ user }) {
  const role = user?.role_name || '';
  const canRequest = role === 'Doctors';
  const canCollectSample = role === 'Laboratory Staff' || role === 'Nurses';
  const canEnterResult = role === 'Laboratory Staff';
  const [tests, setTests] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [reqModal, setReqModal] = useState(false);
  const [resultTarget, setResultTarget] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [error, setError] = useState('');

  const today = new Date().toISOString().slice(0, 10);
  const [reqForm, setReqForm] = useState({
    patient_id: '',
    doctor_id: '',
    test_name: '',
    category: 'Hematology',
    request_date: today,
    normal_range: '',
    fee: '1800'
  });

  const myDoctor = role === 'Doctors'
    ? doctors.find((d) => d.user_id === user?.user_id || d.full_name?.toLowerCase() === user?.full_name?.toLowerCase())
    : null;

  async function load() {
    const [labs, pats, docs] = await Promise.all([
      apiFetch('/api/laboratory'),
      apiFetch('/api/patients'),
      apiFetch('/api/doctors')
    ]);
    setTests(labs);
    setPatients(pats);
    setDoctors(docs);
    const ownDoc = role === 'Doctors'
      ? docs.find((d) => d.user_id === user?.user_id || d.full_name?.toLowerCase() === user?.full_name?.toLowerCase())
      : null;
    if (!reqForm.patient_id && pats[0]) setReqForm((f) => ({ ...f, patient_id: pats[0].patient_id }));
    if (ownDoc) {
      setReqForm((f) => ({ ...f, doctor_id: ownDoc.doctor_id }));
    } else if (!reqForm.doctor_id && docs[0]) {
      setReqForm((f) => ({ ...f, doctor_id: docs[0].doctor_id }));
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleRequest(e) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/laboratory', { method: 'POST', body: JSON.stringify(reqForm) });
      setReqModal(false);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function collectSample(id) {
    try {
      await apiFetch(`/api/laboratory/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ sample_collected: true, status: 'Sample Collected' })
      });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function saveResult(e) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch(`/api/laboratory/${resultTarget.test_id}`, {
        method: 'PUT',
        body: JSON.stringify({
          result_value: resultTarget.result_value,
          report_notes: resultTarget.report_notes,
          status: 'Completed'
        })
      });
      setResultTarget(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <PageHeader
        title="Laboratory Management"
        subtitle="Manage diagnostic test requests, sample collection, lab result entry, and printable laboratory reports."
        bannerImage="/images/lab-pharmacy.jpg"
        action={
          canRequest ? (
            <button
              onClick={() => setReqModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" /> New Test Request
            </button>
          ) : null
        }
      />

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 font-semibold">
              <tr>
                <th className="px-6 py-3.5">Lab Code</th>
                <th className="px-6 py-3.5">Patient</th>
                <th className="px-6 py-3.5">Test & Category</th>
                <th className="px-6 py-3.5">Result / Range</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Workflow Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tests.map((t) => (
                <tr key={t.test_id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-4 font-semibold text-teal-700">{t.test_code}</td>
                  <td className="px-6 py-4">
                    <div className="font-semibold text-slate-900">{t.patient_name}</div>
                    <div className="text-xs text-slate-500">Req by {t.doctor_name}</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="font-medium text-slate-800">{t.test_name}</div>
                    <div className="text-xs text-slate-500">{t.category} • LKR {t.fee.toLocaleString()}</div>
                  </td>
                  <td className="px-6 py-4 text-xs">
                    {t.result_value ? (
                      <div>
                        <strong className="text-slate-900">{t.result_value}</strong>
                        <div className="text-slate-500">Ref: {t.normal_range}</div>
                      </div>
                    ) : (
                      <span className="text-slate-400">Pending result</span>
                    )}
                  </td>
                  <td className="px-6 py-4"><StatusBadge status={t.status} /></td>
                  <td className="px-6 py-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      {!t.sample_collected && canCollectSample && (
                        <button
                          onClick={() => collectSample(t.test_id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 text-xs font-semibold cursor-pointer"
                        >
                          <TestTube2 className="w-3.5 h-3.5" /> Collect Sample
                        </button>
                      )}
                      {t.status !== 'Completed' && canEnterResult && (
                        <button
                          onClick={() => setResultTarget({ ...t, result_value: t.result_value || '', report_notes: t.report_notes || '' })}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 text-teal-700 hover:bg-teal-100 text-xs font-semibold cursor-pointer"
                        >
                          <FileCheck2 className="w-3.5 h-3.5" /> Enter Result
                        </button>
                      )}
                      {t.status === 'Completed' && (
                        <button
                          onClick={() => setReportTarget(t)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-semibold cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" /> Report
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

      {/* Request Lab Test Modal */}
      <Modal open={reqModal} onClose={() => setReqModal(false)} title="Request Laboratory Test">
        <ErrorBanner message={error} onClose={() => setError('')} />
        <form onSubmit={handleRequest} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <SelectField label="Patient" required value={reqForm.patient_id} onChange={(e) => setReqForm({ ...reqForm, patient_id: e.target.value })}>
            {patients.map((p) => <option key={p.patient_id} value={p.patient_id}>{p.patient_code} — {p.full_name}</option>)}
          </SelectField>
          {myDoctor ? (
            <InputField label="Requesting Doctor" value={myDoctor.full_name} readOnly />
          ) : (
            <SelectField label="Requesting Doctor" required value={reqForm.doctor_id} onChange={(e) => setReqForm({ ...reqForm, doctor_id: e.target.value })}>
              {doctors.map((d) => <option key={d.doctor_id} value={d.doctor_id}>{d.full_name}</option>)}
            </SelectField>
          )}
          <InputField label="Test Name" required placeholder="e.g., Lipid Profile / CBC" value={reqForm.test_name} onChange={(e) => setReqForm({ ...reqForm, test_name: e.target.value })} />
          <SelectField label="Category" value={reqForm.category} onChange={(e) => setReqForm({ ...reqForm, category: e.target.value })}>
            <option>Hematology</option>
            <option>Biochemistry</option>
            <option>Cardiology</option>
            <option>Endocrinology</option>
            <option>Microbiology</option>
          </SelectField>
          <InputField label="Normal Reference Range" placeholder="e.g., < 200 mg/dL" value={reqForm.normal_range} onChange={(e) => setReqForm({ ...reqForm, normal_range: e.target.value })} />
          <InputField label="Test Fee (LKR)" type="number" required placeholder="e.g., 1800" value={reqForm.fee} onChange={(e) => setReqForm({ ...reqForm, fee: e.target.value })} />
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setReqModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">Submit Request</button>
          </div>
        </form>
      </Modal>

      {/* Enter Result Modal */}
      <Modal open={!!resultTarget} onClose={() => setResultTarget(null)} title={`Enter Lab Result — ${resultTarget?.test_code}`} maxWidth="max-w-md">
        {resultTarget && (
          <form onSubmit={saveResult} className="space-y-4">
            <ErrorBanner message={error} onClose={() => setError('')} />
            <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl">
              <strong>{resultTarget.test_name}</strong> for {resultTarget.patient_name}<br />
              Reference Range: {resultTarget.normal_range || 'Standard'}
            </div>
            <InputField label="Result Value" required placeholder="e.g., 165 mg/dL" value={resultTarget.result_value} onChange={(e) => setResultTarget({ ...resultTarget, result_value: e.target.value })} />
            <InputField label="Pathologist / Lab Notes" placeholder="e.g., Within normal limits" value={resultTarget.report_notes} onChange={(e) => setResultTarget({ ...resultTarget, report_notes: e.target.value })} />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setResultTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm cursor-pointer">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">Complete & Publish</button>
            </div>
          </form>
        )}
      </Modal>

      {/* Printable Lab Report Modal */}
      <Modal open={!!reportTarget} onClose={() => setReportTarget(null)} title="Laboratory Diagnostic Report" maxWidth="max-w-lg">
        {reportTarget && (
          <div className="space-y-4 text-sm">
            <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-teal-800">CarePulse Diagnostic Laboratory</h3>
                <p className="text-xs text-slate-500">Verified Clinical Lab Report</p>
              </div>
              <FlaskConical className="w-7 h-7 text-teal-600" />
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div><span className="text-slate-500">Lab ID:</span> <strong>{reportTarget.test_code}</strong></div>
              <div><span className="text-slate-500">Date:</span> <strong>{reportTarget.request_date}</strong></div>
              <div><span className="text-slate-500">Patient:</span> <strong>{reportTarget.patient_name}</strong></div>
              <div><span className="text-slate-500">Referred By:</span> <strong>{reportTarget.doctor_name}</strong></div>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between font-bold text-slate-900"><span>Test Name</span><span>{reportTarget.test_name}</span></div>
              <div className="flex justify-between"><span>Observed Result</span><strong className="text-teal-700">{reportTarget.result_value}</strong></div>
              <div className="flex justify-between"><span>Reference Range</span><span>{reportTarget.normal_range}</span></div>
              <div className="pt-2 border-t border-slate-200"><strong>Notes:</strong> {reportTarget.report_notes}</div>
            </div>
            <div className="flex justify-end no-print">
              <button onClick={() => window.print()} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold cursor-pointer">
                <Printer className="w-4 h-4" /> Print Report
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
