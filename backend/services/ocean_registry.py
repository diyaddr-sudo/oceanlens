"""
OceanLens Global Ocean & Basin Registry
Provides canonical coordinates, bounding boxes, and metadata for major global ocean basins and marginal seas.
"""
from typing import Dict, Any, List, Optional
import re

OCEAN_REGISTRY = [
    {
        "id": "indian_ocean",
        "name": "Indian Ocean",
        "aliases": ["indian", "north indian ocean", "central indian ocean", "south indian ocean"],
        "lat": -12.5,
        "lon": 75.0,
        "region_label": "Central Indian Ocean Basin",
        "description": "Tropical & equatorial waters characterized by strong monsoon wind reversal and high subsurface thermal gradients.",
        "typical_sst_range": [26.0, 30.5],
    },
    {
        "id": "bay_of_bengal",
        "name": "Bay of Bengal",
        "aliases": ["bengal", "bay of bengal", "bob"],
        "lat": 14.2,
        "lon": 88.6,
        "region_label": "Bay of Bengal (Northern Indian Ocean)",
        "description": "Freshwater-capped tropical bay with shallow mixed layer and high cyclone genesis potential.",
        "typical_sst_range": [28.0, 31.0],
    },
    {
        "id": "arabian_sea",
        "name": "Arabian Sea",
        "aliases": ["arabian", "arabian sea", "persian sea"],
        "lat": 16.5,
        "lon": 65.2,
        "region_label": "Arabian Sea (Western Indian Ocean)",
        "description": "High-salinity basin with seasonal coastal upwelling and strong Findlater jet wind forcing.",
        "typical_sst_range": [26.5, 30.0],
    },
    {
        "id": "pacific_ocean",
        "name": "Pacific Ocean",
        "aliases": ["pacific", "pacific ocean", "west pacific", "equatorial pacific", "pacific warm pool"],
        "lat": 0.0,
        "lon": 165.0,
        "region_label": "Western Equatorial Pacific (Warm Pool)",
        "description": "Earth's largest heat reservoir; key driver of ENSO (El Niño-Southern Oscillation) atmospheric teleconnections.",
        "typical_sst_range": [28.5, 31.5],
    },
    {
        "id": "north_pacific",
        "name": "North Pacific Ocean",
        "aliases": ["north pacific", "npacific", "hawaii ocean"],
        "lat": 25.0,
        "lon": -155.0,
        "region_label": "North Pacific Subtropical Gyre",
        "description": "Subtropical high-pressure zone with well-stratified oligotrophic waters and persistent trade winds.",
        "typical_sst_range": [23.0, 27.5],
    },
    {
        "id": "south_pacific",
        "name": "South Pacific Ocean",
        "aliases": ["south pacific", "spacific"],
        "lat": -22.0,
        "lon": -120.0,
        "region_label": "South Pacific Subtropical Gyre",
        "description": "Vast, remote oceanic desert characterized by extreme water clarity and deep thermoclines.",
        "typical_sst_range": [22.0, 26.5],
    },
    {
        "id": "atlantic_ocean",
        "name": "Atlantic Ocean",
        "aliases": ["atlantic", "atlantic ocean", "north atlantic", "mid atlantic"],
        "lat": 28.0,
        "lon": -45.0,
        "region_label": "North Atlantic Subtropical Basin",
        "description": "Core corridor of the Atlantic Meridional Overturning Circulation (AMOC) and hurricane alleys.",
        "typical_sst_range": [24.0, 29.0],
    },
    {
        "id": "south_atlantic",
        "name": "South Atlantic Ocean",
        "aliases": ["south atlantic", "satlantic"],
        "lat": -25.0,
        "lon": -20.0,
        "region_label": "South Atlantic Gyre Basin",
        "description": "Boundary zone between Benguela upwelling and Brazil Current carrying heat towards the equator.",
        "typical_sst_range": [20.0, 25.5],
    },
    {
        "id": "southern_ocean",
        "name": "Southern Ocean",
        "aliases": ["southern", "southern ocean", "antarctic ocean", "antarctica"],
        "lat": -55.0,
        "lon": 0.0,
        "region_label": "Southern Ocean (Antarctic Circumpolar)",
        "description": "Fierce westerly winds, massive carbon sink, and cold, nutrient-rich Antarctic deep water formation.",
        "typical_sst_range": [1.0, 6.5],
    },
    {
        "id": "arctic_ocean",
        "name": "Arctic Ocean",
        "aliases": ["arctic", "arctic ocean", "north pole ocean", "fram strait"],
        "lat": 78.0,
        "lon": 15.0,
        "region_label": "Arctic Ocean (Fram Strait / Svalbard)",
        "description": "Cold, ice-influenced basin experiencing rapid boreal amplification and halocline freshening.",
        "typical_sst_range": [-1.5, 4.0],
    },
    {
        "id": "coral_sea",
        "name": "Coral Sea",
        "aliases": ["coral sea", "great barrier reef", "coral"],
        "lat": -16.5,
        "lon": 152.0,
        "region_label": "Coral Sea (Southwest Pacific)",
        "description": "Critical marine biodiversity hotspot vulnerable to marine heatwaves and coral thermal bleaching.",
        "typical_sst_range": [25.0, 29.5],
    },
    {
        "id": "mediterranean_sea",
        "name": "Mediterranean Sea",
        "aliases": ["mediterranean", "mediterranean sea", "med sea"],
        "lat": 35.5,
        "lon": 18.0,
        "region_label": "Central Mediterranean Sea (Ionian Basin)",
        "description": "Semi-enclosed warm marginal sea with high evaporation rates and dense water formation.",
        "typical_sst_range": [18.0, 27.0],
    },
    {
        "id": "caribbean_sea",
        "name": "Caribbean Sea",
        "aliases": ["caribbean", "caribbean sea"],
        "lat": 15.0,
        "lon": -75.0,
        "region_label": "Caribbean Sea Basin",
        "description": "Tropical Western Hemisphere warm pool feeding the Gulf Stream with intense hurricane activity.",
        "typical_sst_range": [27.0, 30.5],
    },
    {
        "id": "south_china_sea",
        "name": "South China Sea",
        "aliases": ["south china sea", "scs"],
        "lat": 14.0,
        "lon": 114.0,
        "region_label": "South China Sea Basin",
        "description": "Large marginal sea subject to strong monsoon seasonality and internal solitary waves.",
        "typical_sst_range": [26.0, 30.5],
    },
    {
        "id": "red_sea",
        "name": "Red Sea",
        "aliases": ["red sea"],
        "lat": 22.0,
        "lon": 38.0,
        "region_label": "Red Sea Rift Basin",
        "description": "One of the saltiest and warmest marine bodies on Earth with unique heat-tolerant corals.",
        "typical_sst_range": [26.0, 32.0],
    }
]

