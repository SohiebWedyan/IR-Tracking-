import math
import time
from dataclasses import dataclass, field
from typing import Optional

from models import AngleData, PositionData

# Station coordinates (metres).
# S1 is the left station, S2 is the right station.
STATIONS = {
    1: (0.00, 0.0, 0.22),   # (x, y, z)
    2: (0.40, 0.0, 0.22),
}
BASELINE = STATIONS[2][0] - STATIONS[1][0]  # 0.40 m

# Exponential moving average factor. Lower = smoother but more lag.
EMA_ALPHA = 0.35

# Angles older than this (seconds) are considered stale.
STALE_TIMEOUT_S = 0.10


@dataclass
class _ChannelSample:
    angle: float = 0.0
    ts: float = field(default_factory=time.monotonic)


class AngleBuffer:
    """Stores the most recent angle measurement per channel."""

    def __init__(self) -> None:
        # Keys: ("h", 1), ("v", 1), ("h", 2), ("v", 2)
        self._samples: dict[tuple[str, int], _ChannelSample] = {}

    def update(self, data: AngleData) -> None:
        now = time.monotonic()
        if data.valid[0]:
            self._samples[("h", 1)] = _ChannelSample(data.h1, now)
        if data.valid[1]:
            self._samples[("v", 1)] = _ChannelSample(data.v1, now)
        if data.valid[2]:
            self._samples[("h", 2)] = _ChannelSample(data.h2, now)
        if data.valid[3]:
            self._samples[("v", 2)] = _ChannelSample(data.v2, now)

    def get(self, axis: str, station: int) -> Optional[float]:
        sample = self._samples.get((axis, station))
        if sample is None:
            return None
        if time.monotonic() - sample.ts > STALE_TIMEOUT_S:
            return None
        return sample.angle

    def horizontal_fresh(self) -> bool:
        return (self.get("h", 1) is not None and self.get("h", 2) is not None)


class PositionCalculator:
    """
    Triangulates the receiver (x, y, z) from lighthouse sweep angles.

    Coordinate frame (matches station layout):
        Origin at S1 = (0, 0, 0.22)
        +X  right (toward S2)
        +Y  depth (away from the stations)
        +Z  up

    2D horizontal triangulation (xy-plane):
        Ray from S1: x = y * tan(θ_h1)
        Ray from S2: x - 0.40 = y * tan(θ_h2)
        ⟹ y = 0.40 / (tan(θ_h1) - tan(θ_h2))
           x = y * tan(θ_h1)

    Height from vertical angles:
        z = S1_Z - d1 * tan(φ_v1)   where d1 = sqrt(x² + y²)
    """

    def __init__(self) -> None:
        self._prev: Optional[tuple[float, float, float]] = None

    def compute(self, buf: AngleBuffer, raw: AngleData) -> Optional[PositionData]:
        h1 = buf.get("h", 1)
        h2 = buf.get("h", 2)
        if h1 is None or h2 is None:
            return None

        denom = math.tan(h1) - math.tan(h2)
        if abs(denom) < 1e-6:
            # Near-singular geometry: target almost on the extended baseline.
            return None

        y = BASELINE / denom
        x = y * math.tan(h1)

        # Height estimate (optional — falls back to 0 if vertical angles absent).
        v1 = buf.get("v", 1)
        if v1 is not None:
            d1 = math.sqrt(x**2 + y**2)
            z = STATIONS[1][2] - d1 * math.tan(v1)
        else:
            z = 0.0

        # Confidence: high when the baseline angle spread is large.
        confidence = min(1.0, abs(denom) / 2.0)

        # Exponential moving average smoothing.
        if self._prev is not None:
            px, py, pz = self._prev
            x = EMA_ALPHA * x + (1 - EMA_ALPHA) * px
            y = EMA_ALPHA * y + (1 - EMA_ALPHA) * py
            z = EMA_ALPHA * z + (1 - EMA_ALPHA) * pz
        self._prev = (x, y, z)

        return PositionData(
            x=round(x, 4),
            y=round(y, 4),
            z=round(z, 4),
            confidence=round(confidence, 3),
            raw_angles=raw,
        )
