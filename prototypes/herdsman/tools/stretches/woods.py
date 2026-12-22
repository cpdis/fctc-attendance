"""The paperbark woods, the timber bridge and the hide. Checked against Street View and photographs taken on the run.

woods.py works out the way through and the bridge, and hands both to bake.py together with this.
"""
from .common import SAND

PLACE = dict(
    centre=(0, 0), name='woods', turf=0, rough=1, edge=.8, limbs=1, creep=.8, puddles=.62, straw=.5, gold=.1,
    apart=(3.0, 3.5, 4.6), domes=999, mix=(1, .25), sun=(95.66, 6.14),
    # The creek that passes under the deck and reaches the lake to the south-west.
    stream=[([(34, -58), (22, -34), (11, -14), (5.5, 4), (1, 22), (-4, 42), (-6, 62), (-17, 80), (-30, 92)], 2.4)],
    # Past the bridge, on the right, the creek flat is an open grassy hollow.
    clear=[[(-10, -6), (2, -4), (15, -11), (25, -30), (20, -42), (4, -46), (-12, -40), (-19, -27), (-15, -14)]],
    longs=[(.75, [(-7, -9), (3, -7), (13, -14), (21, -30), (16, -39), (3, -42), (-9, -37), (-15, -26), (-12, -15)])],
    cover=[(.8, [(-10.5, 1), (-13, -4), (-20, -26), (-24, -36), (-28, -46), (-23, -46), (-15, -28), (-9, -6)], 3.4)],
    # Water stands beside the path there, and among the paperbarks at the southern end.
    pools=[(1, [(-9.5, -3), (-12.5, -10), (-17, -22), (-21, -31)], 2.6), (.9, [(-19, -9), (-24, -22), (-31, -33)], 2.2),
           (.9, [(76, 118), (81, 106), (84, 96)], 5), (1, [(92, 112), (97, 100), (94, 88)], 6), (.9, [(56, 47), (42, 32)], 4)],
    # The boards to the hide run through reeds, and reeds stand right up to its window.
    beds=[(6.5, [(-101, -92), (-112, -121), (-121, -131), (-136, -131), (-166, -128), (-164, -106), (-140, -92), (-122, -80)])],
    # A bare sandy bank runs out across the lake to the south of the woods.
    pave=[(SAND, [(-330, 61), (-150, 61), (-24, 60)], 8)], meadow=[[(-262, 50), (-22, 50), (-22, 71), (-262, 71)]],
    # A trunk stands right beside the deck at each of these, put there by hand in bridge.js.
    treeless=[[(-8, .9), (21, .9), (21, 6.9), (-8, 6.9)]] + [[(x - 2.3, z - 2.3), (x + 2.3, z - 2.3), (x + 2.3, z + 2.3), (x - 2.3, z + 2.3)]
                                                              for x, z in ((15.6, 6.1), (11, 7.6), (10.9, .1), (9.9, -.7), (-7.6, .7))],
    birds=[('swamphen', 344, 5.2, 2)],
    signs=[(102, 1), (158, -1), (252, -1), (330, 1), (370, -1), (434, 1), (522, -1)])
