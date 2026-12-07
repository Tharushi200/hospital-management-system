import React, { useEffect, useState } from 'react';
import { BarChart3, Printer, Users, Calendar, Wallet, Pill, FlaskConical, UserCog } from 'lucide-react';
import { apiFetch } from '../api';
import { PageHeader } from '../components/UI';
import { SimpleBarChart, SimpleDonutChart } from '../components/Charts';

function ReportCard({ title, icon: Icon, children }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
      <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-slate-100">
        <div className="p-2 rounded-xl bg-teal-50 text-teal-600">
          <Icon className="w-4 h-4" />
        </div>
        <h3 className="font-bold text-slate-900 text-sm">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function BreakdownList({ items, suffix = '' }) {
  return (
    <div className="space-y-2 text-xs">
      {items.map((item) => (
        <div key={item.label} className="flex items-center justify-between py-1.5 px-3 rounded-lg bg-slate-50">
          <span className="font-medium text-slate-700">{item.label}</span>
          <strong className="text-slate-900">{item.count !== undefined ? item.count : `LKR ${Number(item.total).toLocaleString()}`}{suffix}</strong>
        </div>
      ))}
    </div>
  );
}

export default function ReportsPage({ user }) {
  const [reports, setReports] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch('/api/reports').then(setReports).catch((err) => setError(err.message));
  }, []);

  if (error) return <div className="p-8 text-sm text-rose-600">{error}</div>;
  if (!reports) return <div className="p-8 text-sm text-slate-500">Generating analytics reports...</div>;

  const { patientReport, appointmentReport, revenueReport, pharmacyReport, labReport, staffReport } = reports;

  return (
    <div>
      <PageHeader
        title="Reports & Analytics"
        subtitle={`Role-authorized analytics (${user?.role_name || 'HMS'}) — Section 3.10 Reports.`}
        action={
          <button
            onClick={() => window.print()}
            className="no-print inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer"
          >
            <Printer className="w-4 h-4" /> Print Full Report
          </button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {patientReport && (
          <ReportCard title={`Patient Reports (Total: ${patientReport.total})`} icon={Users}>
            <SimpleDonutChart
              centerLabel="Patients"
              items={patientReport.byType.map((i, idx) => ({
                label: i.label,
                value: i.count,
                color: idx === 0 ? '#0D9488' : '#6366F1'
              }))}
            />
            <p className="text-xs font-semibold text-slate-500 mt-4 mb-2">By Gender</p>
            <BreakdownList items={patientReport.byGender} />
          </ReportCard>
        )}

        {appointmentReport && (
          <ReportCard title={`Appointment Reports (Total: ${appointmentReport.total})`} icon={Calendar}>
            <p className="text-xs font-semibold text-slate-500 mb-2">By Department</p>
            <SimpleBarChart
              items={appointmentReport.byDepartment.map((i) => ({ label: i.label, value: i.count }))}
            />
            <p className="text-xs font-semibold text-slate-500 mt-4 mb-2">By Status</p>
            <BreakdownList items={appointmentReport.byStatus} />
          </ReportCard>
        )}

        {revenueReport && (
          <ReportCard title="Revenue Reports" icon={Wallet}>
            <SimpleBarChart
              formatValue={(v) => `LKR ${Number(v).toLocaleString()}`}
              items={[
                { label: 'Consultation', value: revenueReport.summary.consultation, color: '#0D9488' },
                { label: 'Laboratory', value: revenueReport.summary.laboratory, color: '#0284C7' },
                { label: 'Pharmacy', value: revenueReport.summary.pharmacy, color: '#6366F1' },
                { label: 'Admission', value: revenueReport.summary.admission, color: '#F59E0B' }
              ]}
            />
            <p className="text-xs font-semibold text-slate-500 mt-4 mb-2">By Payment Method</p>
            <BreakdownList items={revenueReport.byMethod} />
          </ReportCard>
        )}

        {pharmacyReport && (
          <ReportCard title={`Pharmacy Reports (${pharmacyReport.totalItems} Medicines)`} icon={Pill}>
            <div className="p-3 rounded-xl bg-teal-50 text-xs mb-3 flex justify-between font-semibold text-teal-900">
              <span>Inventory Stock Value</span>
              <span>LKR {Math.round(pharmacyReport.totalValue).toLocaleString()}</span>
            </div>
            <SimpleBarChart
              items={pharmacyReport.byStatus.map((i) => ({ label: i.label, value: i.count }))}
            />
          </ReportCard>
        )}

        {labReport && (
          <ReportCard title={`Laboratory Reports (${labReport.totalTests} Tests)`} icon={FlaskConical}>
            <SimpleDonutChart
              centerLabel="Tests"
              items={labReport.byStatus.map((i) => ({ label: i.label, value: i.count }))}
            />
          </ReportCard>
        )}

        {staffReport && (
          <ReportCard title={`Staff Reports (${staffReport.totalEmployees} Employees)`} icon={UserCog}>
            <SimpleBarChart
              items={staffReport.byDepartment.map((i) => ({ label: i.label, value: i.count }))}
            />
          </ReportCard>
        )}
      </div>
    </div>
  );
}
