import React, { useEffect, useState } from 'react';
import { Users, CalendarCheck, Wallet, FlaskConical, Pill, AlertTriangle, ArrowUpRight } from 'lucide-react';
import { apiFetch } from '../api';
import { StatCard, StatusBadge } from '../components/UI';
import { SimpleBarChart, SimpleDonutChart } from '../components/Charts';

export default function DashboardPage({ user, onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/api/dashboard')
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return <div className="p-8 text-sm text-slate-500">Loading hospital dashboard...</div>;
  }

  const { kpis, pharmacyAlerts, recentAppointments, recentLabRequests } = data;
  const perms = (user.permissions || '').split(',').map((s) => s.trim());
  const isAdmin = user.role_name === 'Administrator' || perms.includes('*');
  const has = (p) => isAdmin || perms.includes(p);

  const showPatients = isAdmin || has('patients') || has('admissions') || has('billing');
  const showAppointments = isAdmin || has('appointments');
  const showRevenue = isAdmin || has('billing');
  const showLab = !isAdmin && has('laboratory');
  const showPharmacy = !isAdmin && has('pharmacy');

  const kpiCards = [
    showPatients && (
      <StatCard
        key="patients"
        title="Total Patients"
        value={kpis.totalPatients}
        subtitle={`${kpis.inpatientCount} currently admitted`}
        icon={Users}
        accent="teal"
      />
    ),
    showAppointments && (
      <StatCard
        key="appointments"
        title="Today's Appointments"
        value={kpis.todaysAppointments}
        subtitle="Scheduled & confirmed"
        icon={CalendarCheck}
        accent="sky"
      />
    ),
    showRevenue && (
      <StatCard
        key="revenue"
        title="Revenue Summary"
        value={`LKR ${Number(kpis.totalCollected).toLocaleString()}`}
        subtitle={`Billed: LKR ${Number(kpis.totalBilled).toLocaleString()}`}
        icon={Wallet}
        accent="indigo"
      />
    ),
    showLab && (
      <StatCard
        key="lab"
        title="Laboratory Requests"
        value={kpis.pendingLabRequests}
        subtitle="Awaiting sample or results"
        icon={FlaskConical}
        accent="amber"
      />
    ),
    showPharmacy && (
      <StatCard
        key="pharmacy"
        title="Pharmacy Alerts"
        value={kpis.pharmacyAlertCount}
        subtitle={`${kpis.pendingPrescriptions || 0} pending prescriptions`}
        icon={Pill}
        accent="rose"
      />
    )
  ].filter(Boolean);

  return (
    <div className="space-y-6">
      {/* Welcome Banner with Medical Team Image */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-teal-700 via-teal-800 to-slate-900 text-white shadow-md">
        <img
          src="/images/medical-team.jpg"
          alt="Hospital Medical Team"
          className="hidden md:block absolute right-0 top-0 h-full w-80 object-cover opacity-35"
          style={{ WebkitMaskImage: 'linear-gradient(to left, rgba(0,0,0,1), rgba(0,0,0,0))' }}
        />
        <div className="relative z-10 px-6 py-4 max-w-2xl">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/15 text-teal-100 text-[11px] font-semibold backdrop-blur-xs mb-1.5">
            {user.role_name} Workspace • {user.department_name || 'Hospital Operations'}
          </span>
          <h1 className="text-xl md:text-2xl font-extrabold font-display tracking-tight">
            Welcome back, {user.full_name}
          </h1>
          <p className="text-teal-100/90 text-xs md:text-sm mt-1">
            Role-based operational overview for your authorized hospital modules.
          </p>
        </div>
      </div>

      {/* Section 7 Dashboard KPIs (RBAC filtered) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpiCards}
      </div>

      {/* Visual Analytics Row (RBAC filtered) */}
      {(isAdmin || has('patients') || has('admissions') || showRevenue) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {(isAdmin || has('patients') || has('admissions')) && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
              <div className="mb-4">
                <h2 className="text-base font-bold text-slate-900">Patient Distribution</h2>
                <p className="text-xs text-slate-500">Outpatient vs Inpatient occupancy</p>
              </div>
              <SimpleDonutChart
                centerLabel="Patients"
                items={[
                  { label: 'Outpatients', value: Math.max(kpis.totalPatients - kpis.inpatientCount, 0), color: '#0D9488' },
                  { label: 'Inpatients (Admitted)', value: kpis.inpatientCount, color: '#6366F1' }
                ]}
              />
            </div>
          )}

          {showRevenue && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
              <div className="mb-4">
                <h2 className="text-base font-bold text-slate-900">Revenue Collection Summary</h2>
                <p className="text-xs text-slate-500">Total billed vs collected vs pending balance</p>
              </div>
              <SimpleBarChart
                formatValue={(v) => `LKR ${Number(v).toLocaleString()}`}
                items={[
                  { label: 'Total Billed', value: kpis.totalBilled, color: '#0284C7' },
                  { label: 'Collected Payments', value: kpis.totalCollected, color: '#0D9488' },
                  { label: 'Pending Balance', value: Math.max(kpis.totalBilled - kpis.totalCollected, 0), color: '#F59E0B' }
                ]}
              />
            </div>
          )}
        </div>
      )}

      {(showAppointments || showPharmacy || showLab) && (
        <div className={`grid grid-cols-1 gap-6 ${showAppointments && (showPharmacy || showLab) ? 'lg:grid-cols-3' : ''}`}>
          {/* Today's & Upcoming Appointments */}
          {showAppointments && (
            <div className={`${showPharmacy || showLab ? 'lg:col-span-2 ' : ''}bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden`}>
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Recent & Upcoming Appointments</h2>
                <p className="text-xs text-slate-500">Live doctor schedule & status tracking</p>
              </div>
              {has('appointments') && (
                <button
                  onClick={() => onNavigate('appointments')}
                  className="text-xs font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1 cursor-pointer"
                >
                  View All <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 font-semibold">
                  <tr>
                    <th className="px-6 py-3">Code</th>
                    <th className="px-6 py-3">Patient</th>
                    <th className="px-6 py-3">Doctor</th>
                    <th className="px-6 py-3">Date & Time</th>
                    <th className="px-6 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentAppointments.map((a) => (
                    <tr key={a.appointment_id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-3.5 font-semibold text-slate-800">{a.appointment_code}</td>
                      <td className="px-6 py-3.5">
                        <div className="font-medium text-slate-900">{a.patient_name}</div>
                        <div className="text-xs text-slate-500">{a.patient_code}</div>
                      </td>
                      <td className="px-6 py-3.5">
                        <div className="text-slate-800">{a.doctor_name}</div>
                        <div className="text-xs text-slate-500">{a.department_name}</div>
                      </td>
                      <td className="px-6 py-3.5 text-slate-600">
                        {a.appointment_date} • {a.appointment_time}
                      </td>
                      <td className="px-6 py-3.5">
                        <StatusBadge status={a.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          )}

          {/* Pharmacy Alerts & Lab Queue */}
          {(showPharmacy || showLab) && (
            <div className={`space-y-6 ${!showAppointments && showPharmacy && showLab ? 'grid grid-cols-1 md:grid-cols-2 gap-6 space-y-0' : ''}`}>
              {showPharmacy && (
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-500" />
                      Pharmacy Alerts
                    </h2>
                    {has('pharmacy') && (
                      <button
                        onClick={() => onNavigate('pharmacy')}
                        className="text-xs font-semibold text-teal-600 hover:text-teal-700 cursor-pointer"
                      >
                        Manage
                      </button>
                    )}
                  </div>
                  {pharmacyAlerts.length === 0 ? (
                    <p className="text-xs text-slate-500">All medicines are well stocked.</p>
                  ) : (
                    <div className="space-y-3">
                      {pharmacyAlerts.map((m) => (
                        <div key={m.medicine_id} className="p-3 rounded-xl bg-rose-50/60 border border-rose-100 flex items-center justify-between">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">{m.medicine_name}</p>
                            <p className="text-xs text-slate-500">
                              Qty: {m.stock_quantity} (Min: {m.reorder_level}) • Exp: {m.expiry_date}
                            </p>
                          </div>
                          <StatusBadge status={m.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {showLab && (
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <FlaskConical className="w-4 h-4 text-amber-500" />
                      Laboratory Requests
                    </h2>
                    {has('laboratory') && (
                      <button
                        onClick={() => onNavigate('laboratory')}
                        className="text-xs font-semibold text-teal-600 hover:text-teal-700 cursor-pointer"
                      >
                        Open Lab
                      </button>
                    )}
                  </div>
                  <div className="space-y-3">
                    {recentLabRequests.map((l) => (
                      <div key={l.test_id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{l.test_name}</p>
                          <p className="text-xs text-slate-500">{l.patient_name} • {l.test_code}</p>
                        </div>
                        <StatusBadge status={l.status} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
