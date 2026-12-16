import React from 'react';
import { 
  Map, 
  Cpu, 
  Activity, 
  LineChart, 
  Menu
} from 'lucide-react';

export default function MobileBottomNav({ 
  activeView, 
  onViewChange, 
  onToggleMobileMenu 
}) {
  const navTabs = [
    { id: 'map', label: 'Map', icon: Map, targetView: 'map' },
    { id: 'predictor', label: 'Predictor', icon: Cpu, targetView: 'predictor', badge: 'AI' },
    { id: 'profile', label: 'Profile', icon: Activity, targetView: 'profile' },
    { id: 'analysis', label: 'Analysis', icon: LineChart, targetView: 'analysis' },
  ];

  return (
    <nav 
      aria-label="Mobile Navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#071126]/95 backdrop-blur-lg border-t border-slate-800 px-3 py-1.5 flex items-center justify-around shadow-2xl select-none"
    >
      {navTabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeView === tab.id;

        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onViewChange(tab.targetView)}
            className={`flex-1 flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all cursor-pointer relative ${
              isActive 
                ? 'text-sky-400 font-bold' 
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className="relative">
              <Icon className={`w-5 h-5 transition-transform ${isActive ? 'scale-110 text-sky-400' : ''}`} />
              {tab.badge && (
                <span className="absolute -top-1 -right-2 px-1 py-0.2 rounded-full bg-purple-500 text-[8px] font-black text-white leading-none">
                  {tab.badge}
                </span>
              )}
            </div>
            <span className="text-[10px] tracking-tight mt-0.5 font-medium">
              {tab.label}
            </span>
            {isActive && (
              <span className="w-1 h-1 rounded-full bg-sky-400 mt-0.5" />
            )}
          </button>
        );
      })}

      {/* Menu / Drawer Toggle Button */}
      <button
        type="button"
        onClick={onToggleMobileMenu}
        className="flex-1 flex flex-col items-center justify-center py-1 px-1 rounded-xl text-slate-400 hover:text-slate-200 transition-all cursor-pointer"
        title="More options"
      >
        <Menu className="w-5 h-5" />
        <span className="text-[10px] tracking-tight mt-0.5 font-medium">More</span>
      </button>
    </nav>
  );
}
