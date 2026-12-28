"""Put right what somebody who runs there says is wrong with the ground, without baking the whole lake again.

The bake (world.py) can't be repeated exactly, so a correction is laid into the tiles as they are: where the sand of the trail runs, where the asphalt ends,
what is lawn, which trees are not there, and then the light that those trees no longer take. Everything it does is in MENDS below. Each is done once: `mended` in
lap.json counts them, so add new ones at the end. Afterwards run birds.mjs, sights.mjs and roof.mjs again, for they ask where the trees are.

Usage: python3 tools/mend.py [--dry] [--dark]   --dry writes nothing, --dark leaves the light as it was, for a quick look
"""
import base64, json, math, sys, zlib
from pathlib import Path
import cv2
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree
import tiles as Q
from above import ABOVE, RED
from world import march, SHADOWS

DATA = Path(__file__).resolve().parent.parent / 'data'
X0, Z0, R = Q.X0, Q.Z0, Q.R
RUN = json.loads((DATA / 'lap.json').read_text())
unpack = lambda s, kind: np.frombuffer(zlib.decompress(base64.b64decode(s)), kind)
PATH = unpack(RUN['path'], '<i2').reshape(2, -1).T / 16
between = lambda a, b: [tuple(p) for p in PATH[a:b]]

# The middle of the carriageway of John Sanders Drive on the lake's side, the way you run. It is 7.5 m wide.
SANDERS = [(435.7, 878), (412.3, 871.4), (391, 862.6), (369.9, 852.9), (349.5, 841.2), (329.2, 827.5), (311.3, 811.8), (293.4, 796.2), (277.3, 778.9), (263.2, 760.5), (250.2, 741), (239.2, 719.9), (230.2, 698.7), (223, 676.2), (215.6, 653.4), (211.1, 629.9), (209, 606), (207.2, 582.1), (206.6, 558.1), (206.4, 534.1), (205.9, 510.1), (206.2, 486.1), (205.6, 462.1), (205.2, 438.1), (204.8, 414.2), (204.2, 390.1), (202.8, 366.1), (201.3, 342.2), (199, 318.3), (195.6, 294.5), (192.1, 270.8), (188, 247.2), (182.2, 223.9), (176.5, 200.8), (169.8, 177.8), (163, 154.8), (155, 132.2), (146.8, 109.7), (137.8, 87.4), (128, 65.4), (118.1, 43.4), (107, 22), (95.8, 0.6), (84.1, -20.3), (72, -41.6), (58.9, -61.8), (45.4, -82.6), (30.8, -101.7), (16.2, -121.1), (1.3, -140.2), (-15.2, -158.6), (-31.4, -176.3), (-48, -194), (-65.3, -210.8), (-82.6, -227.7), (-100.6, -243.8), (-119, -259), (-138.1, -274), (-157.7, -288.6), (-177.3, -302.5), (-197.2, -316.5), (-218.4, -328.6), (-239.1, -340.8), (-259.8, -352.9), (-280.4, -365.3), (-301, -377.6), (-321.6, -389.9), (-342.3, -402.1), (-362.7, -414.7), (-383.4, -426.9), (-403.8, -439.5), (-424.4, -451.9), (-444.8, -464.4), (-465, -477.5), (-485.8, -489.4), (-506.3, -501.9), (-526.8, -514.4), (-547.4, -526.7), (-568, -539), (-588.3, -551.8)]

# The car park by the lake as it is seen from above, round by the road down to it, the bays on the land side, the paving at its far end, the bays by the lake, the corner with the
# brown sign, the grass, and the lane to the pony club.
LOT = [(-841.9, -653), (-842.4, -648), (-843.5, -643), (-844.4, -639), (-844.7, -636), (-844.9, -633), (-845.3, -631), (-846.1, -629), (-847.2, -627.2), (-848.7, -625.6), (-850.5, -624.4), (-852.7, -623.4), (-855.2, -622.6), (-858, -622.2), (-861.2, -622), (-863, -622.5), (-863.6, -623.4), (-864.5, -627.6),
       (-924.5, -614.8), (-924.4, -609), (-925.3, -605), (-924.3, -596.5), (-915.5, -598), (-915.2, -599.9), (-863.4, -610.8), (-861.3, -610.8), (-861.5, -612), (-861.55, -615), (-861.2, -615.9), (-860.5, -616.4), (-859.4, -616.8), (-857, -617.1),
       (-853.5, -616.9), (-850.5, -616.3), (-847.4, -615.4), (-843.8, -614.6), (-841, -614.3), (-835, -613.7), (-829, -612.8), (-823, -611.7), (-818, -610.6), (-816, -616), (-823, -618.4), (-828.4, -619.8), (-832, -621.4), (-835, -622.9), (-837, -624.6),
       (-838.3, -626.8), (-839, -629), (-839.2, -632), (-838.8, -635), (-837.6, -639), (-836, -643), (-835, -648), (-834.6, -653)]
ISLES = [[(-892, -604.2), (-892.2, -606.4), (-893, -609), (-894.4, -609.9), (-898, -609.1), (-899, -608), (-898.6, -602.6)], [(-891.2, -616.8), (-892.2, -616), (-900.4, -614.3), (-901.5, -614.8), (-902.8, -621), (-892.2, -623.2)]]

# Where nothing stands between the path and the water but reeds and long grass.
REEDY = [(-908, -591.8), (-904, -594.2), (-893, -595.6), (-880, -597.6), (-873.6, -598), (-871.4, -591), (-877, -588.4), (-889, -589), (-897, -587.4), (-906, -589)]

