import os
import sys
import json
import pickle
import numpy as np
import xgboost as xgb
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.ml.preprocessing import PROCESSED_DIR

MODEL_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "model")
MODEL_JSON_PATH = os.path.join(MODEL_DIR, "xgboost_ocean_temperature.json")
SCALER_PKL_PATH = os.path.join(MODEL_DIR, "scaler.pkl")
TEST_SPLIT_PATH = os.path.join(PROCESSED_DIR, "test_split.npz")
METRICS_OUTPUT_PATH = os.path.join(MODEL_DIR, "evaluation_metrics.json")

DEPTH_BINS = [
    ("0–200 m", 0.0, 200.0),
    ("200–500 m", 200.0, 500.0),
    ("500–1000 m", 500.0, 1000.0),
    ("1000–1500 m", 1000.0, 1500.0),
    ("1500–2000 m", 1500.0, 2000.0),
]

def evaluate_model():
    """
    Evaluates trained XGBoost Regressor on the independent test split of real Argo profiles.
    Calculates overall MAE, RMSE, and R2, as well as depth-stratified scientific metrics.
    """
    if not os.path.exists(MODEL_JSON_PATH) or not os.path.exists(SCALER_PKL_PATH):
        raise FileNotFoundError("Model or scaler not found. Run train_model.py first.")

    if not os.path.exists(TEST_SPLIT_PATH):
        raise FileNotFoundError("Test split not found. Run train_model.py first.")

    # Load model & scaler
    model = xgb.XGBRegressor()
    model.load_model(MODEL_JSON_PATH)

    with open(SCALER_PKL_PATH, "rb") as f:
        scaler_data = pickle.load(f)
    scaler = scaler_data["scaler"]

    # Load test split
    test_data = np.load(TEST_SPLIT_PATH, allow_pickle=True)
    X_test = test_data["X_test"]
    y_test = test_data["y_test"]
    test_groups = test_data["test_groups"]

    # Predict
    X_test_scaled = scaler.transform(X_test)
    y_pred = model.predict(X_test_scaled)

    # 1. Overall Metrics
    overall_mae = float(mean_absolute_error(y_test, y_pred))
    overall_rmse = float(np.sqrt(mean_squared_error(y_test, y_pred)))
    overall_r2 = float(r2_score(y_test, y_pred))

    print("=" * 60)
    print("      DEEP OCEAN TEMPERATURE PREDICTOR (XGBOOST)")
    print("              INDEPENDENT TEST EVALUATION")
    print("=" * 60)
    print(f"Total Test Samples: {len(y_test)} (from {len(set(test_groups))} separate Argo floats)")
    print(f"Overall MAE:  {overall_mae:.3f} °C")
    print(f"Overall RMSE: {overall_rmse:.3f} °C")
    print(f"Overall R²:   {overall_r2:.4f}")
    print("-" * 60)

    # 2. Depth Bins Evaluation
    # Feature index 1 corresponds to target_depth
    depths = X_test[:, 1]
    depth_strata = {}

    print(f"{'Depth Bin':<15} | {'Samples':<8} | {'MAE (°C)':<10} | {'RMSE (°C)':<10} | {'R²':<8}")
    print("-" * 60)

    for bin_label, z_min, z_max in DEPTH_BINS:
        mask = (depths >= z_min) & (depths <= z_max)
        if np.sum(mask) == 0:
            depth_strata[bin_label] = {"samples": 0, "mae": None, "rmse": None, "r2": None}
            continue

        y_t_bin = y_test[mask]
        y_p_bin = y_pred[mask]

        bin_mae = float(mean_absolute_error(y_t_bin, y_p_bin))
        bin_rmse = float(np.sqrt(mean_squared_error(y_t_bin, y_p_bin)))
        # R2 can be unstable if variance in a narrow deep layer is small
        if len(y_t_bin) > 1 and np.var(y_t_bin) > 1e-4:
            bin_r2 = float(r2_score(y_t_bin, y_p_bin))
        else:
            bin_r2 = 1.0 - (np.sum((y_t_bin - y_p_bin) ** 2) / (np.sum((y_t_bin - np.mean(y_t_bin)) ** 2) + 1e-6))

        depth_strata[bin_label] = {
            "samples": int(np.sum(mask)),
            "mae": round(bin_mae, 3),
            "rmse": round(bin_rmse, 3),
            "r2": round(float(bin_r2), 4)
        }
        print(f"{bin_label:<15} | {int(np.sum(mask)):<8} | {bin_mae:<10.3f} | {bin_rmse:<10.3f} | {bin_r2:<8.4f}")

    print("=" * 60)

    results = {
        "model": "XGBoost Regressor",
        "dataset": "Real In-Situ Argo Profiling Floats (Ifremer GDAC)",
        "test_samples_count": int(len(y_test)),
        "test_floats_count": int(len(set(test_groups))),
        "overall": {
            "mae": round(overall_mae, 3),
            "rmse": round(overall_rmse, 3),
            "r2": round(overall_r2, 4)
        },
        "depth_strata": depth_strata
    }

    with open(METRICS_OUTPUT_PATH, "w") as f:
        json.dump(results, f, indent=2)
    print(f"[Evaluate] Saved metrics report to {METRICS_OUTPUT_PATH}")

    return results

if __name__ == "__main__":
    evaluate_model()
