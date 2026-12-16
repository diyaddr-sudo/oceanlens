/**
 * OceanLens Core Scientific Data Schema
 * All scientific values are populated dynamically from backend APIs:
 * - Satellite SST: Copernicus OSTIA L4 NRT
 * - Altimetry / Wind: Copernicus & MetOp ASCAT
 * - Chlorophyll: Sentinel-3 / GlobColour OLCI
 * - In-Situ Ground Truth: Ifremer GDAC Argo Floats
 * - Subsurface Profile: OceanLens PINN / GradientBoosting Model
 * 
 * NO MOCK DATA, NO FAKE FORMULAS, NO Math.random().
 */

export const oceanData = {
  currentLocation: {
    lat: "14.20° N",
    lon: "88.60° E",
    latNum: 14.2,
    lonNum: 88.6,
    region: "Bay of Bengal",
    date: null,
    sst: null,
    sstStatus: "FETCHING",
    source: "Copernicus Marine Service",
  },
  depthProfile: [],
  kpis: {
    surfaceTemp: "—",
    tempAt500m: "—",
    tempAt1000m: "—",
  },
  argoFloats: [],
  insights: [
    {
      id: 1,
      icon: "flame",
      title: "Warm surface layer (> 28°C)",
      desc: "Thermodynamically favorable for tropical cyclone genesis and rapid intensification.",
      color: "bg-red-50 text-red-600 border-red-200",
      iconColor: "text-red-500",
      bgColor: "bg-red-100",
    },
    {
      id: 2,
      icon: "waves",
      title: "Main Pycnocline & Thermocline (100–300 m)",
      desc: "Strong vertical temperature gradient detected by ML subsurface inversion.",
      color: "bg-sky-50 text-sky-600 border-sky-200",
      iconColor: "text-sky-500",
      bgColor: "bg-sky-100",
    },
    {
      id: 3,
      icon: "target",
      title: "Abyssal Waters (> 700 m)",
      desc: "Deep ocean temperatures approaching isothermal thermodynamic stability.",
      color: "bg-blue-50 text-blue-600 border-blue-200",
      iconColor: "text-blue-500",
      bgColor: "bg-blue-100",
    },
    {
      id: 4,
      icon: "shield",
      title: "Ocean Heat Content (OHC26)",
      desc: "Integrated thermal energy relative to 26°C isotherm supporting marine heatwaves.",
      color: "bg-emerald-50 text-emerald-600 border-emerald-200",
      iconColor: "text-emerald-500",
      bgColor: "bg-emerald-100",
    },
  ],
  regions: [
    "Bay of Bengal",
    "Arabian Sea",
    "Indian Ocean",
    "Pacific Ocean",
    "North Pacific",
    "South Pacific",
    "Atlantic Ocean",
    "Southern Ocean",
    "Arctic Ocean",
  ],
};
