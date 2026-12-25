"""The six stretches of the lap: where each one is, what the map cannot say about it, and what time you get there.

Each stretch has a file of its own here with one dictionary, PLACE. The woods around the timber bridge are baked by woods.py.
Distances are metres along the recorded Cup track. Places are metres east (x) and south (z) of the timber bridge.
What grows and stands where was checked against Street View, one stretch at a time.
"""
from importlib import import_module
from pathlib import Path
from .common import APPROACH, ASPHALT, BARK, CONCRETE, GUM, JOIN, PAPERBARK, RED, ROUND, SAND, TURN, WALK, clock, lap_at

NAMES = [n for n in ('door', 'drain', 'hill', 'centre', 'home') if (Path(__file__).parent / f'{n}.py').exists()]
STRETCHES = {n: import_module(f'.{n}', __name__).PLACE for n in NAMES}
