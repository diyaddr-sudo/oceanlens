import os
import json
import datetime
from typing import Dict, Any, List, Optional

EVIDENCE_FILE_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "oceanlens_evidence.json")

def build_oceanlens_evidence_object(
    lat: float,
    lon: float,
    observation_date: str,
    phase1_res: Dict[str, Any],
    phase2_res: Dict[str, Any],
    phase3_res: Dict[str, Any],
    phase4_res: Dict[str, Any],
    surface_obs: Dict[str, Any],
) -> Dict[str, Any]:
    """
    ==================================================
    PHASE 5 — EVIDENCE + LLM GROUNDING
    ==================================================
    Compiles the immutable OceanLens Evidence Object.
    Adheres strictly to Grounding Rules 1 through 8.
    """
    # Determine Evidence Status
    p1_ok = phase1_res.get("status") in ["PASS", "PARTIAL"]
    p2_ok = phase2_res.get("status") in ["PASS", "PARTIAL"]
    p3_ok = phase3_res.get("status") in ["PASS", "PARTIAL"]
    p4_ok = phase4_res.get("status") in ["PASS", "PARTIAL"]

    if p1_ok and p2_ok and p3_ok and p4_ok:
        if phase1_res.get("status") == "PASS" and phase4_res.get("status") == "PASS":
            evidence_status = "VERIFIED"
        else:
            evidence_status = "PARTIAL"
    else:
        evidence_status = "INSUFFICIENT"

    # AI Predictions with explicit source tagging (Rule 4)
    ai_predictions = []
    for r in phase4_res.get("depth_results", []):
        ai_predictions.append({
            "depth_m": r["depth_m"],
            "temperature_c": r["ai_prediction_c"],
            "source": phase4_res.get("model", "OceanLens-PINN-v1.4"),
            "category": "AI Estimated", # Rule 4
        })

    # Argo Validation block
    selected_float = phase3_res.get("selected_argo_profile", {})
    metrics = phase4_res.get("metrics") or {}

    argo_validation = {
        "profile_id": str(selected_float.get("id", "UNKNOWN")),
        "category": "Observed (In-Situ Float Ground Truth)", # Rule 4
        "distance_km": selected_float.get("distance_km"),
        "time_difference_hours": selected_float.get("time_difference_hours"),
        "rmse_c": metrics.get("RMSE"),
        "mae_c": metrics.get("MAE"),
        "bias_c": metrics.get("bias"),
        "max_absolute_error_c": metrics.get("max_absolute_error"),
        "validation_pass": phase4_res.get("status") == "PASS",
    }

    evidence_object = {
        "location": {
            "latitude": round(lat, 4),
            "longitude": round(lon, 4),
        },
        "observation_date": observation_date,
        "surface_observations": {
            "sst_c": surface_obs.get("sst"),
            "sst_category": "Satellite Surface Observed (0m only)", # Rule 3
            "ssha_m": surface_obs.get("ssha"),
            "wind_ms": surface_obs.get("wind_speed"),
            "wind_direction_deg": surface_obs.get("wind_direction"),
        },
        "ai_predictions": ai_predictions,
        "argo_validation": argo_validation,
        "copernicus_reference": {
            "available": phase1_res.get("data_sources", {}).get("copernicus_3d", False),
            "values": [],
            "category": "Reference Model", # Rule 4
        },
        "data_quality": {
            "status": phase2_res.get("status", "FAIL"),
            "rejected_records": phase2_res.get("rejected_records", 0),
            "argo_qc_pass": phase2_res.get("quality_checks", {}).get("argo_qc_pass", False),
        },
        "evidence_status": evidence_status,
        "llm_grounding_rules": [
            "RULE 1: Never invent a temperature.",
            "RULE 2: Never modify an ML prediction.",
            "RULE 3: Never claim that satellites directly measured temperature at 500m or 1000m.",
            "RULE 4: Clearly distinguish: Observed, AI Estimated, Reference Model.",
            "RULE 5: Every numerical scientific statement must exist in the Evidence Object.",
            "RULE 6: If evidence is missing, say: 'Insufficient evidence to determine this.'",
            "RULE 7: If validation is weak, explicitly state that confidence is limited.",
            "RULE 8: The LLM explains the evidence. It does NOT perform the scientific prediction."
        ],
        "generated_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    }

    # Save to disk as immutable JSON
    with open(EVIDENCE_FILE_PATH, "w") as f:
        json.dump(evidence_object, f, indent=2)

    return evidence_object

if __name__ == "__main__":
    print("Testing Phase 5 Evidence Object Builder...")
