"""The tunnel of old paperbarks, the pony club, and home: over the road and up the lane to the milk crates."""
from .common import ASPHALT, RED

PADDOCK = [(-717, -503), (-717, -317), (-597, -316), (-597, -423.5), (-514.5, -494), (-607, -554), (-630, -522), (-640, -501.5)]
# Mown grass between the paddock corner and the car park, on both sides of the trail.
LAWN = [(-741, -470), (-716.5, -470), (-717, -580), (-735, -594), (-800, -612), (-862, -624), (-930, -612), (-940, -592), (-905, -588), (-864, -593),
        (-800, -588), (-764, -582), (-748, -560), (-748, -520)]

# Along the roads and round the warehouses every verge is mown.
STREET = [(-1050, -860), (-1050, -640), (-930, -668), (-880, -650), (-800, -640), (-720, -608), (-640, -640), (-640, -860)]

# The old trees over the tunnel are drawn one by one (src/sets/home.js), so nothing else may stand close to the trail there.
TUNNEL = [(-636, -299), (-654, -301), (-676, -306), (-697, -305), (-709, -307), (-721, -318), (-731, -313), (-720, -301), (-705, -294), (-671, -294), (-657, -290), (-635, -288)]

PLACE = dict(
    centre=(-790, -530), run=(7235, None), wide=1.5, ease=.2, rough=1, green=.5, long=0, mix=(.78, .16),
    mist=1.15, haze=.0012,
    treeless=[TUNNEL],
    dim=.8, light=dict(sunCol=(10.2, 6.5, 3.3), glow=(2.1, 1.02, .40), horizon=(.80, .76, .72), belt=(.22, .11, .12)),
    grass=[(.85, [PADDOCK]), (.92, [LAWN])],
    signs=[(190, 1), (236, -1), (330, 1), (392, 1), (468, -1)])

# The road, the lane, the forecourt and the car park are the ones the run set out from, so they are only described there.
# That list stops short of the pony club's own road and of the drive beside the paddock, which are added here.
CLUB = [(-718.9, -509.1), (-718.8, -562.6), (-719.9, -571.8), (-722.6, -579.2), (-728.7, -585.6), (-737.9, -589.4), (-755.6, -596.5), (-772.4, -602.4),
        (-794.7, -608.4), (-814.3, -613.8), (-832.8, -618.2), (-838.8, -619.6)]
EAST = [(ASPHALT, CLUB, 5), (ASPHALT, [(-625.3, -513.7), (-716.1, -578.3), (-728.7, -585.6)], 5),
        (ASPHALT, [(-680, -612), (-640, -584), (-593.6, -554.8), (-500, -497.7)], 7.2), (ASPHALT, [(-680, -632), (-640, -601), (-586.4, -567.2), (-500, -514.9)], 7.2),
        (RED, [(-690, -607.5), (-644.8, -579.4), (-596.5, -549.9), (-500, -490.9)], 3), (ASPHALT, [(-553.9, -577.8), (-587.5, -598.9), (-593, -615.9), (-592, -646), (-591, -707.6)], 6.8)]
try:
    from .door import PLACE as OUT
    PLACE |= {k: OUT[k] for k in ('drawn_roads', 'kerb', 'own', 'plant', 'clear', 'unworn', 'props', 'lamps', 'shrub', 'cover') if k in OUT} | dict(pave=OUT['pave'] + EAST, grass=PLACE['grass'] + [(1, [STREET])] + OUT['grass'])
except ImportError:
    pass
