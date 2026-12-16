import React, { useState } from 'react';
import { 
  Search,
  ArrowRight, 
  Play, 
  Satellite, 
  Cpu, 
  Activity, 
  Sparkles, 
  Globe2, 
  Layers, 
  ShieldCheck, 
  Heart,
  X 
} from 'lucide-react';
import OceanLensLogo from '../common/OceanLensLogo';

export default function LandingPageView({ onExplore, onSearchOcean }) {
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [landingSearch, setLandingSearch] = useState('');

  const handleLandingSubmit = (e) => {
    e.preventDefault();
    if (landingSearch && landingSearch.trim()) {
      onSearchOcean?.(landingSearch.trim());
    } else {
      onExplore?.();
    }
  };

  return (
    <div className="relative min-h-screen w-full bg-[#051329] text-white flex flex-col justify-between overflow-hidden select-none">
      {/* Background Hero Image with Vivid Crystal Water & Shark Visibility */}
      <div 
        className="absolute inset-0 w-full h-full bg-cover bg-center z-0 scale-100 transition-transform duration-1000"
        style={{
          backgroundImage: `url('/hero-ocean.jpg')`,
        }}
      >
        {/* Softened gradient overlays so underwater shark and clear water are vividly visible */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#030c1e]/85 via-[#030c1e]/35 to-transparent z-10 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#020814]/70 via-transparent to-[#030c1e]/30 z-10 pointer-events-none" />
        
        {/* Sunbeams glow accent */}
        <div className="absolute top-0 right-1/3 w-[500px] h-[500px] bg-sky-400/15 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* Top Navigation Bar: Lowest priority tabs removed for maximum clarity */}
      <header className="relative z-20 px-8 py-5 flex items-center justify-between">
        <div className="cursor-pointer" onClick={() => onExplore?.()}>
          <OceanLensLogo variant="dark" size="md" />
        </div>

        {/* Right CTA button only */}
        <div className="flex items-center gap-4">
          <button 
            onClick={() => onExplore?.()}
            className="px-6 py-2.5 rounded-full bg-sky-500 hover:bg-sky-400 text-white text-sm font-bold shadow-xl shadow-sky-500/40 transition-all hover:scale-105 active:scale-95 flex items-center gap-2 cursor-pointer"
          >
            <span>Launch Dashboard</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Hero Main Content */}
      <main className="relative z-20 px-8 md:px-14 py-8 flex-1 flex flex-col justify-center max-w-7xl mx-auto w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          
          {/* Left Hero Text Column */}
          <div className="lg:col-span-7 space-y-6">
            {/* Logo Badge in Hero */}
            <div className="mb-2">
              <OceanLensLogo variant="dark" size="lg" showTagline={true} />
            </div>

            {/* Massive Heading */}
            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-white leading-[1.08] drop-shadow-lg">
              See Beneath <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-200 via-sky-400 to-teal-300">
                the Surface
              </span>
            </h1>

            {/* Subtitle */}
            <p className="text-base sm:text-lg text-slate-200/90 max-w-xl leading-relaxed font-normal drop-shadow-md">
              AI-powered insights from space to sea. Reconstructing subsurface ocean conditions 
              for a safer, healthier and more resilient planet.
            </p>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button 
                onClick={() => onExplore?.()}
                className="px-6 py-3 rounded-full bg-sky-500 hover:bg-sky-400 text-white font-semibold text-sm shadow-xl shadow-sky-500/40 flex items-center gap-2.5 transition-all hover:scale-105 active:scale-95 group cursor-pointer"
              >
                <span>Explore Now</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </button>

              <button 
                onClick={() => setVideoModalOpen(true)}
                className="px-6 py-3 rounded-full bg-slate-900/50 hover:bg-slate-900/80 text-slate-100 font-semibold text-sm border border-white/30 backdrop-blur-md flex items-center gap-2.5 transition-all hover:scale-105 active:scale-95 cursor-pointer"
              >
                <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center">
                  <Play className="w-2.5 h-2.5 fill-current text-white ml-0.5" />
                </div>
                <span>Watch Video</span>
              </button>
            </div>

            {/* Hero Dynamic Ocean Search Bar */}
            <div className="pt-2 max-w-xl">
              <form 
                onSubmit={handleLandingSubmit}
                className="relative flex items-center gap-2 p-1.5 bg-slate-900/75 border border-sky-400/50 rounded-2xl backdrop-blur-md shadow-2xl shadow-sky-950/60 group focus-within:border-sky-300 transition-colors"
              >
                <div className="pl-3 text-sky-400">
                  <Search className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  placeholder="Search any ocean (e.g. Pacific Ocean, Atlantic, Bay of Bengal)..."
                  value={landingSearch}
                  onChange={(e) => setLandingSearch(e.target.value)}
                  className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-slate-300 focus:outline-none px-2 font-medium"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-teal-500 hover:from-sky-400 hover:to-teal-400 text-white font-bold text-xs shadow-lg shadow-sky-500/30 flex items-center gap-1.5 transition-all active:scale-95 shrink-0 cursor-pointer"
                >
                  <span>Search Ocean</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>

              {/* Quick Ocean Pills */}
              <div className="flex flex-wrap items-center gap-2 mt-2.5 text-xs select-none">
                <span className="text-slate-300 text-[11px] font-semibold drop-shadow-xs">Quick Basins:</span>
                {['Pacific Ocean', 'Atlantic Ocean', 'Indian Ocean', 'Southern Ocean', 'Arctic Ocean', 'Bay of Bengal'].map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      setLandingSearch(name);
                      onSearchOcean?.(name);
                    }}
                    className="px-2.5 py-0.5 rounded-full bg-slate-900/60 hover:bg-sky-500/40 text-slate-200 hover:text-white border border-white/20 hover:border-sky-300/60 backdrop-blur-xs transition-colors cursor-pointer text-[11px] font-medium"
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Left completely open so underwater shark & clear sea water are 100% visible */}
          <div className="lg:col-span-5 hidden lg:flex flex-col items-end justify-end h-full">
            {/* Minimal subtle badge */}
            <div className="p-3.5 rounded-2xl bg-slate-900/40 border border-white/20 backdrop-blur-md shadow-2xl max-w-xs text-right">
              <p className="text-xs font-semibold text-sky-300 uppercase tracking-wider">Subsurface AI</p>
              <p className="text-sm font-bold text-white mt-0.5">3D Thermal Reconstruction</p>
              <p className="text-[11px] text-slate-300 mt-1">Satellite Altimetry + In-Situ Argo Floating Profiles</p>
            </div>
          </div>

        </div>
      </main>

      {/* Bottom Feature Highlights Bar & Quote */}
      <footer className="relative z-20 border-t border-white/15 bg-[#030a16]/75 backdrop-blur-md px-8 py-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-6">
          {/* 4 Feature Badges */}
          <div className="flex flex-wrap items-center gap-6 sm:gap-8 text-xs font-medium text-slate-200">
            <div className="flex items-center gap-2">
              <Globe2 className="w-4 h-4 text-sky-400" />
              <span>Global Coverage</span>
            </div>

            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-sky-400" />
              <span>0 – 1000 m Depth Estimation</span>
            </div>

            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-sky-400" />
              <span>AI-Powered Analysis</span>
            </div>

            <div className="flex items-center gap-2">
              <Heart className="w-4 h-4 text-sky-400" />
              <span>Real Impact for a Sustainable Ocean</span>
            </div>
          </div>

          {/* Right Italic Tagline */}
          <p className="text-xs italic text-slate-200 font-serif tracking-wide">
            "A deeper ocean for a brighter tomorrow."
          </p>
        </div>
      </footer>

      {/* Video Modal */}
      {videoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in">
          <div className="relative bg-slate-900 border border-slate-700 rounded-2xl max-w-2xl w-full p-6 shadow-2xl">
            <button 
              onClick={() => setVideoModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-lg font-bold text-white mb-2 flex items-center gap-2">
              <OceanLensLogo variant="dark" size="sm" />
              Subsurface Intelligence Overview
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Watch how OceanLens neural networks fuse satellite altimetry, surface temperatures, and Argo float profiles.
            </p>
            <div className="aspect-video w-full rounded-xl overflow-hidden bg-slate-950 flex items-center justify-center border border-slate-800 relative">
              <img 
                src="/hero-ocean.jpg" 
                alt="OceanLens satellite preview" 
                className="w-full h-full object-cover opacity-60"
              />
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 bg-gradient-to-t from-slate-950 via-transparent to-transparent">
                <div className="w-14 h-14 rounded-full bg-sky-500 flex items-center justify-center text-white shadow-xl animate-pulse">
                  <Play className="w-6 h-6 fill-current ml-1" />
                </div>
                <p className="mt-4 text-sm font-semibold text-white">AI Ocean Reconstructions</p>
                <p className="text-xs text-slate-300">Continuous 0-1000m Subsurface Modeling</p>
              </div>
            </div>
            <div className="mt-4 flex justify-end">
              <button 
                onClick={() => { setVideoModalOpen(false); onExplore?.(); }}
                className="px-5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-semibold"
              >
                Launch Live Dashboard
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
