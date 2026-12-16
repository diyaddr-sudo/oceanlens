export const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

export function buildApiUrl(path) {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (API_BASE_URL.startsWith('http://') || API_BASE_URL.startsWith('https://')) {
    return new URL(`${API_BASE_URL}${cleanPath}`);
  }
  return new URL(`${API_BASE_URL}${cleanPath}`, window.location.origin);
}

/**
 * Fetch the complete, validated Evidence Object for coordinates from the backend.
 * Never calculates scientific values on the frontend.
 */
export async function fetchOceanEvidence(lat = 14.2, lon = 88.6, date = null) {
  const url = buildApiUrl('/ocean/profile');
  url.searchParams.append('lat', lat);
  url.searchParams.append('lon', lon);
  if (date) url.searchParams.append('date', date);

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Failed to retrieve ocean evidence: HTTP ${res.status}`);
  }
  return await res.json();
}

/**
 * Fetch real Argo profiling floats from Ifremer GDAC around coordinates.
 * Returns genuine in-situ floats (differentiating live, historical, and selected validation profile).
 */
export async function fetchArgoFloats(lat = 14.2, lon = 88.6, radiusKm = 450.0) {
  const url = buildApiUrl('/argo/floats');
  url.searchParams.append('lat', lat);
  url.searchParams.append('lon', lon);
  url.searchParams.append('radius_km', radiusKm);

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Failed to fetch real Argo floats: HTTP ${res.status}`);
  }
  return await res.json();
}

/**
 * Fetch specific scientific data layer (SST, SSHA, Wind, Chlorophyll)
 */
export async function fetchLayerData(param = 'sst', lat = 14.2, lon = 88.6, date = null) {
  const url = buildApiUrl('/layers/data');
  url.searchParams.append('param', param);
  url.searchParams.append('lat', lat);
  url.searchParams.append('lon', lon);
  if (date) url.searchParams.append('date', date);

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Failed to fetch layer '${param}': HTTP ${res.status}`);
  }
  return await res.json();
}

/**
 * Fetch Data Flow Debug Gate Trace for SIH presentation
 */
export async function fetchDataFlowDebug(lat = 14.2, lon = 88.6) {
  const url = buildApiUrl('/debug/data-flow');
  url.searchParams.append('lat', lat);
  url.searchParams.append('lon', lon);

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Failed to fetch debug data flow: HTTP ${res.status}`);
  }
  return await res.json();
}

/**
 * Execute Phase 1 Pipeline sequentially:
 * Step 1: Copernicus SST -> Step 2: Argo Profile -> Step 3: Backend DB Store -> Step 4: SSHA/Wind -> Step 5: ML Model
 */
export async function runPhase1Pipeline(lat = 14.2, lon = 88.6, date = null) {
  const url = buildApiUrl('/pipeline/run');
  url.searchParams.append('lat', lat);
  url.searchParams.append('lon', lon);
  if (date) url.searchParams.append('date', date);

  const res = await fetch(url.toString(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });

  if (!res.ok) {
    throw new Error(`HTTP error! status: ${res.status}`);
  }

  return await res.json();
}

/**
 * Step 1: Fetch Copernicus Marine SST
 */
export async function getCopernicusSST(lat, lon) {
  const res = await fetch(`${API_BASE_URL}/sst?lat=${lat}&lon=${lon}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.json();
}

/**
 * Step 2: Fetch nearby Argo in-situ profile
 */
export async function getArgoProfile(lat, lon) {
  const res = await fetch(`${API_BASE_URL}/argo?lat=${lat}&lon=${lon}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.json();
}

/**
 * Step 4: Fetch SSHA and Wind vectors
 */
export async function getSSHAAndWind(lat, lon) {
  const res = await fetch(`${API_BASE_URL}/ssha-wind?lat=${lat}&lon=${lon}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.json();
}

/**
 * Fetch all registered ocean basins and marginal seas
 */
export async function getAllOceans() {
  const res = await fetch(`${API_BASE_URL}/oceans`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.json();
}

/**
 * Dynamically search ocean by name, basin, or coordinates
 * and run the 5-phase live scientific pipeline
 */
export async function searchOcean(query) {
  const res = await fetch(`${API_BASE_URL}/oceans/search?q=${encodeURIComponent(query)}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.json();
}
