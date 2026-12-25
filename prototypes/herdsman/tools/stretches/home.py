"""The tunnel of old paperbarks, the pony club, and home: over the road and up the lane to the milk crates."""
from .common import ASPHALT, RED
from .door import PLACE as OUT

PLACE = dict(
    wide=1.5, rough=1, green=.5, long=0, mix=(.78, .16), mist=1.15, haze=.0012)

# The road, the lane, the forecourt and the car park are the ones the run set out from, so they are only described there.
# That list stops short of the pony club's own road and of the drive beside the paddock, which are added here.
CLUB = [(-718.9, -509.1), (-718.8, -562.6), (-719.9, -571.8), (-722.6, -579.2), (-728.7, -585.6), (-737.9, -589.4), (-755.6, -596.5), (-772.4, -602.4),
        (-794.7, -608.4), (-814.3, -613.8), (-832.8, -618.2), (-838.8, -619.6)]
EAST = [(ASPHALT, CLUB, 5), (ASPHALT, [(-625.3, -513.7), (-716.1, -578.3), (-728.7, -585.6)], 5),
        (ASPHALT, [(-680, -612), (-640, -584), (-593.6, -554.8), (-500, -497.7)], 7.2), (ASPHALT, [(-680, -632), (-640, -601), (-586.4, -567.2), (-500, -514.9)], 7.2),
        (RED, [(-690, -607.5), (-644.8, -579.4), (-596.5, -549.9), (-500, -490.9)], 3), (ASPHALT, [(-553.9, -577.8), (-587.5, -598.9), (-593, -615.9), (-592, -646), (-591, -707.6)], 6.8)]
PLACE |= {k: OUT[k] for k in ('clear', 'shrub', 'cover')} | dict(pave=OUT['pave'] + EAST)
