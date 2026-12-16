import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../../services/api';
import { 
  Cpu, 
  Thermometer, 
  Layers, 
  ArrowDown, 
  AlertTriangle, 
  Info, 
  Loader2, 
  CheckCircle2, 
  Compass, 
  Sparkles,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

const QUICK_DEPTHS = [100, 200, 500, 1000, 1500, 2000];

export default function DeepOceanPredictor({ 
  currentLocation, 
  evidence, 
  isCompact = false,
  onToggleCollapse = null 
}) {
  // Extract active location properties
  const latNum = currentLocation?.latNum ?? (typeof currentLocation?.lat === 'number' ? currentLocation.lat : 14.2);
  const lonNum = currentLocation?.lonNum ?? (typeof currentLocation?.lon === 'number' ? currentLocation.lon : 88.6);
  const surf = evidence?.surface_observations || {};
  const ostiaVal = surf.ostia_l4_analysis?.value ?? surf.sst_c;
  const nrtVal = surf.nrt_telemetry?.value;
  const currentSst = ostiaVal ?? nrtVal;

  // Form State
  const [surfaceTemp, setSurfaceTemp] = useState('30.2');
  const [targetDepth, setTargetDepth] = useState('1000');
  const [selectedBaseline, setSelectedBaseline] = useState('ostia'); // 'ostia' or 'nrt'
  
  // Prediction State
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [showMetrics, setShowMetrics] = useState(false);

  // Sync with active location's real surface temperature when evidence loads
  useEffect(() => {
    if (ostiaVal !== undefined && ostiaVal !== null && !isNaN(ostiaVal)) {
      setSurfaceTemp(String(ostiaVal));
      setSelectedBaseline('ostia');
    } else if (nrtVal !== undefined && nrtVal !== null && !isNaN(nrtVal)) {
      setSurfaceTemp(String(nrtVal));
      setSelectedBaseline('nrt');
    }
  }, [ostiaVal, nrtVal]);

  const handleDepthQuickSelect = (depth) => {
    setTargetDepth(String(depth));
    setErrorMsg(null);
  };

  const handlePredict = async (e) => {
    if (e) e.preventDefault();
    setErrorMsg(null);

    const sst = parseFloat(surfaceTemp);
    const depth = parseFloat(targetDepth);

    // Validation
    if (isNaN(sst) || sst < -2.0 || sst > 38.0) {
      setErrorMsg('Enter a valid surface temperature between -2.0°C and 38.0°C.');
      return;
    }
    if (isNaN(depth) || depth < 0 || depth > 2000) {
      setErrorMsg('Target depth must be between 0 m and 2000 m.');
      return;
    }

    setLoading(true);
    try {
      const now = new Date();
      const month = now.getUTCMonth() + 1;
      const startOfYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 0));
      const diff = now - startOfYear;
      const dayOfYear = Math.floor(diff / (1000 * 60 * 60 * 24));

      const url = `${API_BASE_URL}/ocean/deep-temperature/predict`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          surface_temperature: sst,
          target_depth: depth,
          latitude: latNum,
          longitude: lonNum,
          month: month,
          day_of_year: dayOfYear
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `Server error (${res.status})`);
      }

      const data = await res.json();
      setResult(data);
    } catch (err) {
      console.error('Deep ocean prediction error:', err);
      setErrorMsg(err.message || 'ML Prediction API unavailable. Check backend connection.');
    } finally {
      setLoading(false);
    }
  };

  const basinName = evidence?.location?.ocean_basin || currentLocation?.region || 'Target Basin';

  return (
    <div className="w-full bg-[#09152b] border border-sky-500/30 rounded-2xl p-4 sm:p-5 text-white shadow-xl shadow-sky-950/40 font-sans relative overflow-hidden transition-all duration-200 hover:border-sky-500/50">
      
      {/* Background Subtle Gradient Glow */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-sky-500/10 rounded-full blur-2xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-24 h-24 bg-blue-600/10 rounded-full blur-xl pointer-events-none" />

      {/* Header */}
      <div className="relative z-10 flex items-start justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-sky-500/20 text-sky-400 flex items-center justify-center border border-sky-500/30">
              <Cpu className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white tracking-tight leading-none flex items-center gap-1.5">
                <span>Deep Ocean Predictor</span>
                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-sky-500/20 text-sky-300 font-mono border border-sky-500/30">
                  XGBOOST
                </span>
              </h3>
              <p className="text-[11px] text-slate-400 mt-1 leading-tight">
                Estimate temperature below the surface
              </p>
            </div>
          </div>
        </div>

        {/* Location Pill */}
        <div className="text-right shrink-0">
          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800/70 border border-slate-700/60 text-[10px] font-mono text-sky-300" title="Auto-synchronized with map selection">
            <Compass className="w-2.5 h-2.5 text-sky-400" />
            <span>{latNum.toFixed(1)}°, {lonNum.toFixed(1)}°</span>
          </div>
          <span className="block text-[9px] text-slate-400 truncate max-w-[90px] mt-0.5">
            {basinName}
          </span>
        </div>
      </div>

      {/* Form Inputs */}
      <form onSubmit={handlePredict} className="relative z-10 mt-3.5 space-y-3">
        
        {/* Surface Temperature Input */}
        <div>
          <div className="flex items-center justify-between text-[11px] mb-1">
            <label htmlFor="surface-temp-input" className="font-semibold text-slate-300 flex items-center gap-1">
              <Thermometer className="w-3 h-3 text-amber-400" />
              <span>Surface Temp (°C)</span>
            </label>
            {currentSst !== undefined && currentSst !== null && (
              <span className="text-[10px] text-emerald-400 font-mono">
                SST: {currentSst}°C
              </span>
            )}
          </div>
          <div className="relative">
            <input
              id="surface-temp-input"
              type="number"
              step="any"
              min="-2.0"
              max="38.0"
              value={surfaceTemp}
              onChange={(e) => setSurfaceTemp(e.target.value)}
              placeholder="30.2"
              className="w-full px-3 py-1.5 bg-slate-900/80 border border-slate-700 rounded-xl text-xs font-mono font-bold text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-sky-400 focus:border-sky-400 transition-all"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-400 pointer-events-none">
              °C
            </span>
          </div>

          {/* Baseline source quick selection chips */}
          <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
            {ostiaVal !== undefined && (
              <button
                type="button"
                onClick={() => { setSurfaceTemp(String(ostiaVal)); setSelectedBaseline('ostia'); }}
                className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-medium flex items-center gap-1 transition-all cursor-pointer ${
                  selectedBaseline === 'ostia' && parseFloat(surfaceTemp) === parseFloat(ostiaVal)
                    ? 'bg-blue-500/30 text-blue-300 border border-blue-400/50'
                    : 'bg-slate-800/60 text-slate-400 hover:text-slate-200 border border-slate-700/40'
                }`}
                title="Use Copernicus OSTIA L4 Foundation Analysis as baseline"
              >
                <span>🔵 OSTIA L4: {ostiaVal}°C</span>
              </button>
            )}
            {nrtVal !== undefined && (
              <button
                type="button"
                onClick={() => { setSurfaceTemp(String(nrtVal)); setSelectedBaseline('nrt'); }}
                className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-medium flex items-center gap-1 transition-all cursor-pointer ${
                  selectedBaseline === 'nrt' && parseFloat(surfaceTemp) === parseFloat(nrtVal)
                    ? 'bg-emerald-500/30 text-emerald-300 border border-emerald-400/50'
                    : 'bg-slate-800/60 text-slate-400 hover:text-slate-200 border border-slate-700/40'
                }`}
                title="Use Near-Real-Time Satellite skin telemetry"
              >
                <span>🟢 NRT: {nrtVal}°C</span>
              </button>
            )}
          </div>
        </div>

        {/* Target Depth Input */}
        <div>
          <div className="flex items-center justify-between text-[11px] mb-1">
            <label htmlFor="target-depth-input" className="font-semibold text-slate-300 flex items-center gap-1">
              <ArrowDown className="w-3 h-3 text-sky-400" />
              <span>Target Depth (m)</span>
            </label>
            <span className="text-[10px] text-slate-400 font-mono">
              0 – 2000 m
            </span>
          </div>
          <div className="relative">
            <input
              id="target-depth-input"
              type="number"
              step="any"
              min="0"
              max="2000"
              value={targetDepth}
              onChange={(e) => setTargetDepth(e.target.value)}
              placeholder="1000"
              className="w-full px-3 py-1.5 bg-slate-900/80 border border-slate-700 rounded-xl text-xs font-mono font-bold text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-sky-400 focus:border-sky-400 transition-all"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-400 pointer-events-none">
              m
            </span>
          </div>

          {/* Quick Depth Buttons */}
          <div className="flex flex-wrap gap-1 mt-2">
            {QUICK_DEPTHS.map((d) => {
              const isSelected = parseFloat(targetDepth) === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => handleDepthQuickSelect(d)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-sky-500 text-white shadow-xs'
                      : 'bg-slate-800/80 text-slate-300 hover:text-white hover:bg-slate-700/80 border border-slate-700/50'
                  }`}
                >
                  {d}m
                </button>
              );
            })}
          </div>
        </div>

        {/* Error Alert Banner */}
        {errorMsg && (
          <div className="p-2 rounded-xl bg-rose-950/80 border border-rose-500/40 text-rose-200 text-[11px] flex items-start gap-1.5 animate-in fade-in">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
            <span className="leading-snug">{errorMsg}</span>
          </div>
        )}

        {/* Prediction Submit Button */}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 active:scale-[0.98] text-white font-semibold text-xs shadow-md shadow-sky-600/30 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {loading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
              <span>Predicting Subsurface Temp...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5 text-sky-200" />
              <span>Predict Temperature</span>
            </>
          )}
        </button>
      </form>

      {/* Result Section */}
      {result && (
        <div className="relative z-10 mt-4 pt-3 border-t border-slate-800/80 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
          
          {/* Main Hero Prediction Display */}
          <div className="bg-slate-900/90 rounded-xl p-3 border border-sky-500/30">
            <div className="flex items-center justify-between text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
              <span className="flex items-center gap-1 text-purple-300 font-bold">
                <Sparkles className="w-3 h-3 text-purple-400" />
                <span>AI PREDICTION</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 font-mono font-bold border border-purple-500/40 text-[9px]">
                MODEL-DERIVED
              </span>
            </div>

            <div className="flex items-baseline gap-2 mt-1.5">
              <span className="text-3xl font-extrabold font-mono text-transparent bg-clip-text bg-gradient-to-r from-white via-sky-100 to-sky-300 drop-shadow-xs">
                {result.predicted_temperature}
              </span>
              <span className="text-base font-bold text-sky-400 font-mono">
                °C
              </span>
            </div>

            {/* Depth & Model Metadata */}
            <div className="mt-2 pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between text-[11px] text-slate-300">
              <span>
                Depth: <strong className="text-white font-mono">{result.target_depth} m</strong>
              </span>
              <span>
                Model: <strong className="text-sky-300 font-mono">{result.model || 'XGBoost'}</strong>
              </span>
            </div>
          </div>

          {/* Genuine In-Situ Argo Comparison if available */}
          {result.observed ? (
            <div className="p-2.5 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wide flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                  <span>In-Situ Float Ground Truth</span>
                </span>
                <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/40">
                  OBSERVED
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] pt-1">
                <span className="text-slate-300">
                  Float #{result.observed.float_id}:
                </span>
                <span className="font-mono font-bold text-emerald-300">
                  {result.observed_temperature} °C
                </span>
              </div>
              {result.observed_delta !== undefined && (
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span>ML Model Delta:</span>
                  <span className="font-mono text-slate-300 font-semibold">
                    {result.observed_delta > 0 ? `+${result.observed_delta}` : result.observed_delta} °C
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="text-[10px] text-slate-400 italic px-1">
              No matching in-situ Argo sensor depth record within ±35m at this coordinate.
            </div>
          )}

          {/* Validation Metrics Drawer Toggle */}
          {result.evaluation_metrics && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowMetrics(!showMetrics)}
                className="w-full text-[10px] text-slate-400 hover:text-sky-300 flex items-center justify-between py-1 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-1">
                  <Info className="w-3 h-3 text-sky-400" />
                  <span>Model Depth-Bin Accuracy (Test Split)</span>
                </span>
                {showMetrics ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>

              {showMetrics && (
                <div className="mt-1 p-2 rounded-lg bg-slate-900/90 border border-slate-800 text-[10px] text-slate-300 space-y-1 font-mono">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Test MAE:</span>
                    <span className="text-white font-semibold">{result.evaluation_metrics.mae ?? '—'} °C</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Test RMSE:</span>
                    <span className="text-white font-semibold">{result.evaluation_metrics.rmse ?? '—'} °C</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Test R²:</span>
                    <span className="text-white font-semibold">{result.evaluation_metrics.r2 ?? '—'}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Scientific Disclaimer */}
          <div className="pt-1 text-[10px] text-slate-400 leading-tight flex items-start gap-1.5 border-t border-slate-800/60">
            <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0 mt-0.5" />
            <span className="italic">{result.disclaimer || "Prediction is model-derived and may differ from direct observations."}</span>
          </div>

        </div>
      )}

    </div>
  );
}
