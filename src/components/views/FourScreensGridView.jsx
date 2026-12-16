import React from 'react';
import LandingPageView from './LandingPageView';
import GlobalOceanMapView from './GlobalOceanMapView';
import VerticalProfileView from './VerticalProfileView';
import OceanAnalysisView from './OceanAnalysisView';
import Sidebar from '../common/Sidebar';
import TopHeader from '../common/TopHeader';
import { Maximize2 } from 'lucide-react';

export default function FourScreensGridView({ onSelectView }) {
  return (
    <div className="w-full min-h-screen bg-slate-900 p-3 sm:p-5 select-none">
      {/* Header title for the 2x2 comparison board */}
      <div className="flex items-center justify-between text-white pb-3 px-2">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-400 animate-ping" />
          <h2 className="text-sm font-bold tracking-wide uppercase text-slate-200">
            OceanLens 4-Screen Composite View (100% Match)
          </h2>
        </div>
        <p className="text-xs text-slate-400">
          Click any screen or use the top navigation bar to zoom in
        </p>
      </div>

      {/* 2x2 Grid Container matching user's image layout */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        
        {/* Panel 1: Top-Left - Landing Page */}
        <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-[#051329] shadow-2xl group min-h-[580px] flex flex-col">
          <div className="absolute top-3 right-3 z-30 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={() => onSelectView('landing')}
              className="p-2 bg-slate-900/80 hover:bg-sky-600 text-white rounded-xl backdrop-blur-md shadow-lg flex items-center gap-1.5 text-xs font-semibold"
            >
              <Maximize2 className="w-4 h-4" />
              <span>Full Screen</span>
            </button>
          </div>
          <LandingPageView onExplore={() => onSelectView('map')} />
        </div>

        {/* Panel 2: Top-Right - Global Ocean View */}
        <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-slate-50 shadow-2xl group min-h-[580px] flex">
          <div className="absolute top-3 right-3 z-30 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={() => onSelectView('map')}
              className="p-2 bg-slate-900/80 hover:bg-sky-600 text-white rounded-xl backdrop-blur-md shadow-lg flex items-center gap-1.5 text-xs font-semibold"
            >
              <Maximize2 className="w-4 h-4" />
              <span>Full Screen</span>
            </button>
          </div>
          <div className="flex w-full overflow-hidden">
            <Sidebar 
              activeView="map" 
              onViewChange={(v) => onSelectView(v)} 
              isCollapsed={false} 
              onToggleCollapse={() => {}} 
            />
            <div className="flex-1 flex flex-col overflow-y-auto bg-slate-50">
              <TopHeader />
              <div className="flex-1 overflow-x-hidden">
                <GlobalOceanMapView 
                  onViewProfile={() => onSelectView('profile')} 
                />
              </div>
            </div>
          </div>
        </div>

        {/* Panel 3: Bottom-Left - Vertical Temperature Profile */}
        <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-slate-50 shadow-2xl group min-h-[580px] flex">
          <div className="absolute top-3 right-3 z-30 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={() => onSelectView('profile')}
              className="p-2 bg-slate-900/80 hover:bg-sky-600 text-white rounded-xl backdrop-blur-md shadow-lg flex items-center gap-1.5 text-xs font-semibold"
            >
              <Maximize2 className="w-4 h-4" />
              <span>Full Screen</span>
            </button>
          </div>
          <div className="flex w-full overflow-hidden">
            <Sidebar 
              activeView="profile" 
              onViewChange={(v) => onSelectView(v)} 
              isCollapsed={false} 
              onToggleCollapse={() => {}} 
            />
            <div className="flex-1 flex flex-col overflow-y-auto bg-slate-50">
              <TopHeader />
              <div className="flex-1 overflow-x-hidden">
                <VerticalProfileView 
                  onBackToMap={() => onSelectView('map')} 
                />
              </div>
            </div>
          </div>
        </div>

        {/* Panel 4: Bottom-Right - Ocean Analysis & Forecast */}
        <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-slate-50 shadow-2xl group min-h-[580px] flex">
          <div className="absolute top-3 right-3 z-30 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={() => onSelectView('analysis')}
              className="p-2 bg-slate-900/80 hover:bg-sky-600 text-white rounded-xl backdrop-blur-md shadow-lg flex items-center gap-1.5 text-xs font-semibold"
            >
              <Maximize2 className="w-4 h-4" />
              <span>Full Screen</span>
            </button>
          </div>
          <div className="flex w-full overflow-hidden">
            <Sidebar 
              activeView="analysis" 
              onViewChange={(v) => onSelectView(v)} 
              isCollapsed={false} 
              onToggleCollapse={() => {}} 
            />
            <div className="flex-1 flex flex-col overflow-y-auto bg-slate-50">
              <TopHeader />
              <div className="flex-1 overflow-x-hidden">
                <OceanAnalysisView 
                  onOpenReport={() => onSelectView('profile')} 
                />
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
