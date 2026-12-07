import React, { useEffect, useState } from 'react';
import { Pill, Plus, PackagePlus, PackageMinus, AlertTriangle, ClipboardList, Edit3, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../api';
import { PageHeader, Modal, StatusBadge, InputField, SelectField, ErrorBanner } from '../components/UI';

const emptyMed = {
  medicine_name: '',
  generic_name: '',
  category: 'Antibiotics',
  manufacturer: '',
  batch_number: '',
  stock_quantity: '100',
  reorder_level: '25',
  unit_price: '45',
  expiry_date: ''
};

export default function PharmacyPage() {
  const [tab, setTab] = useState('inventory');
  const [medicines, setMedicines] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [addModal, setAddModal] = useState(false);
  const [editingMed, setEditingMed] = useState(null);
  const [dispenseTarget, setDispenseTarget] = useState(null);
  const [restockTarget, setRestockTarget] = useState(null);
  const [processRxTarget, setProcessRxTarget] = useState(null);
  const [qtyInput, setQtyInput] = useState('10');
  const [rxItems, setRxItems] = useState([{ medicine_id: '', quantity: '10' }]);
  const [error, setError] = useState('');
  const [form, setForm] = useState(emptyMed);

  async function load() {
    const [meds, rxs] = await Promise.all([
      apiFetch('/api/pharmacy'),
      apiFetch('/api/pharmacy/prescriptions').catch(() => [])
    ]);
    setMedicines(meds);
    setPrescriptions(rxs);
    if (meds[0]) {
      setRxItems((prev) => (prev[0]?.medicine_id ? prev : [{ medicine_id: meds[0].medicine_id, quantity: '10' }]));
    }
  }

  useEffect(() => {
    load();
  }, []);

  function openAdd() {
    setError('');
    setEditingMed(null);
    setForm(emptyMed);
    setAddModal(true);
  }

  function openEdit(m) {
    setError('');
    setEditingMed(m);
    setForm({
      medicine_name: m.medicine_name,
      generic_name: m.generic_name || '',
      category: m.category,
      manufacturer: m.manufacturer || '',
      batch_number: m.batch_number,
      stock_quantity: String(m.stock_quantity),
      reorder_level: String(m.reorder_level),
      unit_price: String(m.unit_price),
      expiry_date: m.expiry_date
    });
    setAddModal(true);
  }

  async function handleSaveMedicine(e) {
    e.preventDefault();
    setError('');
    try {
      if (editingMed) {
        await apiFetch(`/api/pharmacy/${editingMed.medicine_id}`, { method: 'PUT', body: JSON.stringify(form) });
      } else {
        await apiFetch('/api/pharmacy', { method: 'POST', body: JSON.stringify(form) });
      }
      setAddModal(false);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDispenseSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch(`/api/pharmacy/${dispenseTarget.medicine_id}/dispense`, {
        method: 'PUT',
        body: JSON.stringify({ quantity: Number(qtyInput) })
      });
      setDispenseTarget(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRestockSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch(`/api/pharmacy/${restockTarget.medicine_id}/restock`, {
        method: 'PUT',
        body: JSON.stringify({ quantity: Number(qtyInput) })
      });
      setRestockTarget(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleProcessPrescription(e) {
    e.preventDefault();
    setError('');
    try {
      const validItems = rxItems
        .filter((item) => item.medicine_id)
        .map((item) => ({ medicine_id: Number(item.medicine_id), quantity: Number(item.quantity || 1) }));
      await apiFetch(`/api/pharmacy/prescriptions/${processRxTarget.record_id}/process`, {
        method: 'POST',
        body: JSON.stringify({ items: validItems })
      });
      setProcessRxTarget(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  const alerts = medicines.filter((m) => m.stock_quantity <= m.reorder_level || m.status === 'Expiring Soon' || m.status === 'Out of Stock');
  const pendingRxCount = prescriptions.filter((r) => r.prescription_status !== 'Dispensed').length;

  return (
    <div>
      <PageHeader
        title="Pharmacy Management"
        subtitle="Medicine inventory, prescription processing, stock management, and automated expiry monitoring."
        bannerImage="/images/lab-pharmacy.jpg"
        action={
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Medicine
          </button>
        }
      />

      {alerts.length > 0 && (
        <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-xs text-rose-900">
            <strong className="text-sm block mb-1">Pharmacy Stock & Expiry Alerts ({alerts.length})</strong>
            {alerts.map((a) => `${a.medicine_name} (${a.stock_quantity} left, Exp: ${a.expiry_date})`).join(' • ')}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2 mb-6">
        <button
          onClick={() => setTab('inventory')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${tab === 'inventory' ? 'bg-teal-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
        >
          Medicine Inventory & Stock ({medicines.length})
        </button>
        <button
          onClick={() => setTab('prescriptions')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer inline-flex items-center gap-2 ${tab === 'prescriptions' ? 'bg-teal-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
        >
          <ClipboardList className="w-4 h-4" /> Prescription Processing ({pendingRxCount} Pending)
        </button>
        <button
          onClick={() => setTab('alerts')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer inline-flex items-center gap-2 ${tab === 'alerts' ? 'bg-rose-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
        >
          <AlertTriangle className="w-4 h-4" /> Expiry & Stock Alerts ({alerts.length})
        </button>
      </div>

      {tab === 'inventory' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 font-semibold">
                <tr>
                  <th className="px-6 py-3.5">Code</th>
                  <th className="px-6 py-3.5">Medicine & Generic</th>
                  <th className="px-6 py-3.5">Batch & Expiry</th>
                  <th className="px-6 py-3.5">Stock Qty</th>
                  <th className="px-6 py-3.5">Unit Price</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {medicines.map((m) => (
                  <tr key={m.medicine_id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4 font-semibold text-teal-700">{m.medicine_code}</td>
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                        <Pill className="w-3.5 h-3.5 text-teal-600" /> {m.medicine_name}
                      </div>
                      <div className="text-xs text-slate-500">{m.generic_name} • {m.category}</div>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-600">
                      Batch: <strong>{m.batch_number}</strong><br />
                      Exp: {m.expiry_date}
                    </td>
                    <td className="px-6 py-4 font-bold text-slate-900">
                      {m.stock_quantity} <span className="text-xs font-normal text-slate-400">/ min {m.reorder_level}</span>
                    </td>
                    <td className="px-6 py-4 text-slate-700">LKR {m.unit_price.toLocaleString()}</td>
                    <td className="px-6 py-4"><StatusBadge status={m.status} /></td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setError('');
                            setQtyInput('10');
                            setDispenseTarget(m);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 text-teal-700 hover:bg-teal-100 text-xs font-semibold cursor-pointer"
                        >
                          <PackageMinus className="w-3.5 h-3.5" /> Dispense
                        </button>
                        <button
                          onClick={() => {
                            setError('');
                            setQtyInput('50');
                            setRestockTarget(m);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-semibold cursor-pointer"
                        >
                          <PackagePlus className="w-3.5 h-3.5" /> Restock
                        </button>
                        <button
                          onClick={() => openEdit(m)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-semibold cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'prescriptions' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 font-semibold">
                <tr>
                  <th className="px-6 py-3.5">Visit Date</th>
                  <th className="px-6 py-3.5">Patient</th>
                  <th className="px-6 py-3.5">Doctor & Diagnosis</th>
                  <th className="px-6 py-3.5">Prescribed Medicines</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {prescriptions.map((rx) => (
                  <tr key={rx.record_id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4 text-xs text-slate-600">{rx.visit_date}</td>
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900">{rx.patient_name}</div>
                      <div className="text-xs text-slate-500">{rx.patient_code} • Allergies: {rx.allergies || 'None'}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-medium text-slate-800">{rx.doctor_name}</div>
                      <div className="text-xs text-slate-500">{rx.diagnosis}</div>
                    </td>
                    <td className="px-6 py-4 text-xs font-medium text-slate-800 max-w-xs">{rx.prescriptions}</td>
                    <td className="px-6 py-4">
                      <StatusBadge status={rx.prescription_status === 'Dispensed' ? 'Completed' : 'Pending'} />
                      {rx.dispensed_by && <div className="text-[11px] text-slate-400 mt-1">By {rx.dispensed_by}</div>}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {rx.prescription_status !== 'Dispensed' && (
                        <button
                          onClick={() => {
                            setError('');
                            setRxItems([{ medicine_id: medicines[0]?.medicine_id || '', quantity: '10' }]);
                            setProcessRxTarget(rx);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Process & Dispense
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'alerts' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {alerts.length === 0 ? (
            <div className="col-span-full bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              No low stock or expiring medicine alerts right now.
            </div>
          ) : (
            alerts.map((m) => (
              <div key={m.medicine_id} className="bg-white rounded-2xl border border-rose-200 p-5 shadow-xs space-y-2">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs font-bold text-teal-700">{m.medicine_code}</span>
                    <h3 className="font-bold text-slate-900">{m.medicine_name}</h3>
                    <p className="text-xs text-slate-500">Batch: {m.batch_number}</p>
                  </div>
                  <StatusBadge status={m.status} />
                </div>
                <div className="text-xs text-slate-700 bg-rose-50/70 p-3 rounded-xl space-y-1">
                  <div>Stock: <strong>{m.stock_quantity}</strong> (Reorder level: {m.reorder_level})</div>
                  <div>Expiry Date: <strong>{m.expiry_date}</strong></div>
                </div>
                <button
                  onClick={() => {
                    setError('');
                    setQtyInput('50');
                    setRestockTarget(m);
                  }}
                  className="w-full py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Restock Medicine
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Add / Edit Medicine Modal */}
      <Modal open={addModal} onClose={() => setAddModal(false)} title={editingMed ? `Edit Medicine — ${editingMed.medicine_code}` : 'Add Medicine to Inventory'}>
        <ErrorBanner message={error} onClose={() => setError('')} />
        <form onSubmit={handleSaveMedicine} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <InputField label="Medicine Name" required placeholder="e.g., Amoxicillin 500mg" value={form.medicine_name} onChange={(e) => setForm({ ...form, medicine_name: e.target.value })} />
          <InputField label="Generic Name" placeholder="e.g., Amoxicillin Trihydrate" value={form.generic_name} onChange={(e) => setForm({ ...form, generic_name: e.target.value })} />
          <SelectField label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            <option>Cardiovascular</option>
            <option>Antibiotics</option>
            <option>Analgesics</option>
            <option>Endocrinology</option>
            <option>Antihypertensive</option>
          </SelectField>
          <InputField label="Manufacturer" placeholder="e.g., GSK Pharma" value={form.manufacturer} onChange={(e) => setForm({ ...form, manufacturer: e.target.value })} />
          <InputField label="Batch Number" required placeholder="e.g., BT-2026A" value={form.batch_number} onChange={(e) => setForm({ ...form, batch_number: e.target.value })} />
          <InputField label="Expiry Date" type="date" required value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} />
          <InputField label="Stock Quantity" type="number" required placeholder="e.g., 100" value={form.stock_quantity} onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })} />
          <InputField label="Reorder Level" type="number" required placeholder="e.g., 25" value={form.reorder_level} onChange={(e) => setForm({ ...form, reorder_level: e.target.value })} />
          <InputField label="Unit Price (LKR)" type="number" required placeholder="e.g., 45" value={form.unit_price} onChange={(e) => setForm({ ...form, unit_price: e.target.value })} />
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">
              {editingMed ? 'Save Changes' : 'Save Medicine'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Dispense Modal */}
      <Modal open={!!dispenseTarget} onClose={() => setDispenseTarget(null)} title={`Dispense — ${dispenseTarget?.medicine_name}`} maxWidth="max-w-sm">
        {dispenseTarget && (
          <form onSubmit={handleDispenseSubmit} className="space-y-4">
            <ErrorBanner message={error} onClose={() => setError('')} />
            <p className="text-xs text-slate-600">Available Stock: <strong>{dispenseTarget.stock_quantity}</strong> units</p>
            <InputField label="Quantity to Dispense" type="number" min="1" max={dispenseTarget.stock_quantity} required value={qtyInput} onChange={(e) => setQtyInput(e.target.value)} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDispenseTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm cursor-pointer">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">Confirm Dispense</button>
            </div>
          </form>
        )}
      </Modal>

      {/* Restock Modal */}
      <Modal open={!!restockTarget} onClose={() => setRestockTarget(null)} title={`Restock — ${restockTarget?.medicine_name}`} maxWidth="max-w-sm">
        {restockTarget && (
          <form onSubmit={handleRestockSubmit} className="space-y-4">
            <ErrorBanner message={error} onClose={() => setError('')} />
            <p className="text-xs text-slate-600">Current Stock: <strong>{restockTarget.stock_quantity}</strong> units</p>
            <InputField label="Quantity to Add" type="number" min="1" required value={qtyInput} onChange={(e) => setQtyInput(e.target.value)} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRestockTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm cursor-pointer">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">Add Stock</button>
            </div>
          </form>
        )}
      </Modal>

      {/* Process Prescription Modal */}
      <Modal open={!!processRxTarget} onClose={() => setProcessRxTarget(null)} title="Process & Dispense Prescription" maxWidth="max-w-md">
        {processRxTarget && (
          <form onSubmit={handleProcessPrescription} className="space-y-4">
            <ErrorBanner message={error} onClose={() => setError('')} />
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div><strong>Patient:</strong> {processRxTarget.patient_name} ({processRxTarget.patient_code})</div>
              <div><strong>Prescribed By:</strong> {processRxTarget.doctor_name}</div>
              <div><strong>Prescription:</strong> {processRxTarget.prescriptions}</div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700">Dispense Medicines from Inventory</label>
                <button
                  type="button"
                  onClick={() => setRxItems([...rxItems, { medicine_id: medicines[0]?.medicine_id || '', quantity: '10' }])}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
                >
                  + Add Medicine
                </button>
              </div>
              {rxItems.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <select
                    value={item.medicine_id}
                    onChange={(e) => {
                      const next = [...rxItems];
                      next[idx].medicine_id = e.target.value;
                      setRxItems(next);
                    }}
                    className="col-span-7 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                  >
                    <option value="">No stock deduction</option>
                    {medicines.map((m) => (
                      <option key={m.medicine_id} value={m.medicine_id}>
                        {m.medicine_name} (Stock: {m.stock_quantity})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    disabled={!item.medicine_id}
                    value={item.quantity}
                    onChange={(e) => {
                      const next = [...rxItems];
                      next[idx].quantity = e.target.value;
                      setRxItems(next);
                    }}
                    placeholder="Qty"
                    className="col-span-3 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                  {rxItems.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setRxItems(rxItems.filter((_, i) => i !== idx))}
                      className="col-span-2 text-xs text-rose-600 font-semibold cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setProcessRxTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm cursor-pointer">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">Confirm & Dispense</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
