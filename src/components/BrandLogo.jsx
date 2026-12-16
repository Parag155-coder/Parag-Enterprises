import React from 'react';

export function BrandLogo({ compact = false, dark = false }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 via-teal-600 to-blue-700 text-white shadow-md shadow-teal-600/25">
        {/* General Store / Retail Enterprise Icon */}
        <svg viewBox="0 0 32 32" fill="none" className="h-6 w-6" aria-hidden="true">
          <path
            d="M5 10.5L7.5 5H24.5L27 10.5C27 12.433 25.433 14 23.5 14C22.1 14 20.89 13.175 20.32 11.98C19.75 13.175 18.54 14 17.14 14C15.74 14 14.53 13.175 13.96 11.98C13.39 13.175 12.18 14 10.78 14C8.847 14 5 12.433 5 10.5Z"
            fill="currentColor"
            fillOpacity="0.95"
          />
          <path
            d="M7 15.5V25.5C7 26.328 7.672 27 8.5 27H23.5C24.328 27 25 26.328 25 25.5V15.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="12.5" y="19" width="7" height="8" rx="1" fill="currentColor" fillOpacity="0.85" />
        </svg>
        <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-400" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div
            className={`text-base font-extrabold tracking-tight ${
              dark ? 'text-white' : 'text-slate-900'
            }`}
          >
            PARAG ENTERPRISES
          </div>
          <div
            className={`text-[11px] font-medium ${
              dark ? 'text-teal-200' : 'text-teal-700'
            }`}
          >
            General Store System
          </div>
        </div>
      )}
    </div>
  );
}
