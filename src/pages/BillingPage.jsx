import React, { useEffect, useState } from 'react';
import { Receipt, CreditCard, Printer, Plus } from 'lucide-react';
import { apiFetch } from '../api';
import { PageHeader, Modal, StatusBadge, InputField, SelectField, ErrorBanner } from '../components/UI';

export default function BillingPage() {
  const [bills, setBills] = useState([]);
  const [payments, setPayments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [billModal, setBillModal] = useState(false);
  const [payTarget, setPayTarget] = useState(null);
  const [receiptTarget, setReceiptTarget] = useState(null);
  const [error, setError] = useState('');

  const [billForm, setBillForm] = useState({
    patient_id: '',
    consultation_charges: '2500',
    laboratory_charges: '0',
    pharmacy_charges: '0',
    admission_charges: '0',
    notes: ''
  });

  const [payForm, setPayForm] = useState({ amount: '', payment_method: 'Cash', reference_note: '' });

  async function load() {
    const [billingData, pats] = await Promise.all([apiFetch('/api/billing'), apiFetch('/api/patients')]);
    setBills(billingData.bills);
    setPayments(billingData.payments);
    setPatients(pats);
    if (!billForm.patient_id && pats[0]) setBillForm((f) => ({ ...f, patient_id: pats[0].patient_id }));
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAutoFillCharges() {
    if (!billForm.patient_id) return;
    setError('');
    try {
      const charges = await apiFetch(`/api/billing/patient-charges/${billForm.patient_id}`);
      setBillForm((f) => ({
        ...f,
        consultation_charges: String(charges.consultation_charges || 0),
        laboratory_charges: String(charges.laboratory_charges || 0),
        admission_charges: String(charges.admission_charges || 0)
      }));
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleGenerateBill(e) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/billing', { method: 'POST', body: JSON.stringify(billForm) });
      setBillModal(false);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleReceivePayment(e) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/payments', {
        method: 'POST',
        body: JSON.stringify({
          bill_id: payTarget.bill_id,
          amount: payForm.amount,
          payment_method: payForm.payment_method,
          reference_note: payForm.reference_note
        })
      });
      setPayTarget(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <PageHeader
        title="Billing & Payments"
        subtitle="Generate itemized invoices (Consultation, Lab, Pharmacy, Admission), receive payments, and print receipts."
        action={
          <button
            onClick={() => setBillModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Generate Bill
          </button>
        }
      />

      {/* Invoices Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden mb-8">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">Patient Invoices (Billing)</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 font-semibold">
              <tr>
                <th className="px-6 py-3.5">Invoice #</th>
                <th className="px-6 py-3.5">Patient</th>
                <th className="px-6 py-3.5">Breakdown (LKR)</th>
                <th className="px-6 py-3.5">Total</th>
                <th className="px-6 py-3.5">Paid / Balance</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bills.map((b) => {
                const balance = b.total_amount - b.paid_amount;
                return (
                  <tr key={b.bill_id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4 font-semibold text-teal-700">
                      {b.invoice_number}
                      <div className="text-xs text-slate-400 font-normal">{b.bill_date}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900">{b.patient_name}</div>
                      <div className="text-xs text-slate-500">{b.patient_code}</div>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-600">
                      Cons: {b.consultation_charges.toLocaleString()} • Lab: {b.laboratory_charges.toLocaleString()}
                      <br />
                      Pharm: {b.pharmacy_charges.toLocaleString()} • Adm: {b.admission_charges.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 font-bold text-slate-900">LKR {b.total_amount.toLocaleString()}</td>
                    <td className="px-6 py-4 text-xs">
                      <div className="text-emerald-700 font-semibold">Paid: LKR {b.paid_amount.toLocaleString()}</div>
                      <div className="text-rose-600">Bal: LKR {balance.toLocaleString()}</div>
                    </td>
                    <td className="px-6 py-4"><StatusBadge status={b.status} /></td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        {balance > 0 && (
                          <button
                            onClick={() => {
                              setPayTarget(b);
                              setPayForm({ amount: String(balance), payment_method: 'Cash', reference_note: '' });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 text-teal-700 hover:bg-teal-100 text-xs font-semibold cursor-pointer"
                          >
                            <CreditCard className="w-3.5 h-3.5" /> Receive Payment
                          </button>
                        )}
                        <button
                          onClick={() => setReceiptTarget(b)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-semibold cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" /> Print Receipt
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment History */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">Recent Payment Receipts (Payments)</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 font-semibold">
              <tr>
                <th className="px-6 py-3">Receipt #</th>
                <th className="px-6 py-3">Invoice</th>
                <th className="px-6 py-3">Patient</th>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3">Method</th>
                <th className="px-6 py-3">Amount</th>
                <th className="px-6 py-3">Received By</th>
                <th className="px-6 py-3 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((py) => (
                <tr key={py.payment_id}>
                  <td className="px-6 py-3.5 font-semibold text-teal-700">{py.receipt_number}</td>
                  <td className="px-6 py-3.5 text-slate-700">{py.invoice_number}</td>
                  <td className="px-6 py-3.5 font-medium text-slate-900">{py.patient_name}</td>
                  <td className="px-6 py-3.5 text-slate-600">{py.payment_date}</td>
                  <td className="px-6 py-3.5"><StatusBadge status={py.payment_method} /></td>
                  <td className="px-6 py-3.5 font-bold text-emerald-700">LKR {py.amount.toLocaleString()}</td>
                  <td className="px-6 py-3.5 text-xs text-slate-500">{py.received_by}</td>
                  <td className="px-6 py-3.5 text-right">
                    <button
                      onClick={() =>
                        setReceiptTarget({
                          invoice_number: py.invoice_number,
                          receipt_number: py.receipt_number,
                          bill_date: py.payment_date,
                          patient_name: py.patient_name,
                          patient_code: py.patient_code,
                          consultation_charges: py.consultation_charges || 0,
                          laboratory_charges: py.laboratory_charges || 0,
                          pharmacy_charges: py.pharmacy_charges || 0,
                          admission_charges: py.admission_charges || 0,
                          total_amount: py.total_amount || py.amount,
                          paid_amount: py.paid_amount || py.amount,
                          payment_amount: py.amount,
                          payment_method: py.payment_method,
                          received_by: py.received_by
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-semibold cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> Print Receipt
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Generate Bill Modal */}
      <Modal open={billModal} onClose={() => setBillModal(false)} title="Generate Patient Invoice">
        <ErrorBanner message={error} onClose={() => setError('')} />
        <form onSubmit={handleGenerateBill} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2 flex flex-col sm:flex-row gap-2 sm:items-end">
            <div className="flex-1">
              <SelectField label="Patient" required value={billForm.patient_id} onChange={(e) => setBillForm({ ...billForm, patient_id: e.target.value })}>
                {patients.map((p) => (
                  <option key={p.patient_id} value={p.patient_id}>{p.patient_code} — {p.full_name}</option>
                ))}
              </SelectField>
            </div>
            <button
              type="button"
              onClick={handleAutoFillCharges}
              className="px-3.5 py-2.5 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-semibold cursor-pointer shrink-0"
            >
              Auto-Fill Patient Charges
            </button>
          </div>
          <InputField label="Consultation Charges (LKR)" type="number" placeholder="e.g., 2500" value={billForm.consultation_charges} onChange={(e) => setBillForm({ ...billForm, consultation_charges: e.target.value })} />
          <InputField label="Laboratory Charges (LKR)" type="number" placeholder="e.g., 1800" value={billForm.laboratory_charges} onChange={(e) => setBillForm({ ...billForm, laboratory_charges: e.target.value })} />
          <InputField label="Pharmacy Charges (LKR)" type="number" placeholder="e.g., 850" value={billForm.pharmacy_charges} onChange={(e) => setBillForm({ ...billForm, pharmacy_charges: e.target.value })} />
          <InputField label="Admission Charges (LKR)" type="number" placeholder="e.g., 5500" value={billForm.admission_charges} onChange={(e) => setBillForm({ ...billForm, admission_charges: e.target.value })} />
          <div className="sm:col-span-2">
            <InputField label="Notes" placeholder="e.g., OPD Consultation + Lab + Medicines" value={billForm.notes} onChange={(e) => setBillForm({ ...billForm, notes: e.target.value })} />
          </div>
          <div className="sm:col-span-2 flex justify-between items-center pt-2 border-t border-slate-100">
            <span className="text-sm font-bold text-slate-900">
              Total: LKR {(Number(billForm.consultation_charges || 0) + Number(billForm.laboratory_charges || 0) + Number(billForm.pharmacy_charges || 0) + Number(billForm.admission_charges || 0)).toLocaleString()}
            </span>
            <div className="flex gap-2">
              <button type="button" onClick={() => setBillModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm cursor-pointer">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">Generate Invoice</button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Receive Payment Modal */}
      <Modal open={!!payTarget} onClose={() => setPayTarget(null)} title={`Receive Payment — ${payTarget?.invoice_number}`} maxWidth="max-w-md">
        {payTarget && (
          <form onSubmit={handleReceivePayment} className="space-y-4">
            <InputField label="Amount (LKR)" type="number" required value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} />
            <SelectField label="Payment Method" value={payForm.payment_method} onChange={(e) => setPayForm({ ...payForm, payment_method: e.target.value })}>
              <option>Cash</option>
              <option>Card</option>
              <option>Bank Transfer</option>
              <option>Insurance</option>
            </SelectField>
            <InputField label="Reference Note" placeholder="Card last 4 digits or transfer ref" value={payForm.reference_note} onChange={(e) => setPayForm({ ...payForm, reference_note: e.target.value })} />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPayTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm cursor-pointer">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer">Confirm Payment</button>
            </div>
          </form>
        )}
      </Modal>

      {/* Printable Receipt Modal */}
      <Modal open={!!receiptTarget} onClose={() => setReceiptTarget(null)} title="Official Hospital Receipt" maxWidth="max-w-lg">
        {receiptTarget && (
          <div className="space-y-4 text-sm">
            <div className="text-center border-b border-slate-200 pb-4">
              <h3 className="text-lg font-extrabold text-teal-800">CarePulse Hospital Management System</h3>
              <p className="text-xs text-slate-500">Official Billing & Payment Statement</p>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div><span className="text-slate-500">Invoice:</span> <strong>{receiptTarget.invoice_number}</strong></div>
              <div><span className="text-slate-500">Date:</span> <strong>{receiptTarget.bill_date}</strong></div>
              {receiptTarget.receipt_number && (
                <>
                  <div><span className="text-slate-500">Receipt #:</span> <strong>{receiptTarget.receipt_number}</strong></div>
                  <div><span className="text-slate-500">Method:</span> <strong>{receiptTarget.payment_method}</strong></div>
                </>
              )}
              <div><span className="text-slate-500">Patient:</span> <strong>{receiptTarget.patient_name}</strong></div>
              <div><span className="text-slate-500">Patient Code:</span> <strong>{receiptTarget.patient_code}</strong></div>
            </div>
            <div className="border-t border-b border-slate-200 py-3 space-y-1.5 text-xs">
              <div className="flex justify-between"><span>Consultation Charges</span><span>LKR {receiptTarget.consultation_charges.toLocaleString()}</span></div>
              <div className="flex justify-between"><span>Laboratory Charges</span><span>LKR {receiptTarget.laboratory_charges.toLocaleString()}</span></div>
              <div className="flex justify-between"><span>Pharmacy Charges</span><span>LKR {receiptTarget.pharmacy_charges.toLocaleString()}</span></div>
              <div className="flex justify-between"><span>Admission Charges</span><span>LKR {receiptTarget.admission_charges.toLocaleString()}</span></div>
            </div>
            <div className="space-y-1 text-sm font-bold">
              <div className="flex justify-between"><span>Total Amount</span><span>LKR {receiptTarget.total_amount.toLocaleString()}</span></div>
              <div className="flex justify-between text-emerald-700"><span>Paid Amount</span><span>LKR {receiptTarget.paid_amount.toLocaleString()}</span></div>
              <div className="flex justify-between text-rose-600"><span>Balance Due</span><span>LKR {(receiptTarget.total_amount - receiptTarget.paid_amount).toLocaleString()}</span></div>
            </div>
            <div className="flex justify-end gap-2 pt-3 no-print">
              <button onClick={() => window.print()} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold cursor-pointer">
                <Printer className="w-4 h-4" /> Print Receipt
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
