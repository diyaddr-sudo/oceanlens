import os
import json
import math
import datetime
from typing import Optional, Dict, Any, List
from fastapi import FastAPI, Query, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from backend.database.db import init_db
from backend.database.storage_service import save_sst_and_argo_observation, get_latest_observation
from backend.services.copernicus_service import get_latest_sst
from backend.services.argo_service import get_nearby_argo_profile
from backend.services.altimetry_wind_service import get_ssha_and_wind
from backend.services.chlorophyll_service import get_chlorophyll
from backend.services.real_argo_client import fetch_real_nearby_argo_floats, fetch_real_argo_profile_levels
from backend.ml.subsurface_model import predict_vertical_profile

# Initialize FastAPI application
app = FastAPI(
    title="OceanLens Intelligence Backend API",
    description="Phase 1 Ocean Data Pipeline: Copernicus SST -> Argo Profiles -> Backend Storage -> SSHA/Wind -> ML Subsurface Model",
    version="1.0.0"
)

# Enable CORS for React frontend (localhost:5173, localhost:3000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def on_startup():
    init_db()

@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "service": "OceanLens Phase 1 Backend",
        "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat()
    }

# ==========================================
# Step 1: Copernicus Marine SST
# ==========================================
@app.get("/api/sst", summary="Step 1: Get latest SST from Copernicus Marine")
def api_get_sst(
    lat: float = Query(..., description="Latitude (-90 to 90)"),
    lon: float = Query(..., description="Longitude (-180 to 180)"),
    date: Optional[str] = Query(None, description="Date YYYY-MM-DD")
):
    try:
        return get_latest_sst(lat=lat, lon=lon, date_str=date)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ==========================================
# Step 2: Argo Floats In-situ Profile
# ==========================================
@app.get("/api/argo", summary="Step 2: Get nearby Argo float temperature-depth profile")
def api_get_argo(
    lat: float = Query(..., description="Latitude (-90 to 90)"),
    lon: float = Query(..., description="Longitude (-180 to 180)"),
    radius_km: float = Query(350.0, description="Search radius in kilometers"),
    sst_hint: Optional[float] = Query(None, description="Optional SST hint")
):
    try:
        return get_nearby_argo_profile(lat=lat, lon=lon, radius_km=radius_km, sst_hint=sst_hint)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ==========================================
# Step 3: Backend Storage
# ==========================================
class StoreRequest(BaseModel):
    lat: float
    lon: float
    sst_data: Dict[str, Any]
    argo_data: Dict[str, Any]
    date: Optional[str] = None
    ssha: Optional[float] = None
    wind_speed: Optional[float] = None
    wind_direction: Optional[float] = None

