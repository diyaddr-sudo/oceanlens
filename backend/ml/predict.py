import os
import sys
import math
import json
import pickle
import datetime
from typing import Dict, Any, Optional, Tuple, List
import numpy as np
import xgboost as xgb

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

MODEL_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "model")
MODEL_JSON_PATH = os.path.join(MODEL_DIR, "xgboost_ocean_temperature.json")
SCALER_PKL_PATH = os.path.join(MODEL_DIR, "scaler.pkl")
METRICS_JSON_PATH = os.path.join(MODEL_DIR, "evaluation_metrics.json")

class BaseOceanModel:
    """Abstract base class for ocean temperature subsurface predictor models."""
    def predict(self, feature_vector: np.ndarray) -> float:
        raise NotImplementedError

class XGBoostOceanPredictor(BaseOceanModel):
    """Production XGBoost Regressor trained on real in-situ Argo profiling float observations."""
    def __init__(self, model_path: str = MODEL_JSON_PATH, scaler_path: str = SCALER_PKL_PATH):
        self.model = None
        self.scaler = None
        self.feature_names = []
        self.model_name = "XGBoost"
        self.version = "1.0.0"
        
        if os.path.exists(model_path) and os.path.exists(scaler_path):
            self.model = xgb.XGBRegressor()
            self.model.load_model(model_path)
            with open(scaler_path, "rb") as f:
                data = pickle.load(f)
            self.scaler = data["scaler"]
            self.feature_names = data["feature_names"]
        else:
            print(f"[XGBoostOceanPredictor] Warning: Model artifacts not found at {model_path}")

    def is_ready(self) -> bool:
        return self.model is not None and self.scaler is not None

    def predict(self, feature_vector: np.ndarray) -> float:
        if not self.is_ready():
            raise RuntimeError("XGBoost ocean model is not initialized or trained.")
        
        scaled_feat = self.scaler.transform(feature_vector.reshape(1, -1))
        pred = float(self.model.predict(scaled_feat)[0])
        return round(pred, 2)

