"""The paperbark woods, the timber bridge and the hide. Checked against Street View and photographs taken on the run."""
from .common import SAND

PLACE = dict(
    turf=0, rough=1, edge=.8, limbs=1, creep=.8, puddles=.62, straw=.5, gold=.1, apart=(3.0, 3.5, 4.6), domes=999, mix=(1, .25),
    # Past the bridge, on the right, the creek flat is an open grassy hollow.
    clear=[[(-10, -6), (2, -4), (15, -11), (25, -30), (20, -42), (4, -46), (-12, -40), (-19, -27), (-15, -14)]],
    cover=[(.8, [(-10.5, 1), (-13, -4), (-20, -26), (-24, -36), (-28, -46), (-23, -46), (-15, -28), (-9, -6)], 3.4)],
    # A bare sandy bank runs out across the lake to the south of the woods.
    pave=[(SAND, [(-330, 61), (-150, 61), (-24, 60)], 8)], meadow=[[(-262, 50), (-22, 50), (-22, 71), (-262, 71)]])