def get_all_oceans() -> List[Dict[str, Any]]:
    """Returns the full list of canonical ocean basins and seas."""
    return OCEAN_REGISTRY

def parse_coords(query_str: str) -> Optional[tuple]:
    if not query_str:
        return None
    # Extract numbers and handle S/W directions or degree symbols
    nums = re.findall(r"[+-]?\d+(?:\.\d+)?", query_str)
    if len(nums) >= 2:
        try:
            lat = float(nums[0])
            lon = float(nums[1])
            if "S" in query_str.upper() and lat > 0:
                lat = -lat
            if "W" in query_str.upper() and lon > 0:
                lon = -lon
            lat = max(-90.0, min(90.0, lat))
            lon = max(-180.0, min(180.0, lon))
            return lat, lon
        except Exception:
            pass
    return None

def search_ocean_by_query(query_str: str) -> Optional[Dict[str, Any]]:
    """
    Searches for an ocean or basin given a query string.
    Supports:
    1. Direct names or aliases ("Pacific", "Atlantic", "Bay of Bengal", "Southern Ocean")
    2. Coordinate strings ("14.2, 88.6", "9.03° N, 145.7° W", "0.0 165.0", "-55, 0")
    """
    if not query_str or not query_str.strip():
        return None

    clean_q = query_str.strip().lower()

    # Direct match on name or id
    for ocean in OCEAN_REGISTRY:
        if clean_q == ocean["id"] or clean_q == ocean["name"].lower():
            return ocean

    # Match on aliases
    for ocean in OCEAN_REGISTRY:
        for alias in ocean["aliases"]:
            if clean_q == alias:
                return ocean

    # Substring match in name or aliases
    for ocean in OCEAN_REGISTRY:
        if clean_q in ocean["name"].lower() or any(clean_q in a for a in ocean["aliases"]):
            return ocean

    # Check for coordinate pattern e.g. "14.2, 88.6" or "9.03° N, 145.7° W"
    coords = parse_coords(query_str)
    if coords:
        lat, lon = coords
        basin_name = get_basin_for_coords(lat, lon)
        lat_str = f"{lat:.2f}° N" if lat >= 0 else f"{abs(lat):.2f}° S"
        lon_str = f"{lon:.2f}° E" if lon >= 0 else f"{abs(lon):.2f}° W"
        return {
            "id": f"coord_{lat}_{lon}",
            "name": basin_name,
            "lat": lat,
            "lon": lon,
            "region_label": f"{basin_name} ({lat_str}, {lon_str})",
            "description": f"Target coordinates ({lat_str}, {lon_str}) in {basin_name}.",
            "typical_sst_range": [15.0, 31.0],
        }

    return None

