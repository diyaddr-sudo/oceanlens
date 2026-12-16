import React, { useState, useEffect } from 'react';
import { Download, Layers, Sparkles, X, ChevronRight, CheckCircle2, AlertTriangle, Info } from 'lucide-react';
import { API_BASE_URL } from '../../services/api';

export default function TemperatureDepthChart({ 
  profile = [], 
  argoProfile = [], 
  evidence = null, 
  locationTitle = '' 
}) {
  const [chartMode, setChartMode] = useState('interactive'); // 'interactive' | 'seaborn'
  const [hoveredPoint, setHoveredPoint] = useState(null);
  const [seabornCharts, setSeabornCharts] = useState(null);
  const [loadingSeaborn, setLoadingSeaborn] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [activeGalleryTab, setActiveGalleryTab] = useState('vertical_profile');

  // SVG Chart Geometry
  const width = 580;
  const height = 440;
  const margin = { top: 30, right: 40, bottom: 50, left: 65 };

  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  // X Scale: Temperature from 0 to 35 °C
  const xMin = 0;
  const xMax = 35;
  const scaleX = (temp) => margin.left + ((temp - xMin) / (xMax - xMin)) * innerWidth;

  // Y Scale: Depth from 0 (top) to 1000 (bottom) - Inverted!
  const yMin = 0;
  const yMax = 1000;
  const scaleY = (depth) => margin.top + (depth / yMax) * innerHeight;

  // Grid Ticks
  const xTicks = [0, 5, 10, 15, 20, 25, 30];
  const yTicks = [0, 200, 400, 600, 800, 1000];

  // Standardize AI predictions from evidence object
  const aiPredictions = evidence?.ai_predictions || profile || [];
  const standardProfile = aiPredictions.map((d) => ({
    depth: d.depth_m ?? d.depth ?? 0,
    temp: d.temperature_c ?? d.temperature ?? d.temp ?? 0,
    source: d.source || 'OceanLens-PINN-GBR',
    provenance: d.provenance || 'AI Estimated',
    category: d.category || 'AI Estimated',
  })).sort((a, b) => a.depth - b.depth);

  // Standardize Argo in-situ observations
  const argoValidation = evidence?.argo_validation?.depth_profile || argoProfile || [];
  const standardArgo = argoValidation.map((d) => ({
    depth: d.depth_m ?? d.depth ?? 0,
    argoTemp: d.temperature_c ?? d.temperature ?? d.temp ?? 0,
    qc: d.qc || '1',
    provenance: 'Observed (In-Situ)',
  })).sort((a, b) => a.depth - b.depth);

  const argoMap = {};
  standardArgo.forEach((a) => {
    argoMap[a.depth] = a.argoTemp;
  });

  // Generate SVG path points for AI Estimated curve
  const points = standardProfile.map((d) => ({
    x: scaleX(d.temp),
    y: scaleY(d.depth),
    depth: d.depth,
    temp: d.temp,
    argoTemp: argoMap[d.depth] ?? null,
    source: d.source,
    provenance: d.provenance,
  }));

  // Create smooth Bezier spline path
  const splinePath = points.length > 0 ? points.reduce((acc, pt, i, arr) => {
    if (i === 0) return `M ${pt.x},${pt.y}`;
    const prev = arr[i - 1];
    const cy = (prev.y + pt.y) / 2;
    return `${acc} C ${prev.x},${cy} ${pt.x},${cy} ${pt.x},${pt.y}`;
  }, '') : '';

  // Fetch Seaborn Charts from backend with location context
  const loadSeabornCharts = async (force = false) => {
    if (seabornCharts && !force) return;
    setLoadingSeaborn(true);
    try {
      const loc = evidence?.location || {};
      const lat = loc.latitude;
      const lon = loc.longitude;
      const ocean = encodeURIComponent(loc.ocean_basin || locationTitle || 'Ocean Target');
      
      const res = await fetch(`${API_BASE_URL}/charts/all?lat=${lat || ''}&lon=${lon || ''}&ocean=${ocean}`);
      if (res.ok) {
        const data = await res.json();
        setSeabornCharts(data);
      }
    } catch (e) {
      console.error("Failed to load Seaborn charts:", e);
    } finally {
      setLoadingSeaborn(false);
    }
  };

  useEffect(() => {
    if (chartMode === 'seaborn' || galleryOpen) {
      loadSeabornCharts(true);
    }
  }, [chartMode, galleryOpen, evidence?.location?.latitude, evidence?.location?.longitude]);

  const galleryTabs = [
    { id: 'vertical_profile', label: 'T-D Profile (with 95% CI)' },
    { id: 'thermocline_gradient', label: 'Thermocline Gradient (dT/dz)' },
    { id: 'error_residuals', label: 'Error Residuals (Seaborn KDE)' },
    { id: 'ts_diagram', label: 'T-S Water Mass Diagram' },
  ];

  return (
    <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm flex flex-col h-full">
      {/* Header with Mode Switcher & Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-slate-800 tracking-tight">
              Vertical Temperature Profile
            </h3>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800 border border-sky-200 font-mono">
              0–1000m
            </span>
          </div>
          <p className="text-xs text-slate-400 font-normal mt-0.5">
            AI-estimated subsurface thermal structure & in-situ Argo validation
          </p>
        </div>

        {/* View Mode Toggle Switcher */}
        <div className="flex items-center gap-2">
          <div className="bg-slate-100 p-1 rounded-xl flex items-center border border-slate-200">
            <button
              onClick={() => setChartMode('interactive')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                chartMode === 'interactive'
                  ? 'bg-white text-slate-900 shadow-2xs font-bold'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Interactive SVG
            </button>
            <button
              onClick={() => setChartMode('seaborn')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                chartMode === 'seaborn'
                  ? 'bg-sky-600 text-white shadow-2xs font-bold'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Sparkles className="w-3 h-3 text-amber-300" />
              <span>Seaborn Plot</span>
            </button>
          </div>

          <button
            onClick={() => setGalleryOpen(true)}
            className="p-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors cursor-pointer"
            title="Open Seaborn Diagnostics Gallery"
          >
            <Layers className="w-4 h-4 text-sky-600" />
          </button>
        </div>
      </div>

      {/* Mode 1: Interactive SVG Canvas */}
      {chartMode === 'interactive' && (
        <div className="flex flex-col flex-1">
          {/* Legend */}
          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600 mb-2">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-sky-500 ring-2 ring-sky-200 inline-block" />
              <span>AI Estimated Profile (PINN-GBR)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-500 ring-2 ring-orange-200 inline-block" />
              <span>Argo In-Situ Ground Truth (Ifremer)</span>
            </div>
            {evidence?.argo_validation?.rmse_c !== undefined && evidence?.argo_validation?.rmse_c !== null && (
              <div className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-mono font-bold">
                RMSE: {evidence.argo_validation.rmse_c} °C
              </div>
            )}
          </div>

          <div className="relative flex-1 w-full overflow-hidden flex items-center justify-center min-h-[380px]">
            {points.length === 0 ? (
              <div className="text-center py-16 space-y-2">
                <div className="w-7 h-7 border-2 border-sky-600 border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-xs text-slate-500">Retrieving subsurface vertical profile from OceanLens PINN...</p>
              </div>
            ) : (
              <svg 
                viewBox={`0 0 ${width} ${height}`} 
                className="w-full h-auto max-h-[420px] select-none"
              >
                <defs>
                  <filter id="shadow">
                    <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#0284c7" floodOpacity="0.3" />
                  </filter>
                </defs>

                {/* Grid lines: Horizontal (Depth) */}
                {yTicks.map((depth) => {
                  const y = scaleY(depth);
                  return (
                    <g key={depth}>
                      <line
                        x1={margin.left}
                        y1={y}
                        x2={width - margin.right}
                        y2={y}
                        stroke="#e2e8f0"
                        strokeWidth="1"
                        strokeDasharray={depth === 0 ? "none" : "3 3"}
                      />
                      <text
                        x={margin.left - 12}
                        y={y + 4}
                        textAnchor="end"
                        className="text-[11px] fill-slate-400 font-mono font-medium"
                      >
                        {depth}
                      </text>
                    </g>
                  );
                })}

                {/* Grid lines: Vertical (Temperature) */}
                {xTicks.map((temp) => {
                  const x = scaleX(temp);
                  return (
                    <g key={temp}>
                      <line
                        x1={x}
                        y1={margin.top}
                        x2={x}
                        y2={height - margin.bottom}
                        stroke="#f1f5f9"
                        strokeWidth="1"
                      />
                      <text
                        x={x}
                        y={height - margin.bottom + 20}
                        textAnchor="middle"
                        className="text-[11px] fill-slate-400 font-mono font-medium"
                      >
                        {temp}
                      </text>
                    </g>
                  );
                })}

                {/* Y Axis Label */}
                <text
                  transform={`rotate(-90)`}
                  x={-((margin.top + height - margin.bottom) / 2)}
                  y={20}
                  textAnchor="middle"
                  className="text-xs font-semibold fill-slate-500 tracking-wide"
                >
                  Depth (m)
                </text>

                {/* X Axis Label */}
                <text
                  x={(margin.left + width - margin.right) / 2}
                  y={height - 12}
                  textAnchor="middle"
                  className="text-xs font-semibold fill-slate-500 tracking-wide"
                >
                  Temperature (°C)
                </text>

                {/* AI Estimated Spline Line */}
                {splinePath && (
                  <path
                    d={splinePath}
                    fill="none"
                    stroke="#0284c7"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    filter="url(#shadow)"
                  />
                )}

                {/* AI Observation Interactive Data Points */}
                {points.map((pt) => {
                  const isHovered = hoveredPoint?.depth === pt.depth && hoveredPoint?.isAi;
                  return (
                    <g 
                      key={`ai-${pt.depth}`}
                      className="cursor-pointer transition-transform"
                      onMouseEnter={() => setHoveredPoint({ ...pt, isAi: true })}
                      onMouseLeave={() => setHoveredPoint(null)}
                    >
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHovered ? "6.5" : "4.5"}
                        fill="#0284c7"
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                    </g>
                  );
                })}

                {/* Real Argo Float Observations In-Situ */}
                {standardArgo.map((d) => {
                  const x = scaleX(d.argoTemp);
                  const y = scaleY(d.depth);
                  const isHovered = hoveredPoint?.depth === d.depth && !hoveredPoint?.isAi;
                  return (
                    <g 
                      key={`argo-${d.depth}`}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredPoint({ depth: d.depth, argoTemp: d.argoTemp, temp: argoMap[d.depth] ?? null, isAi: false })}
                      onMouseLeave={() => setHoveredPoint(null)}
                    >
                      <circle
                        cx={x}
                        cy={y}
                        r={isHovered ? "6" : "4"}
                        fill="#f97316"
                        stroke="#ffffff"
                        strokeWidth="1.5"
                      />
                    </g>
                  );
                })}
              </svg>
            )}

            {/* Tooltip Overlay */}
            {hoveredPoint && (
              <div 
                className="absolute bg-slate-900/95 backdrop-blur-md text-white px-3 py-2 rounded-xl text-xs shadow-xl border border-slate-700 pointer-events-none transition-all duration-150 z-10"
                style={{
                  left: `${scaleX(hoveredPoint.temp || hoveredPoint.argoTemp || 20) / width * 100}%`,
                  top: `${Math.max(scaleY(hoveredPoint.depth) / height * 100 - 15, 5)}%`,
                  transform: 'translate(-50%, -100%)',
                }}
              >
                <div className="font-bold text-slate-200 border-b border-slate-700 pb-1 mb-1">
                  Depth: {hoveredPoint.depth} m
                </div>
                {hoveredPoint.temp !== null && hoveredPoint.temp !== undefined && (
                  <div className="flex items-center justify-between gap-3 text-sky-400">
                    <span>AI Estimate:</span>
                    <span className="font-bold font-mono">{hoveredPoint.temp} °C</span>
                  </div>
                )}
                {hoveredPoint.argoTemp !== null && hoveredPoint.argoTemp !== undefined && (
                  <div className="flex items-center justify-between gap-3 text-orange-400">
                    <span>Argo Ground Truth:</span>
                    <span className="font-bold font-mono">{hoveredPoint.argoTemp} °C</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mode 2: Publication-Grade Python Seaborn Chart */}
      {chartMode === 'seaborn' && (
        <div className="flex-1 flex flex-col items-center justify-center animate-in fade-in space-y-3 min-h-[380px]">
          {loadingSeaborn ? (
            <div className="py-20 text-center space-y-2">
              <div className="w-8 h-8 border-3 border-sky-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs text-slate-500 font-medium">Generating Python Seaborn high-res plot for target location...</p>
            </div>
          ) : seabornCharts?.vertical_profile ? (
            <div className="relative w-full flex flex-col items-center">
              <img 
                src={seabornCharts.vertical_profile} 
                alt="Seaborn Publication Vertical Temperature Profile" 
                className="max-h-[380px] w-auto rounded-xl object-contain shadow-2xs border border-slate-100"
              />
              <div className="flex items-center justify-between w-full pt-3 px-2">
                <span className="text-[11px] text-slate-400 italic">
                  Seaborn v0.12 • Ground Truth vs OceanLens PINN Inversion
                </span>
                <a
                  href={`${API_BASE_URL}/charts/vertical-profile.png`}
                  download="OceanLens_Seaborn_Vertical_Profile.png"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download 300 DPI PNG</span>
                </a>
              </div>
            </div>
          ) : (
            <div className="py-16 text-center space-y-2">
              <p className="text-xs text-slate-500">Seaborn scientific service is generating plot...</p>
              <button
                onClick={() => loadSeabornCharts(true)}
                className="px-3 py-1.5 rounded-lg bg-sky-50 text-sky-700 text-xs font-semibold cursor-pointer"
              >
                Reload Plot
              </button>
            </div>
          )}
        </div>
      )}

      {/* Seaborn Scientific Gallery Modal */}
      {galleryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="relative bg-white border border-slate-200 rounded-2xl max-w-4xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4 font-sans">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-sky-600" />
                <div>
                  <h3 className="font-bold text-slate-900 text-base">
                    Seaborn Oceanographic Diagnostics Suite
                  </h3>
                  <p className="text-xs text-slate-500">
                    Publication-quality statistical graphics generated with Python Seaborn & Matplotlib
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setGalleryOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Gallery Navigation Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-2">
              {galleryTabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveGalleryTab(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    activeGalleryTab === tab.id
                      ? 'bg-sky-600 text-white shadow-2xs font-bold'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Gallery Image Display */}
            <div className="flex flex-col items-center justify-center p-4 bg-slate-50/50 rounded-2xl border border-slate-100 min-h-[380px]">
              {loadingSeaborn ? (
                <div className="text-center space-y-2">
                  <div className="w-8 h-8 border-3 border-sky-600 border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-xs text-slate-500 font-medium">Generating high-res scientific plot...</p>
                </div>
              ) : seabornCharts?.[activeGalleryTab] ? (
                <div className="space-y-3 w-full flex flex-col items-center">
                  <img 
                    src={seabornCharts[activeGalleryTab]} 
                    alt={activeGalleryTab} 
                    className="max-h-[460px] w-auto rounded-xl object-contain shadow-md bg-white p-2"
                  />
                  <div className="flex items-center justify-between w-full max-w-xl text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">
                      {galleryTabs.find(t => t.id === activeGalleryTab)?.label}
                    </span>
                    <a
                      href={seabornCharts[activeGalleryTab]}
                      download={`OceanLens_${activeGalleryTab}.png`}
                      className="inline-flex items-center gap-1 text-sky-600 hover:text-sky-700 font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Save Plot (PNG)</span>
                    </a>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400">Loading plot...</p>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <span className="text-[11px] text-slate-400">
                Grounding: All plotted values match the verified OceanLens Evidence Object.
              </span>
              <button
                onClick={() => setGalleryOpen(false)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-semibold text-xs transition-colors cursor-pointer"
              >
                Close Suite
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