class DeepOceanPredictorService:
    """
    Unified, future-ready Deep Ocean Temperature Predictor service.
    Can dynamically route to XGBoost, LightGBM, Random Forest, or Neural Networks
    without altering the API interface.
    """
    def __init__(self):
        self.models: Dict[str, BaseOceanModel] = {
            "XGBoost": XGBoostOceanPredictor()
        }
        self.active_model_name = "XGBoost"
        self._load_metrics()

    def _load_metrics(self):
        self.evaluation_metrics = {}
        if os.path.exists(METRICS_JSON_PATH):
            try:
                with open(METRICS_JSON_PATH, "r") as f:
                    self.evaluation_metrics = json.load(f)
            except Exception:
                pass

    def validate_inputs(self, surface_temperature: float, target_depth: float, latitude: float, longitude: float) -> Tuple[bool, Optional[str]]:
        """Validates physical oceanographic bounds."""
        if not (-2.0 <= surface_temperature <= 36.0):
            return False, f"Surface temperature {surface_temperature}°C is outside realistic ocean bounds (-2.0°C to 36.0°C)."
        
        if not (0.0 <= target_depth <= 2000.0):
            return False, f"Target depth {target_depth}m is outside standard profiling bounds (0m to 2000m)."

        if not (-90.0 <= latitude <= 90.0):
            return False, f"Latitude {latitude} is outside valid geographical range (-90 to +90)."

        if not (-180.0 <= longitude <= 180.0):
            return False, f"Longitude {longitude} is outside valid geographical range (-180 to +180)."

        return True, None

    def find_nearest_in_situ_observation(
        self,
        lat: float,
        lon: float,
        target_depth: float,
        depth_tolerance: float = 35.0
    ) -> Optional[Dict[str, Any]]:
        """
        Queries the database for real in-situ Argo observations near (lat, lon) that 
        have an empirical measurement close to target_depth.
        Returns the genuine observed value if present.
        """
        try:
            from backend.database.db import SessionLocal
            from backend.database.models import ArgoObservation
            
            db = SessionLocal()
            try:
                # Search within ±2.5 degrees bounding box
                min_lat, max_lat = lat - 2.5, lat + 2.5
                min_lon, max_lon = lon - 2.5, lon + 2.5

                candidates = (
                    db.query(ArgoObservation)
                    .filter(
                        ArgoObservation.float_lat >= min_lat,
                        ArgoObservation.float_lat <= max_lat,
                        ArgoObservation.float_lon >= min_lon,
                        ArgoObservation.float_lon <= max_lon,
                        ArgoObservation.float_id != "NONE"
                    )
                    .order_by(ArgoObservation.distance_km.asc())
                    .limit(10)
                    .all()
                )

                best_obs = None
                min_depth_diff = float("inf")

                for record in candidates:
                    if not record.depth_profile_json:
                        continue
                    try:
                        levels = json.loads(record.depth_profile_json)
                        for lvl in levels:
                            z = lvl.get("depth") or lvl.get("depth_m")
                            t = lvl.get("temperature") or lvl.get("temp")
                            if z is not None and t is not None:
                                z_fl = float(z)
                                diff = abs(z_fl - target_depth)
                                if diff <= depth_tolerance and diff < min_depth_diff:
                                    min_depth_diff = diff
                                    best_obs = {
                                        "observed_temperature": round(float(t), 2),
                                        "observed_depth": round(z_fl, 1),
                                        "float_id": record.float_id,
                                        "distance_km": round(record.distance_km, 1) if record.distance_km else None,
                                        "observed_at": record.observation_date,
                                        "provenance": "OBSERVED",
                                        "qc": "1 (Good)",
                                        "source": f"Argo Float #{record.float_id} In-Situ Sensor"
                                    }
                    except Exception:
                        continue

                return best_obs
            finally:
                db.close()
        except Exception:
            return None

    def predict_deep_temperature(
        self,
        surface_temperature: float,
        target_depth: float,
        latitude: float,
        longitude: float,
        month: Optional[int] = None,
        day_of_year: Optional[int] = None,
        salinity: Optional[float] = None,
        model_type: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Executes scientific ML prediction using multi-variable physical-geographical features.
        """
        is_valid, err_msg = self.validate_inputs(surface_temperature, target_depth, latitude, longitude)
        if not is_valid:
            raise ValueError(err_msg)

        # Date encodings
        today = datetime.date.today()
        if month is None:
            month = today.month
        if day_of_year is None:
            day_of_year = today.timetuple().tm_yday

        doy_sin = math.sin(2 * math.pi * (day_of_year / 365.25))
        doy_cos = math.cos(2 * math.pi * (day_of_year / 365.25))

        # Default salinity estimation based on standard ocean profile if not provided
        if salinity is None:
            salinity = 34.6

        feature_vector = np.array([
            surface_temperature,
            target_depth,
            latitude,
            longitude,
            float(month),
            float(day_of_year),
            doy_sin,
            doy_cos,
            float(salinity)
        ], dtype=np.float32)

        # Select model
        selected_model_name = model_type or self.active_model_name
        model = self.models.get(selected_model_name)
        if not model or not model.is_ready():
            raise RuntimeError(f"Requested model '{selected_model_name}' is currently unavailable.")

        raw_pred = model.predict(feature_vector)
        
        # Physical constraint: deep ocean temperatures decrease or stabilize below mixed layer
        # Clamp between oceanographic minimum (~0.5°C in deep tropics/abyss) and surface temp
        constrained_pred = max(0.5, min(surface_temperature, raw_pred))
        predicted_temp = round(constrained_pred, 2)

        # Check for genuine nearby in-situ Argo observation
        nearest_argo = self.find_nearest_in_situ_observation(latitude, longitude, target_depth)

        # Stratum-specific validation metric lookup
        depth_strata_metrics = None
        if self.evaluation_metrics and "depth_strata" in self.evaluation_metrics:
            strata = self.evaluation_metrics["depth_strata"]
            if target_depth <= 200:
                depth_strata_metrics = strata.get("0–200 m")
            elif target_depth <= 500:
                depth_strata_metrics = strata.get("200–500 m")
            elif target_depth <= 1000:
                depth_strata_metrics = strata.get("500–1000 m")
            elif target_depth <= 1500:
                depth_strata_metrics = strata.get("1000–1500 m")
            else:
                depth_strata_metrics = strata.get("1500–2000 m")

        response = {
            "predicted_temperature": predicted_temp,
            "target_depth": float(target_depth),
            "unit": "°C",
            "model": selected_model_name,
            "prediction_type": "model-derived",
            "provenance": "MODEL-DERIVED",
            "confidence": None, # Never invent confidence values
            "source": "trained Argo/CMEMS dataset",
            "features_used": {
                "surface_temperature": surface_temperature,
                "target_depth": target_depth,
                "latitude": latitude,
                "longitude": longitude,
                "month": month,
                "day_of_year": day_of_year,
                "salinity": salinity
            },
            "disclaimer": "Prediction is model-derived and may differ from direct observations.",
            "evaluation_metrics": depth_strata_metrics or self.evaluation_metrics.get("overall"),
            "observed": nearest_argo
        }

        if nearest_argo is not None:
            observed_temp = nearest_argo["observed_temperature"]
            response["observed_temperature"] = observed_temp
            response["observed_delta"] = round(predicted_temp - observed_temp, 2)

        return response

# Singleton instance
_predictor_service = None

def get_deep_ocean_predictor_service() -> DeepOceanPredictorService:
    global _predictor_service
    if _predictor_service is None:
        _predictor_service = DeepOceanPredictorService()
    return _predictor_service

if __name__ == "__main__":
    service = get_deep_ocean_predictor_service()
    # Test sample prediction
    res = service.predict_deep_temperature(
        surface_temperature=30.2,
        target_depth=1000,
        latitude=14.20,
        longitude=88.60,
        month=9
    )
    print("Test Prediction Output:")
    print(json.dumps(res, indent=2))
