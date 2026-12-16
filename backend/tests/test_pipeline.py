import sys
import os
import argparse
import datetime
import json
import logging

# Configure pipeline logger
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)]
)
logger = logging.getLogger("OceanLensTestPipeline")

from backend.tests.phase1_availability import run_phase_1_availability_check
from backend.tests.phase2_quality import run_phase_2_quality_check
from backend.tests.phase3_matching import run_phase_3_spatial_temporal_matching
from backend.tests.phase4_ml_validation import run_phase_4_ml_validation
from backend.tests.phase5_evidence import build_oceanlens_evidence_object, EVIDENCE_FILE_PATH
from backend.services.real_argo_client import fetch_real_nearby_argo_floats, fetch_real_argo_profile_levels
from backend.services.copernicus_service import get_latest_sst
from backend.services.altimetry_wind_service import get_ssha_and_wind

def execute_end_to_end_test_pipeline(
    lat: float = 12.5,
    lon: float = 87.3,
    date_str: str = "2024-07-09T14:54:09Z"
) -> dict:
    logger.info("==================================================")
    logger.info(f"STARTING OCEANLENS TEST PIPELINE FOR ({lat}°N, {lon}°E)")
    logger.info("==================================================")

    # ----------------------------------------------------
    # PHASE 1 — DATA AVAILABILITY CHECK
    # ----------------------------------------------------
    logger.info("[PHASE 1] Executing Data Availability Check...")
    p1 = run_phase_1_availability_check(lat, lon, date_str)
    logger.info(f"[PHASE 1] Result: {p1['status']} | Argo: {p1['data_sources']['argo']} (REAL) | Copernicus Live: {p1['data_sources']['copernicus']}")

    # ----------------------------------------------------
    # FETCH DATASETS FOR PHASE 2 & 3
    # ----------------------------------------------------
    # 1. Fetch satellite surface observations
    logger.info("[DATA INGESTION] Ingesting surface forcing parameters...")
    sst_obj = get_latest_sst(lat, lon, date_str)
    ssha_wind_obj = get_ssha_and_wind(lat, lon, date_str)
    surface_obs = {
        "sst": sst_obj["sst_celsius"],
        "ssha": ssha_wind_obj["ssha_meters"],
        "wind_speed": ssha_wind_obj["wind_speed_ms"],
        "wind_direction": ssha_wind_obj["wind_direction_deg"],
    }
    logger.info(f"[DATA INGESTION] Surface Forcing: SST={surface_obs['sst']}°C, SSHA={surface_obs['ssha']}m, Wind={surface_obs['wind_speed']}m/s")

    # 2. Fetch real Argo in-situ float data from Ifremer GDAC
    logger.info("[DATA INGESTION] Querying Ifremer GDAC for real nearby Argo float profiles...")
    real_floats = fetch_real_nearby_argo_floats(lat, lon, bbox_delta=4.0, min_depth=800.0)
    selected_float = real_floats[0] if real_floats else None
    
    raw_levels = []
    if selected_float:
        logger.info(f"[DATA INGESTION] Matched Real Float {selected_float['platform_number']} at {selected_float['distance_km']} km (Timestamp: {selected_float['time']})")
        raw_levels = fetch_real_argo_profile_levels(selected_float["platform_number"], selected_float["time"])
        logger.info(f"[DATA INGESTION] Retrieved {len(raw_levels)} raw in-situ depth-temperature measurements.")
    else:
        logger.warning("[DATA INGESTION] No real Argo floats found within bounding box.")

    # ----------------------------------------------------
    # PHASE 2 — DATA QUALITY CHECK
    # ----------------------------------------------------
    logger.info("[PHASE 2] Executing Data Quality & Scientific QC Check...")
    p2 = run_phase_2_quality_check(
        lat=lat,
        lon=lon,
        sst_val=surface_obs["sst"],
        argo_levels=raw_levels,
        timestamp_str=selected_float["time"] if selected_float else None
    )
    logger.info(f"[PHASE 2] Result: {p2['status']} | Valid levels: {p2['valid_measurements_count']} | Rejected: {p2['rejected_records']}")

    # ----------------------------------------------------
    # PHASE 3 — SPATIAL + TEMPORAL MATCHING
    # ----------------------------------------------------
    logger.info("[PHASE 3] Executing Spatial and Temporal Matching...")
    p3 = run_phase_3_spatial_temporal_matching(
        target_lat=lat,
        target_lon=lon,
        target_date_str=date_str,
        selected_float_meta=selected_float if selected_float else {"latitude": 0, "longitude": 0, "time": "", "platform_number": "NONE"},
        cleaned_measurements=p2["cleaned_argo_levels"],
        max_distance_km=350.0
    )
    logger.info(f"[PHASE 3] Result: {p3['status']} | Distance: {p3['selected_argo_profile']['distance_km']} km | Time gap: {p3['selected_argo_profile']['time_difference_hours']} hrs")

    # ----------------------------------------------------
    # PHASE 4 — ML PREDICTION VALIDATION
    # ----------------------------------------------------
    logger.info("[PHASE 4] Executing ML Subsurface Prediction Validation...")
    p4 = run_phase_4_ml_validation(
        lat=lat,
        lon=lon,
        sst_val=surface_obs["sst"],
        ssha_val=surface_obs["ssha"],
        wind_val=surface_obs["wind_speed"],
        date_str=date_str,
        phase1_status=p1["status"],
        phase2_status=p2["status"],
        phase3_status=p3["status"],
        matched_depth_observations=p3.get("matched_depth_observations", {})
    )
    if p4.get("metrics"):
        logger.info(f"[PHASE 4] Result: {p4['status']} | MAE: {p4['metrics']['MAE']}°C | RMSE: {p4['metrics']['RMSE']}°C | Bias: {p4['metrics']['bias']}°C")
    else:
        logger.info(f"[PHASE 4] Result: {p4['status']} | Message: {p4.get('message')}")

    # ----------------------------------------------------
    # PHASE 5 — EVIDENCE + LLM GROUNDING
    # ----------------------------------------------------
    logger.info("[PHASE 5] Compiling Immutable OceanLens Evidence Object...")
    evidence = build_oceanlens_evidence_object(
        lat=lat,
        lon=lon,
        observation_date=date_str,
        phase1_res=p1,
        phase2_res=p2,
        phase3_res=p3,
        phase4_res=p4,
        surface_obs=surface_obs
    )
    logger.info(f"[PHASE 5] Evidence Object saved to: {EVIDENCE_FILE_PATH}")
    logger.info(f"[PHASE 5] Evidence Status: {evidence['evidence_status']}")

    # ----------------------------------------------------
    # FINAL TEST GATE EVALUATION
    # ----------------------------------------------------
    # Critical phases: Phase 2 (Quality), Phase 3 (Matching), Phase 4 (ML Validation)
    critical_pass = (p2["status"] in ["PASS", "PARTIAL"]) and (p3["status"] in ["PASS", "PARTIAL"]) and (p4["status"] in ["PASS", "PARTIAL"])
    
    if critical_pass and evidence["evidence_status"] in ["VERIFIED", "PARTIAL"]:
        overall = "SYSTEM READY FOR LLM REASONING"
    else:
        overall = "NOT READY"

    # Print Final Gate Output matching user's exact specification
    depth_coverage_str = f"{sum(1 for v in p3['depth_coverage'].values() if v)}/8 levels"
    mae_str = f"{p4['metrics']['MAE']} °C" if p4.get("metrics") and p4['metrics'].get("MAE") is not None else "N/A"
    rmse_str = f"{p4['metrics']['RMSE']} °C" if p4.get("metrics") and p4['metrics'].get("RMSE") is not None else "N/A"

    print("\n" + "=" * 40)
    print("OCEANLENS PIPELINE TEST")
    print("=" * 40 + "\n")
    print(f"Phase 1 — Data Availability       {p1['status']}")
    print(f"Phase 2 — Data Quality            {p2['status']}")
    print(f"Phase 3 — Spatial/Temporal Match  {p3['status']}")
    print(f"Phase 4 — ML Validation           {p4['status']}")
    print(f"Phase 5 — Evidence Grounding      {evidence['evidence_status']}")
    print("\nOverall:")
    print(overall)
    print("\nAlso show:\n")
    print(f"Location:                 {lat}° N, {lon}° E")
    print(f"Date:                     {date_str}")
    print(f"Latest satellite timestamp:{p1['latest_timestamp']}")
    print(f"Argo profile:             Float {p3['selected_argo_profile']['id']} (Ifremer GDAC)")
    print(f"Argo distance:            {p3['selected_argo_profile']['distance_km']} km")
    print(f"Argo time gap:            {p3['selected_argo_profile']['time_difference_hours']} hours")
    print(f"Depth coverage:           {depth_coverage_str} ({p3['depth_coverage']})")
    print(f"MAE:                      {mae_str}")
    print(f"RMSE:                     {rmse_str}")
    print(f"Evidence status:          {evidence['evidence_status']}")
    print("=" * 40 + "\n")

    return {
        "overall": overall,
        "phase_1": p1,
        "phase_2": p2,
        "phase_3": p3,
        "phase_4": p4,
        "phase_5": evidence,
    }

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="OceanLens End-to-End Test Pipeline")
    parser.add_argument("--lat", type=float, default=12.5, help="Target latitude")
    parser.add_argument("--lon", type=float, default=87.3, help="Target longitude")
    parser.add_argument("--date", type=str, default="2024-07-09T14:54:09Z", help="Target observation date/time")
    args = parser.parse_args()

    execute_end_to_end_test_pipeline(lat=args.lat, lon=args.lon, date_str=args.date)