# Said by Colin on 25 December 2026, with pictures, and held against the aerial he sent the day before. `box` is x0, z0, x1, z1.
MENDS = [
    # The trail does not turn up to the car park. It goes straight on along the shore, and you cross grass to get to it.
    dict(box=(-882, -640, -826, -588), trail=between(7800, 7884)[::-1] + [(-845.5, -601.2), (-852.5, -602.2), (-860, -602.3)] + between(236, 300)),
    # So the asphalt ends in a kerb, with grass from there to the trail.
    dict(box=(-875, -640, -826, -588), grass=[(-864, -613.2), (-853.6, -616.6), (-849.4, -618.6), (-845.6, -619.6), (-841, -618.6), (-837.2, -615.9), (-834, -614.6), (-834, -596), (-864, -596)]),
    # No trees between the car park and the trail, just grass.
    dict(box=(-946, -624, -828, -586), clear=[(-938, -608), (-927.4, -613.6), (-926.4, -598), (-905, -604.6), (-880, -609), (-862, -613.4), (-853, -616.8), (-845.6, -619.2), (-838, -615.4), (-836.5, -599), (-855, -600), (-880, -599.6), (-900, -596.8), (-922, -592.4), (-936, -587)], lawn=1),
    # Far fewer trees on the right past the playground: just a few on the lawn.
    dict(box=(-1036, -590, -950, -520), clear=[(-1031, -585), (-1010, -581), (-972, -582), (-962, -576.4), (-956.5, -569.4), (-967.4, -553.4), (-981, -538.4), (-989, -529), (-1003, -532), (-1016, -556), (-1033, -566)], lawn=1, keep=5, apart=13),
    # Only grass on the right before the footbridge, no bushes.
    dict(box=(-1128, -344, -1058, -280), clear=[(-1121, -334), (-1064.4, -334), (-1065.4, -316.6), (-1077.4, -306.4), (-1092, -298), (-1102.6, -292), (-1110, -286), (-1121, -290)], lawn=1),
    # The footbridge takes the red path over the drain: it lies where that path lies, and the path rises to it at both ends.
    dict(box=(-1150, -290, -1106, -258), deck=dict(points=[[-1120.9, -274.2], [-1133.1, -272.75]], width=2.6, y=.56, kind='red')),
    # Said on 26 December. The red path lies right against John Sanders Drive all the way, without a gap and with no grass between, and the lap comes out of the woods
    # straight on to it. Only at the first corner is there a verge, which narrows to nothing. `lap` says where you run on it: from where to where, and how long you take to get there.
    dict(box=(-640, -600, 440, 905), beside=dict(road=SANDERS, verge=[(0, 9), (52, 9), (78, 5), (104, 0), (9e9, 0)]), lap=[(5252, 5262, 5284, 5306), (5774, 5794, 5838, 5856), (6700, 6738, 7128, 7164)],
         away=[[(224, 841), (240, 844), (262, 842.5), (285, 836), (305, 834)]], trees=dict(median=9, wood=(5.2, 17, 5)),
         things=[('fence', (367.85, 857.05), dict(path=[[390.2, 867.8], [384.7, 865.4], [379.2, 862.9], [373.6, 860.4], [368.1, 857.7], [362.7, 854.8], [359.1, 852.8]])), ('fence', (-503.46, -494.02), None)]),  # the log rail stands on that verge, and the one by the pony club stood in your way
    # No water on the right of the trails between that road and the lake, unless it has rained for weeks.
    dict(box=(160, 735, 226, 836), dry=[(172, 744), (190, 744), (212, 800), (214, 828), (192, 828), (170, 770)]),
    # So the drain is dry on the right of the timber bridge too, no puddle lies on those trails, and the sign by the road stands on the lake's side of the path.
    dict(box=(-10, -74, 52, 8), dry=[(13, 1), (17, -13), (25, -28), (33, -43), (42, -58), (41, -68), (29, -68), (26, -62), (19, -47), (11, -32), (3, -17), (-1, 1)], puddles=(5250, 7000), sign=(6871, -1)),
    # One path goes round the pony club, and on its right there is grass, a single row of leaning trees and the paddock's fence. No wood.
    dict(box=(-732, -520, -480, -270), away=[[(-580, -353), (-584, -344), (-587, -334), (-590, -326)]], open=(7166, 7640, 1.4, 34), row=(7178, 7600, 2.7, 3.9, 8.5), lawn=.85),
    # The last stretch has mown grass on its right as far as the lane, and one big tree.
    dict(box=(-856, -626, -712, -530), clear=[(-850, -606), (-842, -616.5), (-800, -607), (-760, -594), (-737, -584.5), (-724, -574), (-721.5, -545), (-722, -530), (-731, -530), (-732.6, -550), (-737, -565), (-746, -579), (-757, -588.6), (-771, -594.2), (-783, -596), (-800, -596.4), (-812, -599), (-828, -601), (-838, -602.4)], lawn=1, plant=[(-822.5, -603, 16.5, 1)]),
    # The mound is a terrace: nearly upright toward the trail, broad and flat on top, and it runs out gently on the far side. You get up it at its east end.
    dict(box=(-1475, 330, -1280, 432), mound=dict(lip=402, back=(361, 387), bits=True), side=[(-1302.2, 401.2), (-1307, 402.6), (-1313, 401.5), (-1320, 398.4), (-1328, 395.2), (-1338, 393.4), (-1350, 393), (-1362, 394), (-1374, 396), (-1383.5, 398.6)]),
    # The storage yard's roads stop behind its fence. None of them comes out to the lake path, or lies across it.
    dict(box=(-470, 1610, -330, 1650), red=True, grass=[(-380, 1627), (-335, 1626.8), (-335, 1633), (-380, 1633)]), dict(box=(-384, 1610, -350, 1640), grass=[(-373, 1618), (-361, 1618), (-361, 1623.5), (-373, 1623.5)]),
    # And where they met it, the path keeps its own width.
    dict(box=(-384, 1616, -326, 1634), even=1.25),
    # A last puddle right of the inner trail.
    dict(box=(76, 100, 98, 126), dry=[(82.5, 107), (92.5, 107), (92.5, 118), (82.5, 118)]),
    # Where the mound's new front met the old slope a ridge was left standing, over half a metre high, with a ditch behind it.
    dict(box=(-1404, 404, -1312, 428), foot=(408, 417)),
    # Said on 27 December, and seen on Street View: the sand goes on past the car park, where the lawn had been laid over it. By the water, where the lap leaves it, stands a
    # great spreading gum with nothing but reeds and low bushes round it. src/sets/home.js draws the tree itself; here is only its shade.
    dict(box=(-950, -626, -816, -578), sand=(.9, 2.6)),
    dict(box=(-876, -632, -812, -566), great=dict(at=(-844.3, -597.9), high=18, wide=11.5, alone=8.6)),
    # Said on 27 December with a film of the car park, and measured on the satellite view and in that film, where both agree to half a metre. It is one long lot of old pale
    # asphalt with a row of bays on each side. The road down to it bends round two great gums that stand in sand, and at the brown sign the lot steps eight metres toward the
    # lake. LOT is all of that in one outline, the lane to the pony club included; ISLES are the two beds where trees break the rows. src/sets/door.js puts everything on it.
    dict(box=(-952, -668, -800, -584), seal=dict(cloth=26, wipe=[(-932, -640), (-848, -651), (-832, -651), (-832, -626), (-819, -620.5), (-819, -609), (-842, -611), (-860, -606), (-926, -593), (-932, -604)],
         into=[LOT], out=ISLES, old=30, tone=[(-852, -659.4), (-843, -659.4), (-833, -659.4), (-830, -636), (-852, -636)])),
    # Nothing of the slim wood that stood round it is there.
    dict(box=(-952, -668, -800, -584), clear=[(-927.5, -633), (-926.6, -612), (-926.6, -597), (-905, -601), (-864, -610), (-861, -617), (-849.5, -616.5), (-844, -628), (-844, -640), (-843, -649.5), (-900, -649.5), (-912, -640)], lawn=0),
    dict(box=(-952, -668, -800, -584), clear=[(-834, -650.5), (-837.4, -637), (-838.6, -629), (-835.6, -623.6), (-826, -620.4), (-812, -618.6), (-801, -617.2), (-801, -645), (-820, -650)], lawn=0),
    # Mown grass under the tall trees at its far end, and trodden earth round the posts at the corner.
    dict(box=(-952, -668, -800, -584), clear=[(-926.5, -616.8), (-902.8, -621.2), (-891, -623.8), (-873, -627.6), (-874.5, -634), (-876, -648), (-899, -648.6), (-908, -641), (-926.8, -631)], lawn=.8),
    dict(box=(-952, -668, -800, -584), clear=[(-850, -617.4), (-862, -618), (-862.2, -610.4), (-859.4, -610.2), (-859.6, -613.6), (-857.4, -615.1), (-850.8, -614.9)], lawn=0),
    # Between the sand and the drive lies a damp strip of tall green grass, with old dark paperbarks and wattles in it. By the water there are only reeds, so you see the lake.
    dict(box=(-952, -668, -800, -584), clear=REEDY, lawn=0),
    dict(box=(-952, -668, -800, -584), grow=[('long', .85, [(-846.5, -646), (-847, -636), (-852, -633.4), (-863, -632.6), (-874, -634), (-874, -647)]), ('shrub', .9, [(-862, -633.8), (-874, -634.4), (-874, -641), (-862, -639.5)]), ('shrub', .45, [(-830, -647), (-832, -637), (-829.6, -630), (-821, -625.4), (-811, -625), (-803, -620.6), (-802, -644), (-814, -643)]),
         ('shrub', .22, REEDY), ('sprout', .3, REEDY), ('long', .62, REEDY)],
         plant=[(-853.4, -635.6, 8.5, 0), (-849.6, -637.4, 7.2, 0), (-857.6, -637.6, 9, 0), (-862.2, -640.2, 8.6, 0), (-866.4, -636, 6.6, 3), (-870.4, -638.4, 8.2, 3), (-864.6, -644, 9, 3), (-856.4, -644.4, 8.2, 0), (-850.2, -643.4, 7.4, 3), (-849.4, -639.8, 4.2, 3), (-851.6, -637.8, 3.8, 3), (-855.6, -638.6, 4.4, 3), (-859.6, -637, 4, 3), (-860.8, -641.4, 5.2, 3), (-868.2, -641.6, 6, 3), (-853.6, -641.8, 5, 3), (-863.8, -637.6, 4.2, 3), (-857.8, -641.4, 4.8, 3), (-846.9, -644.6, 4.6, 3), (-871.6, -644.6, 9, 3), (-877.6, -640.4, 11, 1), (-884, -643.4, 9, 3), (-890.4, -640, 10.4, 0), (-896.4, -643.4, 9.4, 3),
                (-877, -629.4, 15.5, 1), (-883.2, -627.4, 16.5, 1), (-887.6, -632.2, 15, 1), (-896.4, -624.6, 16.5, 1), (-906.2, -621.8, 16, 1), (-912.4, -620.4, 15, 1), (-918.6, -619, 15.5, 1), (-924, -617.6, 14, 1), (-908.2, -629.4, 15, 1), (-915.4, -627, 15.5, 1), (-922, -625.6, 15, 1), (-892.4, -637, 14, 1), (-903.4, -636, 14, 1), (-880.4, -635.4, 13, 1), (-897, -618, 13, 1),
                (-835.6, -628.2, 12.5, 1), (-831.6, -632.4, 10, 3), (-834.8, -636.4, 11, 1), (-829.4, -626.6, 9.4, 3), (-826.4, -633.6, 10.5, 0), (-833.4, -642.4, 9, 3), (-828, -639.4, 11, 1), (-822.4, -625, 10.4, 3), (-818.4, -631.8, 11, 1), (-815, -623.4, 9.4, 3), (-809.4, -628, 10.4, 0), (-805, -622.6, 9.4, 3), (-811.4, -634.6, 9.6, 3), (-804, -632, 11, 1)]),
    # The lane to the pony club is the same old seal all the way.
    dict(box=(-834, -626, -730, -574), seal=dict(cloth=26, old=0, tone=[(-824, -623), (-800, -617), (-766, -607), (-745, -599), (-734, -592), (-734, -583), (-750, -586), (-780, -597), (-822, -608)])),
    # Leaves and bark lie thick along both sides of the road down to it, under the gums, and in the bed at the corner.
    dict(box=(-952, -668, -800, -584), strewn=dict(out=LOT, over=[[(-847.5, -647), (-841, -647), (-843, -630), (-850, -622), (-862.5, -621.5), (-865.5, -628), (-864, -632.4), (-852, -633), (-849.4, -636), (-848.6, -642)], [(-841, -641), (-834.6, -641), (-834.4, -632), (-832, -625.4), (-836, -620), (-841, -626)],
         [(-849.6, -618), (-849.8, -615.2), (-853, -615.6), (-857.6, -615.2), (-859.2, -613.8), (-859.3, -610.3), (-862.5, -610.3), (-862.5, -618)]])),
    # Between the great gum by the water and the old paperbarks east of it the bank is open, but for one small round tree.
    dict(box=(-952, -668, -800, -584), clear=[(-840, -600.6), (-834, -600), (-829.6, -600.4), (-829, -593), (-828, -584.6), (-840, -584.6)], lawn=0),
    dict(box=(-952, -668, -800, -584), grow=[('shrub', .2, [(-840, -599), (-829, -599.4), (-828, -586), (-840, -586)]), ('long', .7, [(-840, -599), (-829, -599.4), (-828, -586), (-840, -586)])], plant=[(-832.6, -595.6, 5.4, 3)]),
    # One round tree fills the bed between the bays by the lake, and past the end of the car park a belt of them stands between the path and the water.
    dict(box=(-1000, -668, -800, -540), plant=[(-895.6, -606.4, 7, 3), (-897.6, -604.6, 4.6, 3), (-916, -588.2, 3.8, 3), (-920.6, -587.4, 4.6, 3), (-925, -586, 6.4, 3), (-929.4, -584, 9, 3), (-933, -580.6, 7.4, 3), (-936.4, -579.8, 10.5, 3), (-941.4, -575.2, 10, 3), (-945.8, -569.6, 10.5, 3), (-950.8, -563.6, 10, 3)]),
    # And the shade of the old ones that home.js draws.
    *[dict(box=(-952, -668, -800, -584), great=dict(at=at, high=high, wide=wide, alone=3.2)) for at, high, wide in [((-860.6, -627), 17, 9.5), ((-856.2, -629.6), 16, 11), ((-871.6, -630.8), 16, 8), ((-893.4, -619.6), 16, 7.5), ((-900, -627.8), 13, 8.5), ((-867.6, -598.9), 12, 6.5)]],
    # Said on 28 December: measure the rest of the lap from above too. What came of it has a file to itself.
    *ABOVE,
]