def get_basin_for_coords(lat: float, lon: float) -> str:
    """
    Identifies the canonical geographic ocean basin or marginal sea for any lat/lon.
    """
    # Bay of Bengal (5°N to 23°N, 80°E to 98°E)
    if 5.0 <= lat <= 23.5 and 80.0 <= lon <= 98.0:
        return "Bay of Bengal"
    # Arabian Sea (5°N to 26°N, 55°E to 78°E)
    if 5.0 <= lat <= 26.0 and 55.0 <= lon <= 78.0:
        return "Arabian Sea"
    # Red Sea
    if 12.0 <= lat <= 30.0 and 32.0 <= lon <= 44.0:
        return "Red Sea"
    # Mediterranean Sea
    if 30.0 <= lat <= 46.0 and -6.0 <= lon <= 36.0:
        return "Mediterranean Sea"
    # Arctic Ocean (lat > 66°N)
    if lat >= 66.0:
        return "Arctic Ocean"
    # Southern Ocean (lat < -50°S)
    if lat <= -50.0:
        return "Southern Ocean"
    # Indian Ocean Basin (-50°S to 30°N, 20°E to 120°E)
    if -50.0 <= lat <= 30.0 and 20.0 <= lon <= 115.0:
        return "Indian Ocean"
    # North Atlantic (0° to 66°N, -85°W to 20°E)
    if 0.0 <= lat <= 66.0 and -85.0 <= lon <= 20.0:
        return "North Atlantic"
    # South Atlantic (-50°S to 0°, -70°W to 20°E)
    if -50.0 <= lat < 0.0 and -70.0 <= lon <= 20.0:
        return "South Atlantic"
    # North Pacific (0° to 66°N, 120°E to 180°E or -180°W to -100°W)
    if 0.0 <= lat <= 66.0 and (lon >= 120.0 or lon <= -100.0):
        return "North Pacific"
    # South Pacific (-50°S to 0°, 140°E to 180°E or -180°W to -70°W)
    if -50.0 <= lat < 0.0 and (lon >= 140.0 or lon <= -70.0):
        return "South Pacific"

    return "Equatorial Oceanic Basin"


