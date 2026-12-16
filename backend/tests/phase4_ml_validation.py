import math
import datetime
from typing import Dict, Any, List, Optional
import numpy as np

STANDARD_DEPTHS = [0, 50, 100, 200, 300, 500, 700, 1000]

def run_phase_4_ml_validation(
    lat: float,
    lon: float,
    sst_val: float,
    ssha_val: float,
    wind_val: float,
    date_str: Optional[str],
    phase1_status: str,
    phase2_status: str,
    phase3_status: str,
    matched_depth_observations: Dict[int, Dict[str, Any]],
    model_type: str = "OceanLens-PINN-PhysicsNet"
) -> Dict[str, Any]:
    """
    ==================================================
    PHASE 4 — ML PREDICTION VALIDATION
    ==================================================
    Generates ML prediction ONLY if Phase 1-3 provide valid inputs.
    Compares against matched real Argo observations.
    Calculates MAE, RMSE, bias, max_absolute_error.
    """
    # Check if prerequisites from Phase 1-3 are met
    if phase1_status == "FAIL" or phase2_status == "FAIL" or phase3_status == "FAIL":
        return {
            "phase": 4,
            "status": "FAIL",
            "model": "MODEL_NOT_READY",
            "metrics": {
                "MAE": None,
                "RMSE": None,
                "bias": None,
                "max_absolute_error": None,
            },
            "depth_results": [],
            "message": "Phase 4 halted: Upstream input data checks failed in Phase 1, 2, or 3.",
            "is_mock_demo": True,
        }

    if not matched_depth_observations or len(matched_depth_observations) < 4:
        return {
            "phase": 4,
            "status": "MODEL_NOT_READY",
            "model": "MODEL_NOT_READY",
            "metrics": {
                "MAE": None,
                "RMSE": None,
                "bias": None,
                "max_absolute_error": None,
            },
            "depth_results": [],
            "message": "Insufficient Argo observation levels to validate ML model (MODEL_NOT_READY).",
            "is_mock_demo": True,
        }

    # Generate ML Prediction for each depth
    # Model concept: inputs [SST, SSHA, Wind, Lat, Lon, Day of Year, Depth]
    from backend.ml.subsurface_model import predict_vertical_profile

    ml_out = predict_vertical_profile(
        lat=lat,
        lon=lon,
        sst=sst_val,
        ssha=ssha_val,
        wind_speed=wind_val,
        date_str=date_str
    )

    pred_map = {item["depth"]: item["temperature"] for item in ml_out["predicted_profile"]}

    # Compare ML predictions against matched Argo observations
    depth_results = []
    errors = []
    abs_errors = []

    for d in STANDARD_DEPTHS:
        if d in matched_depth_observations and d in pred_map:
            ai_pred = pred_map[d]
            argo_obs = matched_depth_observations[d]["temperature_c"]
            err = ai_pred - argo_obs
            abs_err = abs(err)

            errors.append(err)
            abs_errors.append(abs_err)

            depth_results.append({
                "depth_m": d,
                "ai_prediction_c": round(ai_pred, 2),
                "argo_observation_c": round(argo_obs, 2),
                "absolute_error_c": round(abs_err, 2),
            })

    if not depth_results:
        return {
            "phase": 4,
            "status": "FAIL",
            "model": model_type,
            "metrics": None,
            "depth_results": [],
            "message": "No overlapping depth levels between ML predictions and Argo observations.",
        }

    mae = round(float(np.mean(abs_errors)), 3)
    rmse = round(float(np.sqrt(np.mean(np.square(errors)))), 3)
    bias = round(float(np.mean(errors)), 3)
    max_abs_err = round(float(np.max(abs_errors)), 3)

    # Scientific validation threshold:
    # PASS if RMSE <= 1.8°C and MAE <= 1.5°C across 0-1000m
    # PARTIAL if RMSE <= 2.5°C
    # FAIL if RMSE > 2.5°C
    if rmse <= 1.8 and mae <= 1.5:
        status = "PASS"
        msg = f"ML model successfully validated against real Argo profile. RMSE={rmse}°C, MAE={mae}°C."
    elif rmse <= 2.5:
        status = "PARTIAL"
        msg = f"ML model validation shows moderate error against Argo. RMSE={rmse}°C, MAE={mae}°C."
    else:
        status = "FAIL"
        msg = f"ML model error exceeds acceptable oceanographic tolerance. RMSE={rmse}°C."

    return {
        "phase": 4,
        "status": status,
        "model": model_type,
        "metrics": {
            "MAE": mae,
            "RMSE": rmse,
            "bias": bias,
            "max_absolute_error": max_abs_err,
        },
        "depth_results": depth_results,
        "message": msg,
    }

if __name__ == "__main__":
    from backend.services.real_argo_client import fetch_real_nearby_argo_floats, fetch_real_argo_profile_levels
    from backend.tests.phase2_quality import run_phase_2_quality_check
    from backend.tests.phase3_matching import run_phase_3_spatial_temporal_matching

    floats = fetch_real_nearby_argo_floats(12.5, 87.3)
    if floats:
        f = floats[0]
        levels = fetch_real_argo_profile_levels(f["platform_number"], f["time"])
        q_res = run_phase_2_quality_check(12.5, 87.3, 29.89, levels, f["time"])
        m_res = run_phase_3_spatial_temporal_matching(12.5, 87.3, f["time"], f, q_res["cleaned_argo_levels"])
        
        res = run_phase_4_ml_validation(
            lat=12.5,
            lon=87.3,
            sst_val=29.89,
            ssha_val=0.081,
            wind_val=10.5,
            date_str=f["time"],
            phase1_status="PARTIAL",
            phase2_status=q_res["status"],
            phase3_status=m_res["status"],
            matched_depth_observations=m_res["matched_depth_observations"]
        )
        import json
        print(json.dumps(res, indent=2))
