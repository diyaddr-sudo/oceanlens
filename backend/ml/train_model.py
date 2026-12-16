import os
import sys
import json
import pickle
import numpy as np
import xgboost as xgb
from sklearn.model_selection import GroupShuffleSplit
from sklearn.preprocessing import StandardScaler

# Ensure root is in python path
ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.ml.preprocessing import PROCESSED_DIR, prepare_and_save_data

MODEL_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "model")
os.makedirs(MODEL_DIR, exist_ok=True)

MODEL_JSON_PATH = os.path.join(MODEL_DIR, "xgboost_ocean_temperature.json")
SCALER_PKL_PATH = os.path.join(MODEL_DIR, "scaler.pkl")
TEST_SPLIT_PATH = os.path.join(PROCESSED_DIR, "test_split.npz")

def train_xgboost_ocean_predictor():
    """
    Trains production XGBoost Regressor on real Argo profiling float observations.
    Employs GroupShuffleSplit on float platform IDs to strictly prevent intra-profile data leakage.
    """
    x_file = os.path.join(PROCESSED_DIR, "X.npy")
    y_file = os.path.join(PROCESSED_DIR, "y.npy")
    g_file = os.path.join(PROCESSED_DIR, "groups.pkl")

    if not os.path.exists(x_file) or not os.path.exists(y_file):
        print("[Train] Dataset not found. Generating from database...")
        X, y, groups = prepare_and_save_data()
    else:
        X = np.load(x_file)
        y = np.load(y_file)
        with open(g_file, "rb") as f:
            groups = pickle.load(f)

    print(f"[Train] Total samples: {len(X)}, Groups (float IDs): {len(set(groups))}")

    # 1. Profile-based Train/Validation/Test Split (80% train+val, 20% independent test)
    gss_test = GroupShuffleSplit(n_splits=1, test_size=0.20, random_state=42)
    train_val_idx, test_idx = next(gss_test.split(X, y, groups=groups))

    X_train_val, y_train_val = X[train_val_idx], y[train_val_idx]
    groups_train_val = [groups[i] for i in train_val_idx]

    X_test, y_test = X[test_idx], y[test_idx]
    test_groups = [groups[i] for i in test_idx]

    # Further split train into train (80%) and validation (20%)
    gss_val = GroupShuffleSplit(n_splits=1, test_size=0.20, random_state=42)
    train_idx, val_idx = next(gss_val.split(X_train_val, y_train_val, groups=groups_train_val))

    X_train, y_train = X_train_val[train_idx], y_train_val[train_idx]
    X_val, y_val = X_train_val[val_idx], y_train_val[val_idx]

    print(f"[Train] Train samples: {len(X_train)} | Val samples: {len(X_val)} | Test samples: {len(X_test)}")
    print(f"[Train] Test float IDs: {sorted(list(set(test_groups)))}")

    # 2. Fit feature scaler
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_val_scaled = scaler.transform(X_val)
    X_test_scaled = scaler.transform(X_test)

    # 3. Train XGBoost Regressor
    print("[Train] Initializing XGBoost Regressor...")
    model = xgb.XGBRegressor(
        n_estimators=300,
        learning_rate=0.05,
        max_depth=6,
        subsample=0.85,
        colsample_bytree=0.85,
        min_child_weight=3,
        reg_alpha=0.05,
        reg_lambda=1.0,
        objective="reg:squarederror",
        random_state=42,
        tree_method="hist",
        early_stopping_rounds=25
    )

    model.fit(
        X_train_scaled,
        y_train,
        eval_set=[(X_val_scaled, y_val)],
        verbose=50
    )

    # 4. Save trained model & preprocessing scaler
    model.save_model(MODEL_JSON_PATH)
    print(f"[Train] Saved XGBoost model to {MODEL_JSON_PATH}")

    scaler_data = {
        "scaler": scaler,
        "feature_names": [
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
    }
    with open(SCALER_PKL_PATH, "wb") as f:
        pickle.dump(scaler_data, f)
    print(f"[Train] Saved scaler metadata to {SCALER_PKL_PATH}")

    # 5. Save test split for evaluation script
    np.savez_compressed(
        TEST_SPLIT_PATH,
        X_test=X_test,
        y_test=y_test,
        test_groups=test_groups
    )
    print(f"[Train] Saved independent test split to {TEST_SPLIT_PATH}")

    return model, scaler

if __name__ == "__main__":
    train_xgboost_ocean_predictor()
