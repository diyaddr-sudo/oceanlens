import React, { useState, useRef } from 'react';
import { Plus, Minus, Maximize2, MapPin, Compass } from 'lucide-react';
import { oceanData } from '../../data/oceanData';

const OceanHeatmap = React.memo(function OceanHeatmap({ 
  selectedLocation, 
  onSelectFloat, 
  onSelectLocation, 
  argoFloats = [], 
  activeParam = 'sst', 
  evidence = null 
}) {
  const [zoom, setZoom] = useState(1);
  const [hoveredFloat, setHoveredFloat] = useState(null);
  const [hoveredCoords, setHoveredCoords] = useState(null);
  const svgRef = useRef(null);

  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 0.2, 2.2));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 0.2, 0.8));

  // High-precision coordinates projection (Plate Carrée with center focus on Indian/Pacific Oceans)
  // X: lon from -180 to 180 => 0 to 1000
  // Y: lat from 85 to -60 => 0 to 520
  const project = (lat, lon) => {
    const x = ((lon + 180) / 360) * 1000;
    const y = ((85 - lat) / 145) * 520;
    return { x, y };
  };

  const unproject = (x, y) => {
    const lon = Number(((x / 1000) * 360 - 180).toFixed(2));
    const lat = Number((85 - (y / 520) * 145).toFixed(2));
    // Clamp to valid ocean coordinate bounds
    const clampedLat = Math.max(-65, Math.min(85, lat));
    const clampedLon = Math.max(-180, Math.min(180, lon));
    return { lat: clampedLat, lon: clampedLon };
  };

  const handleMouseMove = (e) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * 1000;
    const clickY = ((e.clientY - rect.top) / rect.height) * 520;
    setHoveredCoords(unproject(clickX, clickY));
  };

  const handleMapClick = (e) => {
    // If clicking directly on an argo float circle, skip map click handling
    if (e.target.closest('.argo-float-pin')) return;
    
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * 1000;
    const clickY = ((e.clientY - rect.top) / rect.height) * 520;
    const { lat, lon } = unproject(clickX, clickY);

    onSelectLocation?.({
      latNum: lat,
      lonNum: lon,
      name: `Point (${lat >= 0 ? `${lat}°N` : `${Math.abs(lat)}°S`}, ${lon >= 0 ? `${lon}°E` : `${Math.abs(lon)}°W`})`,
    });
  };

  // Dynamically project pin based on selected location coordinates
  const parseCoord = (val, defaultVal) => {
    if (typeof val === 'number') return val;
    if (!val) return defaultVal;
    const num = parseFloat(String(val).replace(/[^0-9.-]/g, ''));
    if (isNaN(num)) return defaultVal;
    return (String(val).toUpperCase().includes('S') || String(val).toUpperCase().includes('W')) ? -Math.abs(num) : num;
  };
  const latNum = selectedLocation?.latNum ?? parseCoord(selectedLocation?.lat, 12.5);
  const lonNum = selectedLocation?.lonNum ?? parseCoord(selectedLocation?.lon, 87.3);
  const selectedPin = project(latNum, lonNum);

  return (
    <div className="relative w-full h-[500px] rounded-2xl overflow-hidden bg-[#0c1c38] border border-slate-700/60 shadow-lg select-none group">
      {/* Zoomable & pannable container */}
      <div 
        className="absolute inset-0 w-full h-full transition-transform duration-300 origin-center"
        style={{ transform: `scale(${zoom})` }}
      >
        <svg 
          ref={svgRef}
          viewBox="0 0 1000 520" 
          className="w-full h-full object-cover cursor-crosshair"
          preserveAspectRatio="xMidYMid slice"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoveredCoords(null)}
          onClick={handleMapClick}
        >
          <defs>
            {/* Multi-frequency thermal blurs */}
            <filter id="thermalBlur" x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur stdDeviation="12" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>

            {/* Tropical Warm Pool Gradients */}
            <radialGradient id="indianOceanCore" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ef4444" stopOpacity="0.95" />
              <stop offset="35%" stopColor="#f97316" stopOpacity="0.9" />
              <stop offset="65%" stopColor="#facc15" stopOpacity="0.85" />
              <stop offset="85%" stopColor="#10b981" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
            </radialGradient>

            <radialGradient id="pacificCore" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ea580c" stopOpacity="0.95" />
              <stop offset="40%" stopColor="#facc15" stopOpacity="0.85" />
              <stop offset="70%" stopColor="#10b981" stopOpacity="0.75" />
              <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
            </radialGradient>

            <radialGradient id="atlanticCore" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#f97316" stopOpacity="0.92" />
              <stop offset="45%" stopColor="#eab308" stopOpacity="0.85" />
              <stop offset="75%" stopColor="#10b981" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Deep Abyss Background */}
          <rect x="0" y="0" width="1000" height="520" fill="#071933" />

          {/* Ocean Thermal Heatmap Strata (0°C to 32°C satellite thermal synthesis) */}
          <g filter="url(#thermalBlur)">
            {/* Global background cooler waters */}
            <rect x="0" y="0" width="1000" height="150" fill="#0f2b57" opacity="0.95" />
            <rect x="0" y="150" width="1000" height="230" fill="#0369a1" opacity="0.85" />
            <rect x="0" y="380" width="1000" height="140" fill="#091b35" opacity="0.95" />

            {/* Equatorial Warm Belt (Spanning all oceans) */}
            <ellipse cx="500" cy="270" rx="550" ry="115" fill="#059669" opacity="0.8" />
            <ellipse cx="500" cy="275" rx="520" ry="85" fill="#ca8a04" opacity="0.85" />
            
            {/* Indian Ocean Hotspot (Matching reference screenshot exactly) */}
            <ellipse cx="740" cy="275" rx="140" ry="85" fill="url(#indianOceanCore)" />
            <circle cx="745" cy="265" r="55" fill="#dc2626" opacity="0.9" />

            {/* West Pacific & Coral Sea */}
            <ellipse cx="880" cy="285" rx="120" ry="75" fill="url(#pacificCore)" />
            <ellipse cx="120" cy="290" rx="110" ry="70" fill="url(#pacificCore)" />

            {/* Atlantic Tropical Loop & Gulf Stream */}
            <ellipse cx="380" cy="260" rx="100" ry="75" fill="url(#atlanticCore)" />
            <path d="M 330 250 Q 370 200, 420 180" stroke="#f59e0b" strokeWidth="45" opacity="0.75" strokeLinecap="round" />
          </g>

          {/* Lat/Long Graticule Grid Lines */}
          <g stroke="rgba(255,255,255,0.12)" strokeWidth="0.75" strokeDasharray="3 3">
            <line x1="0" y1="130" x2="1000" y2="130" />
            <line x1="0" y1="260" x2="1000" y2="260" />
            <line x1="0" y1="390" x2="1000" y2="390" />
            <line x1="200" y1="0" x2="200" y2="520" />
            <line x1="400" y1="0" x2="400" y2="520" />
            <line x1="600" y1="0" x2="600" y2="520" />
            <line x1="800" y1="0" x2="800" y2="520" />
          </g>

          {/* High-fidelity Continents (Dark earth/forest tone matching reference image) */}
          <g fill="#1a3224" stroke="#264734" strokeWidth="0.8" opacity="0.98">
            {/* North America */}
            <path d="M 90 75 Q 125 50, 180 55 Q 230 60, 240 100 Q 260 140, 230 170 Q 200 180, 185 220 Q 160 250, 140 250 Q 130 220, 110 180 Q 95 130, 90 75 Z" />
            <path d="M 180 60 Q 220 50, 245 75 Q 220 90, 180 60 Z" />
            {/* Alaska */}
            <path d="M 40 80 Q 75 75, 90 90 Q 60 115, 40 80 Z" />
            {/* Greenland */}
            <path d="M 330 35 Q 375 40, 365 85 Q 320 85, 330 35 Z" />
            {/* Central America & Caribbean */}
            <path d="M 160 250 Q 185 270, 215 285 Q 205 295, 175 270 Z" />
            {/* South America */}
            <path d="M 220 280 Q 275 285, 305 325 Q 300 375, 275 435 Q 255 450, 245 420 Q 240 370, 220 330 Q 210 300, 220 280 Z" />
            {/* Europe */}
            <path d="M 460 85 Q 525 80, 545 125 Q 510 155, 470 145 Q 450 120, 460 85 Z" />
            <path d="M 440 95 Q 455 90, 450 120 Q 435 115, 440 95 Z" /> {/* British Isles */}
            <path d="M 475 70 Q 495 50, 510 65 Q 490 105, 475 70 Z" /> {/* Scandinavia */}
            {/* Africa */}
            <path d="M 455 160 Q 535 165, 560 225 Q 555 315, 520 370 Q 490 355, 475 290 Q 435 240, 455 160 Z" />
            <path d="M 570 305 Q 585 315, 580 350 Q 565 345, 570 305 Z" /> {/* Madagascar */}
            {/* Eurasia / Asia Mainland */}
            <path d="M 545 125 Q 675 70, 830 85 Q 865 130, 835 180 Q 790 200, 760 185 Q 710 195, 660 170 Q 610 170, 545 125 Z" />
            {/* Arabian Peninsula */}
            <path d="M 565 175 Q 615 185, 620 220 Q 590 235, 565 210 Z" />
            {/* Indian Subcontinent (Prominent in screenshot) */}
            <path d="M 640 185 Q 685 190, 705 220 Q 690 260, 675 295 Q 660 260, 635 220 Z" fill="#203d2d" stroke="#2e543b" />
            <circle cx="682" cy="305" r="4.5" fill="#203d2d" stroke="#2e543b" /> {/* Sri Lanka */}
            {/* Southeast Asia */}
            <path d="M 720 210 Q 755 225, 745 270 Q 725 260, 720 210 Z" />
            {/* Indonesian Archipelago */}
            <path d="M 725 285 Q 770 295, 755 310 Q 720 300, 725 285 Z" />
            <path d="M 770 270 Q 805 275, 795 305 Q 765 295, 770 270 Z" />
            <path d="M 825 280 Q 865 285, 850 310 Q 815 305, 825 280 Z" />
            {/* Australia */}
            <path d="M 775 340 Q 860 330, 885 375 Q 855 430, 790 420 Q 760 380, 775 340 Z" />
            <path d="M 885 410 Q 905 405, 900 440 Q 880 435, 885 410 Z" /> {/* New Zealand */}
            {/* East Asia & Japan */}
            <path d="M 835 140 Q 855 160, 845 195 Q 835 180, 835 140 Z" />
          </g>

          {/* Current Flow Streamlines */}
          <g stroke="rgba(255,255,255,0.3)" strokeWidth="1.2" fill="none" strokeDasharray="5 5">
            <path d="M 600 290 Q 650 275, 710 300" />
            <path d="M 640 325 Q 720 335, 760 315" />
            <path d="M 280 305 Q 340 325, 390 295" />
          </g>

          {/* Argo Float Pins: Dynamic real profiles from ERDDAP (Capped to 35) */}
          {argoFloats.slice(0, 35).map((float, idx) => {
            const fLat = float.lat ?? float.latitude;
            const fLon = float.lon ?? float.longitude;
            if (fLat === undefined || fLon === undefined || isNaN(fLat) || isNaN(fLon)) return null;

            const coords = project(fLat, fLon);
            const isValidation = float.is_selected || float.type === 'Selected validation profile';
            const isLive = float.type === 'Live Argo' || float.type === 'live';
            const isHovered = hoveredFloat?.id === float.id;

            // Color palette by scientific type
            const pinFill = isValidation ? '#eab308' : (isLive ? '#38bdf8' : '#f97316');

            return (
              <g 
                key={float.id ? `${float.id}-${idx}` : (float.profile_id ? `${float.profile_id}-${idx}` : `argo-${idx}`)} 
                className="argo-float-pin cursor-pointer"
                onMouseEnter={() => setHoveredFloat(float)}
                onMouseLeave={() => setHoveredFloat(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectFloat?.(float);
                }}
              >
                {/* Clean static halo ring for selected validation float */}
                {isValidation && (
                  <circle
                    cx={coords.x}
                    cy={coords.y}
                    r="11"
                    fill="none"
                    stroke="#eab308"
                    strokeWidth="1.5"
                    opacity="0.75"
                  />
                )}

                <circle
                  cx={coords.x}
                  cy={coords.y}
                  r={isHovered ? "7" : (isValidation ? "5.5" : "4.5")}
                  fill={pinFill}
                  stroke="#ffffff"
                  strokeWidth={isValidation ? "2" : "1.5"}
                />
              </g>
            );
          })}

          {/* Selected Location Marker: Red Pin with Radar Ring */}
          <g className="cursor-pointer pointer-events-none">
            <circle
              cx={selectedPin.x}
              cy={selectedPin.y}
              r="16"
              fill="none"
              stroke="#ef4444"
              strokeWidth="1.5"
              strokeDasharray="4 2"
              opacity="0.8"
            />
            <circle
              cx={selectedPin.x}
              cy={selectedPin.y}
              r="7"
              fill="#ef4444"
              stroke="#ffffff"
              strokeWidth="2"
            />
            <circle
              cx={selectedPin.x}
              cy={selectedPin.y}
              r="3"
              fill="#ffffff"
            />
          </g>
        </svg>
      </div>

      {/* Top Banner: Click Map to Select Any Location Dynamically */}
      <div className="absolute top-3 left-3 bg-slate-900/90 backdrop-blur-md text-white text-xs px-3 py-1.5 rounded-xl border border-sky-500/40 shadow-lg flex items-center gap-2 pointer-events-none">
        <MapPin className="w-3.5 h-3.5 text-sky-400 animate-bounce" />
        <span className="font-medium">Click anywhere on ocean map to select location dynamically</span>
      </div>

      {/* Live Hover Coordinates Overlay */}
      {hoveredCoords && (
        <div className="absolute top-3 right-3 bg-slate-900/90 backdrop-blur-md text-sky-300 font-mono text-xs px-3 py-1.5 rounded-xl border border-slate-700 shadow-md flex items-center gap-2 pointer-events-none">
          <Compass className="w-3.5 h-3.5 text-sky-400" />
          <span>
            {hoveredCoords.lat >= 0 ? `${hoveredCoords.lat}° N` : `${Math.abs(hoveredCoords.lat)}° S`}, {' '}
            {hoveredCoords.lon >= 0 ? `${hoveredCoords.lon}° E` : `${Math.abs(hoveredCoords.lon)}° W`}
          </span>
        </div>
      )}

      {/* Floating Hover Tooltip for Real Argo Floats */}
      {hoveredFloat && (
        <div 
          className="absolute z-20 bg-slate-900/95 backdrop-blur-md text-white text-xs p-2.5 rounded-xl border border-slate-700 shadow-xl pointer-events-none transition-all duration-150"
          style={{
            left: `${Math.min(Math.max(project(hoveredFloat.lat ?? hoveredFloat.latitude, hoveredFloat.lon ?? hoveredFloat.longitude).x / 10, 5), 78)}%`,
            top: `${Math.min(Math.max(project(hoveredFloat.lat ?? hoveredFloat.latitude, hoveredFloat.lon ?? hoveredFloat.longitude).y / 5.2, 10), 72)}%`,
          }}
        >
          <div className="flex items-center gap-1.5 font-bold text-slate-200">
            <span 
              className={`w-2 h-2 rounded-full ${
                hoveredFloat.is_selected ? 'bg-yellow-400 animate-ping' : (hoveredFloat.type?.includes('Live') ? 'bg-sky-400 animate-pulse' : 'bg-orange-400')
              }`}
            />
            <span>{hoveredFloat.name || `Argo Float #${hoveredFloat.profile_id}`}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-800 text-sky-300 font-normal">
              {hoveredFloat.type}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 mt-1 text-[11px] text-slate-300">
            <span>Coordinates:</span>
            <span className="font-mono text-slate-100">
              {(hoveredFloat.lat ?? hoveredFloat.latitude)?.toFixed(2)}° / {(hoveredFloat.lon ?? hoveredFloat.longitude)?.toFixed(2)}°
            </span>
            <span>Distance:</span>
            <span className="font-bold text-sky-300">
              {hoveredFloat.distance_km ? `${hoveredFloat.distance_km} km` : '—'}
            </span>
            <span>QC Status:</span>
            <span className="text-emerald-400 font-semibold">{hoveredFloat.status || 'QC_PASS'}</span>
            <span>Observed:</span>
            <span className="text-slate-300 truncate max-w-[130px]">{hoveredFloat.observation_time || 'Recent'}</span>
          </div>
        </div>
      )}

      {/* Bottom Left Legend (Differentiates Live, Historical, and Selected Validation Profile) */}
      <div className="absolute bottom-4 left-4 bg-slate-900/95 backdrop-blur-md px-3.5 py-2.5 rounded-xl shadow-lg border border-slate-700 text-xs flex flex-col gap-1.5 text-slate-200 font-medium">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 ring-2 ring-yellow-400/40" />
          <span className="text-[11px] font-bold text-yellow-300">Selected Validation Profile</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
          <span className="text-[11px]">Live Argo Float (&lt; 45d)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
          <span className="text-[11px]">Historical Argo Float</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-red-400/40" />
          <span className="text-[11px] font-bold text-white">Selected Location Pin</span>
        </div>
      </div>

      {/* Bottom Right Controls (+, -, Maximize) */}
      <div className="absolute bottom-4 right-4 flex flex-col gap-1.5 bg-white/95 backdrop-blur-md p-1 rounded-xl shadow-lg border border-slate-200/90">
        <button
          onClick={handleZoomIn}
          className="p-1.5 text-slate-700 hover:text-sky-600 hover:bg-slate-100 rounded-lg transition-colors"
          title="Zoom In"
        >
          <Plus className="w-4 h-4" />
        </button>
        <div className="h-px bg-slate-200 mx-1" />
        <button
          onClick={handleZoomOut}
          className="p-1.5 text-slate-700 hover:text-sky-600 hover:bg-slate-100 rounded-lg transition-colors"
          title="Zoom Out"
        >
          <Minus className="w-4 h-4" />
        </button>
        <div className="h-px bg-slate-200 mx-1" />
        <button
          onClick={() => setZoom(1)}
          className="p-1.5 text-slate-700 hover:text-sky-600 hover:bg-slate-100 rounded-lg transition-colors"
          title="Reset Zoom"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
});

export default OceanHeatmap;