# ---------------------------------------------------------------- the tiles as one sheet
def grow(d):
    """The other way round from tiles.smaller."""
    a = d.astype(int)
    for s in range(1, sum(a.shape) - 1):  # one slant after the other, for every cell needs those to its left and above
        j = np.arange(max(0, s - a.shape[1] + 1), min(a.shape[0], s + 1)); i = s - j
        l, u, c = np.where(i > 0, a[j, i - 1], 0), np.where(j > 0, a[j - 1, i], 0), np.where((i > 0) & (j > 0), a[j - 1, i - 1], 0)
        a[j, i] = (a[j, i] + np.clip(l + u - c, np.minimum(l, u), np.maximum(l, u))) & 255
    return a.astype('uint8')


class Sheet:
    def __init__(self, regions):
        self.regions, self.bits = [r for r in regions if self.file(r).exists()], {}; i, j = zip(*regions); self.i0, self.j0 = min(i), min(j); self.x0, self.z0 = X0 + self.i0 * R, Z0 + self.j0 * R
        shape = ((max(j) - self.j0 + 1) * R + 1, (max(i) - self.i0 + 1) * R + 1); self.P = {k: np.zeros(shape, 'uint8') for k in Q.PLANES}
        for r in self.regions:
            bits, body = json.loads(self.file(r).read_text()); raw = np.frombuffer(zlib.decompress(base64.b64decode(body)), 'uint8').reshape(len(Q.PLANES), R + 1, R + 1); self.bits[r] = bits
            for k, a in zip(Q.PLANES, raw):
                self.P[k][self.cut(r)] = grow(a)
        self.gx, self.gz = np.meshgrid(self.x0 + .5 + np.arange(shape[1]), self.z0 + .5 + np.arange(shape[0]))
    file = staticmethod(lambda r: DATA / 'world' / f'r_{r[0]}_{r[1]}.json')

    def cut(self, r):
        a, b = (r[1] - self.j0) * R, (r[0] - self.i0) * R; return np.s_[a:a + R + 1, b:b + R + 1]

    def save(self):
        for r in self.regions:
            body = zlib.compress(b''.join(Q.smaller(self.P[k][self.cut(r)]).tobytes() for k in Q.PLANES), 9); text = json.dumps([self.bits[r], base64.b64encode(body).decode()], separators=(',', ':'))
            if text != self.file(r).read_text():
                self.file(r).write_text(text); print('wrote', self.file(r).name)

    def box(self, b):
        x0, z0, x1, z1 = b; return np.s_[int(z0 - self.z0):int(z1 - self.z0), int(x0 - self.x0):int(x1 - self.x0)]


def to_line(line, x, z):
    d = np.full(x.shape, 1e9)
    for (ax, az), (bx, bz) in zip(line[:-1], line[1:]):
        dx, dz = bx - ax, bz - az; t = np.clip(((x - ax) * dx + (z - az) * dz) / max(1e-9, dx * dx + dz * dz), 0, 1); d = np.minimum(d, np.hypot(x - ax - t * dx, z - az - t * dz))
    return d


def within(poly, x, z):
    """Metres into a shape, negative outside it."""
    inside = np.zeros(x.shape, bool)
    for (ax, az), (bx, bz) in zip(poly, poly[1:] + poly[:1]):
        inside ^= ((az > z) != (bz > z)) & (x < (bx - ax) * (z - az) / (bz - az + 1e-12) + ax)
    return to_line(poly + poly[:1], x, z) * np.where(inside, 1, -1)


def walk(line, step=1.):
    """A line with a point every `step` metres, its corners rounded off, and which way is right at each of them."""
    p = np.array(line, float); d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; q = CubicSpline(d, p)(np.arange(0, d[-1], step)); t = np.gradient(q, axis=0); t /= np.hypot(*t.T)[:, None]
    return q, np.c_[-t[:, 1], t[:, 0]]


ease = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
WIDE, KERB, HALF = 3.75, .3, 1.7  # half the carriageway, the kerb, and half the red path