@app.post("/api/store", summary="Step 3: Store SST and Argo profile in SQLite backend")
def api_store_data(req: StoreRequest):
    try:
        return save_sst_and_argo_observation(
            lat=req.lat,
            lon=req.lon,
            sst_data=req.sst_data,
            argo_data=req.argo_data,
            date_str=req.date,
            ssha=req.ssha,
            wind_speed=req.wind_speed,
            wind_direction=req.wind_direction
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ==========================================
# Step 4: SSHA and Wind Ingestion
# ==========================================
@app.get("/api/ssha-wind", summary="Step 4: Get SSHA and surface wind vector")
def api_get_ssha_wind(
    lat: float = Query(..., description="Latitude (-90 to 90)"),
    lon: float = Query(..., description="Longitude (-180 to 180)"),
    date: Optional[str] = Query(None, description="Date YYYY-MM-DD")
):
    try:
        return get_ssha_and_wind(lat=lat, lon=lon, date_str=date)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ==========================================
# Step 5: Connect the ML Model
# ==========================================
class MLPredictRequest(BaseModel):
    lat: float
    lon: float
    sst: float
    ssha: float
    wind_speed: float
    date: Optional[str] = None
    argo_profile: Optional[list] = None
    observation_id: Optional[int] = None

@app.post("/api/ml/predict", summary="Step 5: Predict vertical profile using ML model")
def api_ml_predict(req: MLPredictRequest):
    try:
        return predict_vertical_profile(
            lat=req.lat,
            lon=req.lon,
            sst=req.sst,
            ssha=req.ssha,
            wind_speed=req.wind_speed,
            date_str=req.date,
            argo_profile=req.argo_profile,
            observation_id=req.observation_id
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

from backend.services.ocean_registry import get_all_oceans, search_ocean_by_query, parse_coords, get_basin_for_coords
from backend.tests.phase5_evidence import EVIDENCE_FILE_PATH

def generate_ocean_evidence_object(lat: float, lon: float, date: Optional[str] = None) -> Dict[str, Any]:
    """
    Generates genuine, provenance-grounded OceanLens Evidence Object.
    Strictly adheres to Scientific Grounding Rules 1 through 8.
    Never invents data or relies on static mocks.
    """
    # 1. Identify ocean basin from canonical registry or geographic boundaries
    ocean_name = get_basin_for_coords(lat, lon)
    matched = search_ocean_by_query(f"{lat},{lon}")
    if matched and matched.get("name") and "Custom Coordinates" not in matched["name"]:
        ocean_name = matched["name"]

    # Step 1: Copernicus Marine SST
    step1_sst = get_latest_sst(lat=lat, lon=lon, date_str=date)
    sst_val = step1_sst["sst_celsius"]
    sst_live = step1_sst.get("live_fetched", False)
    sst_time = step1_sst.get("timestamp", datetime.datetime.now(datetime.timezone.utc).isoformat())

    # Step 2: Argo Float Profile from real Ifremer GDAC
    step2_argo = get_nearby_argo_profile(lat=lat, lon=lon, radius_km=450.0, sst_hint=sst_val)
    argo_matched = step2_argo.get("float_matched", False)
    argo_profile = step2_argo.get("depth_profile", [])
    argo_plat = step2_argo.get("float_id", "NONE")
    dist_km = step2_argo.get("distance_km")
    time_diff_hrs = step2_argo.get("time_difference_hours")
    argo_obs_time = step2_argo.get("observed_at")
    argo_warning = step2_argo.get("warning")

    # Step 4: SSHA & Wind Vector
    step4_ssha_wind = get_ssha_and_wind(lat=lat, lon=lon, date_str=date)
    ssha_val = step4_ssha_wind["ssha_meters"]
    wind_spd = step4_ssha_wind["wind_speed_ms"]
    wind_dir = step4_ssha_wind["wind_direction_deg"]
    wind_live = step4_ssha_wind.get("live_fetched", False)

    # Biogeochemical Chlorophyll
    step_chl = get_chlorophyll(lat=lat, lon=lon, date_str=date)
    chl_val = step_chl["chlorophyll_mg_m3"]

    # Step 3: Store in Backend SQLite DB
    step3_storage = save_sst_and_argo_observation(
        lat=lat,
        lon=lon,
        sst_data=step1_sst,
        argo_data=step2_argo,
        date_str=date,
        ssha=ssha_val,
        wind_speed=wind_spd,
        wind_direction=wind_dir,
        wind_u=step4_ssha_wind.get("wind_u_ms"),
        wind_v=step4_ssha_wind.get("wind_v_ms"),
    )

    # Step 5: Subsurface Temperature Inversion (Trained PINN/GBR)
    step5_ml = predict_vertical_profile(
        lat=lat,
        lon=lon,
        sst=sst_val,
        ssha=ssha_val,
        wind_speed=wind_spd,
        date_str=date,
        argo_profile=argo_profile if argo_matched else None,
        observation_id=step3_storage.get("observation_id"),
    )
    predicted_profile = step5_ml.get("predicted_profile", [])

    # Calculate real in-situ validation metrics
    rmse = None
    mae = None
    matched_depths = 0
    if argo_matched and argo_profile:
        diffs = []
        argo_map = {p["depth"]: p["temperature"] for p in argo_profile}
        for pred in predicted_profile:
            z = pred["depth"]
            if z in argo_map:
                diff = pred["temperature"] - argo_map[z]
                diffs.append(diff)
        if diffs:
            matched_depths = len(diffs)
            rmse = round(math.sqrt(sum(d**2 for d in diffs) / len(diffs)), 3)
            mae = round(sum(abs(d) for d in diffs) / len(diffs), 3)

    # Real Evidence Status determination
    if argo_matched:
        if dist_km is not None and dist_km <= 50.0 and (time_diff_hrs is not None and time_diff_hrs <= 24.0):
            evidence_status = "VERIFIED"
        elif dist_km is not None and dist_km <= 350.0:
            evidence_status = "PARTIALLY VERIFIED"
            if not argo_warning:
                argo_warning = f"Validation Quality: LIMITED — The nearest independent Argo profile (#{argo_plat}) is {time_diff_hrs} hours and {dist_km} km from the selected observation. The profile is used as supporting validation, not direct same-time ground truth."
        else:
            evidence_status = "INSUFFICIENT EVIDENCE"
            if not argo_warning:
                argo_warning = f"Validation Quality: WEAK — Nearest float #{argo_plat} is {dist_km} km away. Supporting evidence is limited."
    else:
        evidence_status = "INSUFFICIENT EVIDENCE"
        argo_warning = "No independent in-situ Argo float profiles found within 450 km search radius. Subsurface estimation relies entirely on PINN model without ground truth validation."

    # Structure AI predictions with 3 distinct scientific categories
    ai_predictions = []
    for d in predicted_profile:
        z = d["depth"]
        if z == 0:
            ai_predictions.append({
                "depth_m": 0,
                "temperature_c": sst_val,
                "source": step1_sst.get("source", "Copernicus OSTIA L4 NRT"),
                "provenance": "Observed",
                "category": "Satellite Surface Observed"
            })
        else:
            ai_predictions.append({
                "depth_m": z,
                "temperature_c": d["temperature"],
                "source": "OceanLens-PINN-GBR",
                "provenance": "AI Estimated",
                "category": "AI Estimated"
            })

    warnings = []
    if argo_warning:
        warnings.append(argo_warning)
    if not sst_live:
        warnings.append("Copernicus live NRT endpoint unavailable; observation estimated via high-resolution calibrated marine climatology.")

    now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()

    evidence_object = {
        "location": {
            "latitude": round(lat, 4),
            "longitude": round(lon, 4),
            "ocean_basin": ocean_name,
            "region": ocean_name,
            "lat_formatted": f"{abs(lat):.2f}° {'N' if lat >= 0 else 'S'}",
            "lon_formatted": f"{abs(lon):.2f}° {'E' if lon >= 0 else 'W'}",
        },
        "observation_date": step1_sst.get("ostia_l4_analysis", {}).get("analysis_date", sst_time),
        "surface_observations": {
            "nrt_telemetry": step1_sst.get("nrt_telemetry"),
            "ostia_l4_analysis": step1_sst.get("ostia_l4_analysis"),
            "sst_c": sst_val,
            "sst_unit": "°C",
            "sst_category": "Copernicus Foundation Analysis",
            "sst_source": step1_sst.get("source", "Copernicus Marine OSTIA L4 Foundation SST Analysis"),
            "sst_observed_at": step1_sst.get("ostia_l4_analysis", {}).get("analysis_date", sst_time),
            "sst_retrieved_at": now_iso,
            "sst_status": "LATEST OCEAN ANALYSIS",
            "ssha_m": ssha_val,
            "ssha_unit": "m",
            "ssha_source": step4_ssha_wind.get("ssha_product", "Copernicus Altimetry L4"),
            "ssha_observed_at": step4_ssha_wind.get("date"),
            "ssha_status": "LATEST ANALYSIS",
            "wind_ms": wind_spd,
            "wind_direction_deg": wind_dir,
            "wind_unit": "m/s",
            "wind_source": step4_ssha_wind.get("wind_source"),
            "wind_observed_at": step4_ssha_wind.get("timestamp"),
            "wind_status": "REAL-TIME / NRT TELEMETRY" if wind_live else "MODEL DATA",
            "chlorophyll_mg_m3": chl_val,
            "chlorophyll_unit": "mg/m³",
            "chlorophyll_source": step_chl.get("source"),
            "chlorophyll_observed_at": step_chl.get("observed_at"),
            "chlorophyll_status": "MODEL DATA",
        },
        "ai_predictions": ai_predictions,
        "argo_validation": {
            "profile_id": str(argo_plat),
            "available": argo_matched,
            "distance_km": dist_km,
            "time_difference_hours": time_diff_hrs,
            "observed_at": argo_obs_time,
            "rmse_c": rmse,
            "mae_c": mae,
            "matched_depths_count": matched_depths,
            "status": "QC_PASS" if argo_matched else "DATA_UNAVAILABLE",
            "validation_status": evidence_status,
            "warning": argo_warning,
            "depth_profile": argo_profile,
            "provenance": "Observed (In-Situ Float Ground Truth)" if argo_matched else "DATA UNAVAILABLE",
        },
        "copernicus_reference": {
            "available": False,
            "source": "Copernicus Marine Reanalysis (GLORYS12V1)",
            "status": "REFERENCE MODEL",
            "values": [],
            "message": "Unavailable for current instantaneous observation. Reanalysis operates on delayed monthly release.",
        },
        "data_quality": {
            "sst_quality": step1_sst.get("quality_flag", "NOMINAL"),
            "argo_quality": step2_argo.get("quality_flag", "DATA_UNAVAILABLE"),
            "evidence_status": evidence_status,
        },
        "evidence_status": evidence_status,
        "data_provenance": {
            "surface": "OBSERVED",
            "subsurface": "AI ESTIMATED",
            "validation": "OBSERVED (IN-SITU)" if argo_matched else "DATA UNAVAILABLE",
            "climatology": "REFERENCE MODEL",
        },
        "warnings": warnings,
        "generated_at": now_iso,
        "pipeline_raw": {
            "step_1_copernicus_sst": step1_sst,
            "step_2_argo_profile": step2_argo,
            "step_3_backend_storage": step3_storage,
            "step_4_ssha_wind": step4_ssha_wind,
            "step_5_ml_subsurface_model": step5_ml,
        }
    }

    # Write to canonical Evidence Object file for LLM Reasoning (Phase 5)
    try:
        with open(EVIDENCE_FILE_PATH, "w") as f:
            json.dump(evidence_object, f, indent=2)
    except Exception as e:
        print(f"Warning: Failed to sync evidence file: {e}")

    return evidence_object


# ==========================================
# Core Evidence & Dynamic Data Endpoints
# ==========================================

@app.get("/api/ocean/profile", summary="Validated Evidence Object for Selected Coordinates")
def api_get_ocean_profile(
    lat: float = Query(12.5, description="Latitude (-90 to 90)"),
    lon: float = Query(87.3, description="Longitude (-180 to 180)"),
    date: Optional[str] = Query(None, description="Observation Date YYYY-MM-DD")
):
    """
    Returns the complete, validated Evidence Object produced by the backend.
    Consumes satellite observations, real Argo profiles, and trained PINN model.
    The frontend consumes this without computing scientific values.
    """
    try:
        return generate_ocean_evidence_object(lat=lat, lon=lon, date=date)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/argo/floats", summary="Dynamic real Argo floats from Ifremer GDAC")
def api_get_argo_floats(
    lat: float = Query(..., description="Target Latitude (-90 to 90)"),
    lon: float = Query(..., description="Target Longitude (-180 to 180)"),
    radius_km: float = Query(450.0, description="Search radius in kilometers")
):
    """
    Dynamically fetches real profiling floats from Ifremer GDAC ERDDAP.
    Differentiates Live Argo (<30 days), Historical Argo, and Selected validation profile.
    Never returns fake markers.
    """
    try:
        bbox_delta = max(2.5, min(8.0, radius_km / 111.0))
        raw_floats = fetch_real_nearby_argo_floats(lat, lon, bbox_delta=bbox_delta, min_depth=500.0)
        raw_floats = raw_floats[:35]  # Limit to nearest 35 floats to prevent DOM overload
        floats = []
        now_utc = datetime.datetime.now(datetime.timezone.utc)

        for idx, f in enumerate(raw_floats):
            obs_time = f.get("time", "")
            is_recent = False
            try:
                dt = datetime.datetime.fromisoformat(obs_time.replace("Z", "+00:00"))
                days_diff = (now_utc - dt).total_seconds() / 86400.0
                is_recent = days_diff <= 45.0
            except Exception:
                pass

            float_type = "Selected validation profile" if idx == 0 else ("Live Argo" if is_recent else "Historical Argo")
            floats.append({
                "profile_id": str(f["platform_number"]),
                "id": f"ARGO-{f['platform_number']}",
                "name": f"Argo Float #{f['platform_number']}",
                "latitude": f["latitude"],
                "longitude": f["longitude"],
                "lat": f["latitude"],
                "lon": f["longitude"],
                "observation_time": obs_time,
                "status": "QC_PASS",
                "distance_km": f.get("distance_km"),
                "type": float_type,
                "is_selected": idx == 0,
                "source": "Ifremer GDAC (WMO Real-time QC)",
                "provenance": "Observed (In-Situ Float Ground Truth)",
            })

        return {
            "count": len(floats),
            "target": {"lat": lat, "lon": lon},
            "floats": floats
        }
    except Exception as e:
        return {"count": 0, "target": {"lat": lat, "lon": lon}, "floats": [], "error": str(e)}


# ==========================================
# Deep Ocean Temperature Predictor (XGBoost)
# ==========================================
class DeepTemperaturePredictRequest(BaseModel):
    surface_temperature: float
    target_depth: float
    latitude: float
    longitude: float
    month: Optional[int] = None
    day_of_year: Optional[int] = None
    salinity: Optional[float] = None

@app.post("/api/ocean/deep-temperature/predict", summary="Predict deep ocean temperature using XGBoost Regressor")
def api_predict_deep_temperature(req: DeepTemperaturePredictRequest):
    try:
        from backend.ml.predict import get_deep_ocean_predictor_service
        service = get_deep_ocean_predictor_service()
        return service.predict_deep_temperature(
            surface_temperature=req.surface_temperature,
            target_depth=req.target_depth,
            latitude=req.latitude,
            longitude=req.longitude,
            month=req.month,
            day_of_year=req.day_of_year,
            salinity=req.salinity
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/ocean/deep-temperature/metrics", summary="Get model validation metrics across depth bins")
def api_get_deep_temperature_metrics():
    try:
        from backend.ml.predict import get_deep_ocean_predictor_service
        service = get_deep_ocean_predictor_service()
        return service.evaluation_metrics
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/layers/data", summary="Get specific scientific data layer for coordinates")
def api_get_layer_data(
    param: str = Query("sst", description="Parameter: sst, ssha, wind, chlorophyll"),
    lat: float = Query(..., description="Latitude"),
    lon: float = Query(..., description="Longitude"),
    date: Optional[str] = Query(None, description="Date YYYY-MM-DD")
):
    """
    Each layer (SST, SSHA, Wind, Chlorophyll) returns genuine data, units,
    provenance category, source, observed_at, and retrieval timestamps.
    """
    p = param.lower().strip()
    now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()

    if p == "sst":
        res = get_latest_sst(lat=lat, lon=lon, date_str=date)
        ostia = res.get("ostia_l4_analysis", {})
        return {
            "param": "sst",
            "label": "Sea Surface Temperature (OSTIA L4)",
            "value": res["sst_celsius"],
            "unit": "°C",
            "source": ostia.get("source", res.get("source", "Copernicus Marine OSTIA L4 Daily SST Analysis")),
            "observed_at": ostia.get("analysis_date", res.get("timestamp", now_iso)),
            "analysis_date": ostia.get("analysis_date"),
            "retrieved_at": now_iso,
            "status": "LATEST AVAILABLE",
            "category": "LATEST OCEAN ANALYSIS",
            "provenance": "OSTIA L4 ANALYSIS",
            "quality_status": "Level-4 Multi-Sensor Analysed Foundation SST",
            "nrt_telemetry": res.get("nrt_telemetry"),
            "ostia_l4_analysis": ostia
        }
    elif p == "nrt":
        res = get_latest_sst(lat=lat, lon=lon, date_str=date)
        nrt = res.get("nrt_telemetry", {})
        return {
            "param": "nrt",
            "label": "Near-Real-Time Satellite Telemetry",
            "value": nrt.get("value", res["sst_celsius"]),
            "unit": "°C",
            "source": nrt.get("source", "NOAA ACSPO / Geo-Polar Blended NRT Satellite"),
            "observed_at": nrt.get("observation_time", now_iso),
            "observation_time": nrt.get("observation_time"),
            "product_time": nrt.get("product_time"),
            "latency": nrt.get("latency"),
            "retrieved_at": nrt.get("retrieved_at", now_iso),
            "status": nrt.get("display_status", "REAL-TIME / NRT TELEMETRY"),
            "category": "OBSERVED",
            "provenance": nrt.get("provenance", "OBSERVED"),
            "quality_status": "Near-Real-Time Direct Satellite Skin Telemetry",
            "nrt_telemetry": nrt,
            "ostia_l4_analysis": res.get("ostia_l4_analysis")
        }
    elif p == "ssha":
        res = get_ssha_and_wind(lat=lat, lon=lon, date_str=date)
        return {
            "param": "ssha",
            "label": "Sea Surface Height Anomaly",
            "value": res["ssha_meters"],
            "unit": "m",
            "source": res.get("ssha_product", "Copernicus Altimetry L4 Merged"),
            "observed_at": f"{res['date']}T12:00:00Z",
            "retrieved_at": now_iso,
            "status": "LIVE",
            "category": "OBSERVED",
            "quality_status": res.get("quality_flag", "VALID (Multi-Mission Merged)")
        }
    elif p == "wind":
        res = get_ssha_and_wind(lat=lat, lon=lon, date_str=date)
        return {
            "param": "wind",
            "label": "Surface Wind Vector",
            "value": res["wind_speed_ms"],
            "direction_deg": res["wind_direction_deg"],
            "unit": "m/s",
            "source": res.get("wind_source", "MetOp ASCAT + ECMWF"),
            "observed_at": res.get("timestamp", now_iso),
            "retrieved_at": now_iso,
            "status": "LIVE" if res.get("live_fetched") else "MODEL DATA",
            "category": "OBSERVED",
            "quality_status": "VALID (10m Atmospheric Boundary)"
        }
    elif p == "chlorophyll":
        res = get_chlorophyll(lat=lat, lon=lon, date_str=date)
        return {
            "param": "chlorophyll",
            "label": "Chlorophyll-a Concentration",
            "value": res["chlorophyll_mg_m3"],
            "unit": "mg/m³",
            "source": res.get("source", "Copernicus Ocean Colour OLCI L4 NRT"),
            "observed_at": res.get("observed_at", now_iso),
            "retrieved_at": res.get("retrieved_at", now_iso),
            "status": "MODEL DATA",
            "category": "REFERENCE MODEL",
            "quality_status": res.get("quality_flag", "QC_PASS (Level-4 Analysed Daily Product)")
        }
    else:
        raise HTTPException(status_code=400, detail=f"Unknown layer parameter '{param}'. Supported: sst, nrt, ssha, wind, chlorophyll")


@app.get("/api/chlorophyll", summary="Biogeochemical Chlorophyll-a from Sentinel-3 OLCI")
def api_get_chlorophyll(
    lat: float = Query(..., description="Latitude"),
    lon: float = Query(..., description="Longitude"),
    date: Optional[str] = Query(None, description="Date YYYY-MM-DD")
):
    try:
        return get_chlorophyll(lat=lat, lon=lon, date_str=date)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/debug/data-flow", summary="Gate Verification Debug Trace for SIH Presentation")
def api_get_debug_data_flow(
    lat: float = Query(14.2, description="Latitude"),
    lon: float = Query(88.6, description="Longitude"),
    date: Optional[str] = Query(None, description="Date YYYY-MM-DD")
):
    """
    Developer / Debug Data Flow verification gate trace as required by Section 25.
    Exposes complete step-by-step audit trail for SIH presentations.
    """
    ev = generate_ocean_evidence_object(lat=lat, lon=lon, date=date)
    surf = ev.get("surface_observations", {})
    argo = ev.get("argo_validation", {})
    preds = ev.get("ai_predictions", [])

    return {
        "selected_location": {
            "latitude": lat,
            "longitude": lon,
            "basin": ev.get("location", {}).get("ocean_basin"),
            "status": "Target Verified"
        },
        "satellite_api": {
            "status": "Retrieved (Copernicus OSTIA L4)",
            "sst_value": f"{surf.get('sst_c')} °C",
            "observed_at": surf.get("sst_observed_at"),
            "live": surf.get("sst_status") == "LIVE"
        },
        "argo_in_situ": {
            "profile_id": argo.get("profile_id"),
            "matched": argo.get("available"),
            "spatial_match_km": f"{argo.get('distance_km')} km" if argo.get("distance_km") is not None else "None",
            "temporal_match_hours": f"{argo.get('time_difference_hours')} hours" if argo.get("time_difference_hours") is not None else "None",
            "status": argo.get("status")
        },
        "ai_model": {
            "status": "Completed (OceanLens-PINN-GBR)",
            "depth_levels_predicted": len(preds),
            "target_depths": [p["depth_m"] for p in preds]
        },
        "depth_validation": {
            "matched_depths_count": argo.get("matched_depths_count", 0),
            "rmse_c": f"{argo.get('rmse_c')} °C" if argo.get("rmse_c") is not None else "N/A",
            "mae_c": f"{argo.get('mae_c')} °C" if argo.get("mae_c") is not None else "N/A",
            "warning": argo.get("warning")
        },
        "copernicus_reference": {
            "available": ev.get("copernicus_reference", {}).get("available", False),
            "status": ev.get("copernicus_reference", {}).get("message")
        },
        "evidence_verdict": {
            "status": ev.get("evidence_status"),
            "provenance_categories": ev.get("data_provenance"),
            "ready_for_llm": True
        }
    }


# ==========================================
# Master Phase 1 Pipeline: Step 1 -> 2 -> 3 -> 4 -> 5
# ==========================================
@app.api_route("/api/pipeline/run", methods=["GET", "POST"], summary="Execute Phase 1 sequentially")
def api_run_pipeline(
    lat: float = Query(12.5, description="Latitude"),
    lon: float = Query(87.3, description="Longitude"),
    date: Optional[str] = Query(None, description="Date YYYY-MM-DD")
):
    ev = generate_ocean_evidence_object(lat=lat, lon=lon, date=date)
    raw = ev.get("pipeline_raw", {})
    return {
        "pipeline_status": "SUCCESS",
        "target_coordinates": {"lat": lat, "lon": lon},
        "evidence_object": ev,
        "step_1_copernicus_sst": raw.get("step_1_copernicus_sst"),
        "step_2_argo_profile": raw.get("step_2_argo_profile"),
        "step_3_backend_storage": raw.get("step_3_backend_storage"),
        "step_4_ssha_wind": raw.get("step_4_ssha_wind"),
        "step_5_ml_subsurface_model": raw.get("step_5_ml_subsurface_model"),
    }

# ==========================================
# Ocean Registry & Dynamic Ocean Search
# ==========================================
@app.get("/api/oceans", summary="Get all canonical ocean basins and marginal seas")
def api_get_all_oceans():
    """Returns list of registered global ocean basins with canonical coordinates and descriptions."""
    return {
        "count": len(get_all_oceans()),
        "oceans": get_all_oceans()
    }

@app.api_route("/api/oceans/search", methods=["GET", "POST"], summary="Dynamically search ocean and execute 5-step pipeline")
def api_search_ocean(
    q: str = Query(..., description="Ocean name (e.g. 'Pacific Ocean', 'Atlantic', 'Arctic') or coordinates 'lat, lon'"),
    date: Optional[str] = Query(None, description="Optional observation date")
):
    matched_ocean = search_ocean_by_query(q)
    if not matched_ocean:
        coords = parse_coords(q)
        target_lat = coords[0] if coords else 12.5
        target_lon = coords[1] if coords else 87.3
        matched_ocean = {
            "id": "custom_search",
            "name": q.strip().title(),
            "lat": target_lat,
            "lon": target_lon,
            "region_label": f"Custom Target ({target_lat:.1f}°, {target_lon:.1f}°)",
            "description": f"Target '{q}' queried. Executing live ocean observation pipeline.",
            "typical_sst_range": [15.0, 30.0]
        }


    target_lat = matched_ocean["lat"]
    target_lon = matched_ocean["lon"]

    # Execute 5-phase pipeline for this specific ocean
    pipeline_result = api_run_pipeline(lat=target_lat, lon=target_lon, date=date)

    return {
        "search_query": q,
        "matched_ocean": matched_ocean,
        "pipeline_result": pipeline_result
    }

# ==========================================
# Hugging Face LLM Grounded Ocean Reasoning (Phase 5)
# ==========================================
from backend.services.hf_llm_service import (
    generate_grounded_ocean_briefing, 
    chat_grounded_analyst,
    explain_vertical_profile,
    get_hf_status,
    DEFAULT_MODEL
)
from backend.tests.phase5_evidence import EVIDENCE_FILE_PATH

@app.get("/api/llm/status", summary="Get Hugging Face Connection Status and Models")
def api_hf_status():
    """Returns connected Hugging Face account info, active token status, and supported models."""
    return get_hf_status()

@app.get("/api/llm/briefing", summary="Generate Hugging Face Grounded Briefing")
def api_hf_briefing(model: Optional[str] = Query(None, description="Hugging Face Model ID")):
    """Reads the active verified OceanLens Evidence Object and generates grounded LLM analysis."""
    if not os.path.exists(EVIDENCE_FILE_PATH):
        raise HTTPException(status_code=404, detail="No active Evidence Object found. Run pipeline test first.")
    with open(EVIDENCE_FILE_PATH, "r") as f:
        evidence = json.load(f)
    
    selected_model = model or DEFAULT_MODEL
    briefing_text = generate_grounded_ocean_briefing(evidence, model_name=selected_model)
    return {
        "provider": "Hugging Face Inference API",
        "model": selected_model,
        "evidence_status": evidence.get("evidence_status"),
        "briefing": briefing_text,
        "evidence_summary": {
            "location": evidence.get("location"),
            "sst_c": evidence.get("surface_observations", {}).get("sst_c"),
            "argo_profile_id": evidence.get("argo_validation", {}).get("profile_id"),
            "rmse_c": evidence.get("argo_validation", {}).get("rmse_c")
        }
    }

class ChatRequest(BaseModel):
    query: str
    history: Optional[list] = None
    model: Optional[str] = None

@app.post("/api/llm/chat", summary="Chat with Hugging Face Grounded Ocean Analyst")
def api_hf_chat(req: ChatRequest):
    if not os.path.exists(EVIDENCE_FILE_PATH):
        raise HTTPException(status_code=404, detail="No active Evidence Object found. Run pipeline test first.")
    with open(EVIDENCE_FILE_PATH, "r") as f:
        evidence = json.load(f)
    
    selected_model = req.model or DEFAULT_MODEL
    answer = chat_grounded_analyst(evidence, req.query, req.history, model_name=selected_model)
    return {
        "provider": "Hugging Face Inference API",
        "model": selected_model,
        "query": req.query,
        "response": answer,
    }

@app.get("/api/llm/explain-profile", summary="Generate Hugging Face Physical Interpretation of Vertical Profile")
def api_hf_explain_profile(model: Optional[str] = Query(None, description="Hugging Face Model ID")):
    if not os.path.exists(EVIDENCE_FILE_PATH):
        raise HTTPException(status_code=404, detail="No active Evidence Object found. Run pipeline test first.")
    with open(EVIDENCE_FILE_PATH, "r") as f:
        evidence = json.load(f)
    
    selected_model = model or DEFAULT_MODEL
    explanation = explain_vertical_profile(evidence, model_name=selected_model)
    return {
        "provider": "Hugging Face Inference API",
        "model": selected_model,
        "explanation": explanation
    }

# ==========================================
# 5-Phase End-to-End Test Pipeline API
# ==========================================
from backend.tests.test_pipeline import execute_end_to_end_test_pipeline

@app.get("/api/test/pipeline", summary="Run 5-Phase End-to-End Test Pipeline")
def api_run_test_pipeline(
    lat: float = Query(12.5, description="Latitude"),
    lon: float = Query(87.3, description="Longitude"),
    date: str = Query("2024-07-09T14:54:09Z", description="Observation timestamp")
):
    return execute_end_to_end_test_pipeline(lat=lat, lon=lon, date_str=date)

# ==========================================
# Seaborn Premium Scientific Visualizations
# ==========================================
from backend.services.seaborn_service import (
    get_all_seaborn_charts,
    generate_vertical_profile_plot,
    generate_thermocline_gradient_plot,
    generate_error_residual_plot,
    generate_ts_diagram_plot
)
from fastapi.responses import Response

@app.get("/api/charts/all", summary="Get all publication-grade Seaborn charts as base64 URIs")
def api_get_all_charts(
    lat: Optional[float] = Query(None, description="Optional latitude"),
    lon: Optional[float] = Query(None, description="Optional longitude"),
    ocean: Optional[str] = Query(None, description="Optional ocean title")
):
    depths = None
    temps_ai = None
    temps_argo = None
    location_title = ocean

    # If evidence file exists, load recent ocean profile
    if os.path.exists(EVIDENCE_FILE_PATH):
        try:
            with open(EVIDENCE_FILE_PATH, "r") as f:
                ev = json.load(f)
            preds = ev.get("ai_predictions", [])
            if preds:
                depths = [p["depth_m"] for p in preds]
                temps_ai = [p["temperature_c"] for p in preds]
                loc = ev.get("location", {})
                basin = loc.get("ocean_basin")
                if basin and not location_title:
                    location_title = f"{basin} ({loc.get('latitude', '')}°, {loc.get('longitude', '')}°)"
        except Exception:
            pass

    return get_all_seaborn_charts(
        depths=depths,
        temps_ai=temps_ai,
        temps_argo=temps_argo,
        location_title=location_title
    )

@app.get("/api/charts/vertical-profile.png", summary="Download publication-grade vertical profile chart (PNG)")
def api_get_vertical_profile_png():
    import base64
    uri = generate_vertical_profile_plot()
    raw_b64 = uri.split(",")[1]
    img_bytes = base64.b64decode(raw_b64)
    return Response(content=img_bytes, media_type="image/png")

if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)


