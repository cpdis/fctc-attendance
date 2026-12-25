"""Out of the warehouse door before sunrise: the lane, Pearson Way, Jon Sanders Drive, the tree belt, the car park and first water.

Kerbs, verges and trees were read off the satellite view, street furniture off Street View and the club's own photos of the lane.
"""
from .common import BARK, RED, SAND

# The two halves of Jon Sanders Drive, each a pair of lanes. Traffic keeps left: the northern half runs east, the southern half west.
NORTH = [(-1083.4, -650.1), (-1056.7, -660.2), (-1037, -667.3), (-1017.2, -674.4), (-980.5, -683.8), (-954.7, -688.3), (-931.4, -689.9),
         (-895.3, -689.6), (-871.4, -687.6), (-850.2, -684), (-829.1, -679.2), (-784.2, -667.8), (-752, -659), (-680, -632)]
SOUTH = [(-1081.8, -637.4), (-1044.6, -652.7), (-1010.5, -663.7), (-980.9, -671.9), (-952.2, -675.8), (-922.4, -677.6), (-896, -677),
         (-871, -673.8), (-833.1, -665), (-790.9, -654), (-771.2, -649.2), (-752.2, -642.6), (-680, -612)]
LANES = 7.2
# Asphalt by age: 0 is fresh and black, 31 is bleached grey.
OLD, WORN = 30, 22


def beside(line, off):
    """The same line moved sideways, to the right of the way it runs if `off` is positive."""
    out = []
    for i, (x, z) in enumerate(line):
        a, b = line[max(0, i - 1)], line[min(len(line) - 1, i + 1)]
        dx, dz = b[0] - a[0], b[1] - a[1]
        l = (dx * dx + dz * dz) ** .5
        out.append((round(x - dz / l * off, 1), round(z + dx / l * off, 1)))
    return out


PEARSON = [(-1010, -684), (-982.2, -699), (-954, -715.4), (-937, -724.6), (-925.2, -728.6), (-909.5, -730.1), (-875.4, -730.4), (-680, -731.6)]


def soft(line, closed=False, times=2):
    """Corners cut twice, the way a kerb machine takes them."""
    for _ in range(times):
        n, out = len(line), []
        for i in range(n if closed else n - 1):
            (ax, az), (bx, bz) = line[i], line[(i + 1) % n]
            out += [(ax * .75 + bx * .25, az * .75 + bz * .25), (ax * .25 + bx * .75, az * .25 + bz * .75)]
        line = out if closed else [line[0], *out[1:-1], line[-1]]
    return [(round(x, 2), round(z, 2)) for x, z in line]


NORTH, SOUTH, PEARSON = [soft(q, times=1) for q in (NORTH, SOUTH, PEARSON)]

# The link road from Pearson Way down to the drive: its western kerb going south, its eastern kerb coming back north.
WEST = soft([(-950, -712.6), (-944.5, -715.3), (-940, -716), (-937, -713.4), (-935.6, -708.5), (-934.7, -702.5), (-935.8, -697.4), (-939.4, -694), (-945, -692.2)])
EAST = soft([(-906, -693.4), (-914, -693.6), (-919.4, -695.8), (-921.8, -700.6), (-923.4, -706), (-926, -711.6), (-926.4, -717), (-923.8, -722.2), (-918, -725.2), (-910, -725.8)])
MEDIAN = beside(NORTH, LANES / 2 + .15)[1:-1] + beside(SOUTH, -LANES / 2 - .15)[1:-1][::-1]

SANDPIT = [(-973, -583.4), (-972, -587.6), (-963.4, -594), (-954.8, -602.6), (-949.5, -606.9), (-943.1, -605.8), (-941, -601.5), (-944.2, -596.2),
           (-951.6, -590.8), (-959.1, -584.5), (-966.6, -580.8)]
VERGES = [soft(q, True) for q in ([(-957.6, -724), (-945.6, -730.4), (-944.6, -726.6), (-955.4, -720.6)], [(-938.4, -733), (-935.2, -737.4), (-928.3, -737.8), (-927.6, -734), (-935, -731.4)])]
# The water's edge beside the path. Saltbush stands along it in drifts, with open water between them.
SHORE = [(-918.5, -582.9), (-925.4, -580.8), (-931.3, -578), (-936.4, -575), (-939.9, -571.1), (-945.8, -567.8), (-951.9, -562.9), (-957.9, -557.6), (-962.9, -551.7),
         (-967.8, -545.9), (-972.5, -539.9), (-976.1, -532.9), (-981, -527.4), (-985.6, -521.9), (-989.9, -516.2), (-994.9, -510.6), (-1000.3, -505), (-1005.5, -498.9),
         (-1010.2, -492.9), (-1014.8, -487.7), (-1019.3, -483), (-1023.9, -477.5), (-1028.9, -471.5), (-1032.8, -464.4), (-1037.4, -456.9), (-1041.9, -449.6), (-1045.6, -442.8)]