# ---------------------------------------------------------------- mending
def along_road(S, P, b, m, path, trees):
    """Lays the red path against a road and moves the lap on to it. Gives back the lap, and the trees with those on the path taken out and new ones where the old path ran."""
    x, z = S.gx[b], S.gz[b]; mid, right = walk(m['beside']['road']); far, near = cKDTree(mid).query(np.stack([x, z], -1), distance_upper_bound=60); near = np.minimum(near, len(mid) - 1)
    q = -((x - mid[near, 0]) * right[near, 0] + (z - mid[near, 1]) * right[near, 1]); on = np.isfinite(far) & (near > 0) & (near < len(mid) - 1)  # metres to the left of the middle of the road
    q = np.where(on, q, 99); verge = np.interp(np.arange(len(mid)), *zip(*m['beside']['verge'])); axis = WIDE + verge + KERB + HALF; line = mid - right * axis[:, None]
    # The lap: over to the path, along it, and off again.
    old = path.copy(); tree = cKDTree(line)
    for s0, s1, s2, s3 in m['lap']:
        s = np.arange(s0, s3 + 1); w = np.minimum(ease(s0, s1, s), ease(s3, s2, s))[:, None]; t = gaussian_filter1d(tree.query(old[s])[1].astype(float), 4); path[s] = old[s] * (1 - w) + np.stack([np.interp(t, np.arange(len(line)), line[:, a]) for a in (0, 1)], -1) * w
        k = np.hypot(*np.diff(path[s0 - 1:s3 + 2], axis=0).T); print('lap', s0, s3, 'steps', k.min().round(2), k.max().round(2), 'moved by', np.hypot(*(path[s] - old[s]).T).max().round(1))
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(path[s0:s3 + 1], axis=0).T))]; e = np.linspace(0, d[-1], len(s)); path[s] = np.c_[np.interp(e, d, path[s, 0]), np.interp(e, d, path[s, 1])]  # one point a metre, as near as the new length allows
    dist = lambda lines: np.min([cv2_line(l, x, z) for l in lines], 0)
    part = lambda p: p[5150:7300:2]; was, now = dist([part(old)]), dist([part(path)]); d = P['dist'][b] / 20; gone = dist(m['away']); moved = abs(was - now) > .05; keep = np.where((abs(d - was) < .8) & moved | (gone < was + 2) & (gone < 14), 99, d)
    P['dist'][b] = np.clip(np.rint(np.minimum(np.minimum(keep, now), dist([line[::2]])) * 20), 0, 255)
    # Paving, as metres to its edge: everything else as it was, the road from its own middle, and the path as one piece with it.
    pave, cloth = P['pave'][b] / 32 - 4, P['cloth'][b]; strip = (pave < 0) & (cloth == 64) & (q > WIDE - .6) & (q < 26) & (near > 30); rest = (pave < 0) & ~strip & ~((abs(q) < WIDE + 1.2) & (cloth == 0))
    out, lab = cv2.distanceTransformWithLabels(np.where(rest, 0, 1).astype('uint8'), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); edge = np.zeros(lab.max() + 1); edge[lab[rest]] = pave[rest]
    sd = np.where(rest, pave, out + edge[lab]); south = cv2_line(path[5180:5268], x, z) - HALF; sd = np.minimum(sd, np.where(abs(z - 890) < 60, south, 99)); a = q - axis[near]; red = np.where(on, abs(a) - HALF, 99)
    sd = np.minimum(np.minimum(sd, red), np.where(on, abs(q) - WIDE, 99)); one = on & (verge[near] < .3); top = axis[near] + HALF; sd = np.where(one, np.minimum(sd, abs(q - (top - WIDE) / 2) - (top + WIDE) / 2), sd)
    P['pave'][b] = np.where((abs(q) < 34) | (south < 6) & (z > 862), np.clip(np.rint(sd * 32 + 128), 0, 255), P['pave'][b]); drive = on & (q > -30) & (q < WIDE + KERB) & (cloth == 0); P['cloth'][b] = np.where((red < 2.5) & (a > -HALF - KERB / 2) | (south < 2) & (z > 862), 64, np.where(drive | (abs(q) < WIDE + KERB / 2) & on, 4, np.where(strip, 0, cloth)))
    # The path lies as high as the road beside it, and what is left of the old one is woodland floor.
    y = (P['high'][b].astype(int) << 8 | P['low'][b]) * Q.FINE + Q.DEEP; c = np.array([[y[int(pz - z[0, 0] + .5), int(px - x[0, 0] + .5)] for px, pz in np.clip(mid - right * o, [x[0, 0], z[0, 0]], [x[0, -1], z[-1, 0]])] for o in (1.5, 2.5, 3.2)]).mean(0); level = gaussian_filter1d(c, 5)[near] + .02
    t = np.where(on & (verge[near] < 3), ease(axis[near] + HALF + 3.5, axis[near] + HALF + .3, q) * ease(2.4, 3.4, q) * ease(3, 0, verge[near]), 0); P['high'][b], P['low'][b] = Q.split(y + (level - y) * t)
    clear = on & (red < .5); 
    for k in ('lawn', 'shrub', 'sprout', 'long'): P[k][b] = np.where(clear, 0, P[k][b])
    # Trees: none on the path, a row in the median, and more at the edge of the wood.
    tx, tz = trees[:, 0] / 16, trees[:, 1] / 16; cell = lambda v: (np.clip((tz - z[0, 0] + .5).astype(int), 0, z.shape[0] - 1), np.clip((tx - x[0, 0] + .5).astype(int), 0, x.shape[1] - 1)); inside = (tx > x[0, 0]) & (tx < x[0, -1]) & (tz > z[0, 0]) & (tz < z[-1, 0]); i = cell(0)
    out_ = inside & ((red[i] < 1.4) | moved[i] & (P['dist'][b][i] < 42)); print(out_.sum(), 'trees stood in the way'); R = np.random.default_rng(26); have = [tuple(v) for v in np.c_[tx, tz][inside & ~out_]]; new = []; look = trees[inside & (red[i] < 25)]
    ground = lambda px, pz: int(round(((int(P['high'][b][int(pz - z[0, 0] + .5), int(px - x[0, 0] + .5)]) << 8 | int(P['low'][b][int(pz - z[0, 0] + .5), int(px - x[0, 0] + .5)])) * Q.FINE + Q.DEEP) * 100))
    def plant(px, pz, h, kind, room):
        if not (x[0, 0] + 2 < px < x[0, -1] - 2 and z[0, 0] + 2 < pz < z[-1, 0] - 2) or any(abs(px - u) < room and abs(pz - v) < room and math.hypot(px - u, pz - v) < room for u, v in have): return
        have.append((px, pz)); new.append((round(px * 16), round(pz * 16), ground(px, pz), round(h * 100), kind))
    gap, (lo, hi, every) = m['trees']['median'], m['trees']['wood']; s = 6.
    while s < len(mid) - 6:
        c = mid[int(s)] + right[int(s)] * (7.6 + R.uniform(-1.1, 1.1)); j = (int(c[1] - z[0, 0] + .5), int(c[0] - x[0, 0] + .5))
        if 0 <= j[0] < z.shape[0] and 0 <= j[1] < z.shape[1] and sd[j] > 1.6: plant(*c, R.uniform(6, 10.5), 1, 5)
        s += gap * R.uniform(.7, 1.45)
    for s in np.arange(110, len(mid) - 60, 1.5):
        o = axis[int(s)] + HALF + R.uniform(lo - 3.5, hi); c = mid[int(s)] - right[int(s)] * o; j = (int(c[1] - z[0, 0] + .5), int(c[0] - x[0, 0] + .5))
        if 0 <= j[0] < z.shape[0] and 0 <= j[1] < z.shape[1] and P['crown'][b][j] < 60 and P['dist'][b][j] > 60 and sd[j] > 2.4 and P['wet'][b][j] > 140: plant(*c, R.uniform(4.5, 11), int(R.random() < .62), every)
    print(len(new), 'trees planted'); crown(P, b, x, z, new); return path, np.r_[trees[~out_], np.array(new, trees.dtype).reshape(-1, 5)]


def beside(path, s0, s1, x, z):
    """How far to the right of the lap a place lies, between two points on it. 99 for what is nearer to another part."""
    k = cKDTree(path).query(np.stack([x, z], -1))[1]; a, b = path[np.maximum(k - 2, 0)], path[np.minimum(k + 2, len(path) - 1)]; t = b - a; o = ((x - path[k][..., 0]) * -t[..., 1] + (z - path[k][..., 1]) * t[..., 0]) / np.hypot(t[..., 0], t[..., 1])
    return np.where((k > s0) & (k < s1), o, 99), k


def mound(x, z, y, m):
    """The same hill, as high and as long as the map has it, but cut like the real one."""
    axis = np.arange(x[0, 0], x[0, -1] + 1); top = gaussian_filter1d(y.max(0), 4); foot = 1.; n = lambda seed, w: gaussian_filter1d(np.random.default_rng(seed).normal(size=len(axis) + 200), w)[100:-100] * math.sqrt(w * 3.55)
    lip = m['lip'] + 2.4 * ease(-1352, -1330, axis) - 2 * ease(-1430, -1455, axis) + n(3, 5) * 1.1 + n(4, 1.6) * .55; v = z - lip[None, :]; a, c = m['back']
    back = np.clip((z - a) / (c - a), 0, 1); back = back + (ease(0, 1, back) - back) * .55; face = np.interp(v, [-1.2, -.3, 1.0, 2.6, 5.2, 9.5], [1, .97, .62, .34, .13, 0]); lumps = cv2.GaussianBlur(np.random.default_rng(5).normal(size=x.shape).astype('float32'), (0, 0), 3.) * 2.4
    h = foot + np.maximum(top - foot, 0)[None, :] * np.minimum(back, face) + lumps * .22 * np.minimum(back, face); t = ease(z[0, 0], z[0, 0] + 25, z) * ease(-1475, -1466, x) * ease(-1296, -1306, x)
    out = np.where((v > 9.5) & (y < 2), y, h); return y + (np.maximum(out, np.where(z < a + 1, y, 0)) - y) * t


