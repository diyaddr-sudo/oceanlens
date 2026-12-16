import React from 'react';
import { 
  LayoutDashboard, 
  Map, 
  Activity, 
  Database, 
  LineChart, 
  Bell, 
  FileText, 
  Settings, 
  Menu,
  ChevronRight,
  Cpu,
  X
} from 'lucide-react';
import OceanLensLogo from './OceanLensLogo';

export default function Sidebar({ 
  activeView, 
  onViewChange, 
  isCollapsed, 
  onToggleCollapse,
  isMobileOpen = false,
  onCloseMobile = () => {}
}) {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, targetView: 'map' },
    { id: 'live-map', label: 'Live Map', icon: Map, targetView: 'map' },
    { id: 'deep-predictor', label: 'Deep Predictor', icon: Cpu, targetView: 'predictor', badge: 'AI' },
    { id: 'temperature-profile', label: 'Temperature Profile', icon: Activity, targetView: 'profile' },
    { id: 'data-sources', label: 'Data & Sources', icon: Database, targetView: 'map' },
    { id: 'analysis', label: 'Analysis', icon: LineChart, targetView: 'analysis' },
    { id: 'alerts', label: 'Alerts', icon: Bell, targetView: 'analysis' },
    { id: 'reports', label: 'Reports', icon: FileText, targetView: 'profile' },
    { id: 'settings', label: 'Settings', icon: Settings, targetView: 'map' },
  ];

  // Helper to determine which item is highlighted based on activeView
  const getIsActive = (item) => {
    if (activeView === 'map' && (item.id === 'dashboard' || item.id === 'live-map')) return true;
    if (activeView === 'predictor' && item.id === 'deep-predictor') return true;
    if (activeView === 'profile' && (item.id === 'temperature-profile' || item.id === 'reports')) return true;
    if (activeView === 'analysis' && (item.id === 'analysis' || item.id === 'alerts')) return true;
    return false;
  };

  const handleItemClick = (targetView) => {
    onViewChange(targetView);
    if (isMobileOpen) {
      onCloseMobile();
    }
  };

  const navContent = (
    <div className="flex-1 flex flex-col h-full bg-[#0b1329] text-slate-300 select-none">
      {/* Top Header / Logo + Toggle */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-slate-800/60">
        <div 
          onClick={() => handleItemClick('map')}
          className="cursor-pointer transition-opacity hover:opacity-90 flex items-center gap-2"
        >
          {isCollapsed ? (
            <div className="w-10 h-10 rounded-full bg-sky-600 flex items-center justify-center text-white font-bold shadow-md">
              OL
            </div>
          ) : (
            <OceanLensLogo variant="dark" size="sm" />
          )}
        </div>

        {/* Desktop Collapse Toggle */}
        <button 
          onClick={onToggleCollapse}
          className="hidden md:flex p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800/80 transition-colors cursor-pointer"
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Mobile Close Button */}
        <button 
          onClick={onCloseMobile}
          className="md:hidden p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800/80 transition-colors cursor-pointer"
          title="Close drawer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation list */}
      <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = getIsActive(item);

          return (
            <button
              key={item.id}
              onClick={() => handleItemClick(item.targetView)}
              className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group relative cursor-pointer ${
                isActive
                  ? 'bg-sky-600 text-white shadow-lg shadow-sky-600/30 font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Icon 
                className={`w-5 h-5 shrink-0 transition-transform group-hover:scale-105 ${
                  isActive ? 'text-white' : 'text-slate-400 group-hover:text-sky-400'
                }`} 
              />
              
              {(!isCollapsed || isMobileOpen) && (
                <span className="truncate tracking-wide">{item.label}</span>
              )}

              {item.badge && (!isCollapsed || isMobileOpen) && (
                <span className="ml-auto text-[9px] font-black px-1.5 py-0.2 rounded-full bg-purple-500/30 text-purple-300 border border-purple-400/40">
                  {item.badge}
                </span>
              )}

              {isActive && (!isCollapsed || isMobileOpen) && !item.badge && (
                <span className="ml-auto w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom status badge / version */}
      <div className="p-3 border-t border-slate-800/60">
        {(!isCollapsed || isMobileOpen) ? (
          <div className="bg-slate-900/80 rounded-xl p-3 border border-slate-800/80 text-xs">
            <div className="flex items-center gap-2 mb-1">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-slate-200 font-semibold">Live Telemetry</span>
            </div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Argo Floats & Satellite Feed Connected
            </p>
          </div>
        ) : (
          <div className="flex justify-center py-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/20" title="Connected" />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* 1. Desktop Persistent Sidebar (Hidden on mobile screens < md) */}
      <aside 
        className={`hidden md:flex relative flex-col bg-[#0b1329] border-r border-slate-800/80 transition-all duration-300 select-none z-30 shrink-0 ${
          isCollapsed ? 'w-20' : 'w-64'
        }`}
        style={{ minHeight: '100vh' }}
      >
        {navContent}
      </aside>

      {/* 2. Mobile Slide-Over Drawer with Backdrop (Visible only on mobile when opened) */}
      {isMobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex animate-in fade-in duration-200">
          {/* Backdrop overlay */}
          <div 
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs transition-opacity" 
          />
          {/* Drawer content */}
          <div className="relative w-72 max-w-[80vw] h-full shadow-2xl z-10 animate-in slide-in-from-left duration-250">
            {navContent}
          </div>
        </div>
      )}
    </>
  );
}
