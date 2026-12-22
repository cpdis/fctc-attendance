"""The tunnel of old paperbarks, the pony club, and home: over the road and up the lane to the milk crates."""
from .common import ASPHALT, CONCRETE, GUM, PAPERBARK, ROUND

PADDOCK = [(-717, -503), (-717, -317), (-597, -316), (-597, -423.5), (-514.5, -494), (-607, -554), (-630, -522), (-640, -501.5)]
# Mown grass between the paddock corner and the car park, on both sides of the trail.
LAWN = [(-741, -470), (-716.5, -470), (-717, -580), (-735, -594), (-800, -612), (-862, -624), (-930, -612), (-940, -592), (-905, -588), (-864, -593),
        (-800, -588), (-764, -582), (-748, -560), (-748, -520)]

# The old trees over the tunnel are drawn one by one (src/sets/home.js), so nothing else may stand close to the trail there.
TUNNEL = [(-636, -299), (-654, -301), (-676, -306), (-697, -305), (-709, -307), (-721, -318), (-731, -313), (-720, -301), (-705, -294), (-671, -294), (-657, -290), (-635, -288)]

PLACE = dict(
    centre=(-790, -530), run=(7235, None), wide=1.5, ease=.2, rough=1, green=.5, long=0, mix=(.78, .16), far=(.35, .3),
    mist=1.15, haze=.0012,
    treeless=[TUNNEL],
    dim=.8, light=dict(sunCol=(10.2, 6.5, 3.3), glow=(2.1, 1.02, .40), horizon=(.80, .76, .72), belt=(.22, .11, .12)),
    grass=[(.85, [PADDOCK]), (.92, [LAWN])],
    signs=[(158, -1), (262, 1), (330, 1), (392, 1), (468, -1)])