def cv2_line(line, x, z):
    """Metres to a line with many points, fast and true to a centimetre near it."""
    l = np.array(line, float); d, k = cKDTree(l).query(np.stack([x, z], -1)); best = d
    for a, c in ((np.maximum(k - 1, 0), k), (k, np.minimum(k + 1, len(l) - 1))):
        u = l[c] - l[a]; t = np.clip(((x - l[a][..., 0]) * u[..., 0] + (z - l[a][..., 1]) * u[..., 1]) / np.maximum(1e-9, (u ** 2).sum(-1)), 0, 1); best = np.minimum(best, np.hypot(x - l[a][..., 0] - t * u[..., 0], z - l[a][..., 1] - t * u[..., 1]))
    return best


def crown(P, b, x, z, trees):
    for tx, tz, _, h, _ in trees:
        tx, tz, h = tx / 16, tz / 16, h / 100; w = 1 + h * .28; j = np.s_[max(0, int(tz - w - z[0, 0])):int(tz + w - z[0, 0]) + 2, max(0, int(tx - w - x[0, 0])):int(tx + w - x[0, 0]) + 2]; r = np.hypot(x[j] - tx, z[j] - tz) / w
        P['crown'][b][j] = np.maximum(P['crown'][b][j], np.rint(np.clip(h * np.sqrt(np.clip(1 - r * r, 0, 1)) ** .5 * 10, 0, 255)))


REACH, MOST = lambda h, kind: h * .47 if kind == 3 else 1 + h * .28, (11., 15., 11., 8.5)  # how wide a crown is for its height, and how high each kind gets here


def bare(P, b, x, z, trees, which, gone):
    """Takes the crowns of felled trees off the map, but not those of their neighbours."""
    stay = trees[~gone]
    for t in trees[which]:
        tx, tz, w = t[0] / 16, t[1] / 16, 1 + t[3] / 100 * .28; j = np.s_[max(0, int(tz - w - z[0, 0])):int(tz + w - z[0, 0]) + 2, max(0, int(tx - w - x[0, 0])):int(tx + w - x[0, 0]) + 2]
        if not x[j].size: continue
        left = {'crown': np.zeros(x[j].shape)}; near = stay[np.hypot(stay[:, 0] / 16 - tx, stay[:, 1] / 16 - tz) < w + 5.5]; crown(left, np.s_[:, :], x[j], z[j], near); on = np.hypot(x[j] - tx, z[j] - tz) < w; P['crown'][b][j] = np.where(on, np.minimum(P['crown'][b][j], left['crown']), P['crown'][b][j])


def copse(P, b, x, z, wants, tx, tz, gone, trees):
    """A tree at each place, or several where the crown seen from above is wider than one of its kind gets. None of them stands on a path, on paving or in the water."""
    out = []; at = lambda k, px, pz: P[k][b][min(max(int(pz - z[0, 0] + .5), 0), x.shape[0] - 1), min(max(int(px - x[0, 0] + .5), 0), x.shape[1] - 1)]
    free = lambda px, pz, kind: at('dist', px, pz) / 20 > 2.4 and at('pave', px, pz) / 32 - 4 > .7 and at('wet', px, pz) / 10 - 12.75 > (-1.2 if kind == 0 else .2)
    for px, pz, r, kind in wants:
        dice = np.random.default_rng([int(abs(px) * 10), int(abs(pz) * 10)]); spots = [(px, pz)] + [(px + q * math.cos(a * .785), pz + q * math.sin(a * .785)) for q in (.8, 1.6, 2.4) for a in range(8)]; best = next((s for s in spots if free(*s, kind)), None)
        if best is None: print('no room for a tree at', px, pz, 'dist', at('dist', px, pz) / 20, 'pave', at('pave', px, pz) / 32 - 4, 'wet', at('wet', px, pz) / 10 - 12.75); continue
        old = (np.hypot(tx - px, tz - pz) < .45 * r + .6) & ~gone; gone |= old
        if old.any(): bare(P, b, x, z, trees, old, gone)
        size = lambda r: min(MOST[kind], r / .47 if kind == 3 else max(2.6, (r - 1) / .28)); h = size(r); most = REACH(h, kind); one = [(*best, h * dice.uniform(.94, 1.04))]
        if r > most + .9:
            n = round((r / most) ** 2 * 1.7)
            for k in range(n * 3):
                a, q = k * 2.4 + dice.uniform(0, .6), (r - most * .75) * math.sqrt((k + 1) / (n * 3)) * dice.uniform(.85, 1.1); s = (px + q * math.cos(a), pz + q * math.sin(a))
                if len(one) <= n and free(*s, kind) and all(math.dist(s, o[:2]) > 1.9 for o in one): one.append((*s, h * dice.uniform(.62, .95)))
        out += [(round(a * 16), round(c * 16), 0, round(h * 100), kind) for a, c, h in one]
    new = np.array(out, trees.dtype).reshape(-1, 5); crown(P, b, x, z, new); print(len(wants), 'places,', len(new), 'trees'); return new


def town(todo, ground):
    """Moves parked cars, and takes away a building that src/sets/ draws itself and the garden plants of ground that was measured anew. They are in town.json, which keeps the light that falls on each thing: a new car gets that of the nearest."""
    cleared = [p for m in todo for p in [*m.get('seal', {}).get('into', []), *([m['clear']] if 'clear' in m else [])]]
    if not cleared and not any('cars' in m or 'gone' in m for m in todo): return
    f = DATA / 'town.json'; T = json.loads(f.read_text()); cars = unpack(T['cars'], '<i2').reshape(8, -1).T.astype(int)
    for m in todo:
        q = m.get('cars')
        if q:
            x, z = cars[:, 0] / 10, cars[:, 1] / 10; off = np.zeros(len(cars), bool)
            for p in q['out']: off |= within(list(p), x, z) > -1
            light = [cars[np.argmin(np.hypot(x - a[0], z - a[1])), 6:] for a in q['at']]; turned = lambda t: math.atan2(math.sin(t), math.cos(t))
            new = np.array([[round(a * 10), round(c * 10), round(turned(t) * 1000), round(ground(a, c) * 100), kind, paint, *l] for (a, c, t, kind, paint), l in zip(q['at'], light)], int).reshape(-1, 8); print(off.sum(), 'cars gone,', len(new), 'put there'); cars = np.r_[cars[~off], new]
        for p in m.get('gone', []): k = min(T['blocks'], key=lambda b: math.dist((b[0] / 10, b[1] / 10), p)); T['blocks'].remove(k); print('a building less at', k[0] / 10, k[1] / 10)
    g = unpack(T['gardens'], '<i2').reshape(4, -1); on = np.any([within(list(p), g[0] / 10, g[1] / 10) > -.4 for p in cleared], 0) if cleared else np.zeros(g.shape[1], bool); T['gardens'] = Q.pack(g[:, ~on], 'int16'); print(on.sum(), 'garden plants gone')
    T['cars'] = Q.pack(cars.T, 'int16'); f.write_text(json.dumps(T, separators=(',', ':')))


