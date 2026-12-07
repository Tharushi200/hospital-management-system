import React, { useState } from 'react';
import { X, AlertCircle, Eye, EyeOff } from 'lucide-react';

export function ErrorBanner({ message, onClose }) {
  if (!message) return null;
  return (
    <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start justify-between gap-2">
      <div className="flex items-start gap-2">
        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
        <span>{message}</span>
      </div>
      {onClose && (
        <button type="button" onClick={onClose} className="text-rose-500 hover:text-rose-800 cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, children, maxWidth = 'max-w-2xl' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className={`w-full ${maxWidth} rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150`}>
        <div className="flex items-start justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
          <div>
            <h3 className="text-lg font-bold text-slate-900">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

const BADGE_COLORS = {
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'In Stock': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Present: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Discharged: 'bg-slate-100 text-slate-700 border-slate-200',

  Confirmed: 'bg-teal-50 text-teal-700 border-teal-200',
  Scheduled: 'bg-sky-50 text-sky-700 border-sky-200',
  Admitted: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Inpatient: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Outpatient: 'bg-teal-50 text-teal-700 border-teal-200',

  'Sample Collected': 'bg-amber-50 text-amber-700 border-amber-200',
  Requested: 'bg-amber-50 text-amber-700 border-amber-200',
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Partial: 'bg-amber-50 text-amber-700 border-amber-200',
  'On Rounds': 'bg-amber-50 text-amber-700 border-amber-200',
  'Low Stock': 'bg-orange-50 text-orange-700 border-orange-200',
  'Expiring Soon': 'bg-rose-50 text-rose-700 border-rose-200',

  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  'Out of Stock': 'bg-rose-50 text-rose-700 border-rose-200',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200'
};

export function StatusBadge({ status }) {
  const cls = BADGE_COLORS[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {status}
    </span>
  );
}

export function StatCard({ title, value, subtitle, icon: Icon, accent = 'teal', trend }) {
  const accents = {
    teal: 'bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-md shadow-teal-500/25',
    sky: 'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-md shadow-sky-500/25',
    indigo: 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/25',
    amber: 'bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-md shadow-amber-500/25',
    rose: 'bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-md shadow-rose-500/25'
  };
  const topBorders = {
    teal: 'border-t-4 border-t-teal-500',
    sky: 'border-t-4 border-t-sky-500',
    indigo: 'border-t-4 border-t-indigo-500',
    amber: 'border-t-4 border-t-amber-500',
    rose: 'border-t-4 border-t-rose-500'
  };
  return (
    <div className={`bg-white rounded-2xl border border-slate-200/80 ${topBorders[accent] || topBorders.teal} p-5 shadow-sm hover:shadow-md transition-all`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1.5 font-display">{value}</p>
          {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`p-3 rounded-xl ${accents[accent] || accents.teal}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
      {trend && (
        <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-500 flex items-center gap-1.5">
          {trend}
        </div>
      )}
    </div>
  );
}

export function PageHeader({ title, subtitle, action, bannerImage }) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-teal-700 via-teal-600 to-cyan-700 text-white shadow-lg shadow-teal-900/10 mb-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 relative z-10">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">{title}</h1>
          {subtitle && <p className="text-sm text-teal-100 mt-1">{subtitle}</p>}
        </div>
        {action && (
          <div className="flex items-center gap-2.5 shrink-0 [&_button]:bg-white [&_button]:text-teal-800 [&_button:hover]:bg-teal-50 [&_button]:border [&_button]:border-white/40 [&_button]:shadow-md">
            {action}
          </div>
        )}
      </div>
      {bannerImage && (
        <img
          src={bannerImage}
          alt=""
          className="hidden lg:block absolute right-0 top-0 h-full w-80 object-cover opacity-25 pointer-events-none"
          style={{ WebkitMaskImage: 'linear-gradient(to left, rgba(0,0,0,1), rgba(0,0,0,0))' }}
        />
      )}
    </div>
  );
}

export function InputField({ label, required, type, ...props }) {
  const [showPw, setShowPw] = useState(false);
  const isPassword = type === 'password';
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
        {label} {required && <span className="text-rose-500">*</span>}
      </label>
      <div className="relative">
        <input
          {...props}
          type={isPassword && showPw ? 'text' : type}
          required={required}
          className={`w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition ${isPassword ? 'pr-11' : ''}`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPw((s) => !s)}
            aria-label={showPw ? 'Hide password' : 'Show password'}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        )}
      </div>
    </div>
  );
}

export function SelectField({ label, required, children, ...props }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
        {label} {required && <span className="text-rose-500">*</span>}
      </label>
      <select
        {...props}
        required={required}
        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition"
      >
        {children}
      </select>
    </div>
  );
}
