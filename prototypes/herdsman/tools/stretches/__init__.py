"""The six places round the lap: what the map cannot say about them. Each has a file of its own here with one dictionary, PLACE.

Distances are metres along the recorded Cup track. Places are metres east (x) and south (z) of the timber bridge.
What grows and stands where was checked against Street View, one place at a time.
"""
from .common import APPROACH, ASPHALT, CONCRETE, JOIN, RED, TURN
from . import centre, door, drain, hill, home, woods

PLACES = {'door': door.PLACE, 'drain': drain.PLACE, 'hill': hill.PLACE, 'centre': centre.PLACE, 'home': home.PLACE, 'woods': woods.PLACE}
