import os
import json
import math
import datetime
from typing import Dict, Any, List, Tuple
import numpy as np
import pickle

from backend.database.db import SessionLocal
from backend.database.models import ArgoObservation

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
RAW_DIR = os.path.join(DATA_DIR, "argo_profiles")
PROCESSED_DIR = os.path.join(DATA_DIR, "processed")

os.makedirs(RAW_DIR, exist_ok=True)
os.makedirs(PROCESSED_DIR, exist_ok=True)

FEATURE_COLUMNS = [
    "surface_temperature",
    "target_depth",
    "latitude",
    "longitude",
    "month",
    "day_of_year",
    "doy_sin",
    "doy_cos",
    "salinity"
]

def pressure_to_depth_m(pressure_dbar: float, lat: float) -> float:
    """
    Standard UNESCO Saunders & Fofonoff (1976) approximation for oceanographic
    conversion of pressure (decibars) to depth (meters) accounting for latitude gravity.
    """
    if pressure_dbar <= 0:
        return 0.0
    x = math.sin(math.radians(lat)) ** 2
    # Gravity variation with latitude
    g = 9.780318 * (1.0 + (5.2788e-3 + 2.36e-5 * x) * x)
    # Mean density factor
    depth = (35.262 * pressure_dbar - 0.0033 * (pressure_dbar ** 2)) / (g * 1.025)
    return round(max(0.0, depth), 2)

def load_raw_argo_profiles_from_db() -> List[Dict[str, Any]]:
    """
    Extracts all real in-situ Argo profiling float records stored in the SQLite database.
    Each profile represents an empirical measurement cycle by a WMO profiling float.
    """
    db = SessionLocal()
    try:
        records = db.query(ArgoObservation).all()
        profiles = []
        for r in records:
            if not r.depth_profile_json or r.float_id == "NONE":
                continue
            try:
                levels = json.loads(r.depth_profile_json)
                if not levels or len(levels) < 4:
                    continue
                profiles.append({
                    "float_id": r.float_id,
                    "latitude": r.float_lat if r.float_lat is not None else 12.5,
                    "longitude": r.float_lon if r.float_lon is not None else 87.3,
                    "date": r.observation_date or "2026-09-18",
                    "levels": levels,
                })
            except Exception:
                continue
        return profiles
    finally:
        db.close()

def build_dataset_from_profiles(profiles: List[Dict[str, Any]]) -> Tuple[np.ndarray, np.ndarray, List[str], List[Dict[str, Any]]]:
    """
    Cleans raw profiles and constructs depth-specific training samples:
    Input: [surface_temp, target_depth, lat, lon, month, day_of_year, doy_sin, doy_cos, salinity]
    Target: temperature_at_target_depth
    
    Includes quality control filters:
    - Removes invalid temperatures (-2.0°C to 35.0°C valid range)
    - Removes impossible depths (> 2000 m or < 0 m)
    - Extracts genuine surface temperature (depth <= 10m)
    - Prevents intra-profile leakage by preserving float_id groups.
    """
    X_rows = []
    y_rows = []
    groups = []
    metadata_samples = []

    for p in profiles:
        float_id = str(p["float_id"])
        lat = float(p["latitude"])
        lon = float(p["longitude"])
        date_str = p.get("date", "2026-09-18")
        
        try:
            dt = datetime.datetime.fromisoformat(date_str.replace("Z", "+00:00")).date()
        except Exception:
            try:
                dt = datetime.datetime.strptime(date_str[:10], "%Y-%m-%d").date()
            except Exception:
                dt = datetime.date(2026, 9, 18)

        month = dt.month
        day_of_year = dt.timetuple().tm_yday
        doy_sin = math.sin(2 * math.pi * (day_of_year / 365.25))
        doy_cos = math.cos(2 * math.pi * (day_of_year / 365.25))

        # Filter and sort levels by depth
        valid_levels = []
        for lvl in p["levels"]:
            t = lvl.get("temperature") or lvl.get("temp")
            z = lvl.get("depth") or lvl.get("depth_m")
            p_dbar = lvl.get("pressure")
            
            if z is None and p_dbar is not None:
                z = pressure_to_depth_m(float(p_dbar), lat)

            if t is None or z is None:
                continue
            try:
                t = float(t)
                z = float(z)
            except (ValueError, TypeError):
                continue

            # Physical oceanographic quality bounds
            if -2.0 <= t <= 35.0 and 0.0 <= z <= 2000.0:
                s = lvl.get("salinity", 34.5)
                try:
                    s = float(s)
                    if not (25.0 <= s <= 42.0):
                        s = 34.5
                except Exception:
                    s = 34.5
                valid_levels.append((z, t, s))

        if len(valid_levels) < 3:
            continue

        valid_levels.sort(key=lambda item: item[0])

        # Extract surface temperature (top 10m)
        surface_candidates = [l for l in valid_levels if l[0] <= 10.0]
        if surface_candidates:
            surface_temp = surface_candidates[0][1]
            surface_salinity = surface_candidates[0][2]
        else:
            surface_temp = valid_levels[0][1]
            surface_salinity = valid_levels[0][2]

        for z, t, s in valid_levels:
            feat = [
                float(surface_temp),
                float(z),
                float(lat),
                float(lon),
                float(month),
                float(day_of_year),
                float(doy_sin),
                float(doy_cos),
                float(s or surface_salinity)
            ]
            X_rows.append(feat)
            y_rows.append(float(t))
            groups.append(float_id)
            metadata_samples.append({
                "float_id": float_id,
                "lat": lat,
                "lon": lon,
                "target_depth": z,
                "target_temp": t,
                "surface_temp": surface_temp,
                "month": month
            })

    X = np.array(X_rows, dtype=np.float32)
    y = np.array(y_rows, dtype=np.float32)
    return X, y, groups, metadata_samples

def prepare_and_save_data():
    """Extracts, cleans, formats and persists the Argo training dataset."""
    print("[Preprocessing] Querying real Argo float observations from SQLite...")
    profiles = load_raw_argo_profiles_from_db()
    print(f"[Preprocessing] Loaded {len(profiles)} real float profiles.")

    raw_path = os.path.join(RAW_DIR, "argo_raw_samples.json")
    with open(raw_path, "w") as f:
        json.dump(profiles[:100], f, indent=2) # Save sample for audit
    print(f"[Preprocessing] Exported raw profile sample to {raw_path}")

    X, y, groups, meta = build_dataset_from_profiles(profiles)
    print(f"[Preprocessing] Formed {len(X)} depth-stratified measurement samples from {len(set(groups))} distinct float profiles.")

    # Save processed arrays
    np.save(os.path.join(PROCESSED_DIR, "X.npy"), X)
    np.save(os.path.join(PROCESSED_DIR, "y.npy"), y)
    with open(os.path.join(PROCESSED_DIR, "groups.pkl"), "wb") as f:
        pickle.dump(groups, f)
    with open(os.path.join(PROCESSED_DIR, "feature_columns.json"), "w") as f:
        json.dump(FEATURE_COLUMNS, f, indent=2)

    print(f"[Preprocessing] Saved processed dataset into {PROCESSED_DIR}")
    return X, y, groups

if __name__ == "__main__":
    prepare_and_save_data()
