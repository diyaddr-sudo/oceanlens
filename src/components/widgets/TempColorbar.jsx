import React from 'react';

export default function TempColorbar({ currentTemp = 28.4 }) {
  const steps = [
    { temp: 32, label: '32°C' },
    { temp: 28, label: '28°C' },
    { temp: 24, label: '24°C' },
    { temp: 20, label: '20°C' },
    { temp: 16, label: '16°C' },
    { temp: 12, label: '12°C' },
  ];

  // Calculate position percentage from bottom (12 is 0%, 32 is 100%)
  const percentage = Math.min(Math.max(((currentTemp - 12) / (32 - 12)) * 100, 0), 100);

  return (
    <div className="flex items-center gap-3 py-1">
      {/* Vertical Gradient Bar with current indicator */}
      <div className="relative w-3.5 h-44 rounded-full overflow-hidden shadow-inner flex items-center justify-center">
        <div 
          className="w-full h-full rounded-full"
          style={{
            background: 'linear-gradient(to top, #1e40af 0%, #0284c7 20%, #10b981 40%, #eab308 60%, #ea580c 80%, #dc2626 100%)'
          }}
        />
        {/* Indicator line */}
        <div 
          className="absolute w-full h-1 bg-white border border-slate-900 shadow-md transition-all duration-300"
          style={{ bottom: `${percentage}%` }}
        />
      </div>

      {/* Temperature scale tick marks */}
      <div className="flex flex-col justify-between h-44 text-[11px] font-medium text-slate-500 py-0.5 select-none">
        {steps.map((step) => (
          <div key={step.temp} className="flex items-center gap-1.5">
            <span className="w-1.5 h-0.5 bg-slate-300"></span>
            <span>{step.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
