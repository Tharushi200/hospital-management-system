import React from 'react';

export default function BrandLogo({ className = 'w-10 h-10', variant = 'default' }) {
  const isLight = variant === 'light';
  return (
    <div
      className={`${className} rounded-xl flex items-center justify-center shrink-0 shadow-md ${
        isLight
          ? 'bg-white text-teal-700 shadow-teal-900/15'
          : 'bg-gradient-to-br from-teal-500 via-teal-600 to-cyan-600 text-white shadow-teal-600/25'
      }`}
    >
      <svg viewBox="0 0 36 36" fill="none" className="w-[64%] h-[64%]">
        {/* Modern Medical Shield + Cross + Pulse */}
        <path
          d="M18 3L6 7.8V16.8C6 24.4 11.1 31.1 18 33C24.9 31.1 30 24.4 30 16.8V7.8L18 3Z"
          fill="currentColor"
          fillOpacity="0.16"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M18 11V24M11.5 17.5H24.5"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <circle cx="25.5" cy="10.5" r="2.2" fill={isLight ? '#06B6D4' : '#A7F3D0'} />
      </svg>
    </div>
  );
}
