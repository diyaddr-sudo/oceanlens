import React, { useState } from 'react';
import { API_BASE_URL } from '../../services/api';
import { 
  ArrowLeft, 
  Calendar, 
  Download, 
  CheckCircle, 
  Sparkles, 
  ShieldCheck, 
  AlertTriangle, 
  Info,
  Layers,
  Database,
  CheckCircle2,
  Clock
} from 'lucide-react';
import TemperatureDepthChart from '../widgets/TemperatureDepthChart';

export default function VerticalProfileView({ 
  onBackToMap, 
  currentLocation, 
  evidence 
}) {
  const [downloaded, setDownloaded] = useState(false);
  const [hfExplanation, setHfExplanation] = useState(null);
  const [loadingHf, setLoadingHf] = useState(false);

  const loc = evidence?.location || currentLocation || {};
  const surf = evidence?.surface_observations || {};
  const argo = evidence?.argo_validation || {};
  const copernicus = evidence?.copernicus_reference || {};
  const predictions = evidence?.ai_predictions || [];
  const status = evidence?.evidence_status || 'PARTIALLY VERIFIED';

  // Extract key depths for KPI cards
  const p0 = predictions.find((p) => p.depth_m === 0)?.temperature_c ?? surf.sst_c;
  const p500 = predictions.find((p) => p.depth_m === 500)?.temperature_c;
  const p1000 = predictions.find((p) => p.depth_m === 1000)?.temperature_c;

  const handleFetchHfExplanation = async () => {
    setLoadingHf(true);
    try {
      const res = await fetch(`${API_BASE_URL}/llm/explain-profile`);
      if (res.ok) {
        const data = await res.json();
        setHfExplanation(data.explanation);
      } else {
        setHfExplanation("Could not load Hugging Face explanation. Ensure backend is running.");
      }
    } catch (err) {
      setHfExplanation("Network error: " + err.message);
    } finally {
      setLoadingHf(false);
    }
  };

  const handleDownload = () => {
    // Generate CSV file download with genuine provenance tagging
    const argoMap = {};
    argo.depth_profile?.forEach((a) => {
      argoMap[a.depth] = a.temperature;
    });

    const csvRows = [
      ['Depth (m)', 'Temperature (°C)', 'Provenance Category', 'Source', 'Argo Ground Truth (°C)'],
      ...predictions.map((row) => [
        row.depth_m,
        row.temperature_c,
        row.provenance || row.category,
        row.source,
        argoMap[row.depth_m] !== undefined ? argoMap[row.depth_m] : 'N/A'
      ])
    ];
    const csvContent = 'data:text/csv;charset=utf-8,' + csvRows.map((e) => e.join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    const basinStr = loc.ocean_basin ? loc.ocean_basin.replace(/\s+/g, '_') : 'Ocean';
    link.setAttribute('download', `OceanLens_Vertical_Profile_${basinStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 3000);
  };

  // Format observation date
  const obsDateFormatted = evidence?.observation_date ? (
    evidence.observation_date.substring(0, 19).replace('T', ' ') + ' UTC'
  ) : 'Live Ocean Observation';

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto w-full font-sans">
      {/* Back to Map Breadcrumb */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBackToMap}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-600 hover:text-sky-600 transition-colors group cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
          <span>Back to Map View</span>
        </button>

        {/* Real Validation Status Badge (Requirement 13) */}
        <div className="flex items-center gap-2">
          <span className={`text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1.5 shadow-2xs border ${
            status === 'VERIFIED'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
              : status === 'PARTIALLY VERIFIED'
              ? 'bg-amber-50 text-amber-800 border-amber-300'
              : 'bg-rose-50 text-rose-800 border-rose-300'
          }`}>
            {status === 'VERIFIED' ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            )}
            <span>Evidence Status: {status}</span>
          </span>
        </div>
      </div>

      {/* Header Row: Title on Left, Location & Date on Right */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <span>Vertical Temperature Profile</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-300 font-semibold font-mono">
              EVIDENCE OBJECT
            </span>
          </h1>
          <p className="text-sm text-slate-500 font-normal mt-1">
            Subsurface thermal reconstruction for the active location, validated against in-situ Argo profiling floats.
          </p>
        </div>

        {/* Location & Date Filter Badges */}
        <div className="flex items-center gap-3">
          <div className="bg-white px-4 py-2 rounded-xl border border-slate-200/90 shadow-2xs">
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Selected Target</span>
            <span className="text-xs sm:text-sm font-semibold text-slate-800 font-mono">
              {loc.lat_formatted || (loc.latitude ? `${loc.latitude}°N` : '14.20°N')}, {loc.lon_formatted || (loc.longitude ? `${loc.longitude}°E` : '88.60°E')}
            </span>
            <span className="text-xs text-slate-500 font-normal ml-1">({loc.ocean_basin || 'Target Basin'})</span>
          </div>

          <div className="bg-white px-4 py-2 rounded-xl border border-slate-200/90 shadow-2xs flex items-center gap-2.5">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Observation Timestamp</span>
              <span className="text-xs sm:text-sm font-semibold text-slate-800 font-mono">
                {obsDateFormatted}
              </span>
            </div>
            <Calendar className="w-4 h-4 text-slate-400 ml-1" />
          </div>
        </div>
      </div>

      {/* Validation Warning Alert Banner (Requirement 14) */}
      {argo.warning && (
        <div className="p-4 rounded-2xl bg-amber-50/90 border border-amber-300/80 text-amber-950 text-xs flex items-start gap-3 shadow-xs animate-in fade-in">
          <div className="w-7 h-7 rounded-xl bg-amber-200/60 text-amber-900 flex items-center justify-center shrink-0 mt-0.5">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="space-y-1">
            <p className="font-bold text-amber-900 text-xs sm:text-sm flex items-center gap-2">
              <span>Scientific Validation Advisory</span>
              <span className="text-[10px] px-2 py-0.2 rounded-full bg-amber-200 text-amber-900 font-mono">
                FLAGGED BY BACKEND EVIDENCE
              </span>
            </p>
            <p className="text-amber-900/90 leading-relaxed font-sans">{argo.warning}</p>
          </div>
        </div>
      )}

      {/* Main Content Grid: Chart (Left 7 cols) + Table & Stats (Right 5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Temperature vs Depth Chart */}
        <div className="lg:col-span-7 flex flex-col">
          <TemperatureDepthChart 
            evidence={evidence}
            profile={predictions}
            argoProfile={argo.depth_profile}
            locationTitle={loc.ocean_basin}
          />
        </div>

        {/* Right: Depth Table + KPI Cards + Download Button */}
        <div className="lg:col-span-5 flex flex-col justify-between space-y-5">
          {/* Depth-wise Temperature Table (Requirement 11: 3 Columns Depth | Temp | Source) */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-800">
                  Depth-wise Temperature Profile
                </h3>
                <p className="text-[11px] text-slate-400">Values generated from backend Evidence Object</p>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 font-mono font-bold">
                {predictions.length} Depths
              </span>
            </div>

            <div className="overflow-x-auto max-h-[290px]">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50/80 text-slate-500 font-semibold border-b border-slate-100 uppercase text-[10px] tracking-wider sticky top-0">
                  <tr>
                    <th className="py-2.5 px-4">Depth</th>
                    <th className="py-2.5 px-4 text-right">Temperature</th>
                    <th className="py-2.5 px-4 text-right">Source & Provenance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                  {predictions.length === 0 ? (
                    <tr>
                      <td colSpan="3" className="py-8 text-center text-slate-400">
                        Loading verified evidence profile from backend...
                      </td>
                    </tr>
                  ) : (
                    predictions.map((row) => {
                      const isObserved = row.provenance === 'Observed' || row.depth_m === 0;
                      return (
                        <tr key={row.depth_m} className="hover:bg-slate-50/75 transition-colors">
                          <td className="py-2.5 px-4 font-mono font-bold text-slate-800">
                            {row.depth_m} m
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold text-slate-900 font-mono text-sm">
                            {row.temperature_c?.toFixed(2)} °C
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              isObserved 
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' 
                                : 'bg-sky-100 text-sky-800 border border-sky-300'
                            }`}>
                              {isObserved ? 'Satellite Observed' : 'AI Estimated'}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* 3 Metrics Cards Row */}
          <div className="grid grid-cols-3 gap-3">
            {/* Card 1: Surface */}
            <div className="bg-white rounded-xl p-3.5 border border-slate-200/90 shadow-xs text-center">
              <div className="text-lg sm:text-xl font-extrabold text-slate-900 font-mono">
                {p0 !== undefined && p0 !== null ? `${p0.toFixed(1)} °C` : '—'}
              </div>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                Surface (0m)
              </p>
              <span className="text-[9px] font-bold text-emerald-700 uppercase">Observed</span>
            </div>

            {/* Card 2: 500m */}
            <div className="bg-white rounded-xl p-3.5 border border-slate-200/90 shadow-xs text-center">
              <div className="text-lg sm:text-xl font-extrabold text-slate-900 font-mono">
                {p500 !== undefined && p500 !== null ? `${p500.toFixed(1)} °C` : '—'}
              </div>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                Temp at 500 m
              </p>
              <span className="text-[9px] font-bold text-sky-700 uppercase">AI Estimated</span>
            </div>

            {/* Card 3: 1000m */}
            <div className="bg-white rounded-xl p-3.5 border border-slate-200/90 shadow-xs text-center">
              <div className="text-lg sm:text-xl font-extrabold text-slate-900 font-mono">
                {p1000 !== undefined && p1000 !== null ? `${p1000.toFixed(1)} °C` : '—'}
              </div>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                Temp at 1000 m
              </p>
              <span className="text-[9px] font-bold text-sky-700 uppercase">AI Estimated</span>
            </div>
          </div>

          {/* Copernicus Reference Truthful Card (Requirement 15) */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between">
            <div>
              <p className="font-bold text-slate-800">Copernicus 3D Reanalysis Reference</p>
              <p className="text-[11px] text-slate-500">
                {copernicus.available ? 'Available' : 'Unavailable for this instantaneous observation'}
              </p>
            </div>
            <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
              copernicus.available 
                ? 'bg-emerald-100 text-emerald-800' 
                : 'bg-slate-200 text-slate-700'
            }`}>
              {copernicus.available ? 'Available' : 'Unavailable'}
            </span>
          </div>

          {/* Hugging Face AI Interpretation & Download Actions */}
          <div className="space-y-3">
            <button
              onClick={handleFetchHfExplanation}
              disabled={loadingHf}
              className="w-full py-3 px-4 rounded-xl font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-xs bg-linear-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4 text-amber-200" />
              <span>{loadingHf ? 'Generating Grounded Analysis...' : '🤗 Hugging Face AI Grounded Profile Analysis'}</span>
            </button>

            {hfExplanation && (
              <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 text-xs text-slate-800 space-y-2 animate-in fade-in">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold text-amber-900 text-xs">
                    <span>🤗</span>
                    <span>Hugging Face Llama-3.2 Grounded Interpretation</span>
                  </div>
                  {argo.rmse_c !== undefined && argo.rmse_c !== null && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-950 font-mono font-bold">
                      RMSE: {argo.rmse_c} °C
                    </span>
                  )}
                </div>
                <div className="whitespace-pre-wrap leading-relaxed text-slate-700 font-sans">
                  {hfExplanation}
                </div>
              </div>
            )}

            <a
              href={`${API_BASE_URL}/charts/vertical-profile.png`}
              download="OceanLens_Seaborn_Vertical_Profile_300DPI.png"
              className="w-full py-3 px-4 rounded-xl font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-xs bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
            >
              <Download className="w-4 h-4 text-sky-400" />
              <span>🎨 Download Seaborn Publication Plot (300 DPI)</span>
            </a>

            <button
              onClick={handleDownload}
              className={`w-full py-3 px-4 rounded-xl border font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer ${
                downloaded
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-sky-600 hover:text-sky-700 hover:border-sky-300'
              }`}
            >
              {downloaded ? (
                <>
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                  <span>Profile CSV Exported with Scientific Provenance!</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>Download Profile CSV</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
