from pydantic import BaseModel
from typing import Optional


class AngleData(BaseModel):
    type: str = "angles"
    h1: float           # horizontal angle from S1 (radians)
    v1: float           # vertical angle from S1 (radians)
    h2: float           # horizontal angle from S2 (radians)
    v2: float           # vertical angle from S2 (radians)
    valid: list[int]    # [h1_valid, v1_valid, h2_valid, v2_valid] (0 or 1)


class PositionData(BaseModel):
    type: str = "position"
    x: float                           # meters from S1 origin
    y: float                           # meters (depth, away from stations)
    z: float                           # meters (height above table)
    confidence: float                  # 0.0–1.0; low near baseline singularity
    raw_angles: Optional[AngleData] = None


class StatusMessage(BaseModel):
    type: str = "status"
    esp32_connected: bool
    frontend_clients: int
