import React, { useState, useEffect } from 'react';
import Sidebar from './components/common/Sidebar';
import TopHeader from './components/common/TopHeader';
import MobileBottomNav from './components/common/MobileBottomNav';
import LandingPageView from './components/views/LandingPageView';
import GlobalOceanMapView from './components/views/GlobalOceanMapView';
import VerticalProfileView from './components/views/VerticalProfileView';
import OceanAnalysisView from './components/views/OceanAnalysisView';
import DeepOceanPredictorView from './components/views/DeepOceanPredictorView';
import { fetchOceanEvidence, fetchArgoFloats, searchOcean } from './services/api';
import { CheckCircle2, AlertTriangle, Loader2, X, Compass, Activity } from 'lucide-react';

export default function App() {
  const [currentView, setCurrentView] = useState(() => {
    return sessionStorage.getItem('ocean_current_view') || 'landing';
  });
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  
  // Single Source of Truth (Section 22)
  const [selectedLocation, setSelectedLocation] = useState({
    lat: 14.2,
    lon: 88.6,
    latNum: 14.2,
    lonNum: 88.6,
    latFormatted: '14.20° N',
    lonFormatted: '88.60° E',
    region: 'Bay of Bengal',
  });
  
  const [evidence, setEvidence] = useState(null);
  const [argoFloats, setArgoFloats] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState('');
  const [errorState, setErrorState] = useState(null);
  const [searchToast, setSearchToast] = useState(null);
  const [debugModalOpen, setDebugModalOpen] = useState(false);

  const handleViewChange = (view) => {
    setCurrentView(view);
    sessionStorage.setItem('ocean_current_view', view);
  };

  /**
   * Central data loader: Fetches real satellite, in-situ float, and PINN model data
   * for the exact specified coordinates without any synthetic/mock fallback.
   */
  const loadLocationData = async (lat, lon, regionHint = null) => {
    setLoading(true);
    setErrorState(null);

    // Progressive loading states (Section 17)
    setLoadingStep('Connecting to OceanLens Data Pipeline (Copernicus + Argo GDAC + PINN)...');

    try {
      // 1. Fetch real Evidence Object from backend
      const [evidenceRes, floatsRes] = await Promise.all([
        fetchOceanEvidence(lat, lon),
        fetchArgoFloats(lat, lon, 450.0).catch(() => ({ count: 0, floats: [] }))
      ]);

      if (evidenceRes) {
        setEvidence(evidenceRes);

        const basin = evidenceRes.location?.ocean_basin || regionHint || 'Active Target';
        const latFormatted = evidenceRes.location?.lat_formatted || `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? 'N' : 'S'}`;
        const lonFormatted = evidenceRes.location?.lon_formatted || `${Math.abs(lon).toFixed(2)}° ${lon >= 0 ? 'E' : 'W'}`;

        setSelectedLocation({
          lat: lat,
          lon: lon,
          latNum: lat,
          lonNum: lon,
          latFormatted: latFormatted,
          lonFormatted: lonFormatted,
          region: basin,
          ocean_basin: basin,
        });

        // 2. Set dynamic real Argo floats
        const realFloats = floatsRes?.floats || [];
        setArgoFloats(realFloats);

        // Feedback toast
        const sstVal = evidenceRes.surface_observations?.sst_c;
        const sstStatus = evidenceRes.surface_observations?.sst_status;
        const floatId = evidenceRes.argo_validation?.profile_id;
        
        setSearchToast({
          title: `${basin} Connected`,
          message: `SST: ${sstVal}°C (${sstStatus}) | In-situ Argo #${floatId || 'Matched'} | Coords: ${latFormatted}, ${lonFormatted}`,
          type: 'success',
        });
        setTimeout(() => setSearchToast(null), 5000);
      }
    } catch (err) {
      console.error("Data pipeline fetch failed:", err);
      // Honest Error State (Section 18: Never silently fall back to mock values!)
      setErrorState(`Unable to retrieve satellite ocean data for (${lat}, ${lon}). The system will not display simulated scientific data.`);
    } finally {
      setLoading(false);
      setLoadingStep('');
    }
  };

  // Initial load on application mount: 14.2° N, 88.6° E (Bay of Bengal)
  useEffect(() => {
    loadLocationData(14.2, 88.6, 'Bay of Bengal');
  }, []);

  const handleSearchSubmit = async (term) => {
    if (!term || !term.trim()) return;
    const cleanTerm = term.trim();

    // View shortcuts
    if (cleanTerm.toLowerCase() === 'profile' || cleanTerm.toLowerCase() === 'depth') {
      handleViewChange('profile');
      return;
    } else if (cleanTerm.toLowerCase() === 'analysis' || cleanTerm.toLowerCase() === '3d' || cleanTerm.toLowerCase() === 'cyclone') {
      handleViewChange('analysis');
      return;
    } else if (cleanTerm.toLowerCase() === 'predictor' || cleanTerm.toLowerCase() === 'predict' || cleanTerm.toLowerCase() === 'deep') {
      handleViewChange('predictor');
      return;
    }

    setLoading(true);
    setLoadingStep(`Searching global registry for '${cleanTerm}'...`);

    try {
      const searchRes = await searchOcean(cleanTerm);
      if (searchRes && searchRes.matched_ocean) {
        const ocean = searchRes.matched_ocean;
        await loadLocationData(ocean.lat, ocean.lon, ocean.name);
        
        if (currentView === 'landing') {
          handleViewChange('map');
        }
      } else {
        // Attempt coordinate parsing
        const coordMatch = cleanTerm.match(/([+-]?\d+(?:\.\d+)?)\s*[,/ ]\s*([+-]?\d+(?:\.\d+)?)/);
        if (coordMatch) {
          const lat = parseFloat(coordMatch[1]);
          const lon = parseFloat(coordMatch[2]);
          await loadLocationData(lat, lon, `Point (${lat}, ${lon})`);
          if (currentView === 'landing') {
            handleViewChange('map');
          }
        } else {
          setErrorState(`Ocean or coordinate target '${cleanTerm}' not found in global registry.`);
        }
      }
    } catch (err) {
      setErrorState(`Search error: ${err.message}`);
    } finally {
      setLoading(false);
      setLoadingStep('');
    }
  };

  const handleLocationSelect = (locObj) => {
    const lat = locObj.latNum ?? locObj.lat;
    const lon = locObj.lonNum ?? locObj.lon;
    if (lat !== undefined && lon !== undefined && !isNaN(lat) && !isNaN(lon)) {
      loadLocationData(lat, lon, locObj.name || locObj.region);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans antialiased selection:bg-sky-500 selection:text-white relative">
      
      {/* Dynamic Search Toast Notification */}
      {searchToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900/95 text-white px-4 py-3 rounded-2xl shadow-2xl border border-sky-500/40 backdrop-blur-md flex items-center gap-3 animate-in slide-in-from-bottom-5 duration-200 max-w-md">
          <div className="w-8 h-8 rounded-xl bg-sky-500/20 text-sky-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="flex-1 text-xs">
            <p className="font-bold text-white flex items-center gap-1.5">
              <span>{searchToast.title}</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-400 font-normal">REAL DATA</span>
            </p>
            <p className="text-slate-300 mt-0.5 leading-snug">{searchToast.message}</p>
          </div>
          <button 
            onClick={() => setSearchToast(null)} 
            className="text-slate-400 hover:text-white p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Honest Error State Alert Banner (Section 18) */}
      {errorState && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-rose-900/95 text-white px-5 py-3 rounded-2xl shadow-2xl border border-rose-500/50 backdrop-blur-md flex items-center gap-3 max-w-lg animate-in slide-in-from-top-4">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
          <div className="flex-1 text-xs">
            <p className="font-bold text-white">Scientific Data Warning</p>
            <p className="text-rose-200 mt-0.5">{errorState}</p>
          </div>
          <button 
            onClick={() => setErrorState(null)} 
            className="text-rose-300 hover:text-white p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Progressive Loading State Banner (Section 17) */}
      {loading && currentView !== 'landing' && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-40 bg-slate-900/95 text-white px-5 py-2.5 rounded-full shadow-2xl border border-sky-500/40 backdrop-blur-md flex items-center gap-2.5 animate-in fade-in text-xs">
          <Loader2 className="w-4 h-4 text-sky-400 animate-spin" />
          <span className="font-medium text-slate-200">{loadingStep || 'Connecting to OceanLens Data Pipeline...'}</span>
        </div>
      )}

      {/* Main Application Area */}
      {currentView === 'landing' ? (
        <LandingPageView 
          onExplore={() => handleViewChange('map')} 
          onSearchOcean={handleSearchSubmit}
        />
      ) : (
        <div className="flex-1 flex overflow-hidden min-h-screen">
          {/* Responsive Sidebar: Persistent on desktop, slide-over drawer on mobile */}
          <Sidebar
            activeView={currentView}
            onViewChange={handleViewChange}
            isCollapsed={isSidebarCollapsed}
            onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            isMobileOpen={isMobileMenuOpen}
            onCloseMobile={() => setIsMobileMenuOpen(false)}
          />

          {/* Right Main Content Area */}
          <div className="flex-1 flex flex-col min-w-0 overflow-y-auto bg-slate-50 relative">
            <TopHeader
              searchValue={searchValue}
              onSearchChange={setSearchValue}
              onSearchSubmit={handleSearchSubmit}
              isSearching={loading}
              currentLocation={selectedLocation}
              evidence={evidence}
              onOpenDebug={() => setDebugModalOpen(true)}
              onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
            />

            <main className="flex-1 overflow-x-hidden pb-20 md:pb-0">
              {currentView === 'map' && (
                <GlobalOceanMapView
                  currentLocation={selectedLocation}
                  evidence={evidence}
                  argoFloats={argoFloats}
                  isLoading={loading}
                  onViewProfile={() => handleViewChange('profile')}
                  onViewPredictor={() => handleViewChange('predictor')}
                  onSelectLocation={handleLocationSelect}
                />
              )}

              {currentView === 'profile' && (
                <VerticalProfileView
                  currentLocation={selectedLocation}
                  evidence={evidence}
                  onBackToMap={() => handleViewChange('map')}
                />
              )}

              {currentView === 'analysis' && (
                <OceanAnalysisView
                  currentLocation={selectedLocation}
                  evidence={evidence}
                  onOpenReport={() => handleViewChange('profile')}
                  onSearchOcean={handleSearchSubmit}
                />
              )}

              {currentView === 'predictor' && (
                <DeepOceanPredictorView
                  currentLocation={selectedLocation}
                  evidence={evidence}
                  onBackToMap={() => handleViewChange('map')}
                />
              )}
            </main>

            {/* Mobile Native Bottom Navigation Bar */}
            <MobileBottomNav
              activeView={currentView}
              onViewChange={handleViewChange}
              onToggleMobileMenu={() => setIsMobileMenuOpen(true)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
