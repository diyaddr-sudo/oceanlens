import math
import datetime
from typing import Dict, Any, List, Optional
from backend.services.real_argo_client import haversine_km

STANDARD_DEPTHS = [0, 50, 100, 200, 300, 500, 700, 1000]

def find_nearest_depth_measurement(
    target_depth: int, 
    measurements: List[Dict[str, Any]], 
    tolerance_m: float = 25.0
) -> Optional[Dict[str, Any]]:
    """Finds the closest depth measurement within tolerance_m."""
    if not measurements:
        return None
    closest = min(measurements, key=lambda x: abs(x.get("depth_m", 9999.0) - target_depth))
    if abs(closest.get("depth_m", 9999.0) - target_depth) <= tolerance_m:
        return closest
    return None

def run_phase_3_spatial_temporal_matching(
    target_lat: float,
    target_lon: float,
    target_date_str: Optional[str],
    selected_float_meta: Dict[str, Any],
    cleaned_measurements: List[Dict[str, Any]],
    max_distance_km: float = 350.0,
    max_time_gap_hours: float = 8760.0 # 1 year window for historical in-situ validation
) -> Dict[str, Any]:
    """
    ==================================================
    PHASE 3 — SPATIAL + TEMPORAL MATCHING
    ==================================================
    Calculates exact geodesic distance, time difference, and depth overlap.
    """
    float_lat = selected_float_meta["latitude"]
    float_lon = selected_float_meta["longitude"]
    float_time_str = selected_float_meta["time"]
    float_id = selected_float_meta["platform_number"]

    # 1. Geodesic distance calculation
    distance_km = haversine_km(target_lat, target_lon, float_lat, float_lon)

    # 2. Time gap calculation
    time_diff_hours = None
    target_dt = datetime.datetime.now(datetime.timezone.utc)
    if target_date_str:
        try:
            target_dt = datetime.datetime.fromisoformat(target_date_str.replace("Z", "+00:00"))
        except Exception:
            try:
                target_dt = datetime.datetime.strptime(target_date_str, "%Y-%m-%d").replace(tzinfo=datetime.timezone.utc)
            except Exception:
                pass

    try:
        float_dt = datetime.datetime.fromisoformat(float_time_str.replace("Z", "+00:00"))
        time_diff_hours = round(abs((target_dt - float_dt).total_seconds()) / 3600.0, 1)
    except Exception:
        pass

    # 3. Depth overlap across [0, 50, 100, 200, 300, 500, 700, 1000] m
    depth_coverage = {}
    matched_depth_observations = {}
    for d in STANDARD_DEPTHS:
        match = find_nearest_depth_measurement(d, cleaned_measurements, tolerance_m=25.0)
        has_coverage = match is not None
        depth_coverage[str(d)] = has_coverage
        if has_coverage:
            matched_depth_observations[d] = {
                "depth_m": d,
                "measured_depth_m": round(match["depth_m"], 2),
                "temperature_c": round(match["temperature_c"], 3),
                "salinity_psu": round(match.get("salinity_psu", 34.0), 3),
            }

    covered_count = sum(1 for v in depth_coverage.values() if v)
    total_levels = len(STANDARD_DEPTHS)

    # Determine status
    is_spatial_ok = distance_km <= max_distance_km
    is_temporal_ok = (time_diff_hours is not None) and (time_diff_hours <= max_time_gap_hours)
    is_depth_ok = covered_count >= total_levels - 1 # allow at most 1 missing level

    if is_spatial_ok and is_temporal_ok and (covered_count == total_levels):
        status = "PASS"
        msg = f"Argo Float {float_id} matched at {distance_km} km with 100% ({covered_count}/{total_levels}) depth coverage down to 1000m."
    elif is_spatial_ok and covered_count >= 5:
        status = "PARTIAL"
        msg = f"Argo Float {float_id} matched at {distance_km} km with partial depth coverage ({covered_count}/{total_levels} levels)."
    else:
        status = "FAIL"
        msg = f"Spatial/temporal matching FAILED: distance={distance_km}km (max {max_distance_km}km), depth coverage={covered_count}/{total_levels}."

    return {
        "phase": 3,
        "status": status,
        "selected_argo_profile": {
            "id": str(float_id),
            "latitude": round(float_lat, 4),
            "longitude": round(float_lon, 4),
            "observation_time": float_time_str,
            "distance_km": distance_km,
            "time_difference_hours": time_diff_hours,
        },
        "depth_coverage": depth_coverage,
        "matched_depth_observations": matched_depth_observations,
        "message": msg,
    }

if __name__ == "__main__":
    from backend.services.real_argo_client import fetch_real_nearby_argo_floats, fetch_real_argo_profile_levels
    floats = fetch_real_nearby_argo_floats(12.5, 87.3)
    if floats:
        f = floats[0]
        levels = fetch_real_argo_profile_levels(f["platform_number"], f["time"])
        res = run_phase_3_spatial_temporal_matching(12.5, 87.3, "2024-07-09T14:54:09Z", f, levels)
        import json
        res_summary = {k: v for k, v in res.items() if k != "matched_depth_observations"}
        print(json.dumps(res_summary, indent=2))
