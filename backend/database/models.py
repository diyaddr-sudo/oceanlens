import datetime
from sqlalchemy import Column, Integer, Float, String, DateTime, ForeignKey, Text, Boolean
from sqlalchemy.orm import relationship
from backend.database.db import Base

class OceanObservation(Base):
    __tablename__ = "ocean_observations"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    lat = Column(Float, nullable=False, index=True)
    lon = Column(Float, nullable=False, index=True)
    date = Column(String(20), nullable=False)
    
    # Step 1: Copernicus Marine SST
    sst = Column(Float, nullable=False)
    sst_source = Column(String(100), default="Copernicus Marine Service")
    sst_product_id = Column(String(100), default="SST_GLO_SST_L4_NRT_OBSERVATIONS_010_001")
    
    # Step 4: SSHA and Wind parameters
    ssha = Column(Float, nullable=True) # Sea Surface Height Anomaly (meters)
    wind_speed = Column(Float, nullable=True) # Wind Speed (m/s)
    wind_direction = Column(Float, nullable=True) # Wind Direction (degrees 0-360)
    wind_u = Column(Float, nullable=True) # Eastward wind vector
    wind_v = Column(Float, nullable=True) # Northward wind vector
    
    created_at = Column(DateTime, default=lambda: datetime.datetime.now(datetime.timezone.utc))

    # Relationships
    argo_profiles = relationship("ArgoObservation", back_populates="observation", cascade="all, delete-orphan")
    ml_predictions = relationship("MLPrediction", back_populates="observation", cascade="all, delete-orphan")

class ArgoObservation(Base):
    __tablename__ = "argo_observations"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    observation_id = Column(Integer, ForeignKey("ocean_observations.id"), nullable=False)
    
    float_id = Column(String(50), nullable=False, index=True)
    platform_name = Column(String(100))
    float_lat = Column(Float, nullable=True)
    float_lon = Column(Float, nullable=True)
    distance_km = Column(Float, nullable=True)
    cycle_number = Column(Integer, default=0)
    observation_date = Column(String(20), nullable=True)
    
    # Stored as JSON string: [{"depth": 0, "temperature": 28.5, "salinity": 34.1}, ...]
    depth_profile_json = Column(Text, nullable=False)
    
    created_at = Column(DateTime, default=lambda: datetime.datetime.now(datetime.timezone.utc))

    # Relationship
    observation = relationship("OceanObservation", back_populates="argo_profiles")

class MLPrediction(Base):
    __tablename__ = "ml_predictions"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    observation_id = Column(Integer, ForeignKey("ocean_observations.id"), nullable=False)
    
    # Stored as JSON string: [{"depth": 0, "temperature": 28.4}, ...]
    predicted_profile_json = Column(Text, nullable=False)
    rmse_vs_argo = Column(Float, nullable=True)
    mae_vs_argo = Column(Float, nullable=True)
    thermocline_depth_m = Column(Float, nullable=True)
    ocean_heat_content_kj = Column(Float, nullable=True)
    cyclone_favorable = Column(Boolean, default=False)
    model_version = Column(String(50), default="OceanLens-PINN-v1.4")
    
    created_at = Column(DateTime, default=lambda: datetime.datetime.now(datetime.timezone.utc))

    # Relationship
    observation = relationship("OceanObservation", back_populates="ml_predictions")
