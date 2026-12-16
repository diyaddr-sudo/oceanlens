import React from 'react';

export default function OceanLensLogo({ variant = 'dark', showTagline = false, size = 'md' }) {
  const isDark = variant === 'dark'; // dark background (e.g. hero, sidebar)
  
  const iconSizes = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-12 h-12',
  };

  const textSizes = {
    sm: 'text-lg',
    md: 'text-xl',
    lg: 'text-3xl',
  };

  return (
    <div className="flex items-center gap-2.5 select-none">
      {/* OceanLens Swirl / Aperture Wave Logo */}
      <div className={`relative ${iconSizes[size]} rounded-full flex items-center justify-center shadow-lg transition-transform hover:scale-105 duration-300`}>
        <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-md">
          <defs>
            <linearGradient id="oceanGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="50%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#1d4ed8" />
            </linearGradient>
            <linearGradient id="innerWave" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#bae6fd" stopOpacity="0.8" />
            </linearGradient>
          </defs>
          {/* Outer circle */}
          <circle cx="50" cy="50" r="48" fill="url(#oceanGrad)" />
          {/* Concentric lens ring */}
          <circle cx="50" cy="50" r="38" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="2.5" />
          {/* Ocean wave & lens droplet */}
          <path
            d="M 22 56 C 32 40, 48 38, 62 48 C 72 55, 78 50, 80 44 C 76 68, 52 74, 34 68 C 26 65, 23 60, 22 56 Z"
            fill="url(#innerWave)"
          />
          {/* Lens core pupil */}
          <circle cx="52" cy="42" r="8" fill="#ffffff" />
          <circle cx="54" cy="40" r="3.5" fill="#0284c7" />
        </svg>
      </div>

      <div>
        <div className="flex items-center">
          <span className={`font-bold tracking-tight ${textSizes[size]} ${isDark ? 'text-white' : 'text-slate-900'}`}>
            Ocean<span className="text-sky-400 font-extrabold">Lens</span>
          </span>
        </div>
        {showTagline && (
          <p className={`text-xs tracking-wide uppercase font-medium mt-0.5 ${isDark ? 'text-slate-300/80' : 'text-slate-500'}`}>
            Trusted Ocean Intelligence
          </p>
        )}
      </div>
    </div>
  );
}
