import React from 'react';

const PALETTE = ['#0D9488', '#0284C7', '#6366F1', '#F59E0B', '#EC4899', '#10B981'];

export function SimpleBarChart({ items = [], formatValue = (v) => v }) {
  const max = Math.max(...items.map((i) => Number(i.value || 0)), 1);
  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const val = Number(item.value || 0);
        const pct = Math.round((val / max) * 100);
        const color = item.color || PALETTE[idx % PALETTE.length];
        return (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">{item.label}</span>
              <span className="font-bold text-slate-900">{formatValue(val)}</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.max(pct, val > 0 ? 6 : 0)}%`, backgroundColor: color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function SimpleDonutChart({ items = [], centerLabel = 'Total' }) {
  const total = items.reduce((sum, i) => sum + Number(i.value || 0), 0);
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative w-28 h-28 shrink-0">
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
          <circle cx="50" cy="50" r={radius} fill="none" stroke="#F1F5F9" strokeWidth="14" />
          {total > 0 &&
            items.map((item, idx) => {
              const val = Number(item.value || 0);
              const dash = (val / total) * circumference;
              const currentOffset = offset;
              offset += dash;
              return (
                <circle
                  key={item.label}
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke={item.color || PALETTE[idx % PALETTE.length]}
                  strokeWidth="14"
                  strokeDasharray={`${dash} ${circumference}`}
                  strokeDashoffset={-currentOffset}
                  strokeLinecap="butt"
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-lg font-extrabold text-slate-900 leading-none">{total}</span>
          <span className="text-[10px] font-medium text-slate-500 mt-0.5">{centerLabel}</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2">
        {items.map((item, idx) => {
          const val = Number(item.value || 0);
          const pct = total > 0 ? Math.round((val / total) * 100) : 0;
          const color = item.color || PALETTE[idx % PALETTE.length];
          return (
            <div key={item.label} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                <span className="text-slate-700 font-medium">{item.label}</span>
              </div>
              <span className="font-bold text-slate-900">
                {val} <span className="text-slate-400 font-normal">({pct}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
