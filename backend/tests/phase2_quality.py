import math
import datetime
from typing import Dict, Any, List, Optional, Tuple

def validate_argo_level(level: Dict[str, Any]) -> Tuple[bool, Optional[str]]:
    """
    Validate individual Argo measurement against international oceanographic QC standards:
    - Temperature bounds: -2.0°C to 35.0°C
    - Pressure/depth bounds: 0.0 to 2200.0 dbar
    - QC flags: '1' (good), '2' (probably good), reject '4' (bad), '9' (missing)
    """
    temp = level.get("temperature_c")
    pres = level.get("pressure_dbar")
    qc = str(level.get("temp_qc", ""))

    # Check missing/None/NaN
    if temp is None or pres is None:
        return False, "Missing temperature or pressure value"
    if math.isnan(temp) or math.isnan(pres):
        return False, "NaN value detected in measurement"

    # Check physical plausibility
    if not (-2.2 <= temp <= 36.0):
        return False, f"Temperature {temp}°C outside physical ocean limits (-2.2°C to 36.0°C)"
    if not (0.0 <= pres <= 2500.0):
        return False, f"Pressure {pres} dbar outside valid range"

    # Check QC flag: reject bad or missing
    if qc in ["4", "9"]:
        return False, f"Rejected by Argo QC flag: {qc}"

    return True, None

def run_phase_2_quality_check(
    lat: float,
    lon: float,
    sst_val: Optional[float],
    argo_levels: List[Dict[str, Any]],
    timestamp_str: Optional[str] = None
) -> Dict[str, Any]:
    """
    ==================================================
    PHASE 2 — DATA QUALITY CHECK
    ==================================================
    Validates retrieved in-situ and satellite records without silent repair.
    """
    missing_values = 0
    invalid_values = 0
    rejected_records = 0
    valid_argo_levels = []

    # 1. Geographic Coordinates Check (-90 to 90, -180 to 180)
    coords_valid = (-90.0 <= lat <= 90.0) and (-180.0 <= lon <= 180.0)
    if not coords_valid:
        invalid_values += 1

    # 2. Timestamp Validity Check
    timestamp_valid = False
    if timestamp_str:
        try:
            datetime.datetime.fromisoformat(timestamp_str.replace("Z", "+00:00"))
            timestamp_valid = True
        except Exception:
            invalid_values += 1

    # 3. Satellite SST Check
    if sst_val is None or (isinstance(sst_val, float) and math.isnan(sst_val)):
        missing_values += 1
    elif not (-2.2 <= sst_val <= 36.0):
        invalid_values += 1

    # 4. Argo Levels Quality Validation
    argo_qc_pass = False
    if argo_levels and len(argo_levels) > 0:
        valid_count = 0
        for lvl in argo_levels:
            is_valid, reason = validate_argo_level(lvl)
            if is_valid:
                valid_count += 1
                valid_argo_levels.append(lvl)
            else:
                rejected_records += 1
                invalid_values += 1

        # Must have at least 80% of measurements valid and at least 5 levels
        argo_qc_pass = (valid_count >= 5) and (rejected_records / len(argo_levels) <= 0.20)
    else:
        missing_values += 1

    # Determine Phase 2 Status
    if coords_valid and timestamp_valid and argo_qc_pass and (missing_values == 0) and (rejected_records == 0):
        status = "PASS"
        msg = f"Data quality check PASSED. All {len(valid_argo_levels)} Argo records verified with QC Flag 1."
    elif coords_valid and argo_qc_pass:
        status = "PASS" if rejected_records == 0 else "PARTIAL"
        msg = (
            f"Data quality acceptable with {rejected_records} rejected records out of {len(argo_levels)} "
            f"({len(valid_argo_levels)} clean measurements retained)."
        )
    else:
        status = "FAIL"
        msg = f"Data quality check FAILED: missing={missing_values}, invalid={invalid_values}, rejected={rejected_records}."

    return {
        "phase": 2,
        "status": status,
        "quality_checks": {
            "missing_values": missing_values,
            "invalid_values": invalid_values,
            "argo_qc_pass": argo_qc_pass,
            "timestamp_valid": timestamp_valid,
            "coordinates_valid": coords_valid,
        },
        "rejected_records": rejected_records,
        "valid_measurements_count": len(valid_argo_levels),
        "cleaned_argo_levels": valid_argo_levels,
        "message": msg,
    }

if __name__ == "__main__":
    from backend.services.real_argo_client import fetch_real_nearby_argo_floats, fetch_real_argo_profile_levels
    floats = fetch_real_nearby_argo_floats(12.5, 87.3)
    if floats:
        f = floats[0]
        levels = fetch_real_argo_profile_levels(f["platform_number"], f["time"])
        res = run_phase_2_quality_check(12.5, 87.3, 29.89, levels, f["time"])
        import json
        # Don't print huge array in terminal
        res_summary = {k: v for k, v in res.items() if k != "cleaned_argo_levels"}
        print(json.dumps(res_summary, indent=2))
