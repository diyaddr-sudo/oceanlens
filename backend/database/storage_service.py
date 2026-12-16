import json
import datetime
from typing import Dict, Any, Optional, List
from sqlalchemy.orm import Session
from backend.database.db import SessionLocal, init_db
from backend.database.models import OceanObservation, ArgoObservation, MLPrediction

def save_sst_and_argo_observation(
    lat: float,
    lon: float,
    sst_data: Dict[str, Any],
    argo_data: Dict[str, Any],
    date_str: Optional[str] = None,
    ssha: Optional[float] = None,
    wind_speed: Optional[float] = None,
    wind_direction: Optional[float] = None,
    wind_u: Optional[float] = None,
    wind_v: Optional[float] = None,
) -> Dict[str, Any]:
    """
    Step 3: Store both in our backend database.
    
    Creates an OceanObservation record with SST (Step 1) and linked ArgoObservation (Step 2).
    """
    init_db() # Ensure tables exist
    db: Session = SessionLocal()
    
    try:
        current_date = date_str or datetime.date.today().strftime("%Y-%m-%d")
        
        # 1. Create OceanObservation
        obs = OceanObservation(
            lat=lat,
            lon=lon,
            date=current_date,
            sst=sst_data.get("sst_celsius", 28.4),
            sst_source=sst_data.get("source", "Copernicus Marine Service"),
            sst_product_id=sst_data.get("product_id", "SST_GLO_SST_L4_NRT_OBSERVATIONS_010_001"),
            ssha=ssha,
            wind_speed=wind_speed,
            wind_direction=wind_direction,
            wind_u=wind_u,
            wind_v=wind_v,
        )
        db.add(obs)
        db.flush() # obtain obs.id
        
        # 2. Create ArgoObservation
        argo_profile_levels = argo_data.get("depth_profile", [])
        f_lat = argo_data.get("float_lat") if argo_data.get("float_lat") is not None else lat
        f_lon = argo_data.get("float_lon") if argo_data.get("float_lon") is not None else lon
        dist = argo_data.get("distance_km") if argo_data.get("distance_km") is not None else 0.0
        obs_date = argo_data.get("observation_date") if argo_data.get("observation_date") is not None else current_date

        argo_record = ArgoObservation(
            observation_id=obs.id,
            float_id=str(argo_data.get("float_id", "UNKNOWN")),
            platform_name=argo_data.get("platform_name", "Argo Float"),
            float_lat=f_lat,
            float_lon=f_lon,
            distance_km=dist,
            cycle_number=argo_data.get("cycle_number", 0) or 0,
            observation_date=obs_date,
            depth_profile_json=json.dumps(argo_profile_levels),
        )
        db.add(argo_record)
        db.commit()
        db.refresh(obs)
        db.refresh(argo_record)
        
        return {
            "status": "success",
            "message": "Observation and Argo profile stored successfully in SQLite backend.",
            "observation_id": obs.id,
            "argo_id": argo_record.id,
            "lat": obs.lat,
            "lon": obs.lon,
            "date": obs.date,
            "sst": obs.sst,
            "ssha": obs.ssha,
            "wind_speed": obs.wind_speed,
            "argo_float_id": argo_record.float_id,
            "argo_distance_km": argo_record.distance_km,
            "levels_stored": len(argo_profile_levels),
            "stored_at": obs.created_at.isoformat() if obs.created_at else None,
        }
    except Exception as e:
        db.rollback()
        raise e
    finally:
        db.close()

def get_latest_observation(lat: float, lon: float, tolerance: float = 0.5) -> Optional[Dict[str, Any]]:
    """Retrieve the most recent observation matching (lat, lon) within tolerance."""
    init_db()
    db: Session = SessionLocal()
    try:
        obs = (
            db.query(OceanObservation)
            .filter(
                OceanObservation.lat.between(lat - tolerance, lat + tolerance),
                OceanObservation.lon.between(lon - tolerance, lon + tolerance),
            )
            .order_by(OceanObservation.id.desc())
            .first()
        )
        if not obs:
            return None
            
        argo_profile = None
        if obs.argo_profiles:
            latest_argo = obs.argo_profiles[-1]
            argo_profile = {
                "float_id": latest_argo.float_id,
                "platform_name": latest_argo.platform_name,
                "distance_km": latest_argo.distance_km,
                "observation_date": latest_argo.observation_date,
                "profile": json.loads(latest_argo.depth_profile_json),
            }
            
        return {
            "id": obs.id,
            "lat": obs.lat,
            "lon": obs.lon,
            "date": obs.date,
            "sst": obs.sst,
            "ssha": obs.ssha,
            "wind_speed": obs.wind_speed,
            "wind_direction": obs.wind_direction,
            "argo": argo_profile,
            "created_at": obs.created_at.isoformat() if obs.created_at else None,
        }
    finally:
        db.close()

if __name__ == "__main__":
    from backend.services.copernicus_service import get_latest_sst
    from backend.services.argo_service import get_nearby_argo_profile
    
    print("Testing Step 3: Backend Storage...")
    lat, lon = 12.5, 87.3
    sst_res = get_latest_sst(lat, lon)
    argo_res = get_nearby_argo_profile(lat, lon, sst_hint=sst_res["sst_celsius"])
    
    stored = save_sst_and_argo_observation(lat, lon, sst_res, argo_res)
    print("Store Result:")
    for k, v in stored.items():
        print(f"  {k}: {v}")