def rooted():
    """Nothing grows out of a road. Trees were found from the air by their crowns, so where a crown hangs over the paving, or new paving was laid beside one, the trunk is moved to the nearest open ground, or left out if there is none within four metres."""
    path = unpack(RUN['path'], '<i2').reshape(2, -1).T / 16; near = cKDTree(path); f = DATA / 'town.json'; T = json.loads(f.read_text()); step = [(a * .5, c * .5) for a in range(-8, 9) for c in range(-8, 9)]; step.sort(key=lambda q: math.hypot(*q))
    plants, trees = unpack(T['gardens'], '<i2').reshape(4, -1).T.copy(), unpack(RUN['trees'], '<i2').reshape(5, -1).T.copy(); at = np.r_[plants[:, :2] / 10, trees[:, :2] / 16]; seen = np.flatnonzero(near.query(at)[0] < 120)
    S = Sheet(sorted({(int((x - X0) // R), int((z - Z0) // R)) for x, z in at[seen]})); shape = S.P['pave'].shape; cell = lambda x, z: (min(shape[0] - 1, max(0, int(z - S.z0))), min(shape[1] - 1, max(0, int(x - S.x0)))); out = []
    def plane(k, x, z):  # between the middles of the squares, as the page reads it
        u, v = x - S.x0 - .5, z - S.z0 - .5; i, j = min(shape[1] - 2, max(0, int(u))), min(shape[0] - 2, max(0, int(v))); a, c = u - i, v - j; q = S.P[k][j:j + 2, i:i + 2].astype(float); return float((q[0, 0] * (1 - a) + q[0, 1] * a) * (1 - c) + (q[1, 0] * (1 - a) + q[1, 1] * a) * c)
    for i in seen:
        x, z = at[i]
        if plane('pave', x, z) >= 124: continue
        spot = next(((x + a, z + c) for a, c in step if plane('pave', x + a, z + c) > 148 and plane('dist', x + a, z + c) > 48 and plane('wet', x + a, z + c) > 130), None); k = i - len(plants)
        if spot is None: out.append(i)
        elif k < 0: plants[i, :2] = np.rint(np.array(spot) * 10); plants[i, 2] = round(ground_at(S, cell(*spot)) * 100)
        else: trees[k, :2] = np.rint(np.array(spot) * 16); trees[k, 2] = round(ground_at(S, cell(*spot)) * 100)
        if spot is not None: out.append(-1)
    left = [i for i in out if i >= 0]; keep = np.ones(len(at), bool); keep[left] = False; print(len(out) - len(left), 'trunks moved out of the road,', len(left), 'left out')
    T['gardens'] = Q.pack(plants[keep[:len(plants)]].T, 'int16'); f.write_text(json.dumps(T, separators=(',', ':'))); RUN['trees'] = Q.pack(trees[keep[len(plants):]].T, 'int16'); (DATA / 'lap.json').write_text(json.dumps(RUN, separators=(',', ':')))


def ground_at(S, c):
    return (int(S.P['high'][c]) << 8 | int(S.P['low'][c])) * Q.FINE + Q.DEEP


def main():
    """Neighbours are mended together, a square of the map at a time."""
    todo = MENDS[RUN.get('mended', 0):]
    if not todo: sys.exit('All of it has been mended already.')
    cells = lambda ms: [int((f(m['box'][a] for m in ms) - o) // R) for f, a, o in ((min, 0, X0), (min, 1, Z0), (max, 2, X0), (max, 3, Z0))]; size = lambda ms: (lambda c: (c[2] - c[0] + 1) * (c[3] - c[1] + 1))(cells(ms)); part = []
    for m in todo + [None]:
        if m is None or part and size(part + [m]) > max(9, size(part)): mend(part); part = []
        part.append(m)
    if '--dry' not in sys.argv: rooted()


def mend(todo):
    cells = [(int((m['box'][a] - X0) // R), int((m['box'][c] - Z0) // R)) for m in todo for a in (0, 2) for c in (1, 3)]; i, j = zip(*cells)
    S = Sheet([(a, c) for c in range(min(j), max(j) + 1) for a in range(min(i), max(i) + 1)]); P, before = S.P, {k: S.P[k].copy() for k in S.P}; path = unpack(RUN['path'], '<i2').reshape(2, -1).T / 16
    trees = unpack(RUN['trees'], '<i2').reshape(5, -1).T.copy(); gone = np.zeros(len(trees), bool)
    for m in todo:
        tx, tz, th = trees[:, 0] / 16, trees[:, 1] / 16, trees[:, 3] / 100
        b = S.box(m['box']); x, z = S.gx[b], S.gz[b]
        if 'trail' in m:
            P['dist'][b] = np.clip(np.rint(to_line(m['trail'], x, z) * 20), 0, 255)
        if 'swing' in m:  # the lap itself lies elsewhere here: off the old line and on to the one measured, with its metres kept
            s0, s1, line, half, cloth = m['swing']; old = path.copy(); s = np.arange(s0, s1 + 1); new = walk(line, .1)[0]; w = np.minimum(ease(s0, s0 + 10, s), ease(s1, s1 - 10, s))[:, None]; path[s] = old[s] * (1 - w) + new[cKDTree(new).query(old[s])[1]] * w
            d = np.r_[0, np.cumsum(np.hypot(*np.diff(path[s], axis=0).T))]; e = np.linspace(0, d[-1], len(s)); path[s] = np.c_[np.interp(e, d, path[s, 0]), np.interp(e, d, path[s, 1])]; print('lap', s0, s1, 'moved by', np.hypot(*(path[s] - old[s]).T).max().round(1), 'a step is', (d[-1] / (len(s) - 1)).round(3))
            was, now = (cv2_line(l[s0 - 60:s1 + 61], x, z) for l in (old, path)); on = (abs(was - now) > .05) & (np.minimum(was, now) < 14); P['dist'][b] = np.where(on, np.clip(np.rint(now * 20), 0, 255), P['dist'][b])
            pave = np.where(on & (was < half + 1.2), 9, P['pave'][b] / 32 - 4); laid = on & (now - half < np.minimum(pave, 3.9)); P['cloth'][b] = np.where(laid, cloth, P['cloth'][b]); P['pave'][b] = np.where(on, np.clip(np.rint(np.minimum(pave, now - half) * 32 + 128), 0, 255), P['pave'][b])
            for k in ('lawn', 'shrub', 'sprout', 'long'): P[k][b] = np.where(on & (now < half + .3), 0, P[k][b])
            here = np.flatnonzero((cv2_line(path[s], tx, tz) < half + .8) & ~gone); gone[here] = True; print(len(here), 'trees off the new line')
        if 'grass' in m:
            into = within(m['grass'], x, z); was = P['pave'][b] / 32 - 4; now = np.maximum(was, np.minimum(into, 3.9)); P['pave'][b] = np.clip(np.rint(now * 32 + 128), 0, 255); P['lawn'][b] = np.where(into > -.5, 255, P['lawn'][b])
            P['cloth'][b] = np.where(now >= 3.9, 0, P['cloth'][b])
        if 'seal' in m:  # what was paved there goes, and one outline is laid instead of it, with what is left of the road beyond it in the same colour
            q = m['seal']; was = np.where(within(q['wipe'], x, z) > 0 if 'wipe' in q else False, 9, P['pave'][b] / 32 - 4); d = np.min([np.full(x.shape, 9.)] + [-within(p, x, z) for p in q.get('into', [])], 0)
            for p in q.get('out', []): d = np.maximum(d, within(p, x, z))
            if 'verge' in q: d = np.maximum(d, q['verge'] - P['dist'][b] / 20)  # so far from the middle of the path it ends
            P['cloth'][b] = np.where((d < was) & (d < 3.9) | ('tone' in q and (P['cloth'][b] == q['old']) & (P['pave'][b] < 160) & (within(q['tone'], x, z) > 0)), q['cloth'], np.where(was > 3.9, 0, P['cloth'][b])); P['pave'][b] = np.clip(np.rint(np.minimum(was, d) * 32 + 128), 0, 255)
            for k in ('lawn', 'shrub', 'sprout', 'long'): P[k][b] = np.where(d < .4, 0, P[k][b])
        for line, half, cloth in m.get('strip', []):  # a path that leads away, or a slab: a line, half its width, and what it is laid with
            was, d = P['pave'][b] / 32 - 4, to_line(line, x, z) - half; on = (d < was) & (d < 3.9) | (d < 0) & (P['dist'][b] > 26); P['cloth'][b] = np.where(on, cloth, P['cloth'][b]); P['pave'][b] = np.where(on, np.clip(np.rint(np.minimum(was, d) * 32 + 128), 0, 255), P['pave'][b])
            for k in ('lawn', 'shrub', 'sprout', 'long'): P[k][b] = np.where(d < .3, 0, P[k][b])
        if 'level' in m:  # paving has no bumps
            into = within(m['level'], x, z); y = (P['high'][b].astype(int) << 8 | P['low'][b]) * Q.FINE + Q.DEEP; t = ease(-2.5, .5, into) * ease(1.4, 3, P['dist'][b] / 20); P['high'][b], P['low'][b] = Q.split(y + (cv2.GaussianBlur(y, (0, 0), 5.) - y) * t); P['pool'][b] = np.where(into > -.5, 0, P['pool'][b])
        if 'flat' in m:  # the floor of a house: an outline, its height, and how far out the ground slopes to it
            q, floor, run = m['flat']; t = ease(-run, 0, within(q, x, z)); y = (P['high'][b].astype(int) << 8 | P['low'][b]) * Q.FINE + Q.DEEP; P['high'][b], P['low'][b] = Q.split(y + (floor - y) * t)
        if 'dig' in m:  # open water: the shore goes down to it as it does everywhere, and nothing grows or stands in it
            q = m['dig']; own = P['dist'][b] / 20; into = np.max([within(p, x, z) for p in q.get('into', [])] + ([q['half'] - to_line(q['line'], x, z)] if 'line' in q else []), 0); into = np.minimum(into, np.where(own < 12, own - 3.2, 99))
            wet = np.minimum(P['wet'][b] / 10 - 12.75, -into); y = (P['high'][b].astype(int) << 8 | P['low'][b]) * Q.FINE + Q.DEEP; bank = -.75 + 1.25 * ease(-3.5, 3.2, wet) + .35 * ease(3, 40, wet)
            P['high'][b], P['low'][b] = Q.split(np.where(into > -3.2, np.minimum(y, np.maximum(bank, -.75) + ease(1.5, 4, -into) * 3), y)); P['wet'][b] = np.clip(np.rint(np.where(into > -6, wet, P['wet'][b] / 10 - 12.75) * 10 + 127.5), 0, 255); P['bed'][b] = np.where(into > 0, np.minimum(P['bed'][b], 124), P['bed'][b])
            for k in ('lawn', 'shrub', 'sprout', 'long', 'pool'): P[k][b] = np.where(into > -.4, 0, P[k][b])
            cell = (np.clip((tz - z[0, 0] + .5).astype(int), 0, z.shape[0] - 1), np.clip((tx - x[0, 0] + .5).astype(int), 0, x.shape[1] - 1)); here = (tx > x[0, 0]) & (tx < x[0, -1]) & (tz > z[0, 0]) & (tz < z[-1, 0]) & (into[cell] > -.3) & ~gone; print('dug, and', here.sum(), 'trees out of the water'); gone |= here; bare(P, b, x, z, trees, here, gone)
        if 'strewn' in m:  # not paved, but deep in bark and leaves: STREWN in src/place.js
            q = m['strewn']; on = (np.max([within(p, x, z) for p in q['over']], 0) > 0) & (within(q['out'], x, z) <= 0); P['cloth'][b] = np.where(on, 254, P['cloth'][b]); P['lawn'][b] = np.where(on, 0, P['lawn'][b])
        for k, v, p in m.get('grow', []):
            t = ease(-.6, 1.6, within(p, x, z)); P[k][b] = np.rint(P[k][b] * (1 - t) + 255 * v * t)
        if 'plant' in m and 'clear' not in m: m['plant_'] = [(round(a * 16), round(c * 16), 0, round(h * 100), k) for a, c, h, k in m['plant']]
        for kind, at, new in m.get('things', []):
            k = next(k for k, t in enumerate(RUN['things']) if t['kind'] == kind and math.dist(t.get('at') or t['path'][0], at) < 2); RUN['things'][k:k + 1] = [{**RUN['things'][k], **new}] if new else []
        if 'beside' in m:
            path, trees = along_road(S, P, b, m, path, trees[~gone]); gone = np.zeros(len(trees), bool); continue
        if 'away' in m:
            d = P['dist'][b] / 20; own, other = to_line([tuple(p) for p in path[max(0, m['open'][0] - 60):m['open'][1] + 60:2]], x, z), to_line(m['away'][0], x, z); P['dist'][b] = np.where((other < own + 1.5) & (other < 14), np.clip(np.rint(own * 20), 0, 255), P['dist'][b])
        if 'open' in m:
            s0, s1, o0, o1 = m['open']; o, _ = beside(path, s0, s1, x, z); t = np.where(o < 90, ease(o0 - .6, o0 + .8, o) * ease(o1, o1 - 6, o), 0); q, k = beside(path, s0, s1, tx, tz); here = (q > .9) & (q < o1 - 3) & (tz > z[0, 0]) & (tz < z[-1, 0]); gone |= here; print(here.sum(), 'trees off the right side')
            for p in ('crown', 'shrub', 'sprout', 'long'): P[p][b] = np.rint(P[p][b] * (1 - t))
            P['lawn'][b] = np.rint(P['lawn'][b] * (1 - t) + 255 * m['lawn'] * t); dice = np.random.default_rng(7); new = []; s0, s1, lo, hi, gap = m['row']; s = s0
            while s < s1:
                a = path[s + 2] - path[s - 2]; a /= np.hypot(*a); c = path[s] + np.array([-a[1], a[0]]) * dice.uniform(lo, hi); new.append((round(c[0] * 16), round(c[1] * 16), 0, round(dice.uniform(6, 10) * 100), int(dice.random() < .6))); s += round(gap * dice.uniform(.7, 1.5))
            m['plant_'] = new
        if 'mound' in m:
            y = (P['high'][b].astype(int) << 8 | P['low'][b]) * Q.FINE + Q.DEEP; P['high'][b], P['low'][b] = Q.split(mound(x, z, y, m['mound'])); own = to_line([tuple(p) for p in path[1740:1990:2]], x, z); mine = walk(m['side'])[0]; side = cv2_line(mine, x, z) + .45
            P['dist'][b] = np.clip(np.rint(np.minimum(own, side) * 20), 0, 255); RUN['sides'][0]['path'] = [[round(float(v), 2) for v in p] for p in mine]; here = (tx > x[0, 0]) & (tx < x[0, -1]) & (tz > z[0, 0]) & (tz < z[-1, 0])
            near = np.array([cv2_line(mine, tx[k:k + 1, None], tz[k:k + 1, None])[0, 0] if here[k] else 99 for k in range(len(tx))]); lip = here & (tx > -1440) & (tx < -1316) & (tz > 384) & (tz < 413) & (th > 3); gone |= near < 1.6; gone |= lip & (np.random.default_rng(1).random(len(tx)) < .6)
        if 'foot' in m:
            y = (P['high'][b].astype(int) << 8 | P['low'][b]) * Q.FINE + Q.DEEP; lo, hi = (int(v - z[0, 0]) for v in m['foot']); k = lo + np.argmin(y[lo:hi], 0); on = z - z[k, 0]; most = np.take_along_axis(y, k[None], 0) + .05 * on
            flat = np.where(on > 0, np.minimum(y, most), y); soft = cv2.GaussianBlur(flat, (0, 0), 1.); edge = ease(x[0, 0], x[0, 0] + 5, x) * ease(x[0, -1], x[0, -1] - 5, x) * ((on > -2) & (on < 9)); P['high'][b], P['low'][b] = Q.split(y + (soft - y) * edge)
        if 'red' in m:
            on = (P['dist'][b] < 34) & (P['cloth'][b] < 64); P['cloth'][b] = np.where(on, 64, P['cloth'][b]); P['pave'][b] = np.where(on, np.minimum(P['pave'][b], np.rint((P['dist'][b] / 20 - 1.45) * 32 + 128)), P['pave'][b]).clip(0, 255)
        if 'even' in m:
            own = to_line([tuple(p) for p in path[3900:4300]], x, z); P['pave'][b] = np.where(own < 4, np.rint((own - m['even']) * 32 + 128), P['pave'][b]).clip(0, 255); P['cloth'][b] = np.where(own < 2.2, 64, P['cloth'][b])
        if 'spread' in m:  # a street of one colour, whose edges the picture from the air had left in another. The seam to the path beside it is drawn by how far the middle of the path is, so that has to be true here
            near = path[(path[:, 0] > x[0, 0] - 20) & (path[:, 0] < x[0, -1] + 20) & (path[:, 1] > z[0, 0] - 20) & (path[:, 1] < z[-1, 0] + 20)]; own = to_line([tuple(p) for p in near], x, z)
            P['dist'][b] = np.where(own < 6, np.rint(own * 20), P['dist'][b]); street = cv2.dilate((P['cloth'][b] == m['spread']).astype('uint8'), np.ones((5, 5), 'uint8')) > 0; side = beside(path, *m['along'], x, z)[0]; right = (side > 0) & (side < 99)
            P['cloth'][b] = np.where(own < 1.72, RED, np.where(street & ((own < 6) & right | (P['cloth'][b] < 64)), m['spread'], P['cloth'][b]))
        if 'nature' in m:  # how it is along a part of the lap: see NATURE in tools/survey.py
            for n in RUN['nature']: n.update(m['nature'][2] if m['nature'][0] <= n['s'] <= m['nature'][1] else {})
        if 'puddles' in m:
            for n in RUN['nature']: n['puddles'] = 0. if m['puddles'][0] <= n['s'] <= m['puddles'][1] else n['puddles']
            next(q for q in RUN['signs'] if q['s'] == m['sign'][0])['side'] = m['sign'][1]
        if 'dry' in m:  # the hollow is filled to just above the lake, and rushes give way to litter
            into = within(m['dry'], x, z); t = np.clip(into / 3, 0, 1); y = (P['high'][b].astype(int) << 8 | P['low'][b]) * Q.FINE + Q.DEEP; P['high'][b], P['low'][b] = Q.split(y + (np.maximum(y, .55) - y) * t)
            P['wet'][b] = np.where(into > 0, np.maximum(P['wet'][b], np.rint(127.5 + 10 * np.clip(into, 0, 5) + 4)), P['wet'][b]); P['pool'][b] = np.rint(P['pool'][b] * (1 - t))
        for line, half in m.get('reeds', []):  # they stand with their feet in it
            d = np.minimum(half - to_line(line, x, z), P['dist'][b] / 20 - 2.6); on = d > np.maximum(P['bed'][b] / 8 - 16, -2); P['bed'][b] = np.where(on, np.clip(np.rint(d * 8 + 128), 0, 255), P['bed'][b]); y = (P['high'][b].astype(int) << 8 | P['low'][b]) * Q.FINE + Q.DEEP
            P['wet'][b] = np.where(d > 0, np.minimum(P['wet'][b], 130), P['wet'][b]); P['high'][b], P['low'][b] = Q.split(np.where(d > 0, y + (.04 - y) * ease(0, 1.5, d), y)); P['lawn'][b] = np.where(d > -.5, 0, P['lawn'][b])
        if 'deck' in m:
            d = m['deck']; (ax, az), (bx, bz) = d['points']; l = math.hypot(bx - ax, bz - az); a = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l; o = abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / l; past = np.maximum(-a, a - l)
            y = (P['high'][b].astype(int) << 8 | P['low'][b]) * Q.FINE + Q.DEEP; off = np.where(P['pave'][b] / 32 - 4 < 3.8, np.minimum(o, np.maximum(P['pave'][b] / 32 - 4 + 1.3, 0)), o)
            up = ease(9, 1, past) * ease(3.4, 1.7, off) * (past > -.8); P['high'][b], P['low'][b] = Q.split(np.maximum(y, y + (d['y'] - .03 - y) * up)); under = -past > 1.2
            P['pave'][b] = np.where(under & (o < 6), 255, P['pave'][b]); P['cloth'][b] = np.where(under & (o < 6), 0, P['cloth'][b]); RUN['decks'].append(d)
        if 'clear' in m:
            into = within(m['clear'], x, z); t = np.clip(into / 1.5 + .5, 0, 1); here = np.flatnonzero(within(m['clear'], tx, tz) > 0); stay = []
            for k in sorted(here, key=lambda k: -th[k]):  # the tallest stay, with room round them
                if len(stay) < m.get('keep', 0) and to_line(list(PATH[150:500]), tx[k:k + 1], tz[k:k + 1])[0] > 5 and all(math.hypot(tx[k] - tx[q], tz[k] - tz[q]) > m['apart'] for q in stay):
                    stay.append(k)
            gone[[k for k in here if k not in stay]] = True; print(len(here), 'trees there,', len(stay), 'stay', [(float(tx[k]), float(tz[k]), float(th[k]), int(trees[k, 4])) for k in stay])
            leaves = np.zeros(x.shape)
            m['plant_'] = [(round(a * 16), round(c * 16), 0, round(h * 100), k) for a, c, h, k in m.get('plant', [])]
            for k in stay:
                r = np.hypot(x - tx[k], z - tz[k]) / (1 + th[k] * .28); leaves = np.maximum(leaves, th[k] * np.sqrt(np.clip(1 - r * r, 0, 1)) ** .5)
            shore = (P['wet'][b] < 150) | (P['bed'][b] > 112) if m['lawn'] == 'park' else False  # what grows along the water stays
            for k in ('shrub', 'sprout', 'long') if m['lawn'] is not None else ():
                P[k][b] = np.where(shore, P[k][b], np.rint(P[k][b] * (1 - t)))
            P['crown'][b] = np.rint(P['crown'][b] * (1 - t) + np.clip(leaves * 10, 0, 255) * t)
            if m['lawn'] is not None: P['lawn'][b] = np.where(shore | (m['lawn'] == 'park') & (P['pave'][b] < 134), P['lawn'][b], np.rint(P['lawn'][b] * (1 - t) + 255 * (1 if m['lawn'] == 'park' else m['lawn']) * t))
        if 'sand' in m:
            P['lawn'][b] = np.rint(np.minimum(P['lawn'][b], 255 * ease(*m['sand'], P['dist'][b] / 20)))
        if 'great' in m:
            g = m['great']; r = np.hypot(x - g['at'][0], z - g['at'][1]); here = np.flatnonzero(np.hypot(tx - g['at'][0], tz - g['at'][1]) < g['alone']); gone[here] = True; print(len(here), 'trees made room')
            P['crown'][b] = np.rint(np.maximum(P['crown'][b] * ease(g['alone'] - 2, g['alone'] + 2, r), g['high'] * 10 * np.sqrt(np.clip(1 - (r / g['wide']) ** 2, 0, 1)) ** .5))
        if 'copse' in m:
            new = copse(P, b, x, z, m['copse'], tx, tz, gone, trees); trees = np.r_[trees, new]; gone = np.r_[gone, np.zeros(len(new), bool)]
        RUN['things'] += m.get('more', [])
        if m.get('plant_'):
            crown(P, b, x, z, m['plant_']); trees = np.r_[trees, np.array(m['plant_'], trees.dtype)]; gone = np.r_[gone, np.zeros(len(m['plant_']), bool)]
    # Every tree stands on the ground as it is now, and so does the coarse map that shows the lake from afar.
    level = lambda p: (p['high'].astype(int) << 8 | p['low']) * Q.FINE + Q.DEEP; was, ground = level(before).astype('float32'), level(P).astype('float32'); i = (np.clip((trees[:, 1] / 16 - S.z0).astype(int), 0, ground.shape[0] - 1), np.clip((trees[:, 0] / 16 - S.x0).astype(int), 0, ground.shape[1] - 1))
    here = (trees[:, 0] / 16 > S.x0) & (trees[:, 0] / 16 < S.x0 + ground.shape[1] - 1) & (trees[:, 1] / 16 > S.z0) & (trees[:, 1] / 16 < S.z0 + ground.shape[0] - 1) & ((trees[:, 2] == 0) | (abs(was - ground)[i] > .05)); trees[here, 2] = np.rint(ground[i][here] * 100)
    w, h = RUN['coarseSize']; coarse = unpack(RUN['coarse'], '<i2').reshape(h, w).copy(); kinds = unpack(RUN['kinds'], 'uint8').reshape(h, w).copy(); n = 8; diff = ground - was; dry = (before['wet'] < 128) & (P['wet'] >= 128)
    for r, c in {(r // n, c // n) for r, c in np.argwhere(abs(diff) > .1)}:
        a = np.s_[r * n:r * n + n, c * n:c * n + n]; u = r + int(S.z0 - Z0) // n, c + int(S.x0 - X0) // n; coarse[u] = round(float(coarse[u] + diff[a].mean() * 100)); kinds[u] = 0 if dry[a].mean() > .3 else kinds[u]
    RUN['coarse'], RUN['kinds'] = Q.pack(coarse, 'int16'), Q.pack(kinds, 'uint8')
    # The light that the trees took. Only the change is laid on, so that walls and hills keep what was worked out for them.
    if (before['crown'] != P['crown']).any() and '--dark' not in sys.argv:
        none = np.full(ground.shape, -99, 'float32'); az, alt = (math.radians(v) for v in SHADOWS)
        old, new = ([g, np.where(p['crown'] > 12, p['crown'] / 10, 0).astype('float32'), none] for g, p in ((was, before), (ground, P))); see = lambda y, v, steps, dt: [march(s[0], s, y, v, steps, dt) for s in (old, new)]
        V = [math.sin(az) * math.cos(alt), math.sin(alt), -math.cos(az) * math.cos(alt)]; lit = lambda k, d: P.__setitem__(k, np.clip(np.rint(before[k] + cv2.GaussianBlur(d.astype('float32'), (0, 0), .9) * 255), 0, 255).astype('uint8'))
        for n, y in enumerate((.8, 4., 8.)):
            a, c = see(y, V, 90, 2.); lit(f'sun{n}', c - a)
        d, w = 0, 0
        for e, m in ((18, 6), (40, 6), (68, 4)):
            for q in np.arange(m) * 360 / m + e:
                e_, q_ = math.radians(e), math.radians(q); v = [math.cos(q_) * math.cos(e_), math.sin(e_), math.sin(q_) * math.cos(e_)]; k = v[1] * math.cos(e_) * (1 if e < 60 else 1.2); a, c = see(.4, v, int(17 / v[1] / 1.4) + 1, 1.4); d, w = d + (c - a) * k, w + k
        lit('sky', d / w)
    print({k: int((before[k] != P[k]).sum()) for k in P if (before[k] != P[k]).any()}, gone.sum(), 'trees gone of', len(trees))
    if '--dry' in sys.argv:
        return
    town(todo, lambda a, c: ground[int(c - S.z0), int(a - S.x0)]); S.save(); RUN['mended'] = RUN.get('mended', 0) + len(todo); RUN['trees'] = Q.pack(trees[~gone].T, 'int16'); RUN['path'] = Q.pack(np.rint(path.T * 16), 'int16')
    for t in RUN['things']:
        if t['kind'] == 'footbridge': t['path'] = next(d for d in RUN['decks'] if d.get('kind') == 'red')['points']
    (DATA / 'lap.json').write_text(json.dumps(RUN, separators=(',', ':')))


if __name__ == '__main__':
    main()