# The strip of bush between the trail and the lake, from the car park to past the information boards.
EAST_SHORE = [(-800, -583), (-812, -585), (-826, -586), (-840, -587), (-852, -588.6), (-864, -589.4), (-878, -588.6), (-892, -587.4), (-906, -585.4)]
BANK = [(-800, -594.5), (-816, -597.5), (-836, -599.4), (-859, -602.2), (-883, -600.4), (-907, -596.4), (-922, -592.6), (-937, -586.6), (-949, -576.2), (-958.4, -563.4), (-968, -550.6),
        (-980, -536), (-995, -518), (-1012, -498), (-1030, -476), (-1046, -454)] + [(x + 1.5, z + 1.5) for x, z in [*EAST_SHORE, *SHORE][::-1]]
BED = soft([(-961.4, -738), (-954.6, -735.6), (-955.4, -731.8), (-961.8, -733.6)], True)  # the palm's
SPLIT = [(-928.3, -706.6), (-927.5, -707.5), (-926.7, -706.6), (-926.5, -693.6), (-927.4, -692.6), (-928.5, -693.6)]

PLACE = dict(
    wide=1.4, green=.34, mix=(.12, .62), straw=.35, mist=.35, long=(0, 1.7), gold=.3, edge=.45,
    shrub=[(.92, BANK)] + [(.30, SHORE[a:b], w) for a, b, w in ((1, 3, 9), (11, 13, 8), (19, 21, 8))], cover=[(.55, BANK)],
    # The shed and its neighbour across the lane are modelled one by one in src/sets/filament.js: wall height, then outline.
    own=[(4.2, [(-929.9, -801.5), (-929.9, -849.4), (-955.3, -848.9), (-954.2, -744.4), (-943.1, -744.4), (-943.1, -801)]),
         (5.7, [(-887.8, -818.1), (-911.7, -817.6), (-911.7, -800.5), (-939, -800), (-938.5, -755), (-925.3, -755), (-925.8, -772.2), (-921.8, -772.2),
          (-921.8, -767.7), (-912.7, -767.7), (-912.2, -765.1), (-894.9, -765.1), (-894.9, -767.7), (-887.3, -768.2)])],
    pave=[
        (BARK, MEDIAN),
        (OLD, NORTH, LANES), (OLD, SOUTH, LANES), (RED, beside(SOUTH, 5.7), 3.4),
        (WORN, PEARSON, 8.6), (WORN, WEST + EAST + [(-925, -728), (-937, -724), (-951, -717)]),
        # The lane, the forecourt in front of both sheds, and the drive beside the terracotta wall.
        (WORN, [(-966, -850), (-937.6, -850), (-937.6, -755), (-925.3, -755), (-925.3, -767), (-920.6, -767), (-920.6, -729), (-937, -724.6), (-954, -715.4), (-966, -708.5)]),
        (WORN, [(-920, -765), (-920, -742), (-897, -742), (-896.6, -728), (-873, -728), (-873, -752), (-886, -752), (-887.5, -768)]),
        # The fenced car yard between the two roads.
        (WORN, [(-918, -718.6), (-854.4, -719.4), (-850, -716), (-849.5, -701.5), (-918, -702.2)]),
        # The lake car park and the way in.
        (OLD, [(-926.4, -612), (-924.8, -598.4), (-905, -604.6), (-880, -609), (-862, -613.4), (-852, -616.6), (-846.6, -612), (-841, -622), (-836.6, -632),
                   (-833.2, -664), (-839.8, -664), (-842.4, -640), (-849, -628), (-861.4, -625.6)]),
        (SAND, SANDPIT),
    ],
    islands=VERGES + [BED, SPLIT, [(-938.3, -749.6), (-936.2, -749.6), (-936.2, -738.4), (-938.3, -737.2)]],
    # Roofs read as trees in the height survey.
    clear=[[(-990, -860), (-990, -712), (-960, -698), (-850, -690), (-690, -690), (-690, -860)]])
