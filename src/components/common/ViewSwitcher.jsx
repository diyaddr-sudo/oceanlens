import React from 'react';
import { LayoutGrid, Eye, Compass, Activity, LineChart } from 'lucide-react';

export default function ViewSwitcher({ currentView, onViewChange, isGridView, onToggleGridView }) {
  return (
    <div className="bg-[#070e1f] text-white px-4 py-2 flex items-center justify-between border-b border-slate-800 text-xs shadow-md z-50">
      <div className="flex items-center gap-2">
        <span className="font-semibold text-sky-400 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse"></span>
          OceanLens Multi-View Navigation
        </span>
      </div>

      <div className="flex items-center gap-1.5 bg-slate-900/90 p-1 rounded-lg border border-slate-800">
        <button
          onClick={() => onToggleGridView(true)}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition-all font-medium ${
            isGridView
              ? 'bg-sky-500 text-white shadow-sm'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
          title="Compare all 4 screens in 2x2 grid (matches reference image)"
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>2×2 Match Grid</span>
        </button>

        <div className="h-4 w-px bg-slate-800 mx-1" />

        <button
          onClick={() => { onToggleGridView(false); onViewChange('landing'); }}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition-all font-medium ${
            !isGridView && currentView === 'landing'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>1. Landing Page</span>
        </button>

        <button
          onClick={() => { onToggleGridView(false); onViewChange('map'); }}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition-all font-medium ${
            !isGridView && currentView === 'map'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          <span>2. Global Ocean View</span>
        </button>

        <button
          onClick={() => { onToggleGridView(false); onViewChange('profile'); }}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition-all font-medium ${
            !isGridView && currentView === 'profile'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>3. Vertical Profile</span>
        </button>

        <button
          onClick={() => { onToggleGridView(false); onViewChange('analysis'); }}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition-all font-medium ${
            !isGridView && currentView === 'analysis'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <LineChart className="w-3.5 h-3.5" />
          <span>4. Analysis & 3D</span>
        </button>
      </div>

      <div className="text-[11px] text-slate-400 hidden md:block">
        Prototype v2.4 • Live Data Synced
      </div>
    </div>
  );
}
