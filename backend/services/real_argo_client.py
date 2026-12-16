import math
import datetime
from typing import Dict, Any, List, Optional
import requests

IFREMER_ERDDAP_BASE = "https://erddap.ifremer.fr/erddap/tabledap/ArgoFloats.json"

def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate geodesic distance in km between two lat/lon points."""
    r = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (math.sin(dlat / 2) ** 2 + 
         math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2) ** 2)
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return round(r * c, 2)

def fetch_real_nearby_argo_floats(
    lat: float, 
    lon: float, 
    bbox_delta: float = 3.5, 
    min_depth: float = 800.0,
    timeout: int = 8
) -> List[Dict[str, Any]]:
    """
    Queries live Ifremer Argo GDAC ERDDAP server for genuine in-situ profiling floats
    near (lat, lon) that reach at least min_depth.
    """
    min_lat = max(-90.0, lat - bbox_delta)
    max_lat = min(90.0, lat + bbox_delta)
    min_lon = max(-180.0, lon - bbox_delta)
    max_lon = min(180.0, lon + bbox_delta)

    # Search query for profiles with deep pressure records
    url = (
        f"{IFREMER_ERDDAP_BASE}?"
        f"platform_number,time,latitude,longitude&"
        f"latitude>={min_lat}&latitude<={max_lat}&"
        f"longitude>={min_lon}&longitude<={max_lon}&"
        f"pres>={min_depth}&time>=2024-01-01T00:00:00Z&distinct()"
    )

    try:
        resp = requests.get(url, timeout=timeout)
        if resp.status_code != 200:
            return []
        
        rows = resp.json().get("table", {}).get("rows", [])
        floats = []
        for r in rows:
            plat_num = str(r[0])
            obs_time = str(r[1])
            f_lat = float(r[2])
            f_lon = float(r[3])
            dist = haversine_km(lat, lon, f_lat, f_lon)
            floats.append({
                "platform_number": plat_num,
                "time": obs_time,
                "latitude": f_lat,
                "longitude": f_lon,
                "distance_km": dist,
                "is_real_data": True,
            })
        
        # Sort by distance from requested location
        floats.sort(key=lambda x: x["distance_km"])
        return floats
    except Exception as e:
        print(f"[Argo Client] Live ERDDAP query error: {e}")
        return []

def fetch_real_argo_profile_levels(
    platform_number: str, 
    obs_time: str, 
    timeout: int = 10
) -> List[Dict[str, Any]]:
    """
    Fetches genuine depth/pressure, in-situ temperature, salinity, and QC flags
    from Ifremer for a specific float and timestamp.
    """
    url = (
        f"{IFREMER_ERDDAP_BASE}?"
        f"pres,temp,psal,temp_qc&"
        f"platform_number=%22{platform_number}%22&"
        f"time={obs_time}&orderBy(%22pres%22)"
    )

    try:
        resp = requests.get(url, timeout=timeout)
        if resp.status_code != 200:
            return []
        
        rows = resp.json().get("table", {}).get("rows", [])
        levels = []
        for r in rows:
            pres = r[0]
            temp = r[1]
            sal = r[2]
            qc = r[3]
            levels.append({
                "pressure_dbar": pres,
                "depth_m": pres, # in oceanography, 1 dbar ~ 1 meter depth
                "temperature_c": temp,
                "salinity_psu": sal,
                "temp_qc": qc,
                "is_real_data": True,
            })
        return levels
    except Exception as e:
        print(f"[Argo Client] Live profile fetch error: {e}")
        return []

if __name__ == "__main__":
    print("Testing Live Argo Client for (12.5, 87.3)...")
    floats = fetch_real_nearby_argo_floats(12.5, 87.3)
    print(f"Found {len(floats)} real floats.")
    if floats:
        f = floats[0]
        print(f"Nearest real float: {f['platform_number']} at {f['distance_km']} km (Time: {f['time']})")
        levels = fetch_real_argo_profile_levels(f["platform_number"], f["time"])
        print(f"Retrieved {len(levels)} real measurements. First 3:")
        for l in levels[:3]:
            print(" ", l)
