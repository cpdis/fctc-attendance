"""What the satellite view shows round the lap that the bake had wrong, measured there on 28 December 2026 and laid into the tiles by mend.py.

The whole lap was held against the view from above, forty-six squares of it at five pixels to the metre. The path itself lies right everywhere. What did not was
set back from it, where the survey on Street View could only guess how far off a thing stood: car parks, trees in the open, ponds, and paths that lead away.
Nothing of the picture is kept, only these places, in metres from the timber bridge. `python3 tools/mend.py` says how each kind of mend is laid.
"""
import math

ASPHALT, WORN, GREYED, PALE, RED, PLUM, FADED, CONCRETE, SAND = 0, 20, 25, 26, 64, 72, 80, 128, 192  # what the shader in src/ground.js makes of `cloth`
PAPERBARK, GUM, BUSHY, ROUND = 0, 1, 2, 3


def box(*shapes, room=14):
    x, z = zip(*(p[:2] for s in shapes for p in s)); return (min(x) - room, min(z) - room, max(x) + room, max(z) + room)


def rows(a, b, every, chance, *, side=0., lean=math.pi / 2, seed=0):
    """Cars side by side from a to b, a bay every so many metres. Which bays are taken is thrown once and stays."""
    out, l = [], math.dist(a, b); u = ((b[0] - a[0]) / l, (b[1] - a[1]) / l); way = math.atan2(u[1], u[0]); dice = seed * 7919 + 17
    def throw():
        nonlocal dice; dice = (dice * 1103515245 + 12345) % 2 ** 31; return dice / 2 ** 31
    for k in range(int(l / every)):
        d, taken, kind, paint, back, off = (k + .5) * every, throw(), throw(), throw(), throw(), throw()
        if taken < chance: out.append((a[0] + u[0] * d - u[1] * side, a[1] + u[1] * d + u[0] * side, way + lean + (math.pi if back < .25 else 0) + (off - .5) * .05, 0 if kind < .45 else 1 if kind < .7 else 2 if kind < .88 else 3, int(paint * 8)))
    return out


# ---------------------------------------------------------------- car parks
# 3.2 km on the watch. Plum-red asphalt with a row of short posts between it and the lawn, and a way in from Lakeside Road.
LAKESIDE = [(-1048.3, 1543.8), (-1040.2, 1543.5), (-1034.9, 1545), (-1027.4, 1548), (-1019.3, 1551.7), (-1020.9, 1556.4), (-1024.2, 1562.8), (-1027.4, 1567), (-1035.9, 1564), (-1043.4, 1558.5), (-1053.1, 1558.5), (-1053.6, 1555.3), (-1061.7, 1554.4), (-1072.4, 1553.2),
            (-1086, 1557.8), (-1093.5, 1565.6), (-1099, 1563.6), (-1092.4, 1554.6), (-1085, 1551.4), (-1072.4, 1548.8), (-1052, 1550)]
# 4.2 km. Grey and worn, right against the path. The van and the dark car stood there both on the satellite view and on Street View.
MOONDINE = [(-208.8, 1558.7), (-204, 1556.5), (-193.8, 1554.9), (-181.5, 1550.6), (-177.7, 1549), (-169.2, 1541.5), (-162.7, 1538.3), (-148.8, 1531.3), (-143.4, 1536.7), (-145.6, 1539.4), (-146.7, 1544.4), (-154.2, 1546.9), (-160.6, 1550.6), (-164.9, 1557.1), (-166.5, 1559.2), (-164.9, 1564.6), (-161.1, 1569.4), (-157.4, 1571.5),
            (-167.4, 1577), (-169.7, 1569.9), (-172.9, 1562.2), (-188.5, 1567.8), (-203.5, 1573.1), (-207.7, 1573.7), (-209.4, 1565.6)]
MOONDINE_ISLE = [(-178.8, 1548.6), (-174.6, 1542.8), (-172.9, 1543.4), (-173.4, 1548.4), (-176, 1549.8)]
# 4.5 km. Pale asphalt across Moondine Drive.
FLATS = [(132, 1387), (136, 1381.5), (141, 1384), (158.7, 1361.6), (164.1, 1357.3), (178.5, 1370.1), (172, 1378), (160, 1392), (150, 1403), (144, 1398), (139, 1391)]
# 7.6 km. The pony club's: bays along the path's side with white lines, reached under the trees from the lane.
PONIES = [(-728.4, -504.3), (-728.4, -560.6), (-727.4, -562.6), (-725.2, -564.8), (-724.4, -569), (-724.2, -573), (-725.6, -577), (-728.6, -581), (-736.1, -586.8), (-742.5, -590.3), (-741, -593), (-735, -590.8), (-727.4, -586.8), (-721.6, -582.6), (-718.6, -577.6), (-717.4, -571), (-717.1, -558), (-717.1, -504.3)]
# Hasler Road, seen across John Sanders Drive: a red-brick aisle with slanting bays on both sides, broken by small beds with a tree in each.
HASLER_N, HASLER_S = [(-288.8, -421.3), (-258.8, -395.6), (-185.9, -352.7), (-137.5, -321), (-111.8, -301.7), (-94.6, -288.9), (-38.9, -246), (19, -195.6)], [(-307, -405.2), (-286.6, -392.4), (-241.6, -363.4), (-185.9, -324.8), (-138.7, -292.7), (-105.3, -276), (-73.2, -254.6), (-26, -216), (6.1, -191.3)]


def along(line, d):
    for a, b in zip(line, line[1:]):
        l = math.dist(a, b)
        if d <= l or b is line[-1]: return a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l, ((b[0] - a[0]) / l, (b[1] - a[1]) / l)
        d -= l


def hasler():
    """Its aisle, the beds that break the rows, their trees, and the few cars that stand there so early."""
    long = sum(math.dist(a, b) for a, b in zip(HASLER_N, HASLER_N[1:])); mid, beds, trees, cars = [], [], [], []
    for k in range(int(long // 4)):
        x, z, _ = along(HASLER_N, k * 4 + 2); s = min((along(HASLER_S, d / 2) for d in range(0, 860)), key=lambda q: math.dist(q[:2], (x, z))); mid.append(((x + s[0]) / 2, (z + s[1]) / 2))
    for line, way in ((HASLER_N, 1), (HASLER_S, -1)):
        d = 14.
        while d < long - 8:
            x, z, (u, v) = along(line, d); nx, nz = -v * way, u * way; at = lambda a, b: (x + u * a + nx * b, z + v * a + nz * b)  # b counts from the edge toward the aisle
            beds.append([at(-1.4, -.6), at(1.4, -.6), at(1.4, 5), at(-1.4, 5)]); trees.append((*at(0, 2.4), 2.6 + (d * 7 % 1.3), GUM if d % 3 < 2 else ROUND)); a, b = at(2.6, 2.7), (lambda q: (q[0] - q[2][1] * way * 2.7, q[1] + q[2][0] * way * 2.7))(along(line, min(long, d + 22.6)))
            cars += rows(a, b, 2.75, .34, seed=int(d) + (0 if way > 0 else 500), lean=1.29 * way); d += 25.4
    return mid, beds, trees, cars


AISLE, BEDS, STREET_TREES, HASLER_CARS = hasler(); HASLER = HASLER_N + HASLER_S[::-1]
spot = lambda px, py, turn, kind, paint: (155 + (px - 605.5) / 9.33, 1350.2 + (py - 454) / 9.33, turn, kind, paint)
FLATS_CARS = [spot(*c) for c in [(690, 550, .73, 1, 3), (670, 595, .73, 0, 0), (612, 650, .73, 2, 7), (548, 745, .73, 0, 2), (523, 772, .73, 1, 5), (795, 632, .73, 0, 4), (755, 662, .73 + math.pi, 2, 1), (715, 712, .73, 0, 6), (672, 762, .73, 3, 0), (652, 787, .73, 1, 2), (625, 822, .73, 0, 3), (763, 290, -.91, 0, 1), (722, 345, -.91, 2, 4), (614, 483, -.91, 1, 0), (584, 522, -.91, 0, 2)]]

# ---------------------------------------------------------------- water
# The drain on the right of the path up to the first bridge is ten metres of open water, twice what the map gives it.
DRAIN = [(-1135, -390), (-1128.7, -375), (-1125.5, -356), (-1126, -324), (-1127, -302), (-1126.5, -274), (-1125.6, -265.5), (-1121.3, -246), (-1112.8, -225), (-1095.6, -207.6), (-1074.2, -192.6), (-1050.6, -179.7), (-1027, -171), (-1004, -156), (-985.3, -144), (-968.2, -131.4), (-955.3, -119.6), (-950, -106.7), (-948.8, -91.7), (-952, -72.4),
         (-963.9, -48.8), (-981, -29), (-1013, -7), (-1034.5, 7.9), (-1045.2, 27.2), (-1049.5, 35.7)]
# An island in the first pond, reeds round it, with a bronze on a white wall: src/sets/along.js makes that.
ISLAND = [(-1106.9, -5.2), (-1102.6, -9.2), (-1097.2, -6.3), (-1090.3, -5.2), (-1086, -1.2), (-1083.6, 3.1), (-1084.1, 8.5), (-1083.8, 13.8), (-1089.7, 18.6), (-1097.2, 17), (-1107.4, 12.8), (-1111.7, 8.5), (-1113, 4.2), (-1111.2, -.6)]
# Between the first pond and the mound lies one open water where the map has three pools.
POND = [(-1302, 424), (-1293, 428), (-1278, 415.5), (-1262, 417.5), (-1250, 423), (-1229, 442), (-1212, 460), (-1220, 468), (-1241, 475), (-1270, 477), (-1290, 481), (-1318, 483), (-1345, 481), (-1352, 466), (-1340, 455), (-1316, 448)]

# ---------------------------------------------------------------- trees in the open: x, z, and how far the crown reaches
PARK_RIGHT = [(-1443, 756, 9), (-1434, 768, 9), (-1418, 784, 15), (-1406, 805, 10), (-1397.5, 830, 9), (-1395, 855, 10), (-1386.7, 857, 9), (-1386.7, 874, 8), (-1378, 866, 8), (-1390, 892.5, 4), (-1386.7, 907.5, 9), (-1399.6, 925, 10), (-1386.7, 921, 8), (-1402.8, 948, 8), (-1394, 945, 7), (-1393, 964, 15), (-1383.7, 992.5, 8), (-1368.7, 1021, 8), (-1350.5, 1073, 13),
              (-1339.7, 1112.6, 8), (-1332, 1130, 10), (-1334, 1152, 11), (-1340.5, 1167, 12), (-1321, 1160, 6), (-1319, 1183, 5), (-1314.7, 1191, 5), (-1318, 1209.7, 5), (-1338, 1226, 8), (-1328.7, 1235, 9), (-1318, 1282, 8), (-1311.5, 1307.7, 8), (-1316, 1340, 9), (-1303.5, 1342, 12), (-1305.6, 1357, 13), (-1307.8, 1368, 8), (-1281, 1360.6, 5), (-1281, 1384, 10),
              (-1268.8, 1373.5, 6), (-1260.6, 1387, 8), (-1258.5, 1403, 9), (-1256, 1428, 10), (-1244.5, 1434.6, 15), (-1237, 1434.6, 11), (-1247.7, 1445, 10), (-1219, 1418, 3), (-1203.8, 1447, 5), (-1213.5, 1456.4, 7), (-1204.9, 1478.5, 7), (-1162, 1483, 9), (-1152.4, 1490.5, 9), (-1147, 1494.8, 8), (-1154.5, 1503.4, 9), (-1157.7, 1512, 8), (-1132, 1508.7, 9), (-1123.4, 1513, 10),
              (-1130, 1520.5, 9), (-1120, 1525, 9), (-1110.6, 1525, 8)]
PARK_LEFT = [(-1373.9, 810, 5), (-1364.5, 826, 8), (-1369, 781, 6), (-1368, 794, 6), (-1365.3, 883, 9), (-1365, 895.7, 9), (-1360, 928, 4), (-1356.7, 955.7, 6), (-1342.8, 960, 5), (-1363.3, 971, 4), (-1330, 1027, 5), (-1322.6, 1038.6, 5), (-1331, 1052, 3), (-1312, 1067.6, 5), (-1303.3, 1089, 6), (-1300, 1119, 5), (-1314, 1132, 9), (-1305, 1199.4, 9), (-1306, 1214.4, 8),
             (-1292, 1169, 4), (-1289, 1203.7, 6), (-1289, 1217.6, 7), (-1304, 1261.6, 6), (-1295.4, 1286, 9), (-1293, 1307.9, 9), (-1285.7, 1318, 5), (-1278.8, 1326, 5), (-1276, 1301, 5), (-1264.6, 1351.2, 5), (-1256, 1333.8, 6), (-1244.5, 1381, 9), (-1221, 1406, 3), (-1209, 1384, 4), (-1201.7, 1429, 6), (-1188.8, 1443, 6), (-1140, 1468.5, 5), (-1127.7, 1491.6, 8),
             (-1106.8, 1489.4, 5), (-1096, 1497, 6), (-1115, 1507.6, 10), (-1105, 1506.6, 10), (-1078.4, 1522.7, 10)]
park = lambda trees: [(x, z, h) for x, z, h in trees]  # heights here, for a tree of the park is as wide as the bake makes it for its height
# The lawn between Lakeside Road and the lake, with the kerb of the road left alone.
PARK = [(-1450, 757), (-1429, 776), (-1424, 800), (-1416, 818), (-1406, 842), (-1403, 880), (-1407, 958), (-1399, 985), (-1377, 1020), (-1367, 1060), (-1360, 1140), (-1357, 1200), (-1350, 1260), (-1337, 1308), (-1318, 1342), (-1302, 1386), (-1279, 1420), (-1251, 1443), (-1216, 1468), (-1186, 1490), (-1152, 1522), (-1140, 1535), (-1112, 1556), (-1099, 1560),
        (-1092, 1552), (-1078, 1546), (-1078, 1531), (-1066, 1520), (-1090, 1490), (-1130, 1455), (-1190, 1425), (-1235, 1330), (-1275, 1240), (-1285, 1100), (-1300, 1040), (-1335, 960), (-1350, 880), (-1355, 800), (-1366, 772), (-1392, 766), (-1410, 752), (-1432, 744)]

PLAY = [(-1392.7, 789.9), (-1385.7, 804.1), (-1392.7, 807.4), (-1393.4, 806.2), (-1397.9, 808.5), (-1404.3, 795.4)]  # the sand under the playground

ABOVE = [
    # ---- the drain, the pond's trees and the island, 0.6 to 1.1 km
    dict(box=box(DRAIN), dig=dict(line=DRAIN, half=4.7)),
    dict(box=box(DRAIN), nature=(680, 1130, dict(edge=.07))),
    dict(box=box(DRAIN), copse=[(-1116.4, -178, 5.6, BUSHY), (-1102.5, -179, 6, BUSHY), (-1088.5, -175, 5.6, BUSHY), (-1081, -168, 5, BUSHY), (-1070.3, -169.5, 6, BUSHY), (-1061.8, -165.3, 4.6, BUSHY), (-1127, -172, 4.6, PAPERBARK), (-1138, -178, 5, PAPERBARK),
         (-1113, -206, 6.4, GUM), (-1122, -204, 6.4, BUSHY), (-1108, -214, 5, GUM), (-1126, -212, 5, GUM), (-1108.5, -236, 4.2, BUSHY), (-1047, -186, 5, BUSHY), (-1040.5, -183.5, 5, BUSHY), (-1048, -172.5, 4.6, BUSHY), (-1038, -170.5, 4.2, BUSHY),
         (-979.2, -113.8, 5, BUSHY), (-972.8, -105, 5.6, BUSHY), (-968.5, -94.5, 5.6, BUSHY), (-967.4, -83.8, 5, BUSHY), (-970.6, -72.5, 5, BUSHY), (-1022, -147, 4.5, BUSHY), (-1054, -21, 4.5, BUSHY), (-1014, -23, 4, BUSHY), (-1063, 0, 4, PAPERBARK), (-1063, 17, 4, PAPERBARK), (-1047, -19, 3.5, ROUND)]),
    dict(box=box(ISLAND), dry=ISLAND, reeds=[(ISLAND + ISLAND[:1], 1.7)], grow=[('long', .75, ISLAND)]),
    dict(box=box(ISLAND), copse=[(-1101.6, -6, 3.9, PAPERBARK), (-1095.6, -2.6, 2.8, ROUND), (-1093.2, .2, 1.8, ROUND), (-1100.6, 12.6, 3.8, PAPERBARK), (-1089.5, 11.7, 4.6, PAPERBARK), (-1106.4, -1.6, 2.4, ROUND)], more=[dict(kind='statue', s=1170, side='right', off=58, at=[-1099.8, 5.1], turn=270, note='bronze group on a white wall with brick piers, 6.7 x 3.8 m')]),
    # ---- the white hardstand by the second bridge, and trees along the side drain and the pond
    dict(box=(-1060, 36, -920, 100), strip=[([(-1041, 54), (-1036, 61), (-1035.6, 69)], 4.2, CONCRETE)], copse=[(-1024, 70, 4, PAPERBARK), (-1005, 68, 4, PAPERBARK), (-992, 67, 4.5, PAPERBARK), (-947, 66, 4, PAPERBARK), (-936, 81, 4.5, PAPERBARK)]),
    dict(box=(-1230, 80, -1050, 360), copse=[(-1066, 92, 3.5, PAPERBARK), (-1066, 106.5, 4, PAPERBARK), (-1075, 167, 4, PAPERBARK), (-1085, 257, 4, PAPERBARK), (-1083.5, 264, 3.6, PAPERBARK), (-1083, 273, 4, PAPERBARK), (-1078.5, 295, 4, PAPERBARK), (-1078.5, 311, 3.6, PAPERBARK), (-1081, 322, 4, PAPERBARK), (-1190, 305, 5, PAPERBARK), (-1213, 324, 5, PAPERBARK), (-1191, 345, 5, PAPERBARK)]),
    # ---- the pond before the mound, 1.5 to 1.75 km
    dict(box=box(POND, room=20), dig=dict(into=[POND])),
    dict(box=(-1400, 366, -1130, 500), copse=[(-1309, 421, 4, PAPERBARK), (-1300, 413, 3.4, ROUND), (-1293, 406, 3.4, PAPERBARK), (-1277, 411, 2.8, ROUND), (-1268, 412, 2.8, ROUND), (-1257, 409, 3.4, PAPERBARK), (-1247, 420, 2.6, ROUND), (-1243, 425, 3, ROUND), (-1149, 494, 3.5, PAPERBARK), (-1184, 484, 9, PAPERBARK), (-1227, 485, 9, PAPERBARK), (-1214, 486, 6, PAPERBARK), (-1242, 487, 6, PAPERBARK),
         (-1295, 388, 4.4, GUM), (-1323, 410, 4.2, GUM), (-1307, 392, 3.4, ROUND), (-1331, 417, 3.6, PAPERBARK), (-1250, 380, 3.4, GUM), (-1362, 446, 3.4, PAPERBARK), (-1371, 458, 3.6, PAPERBARK), (-1383, 449, 3.4, PAPERBARK), (-1377, 470, 3.6, PAPERBARK), (-1390, 464, 3.4, PAPERBARK)]),
    # ---- where the way to the streets leaves the path, 2.0 km
    dict(box=(-1680, 566, -1480, 724), strip=[([(-1541.5, 577), (-1553, 592), (-1579, 606), (-1609, 624), (-1624, 644), (-1639, 667), (-1652, 687), (-1656, 702)], 1.5, CONCRETE), ([(-1656, 703), (-1640, 709), (-1620, 711), (-1568, 702), (-1530, 703)], 1.3, SAND)],
         copse=[(-1545, 592.6, 9, GUM), (-1592, 624, 4.5, GUM), (-1584, 634, 4.8, GUM), (-1575, 625, 4, PAPERBARK), (-1567, 638, 4.6, GUM), (-1558, 628, 4.4, GUM), (-1561, 648, 4.6, PAPERBARK), (-1586, 648, 4.6, GUM)]),
    dict(box=(-1580, 520, -1500, 620), clear=[(-1539.9 + 3 * math.cos(a), 561.8 + 3 * math.sin(a)) for a in range(6)], lawn='park', copse=[(-1538.5, 549.5, 6.5, BUSHY), (-1546, 558.5, 4, BUSHY)]),
    # ---- the park by Lakeside Road, 2.2 to 3.1 km: every tree of it
    dict(box=box(PARK, room=6), clear=PARK, lawn='park', copse=[(x, z, 1 + h * .30, (GUM, PAPERBARK, GUM, ROUND, PAPERBARK)[int(abs(x * 7 + z)) % 5]) for x, z, h in PARK_RIGHT + PARK_LEFT] + [(-1155.5, 1462, 6, ROUND)]),
    dict(box=(-1420, 780, -1370, 816), strip=[([(-1392.5, 793), (-1392.5, 806)], 5.4, SAND)]),
    dict(box=(-1210, 1440, -1080, 1540), strip=[([(-1199.5, 1486), (-1192, 1475), (-1184.5, 1465.7)], 1.25, CONCRETE), ([(-1121.3, 1495.4), (-1121.3, 1495.8)], 2, CONCRETE)]),
    # ---- the red car park, 3.2 km
    dict(box=box(LAKESIDE, room=18), seal=dict(cloth=FADED, wipe=[(-1062, 1541), (-1062, 1556), (-1090, 1566), (-1098, 1564), (-1092, 1548)], into=[LAKESIDE]), level=LAKESIDE,
         cars=dict(out=[LAKESIDE], at=[(-1031.6, 1549.2, 1.95, 0, 4)])),
    dict(box=box(LAKESIDE, room=40), clear=[(-1078, 1541), (-1060, 1541), (-1050, 1543), (-1040, 1542), (-1016, 1548), (-1008, 1560), (-1006, 1600), (-1030, 1600), (-1032, 1575), (-1060, 1574), (-1088, 1573), (-1090, 1560)], lawn=None, copse=[(-1080.4, 1564.5, 7.5, BUSHY), (-1087.4, 1571.6, 6, BUSHY), (-1072.4, 1572.4, 6, PAPERBARK), (-1064.3, 1569.2, 3, ROUND), (-1055.2, 1546.7, 3.6, ROUND), (-1075.6, 1543.4, 3.6, PAPERBARK), (-1049.9, 1568.1, 6, GUM), (-1040.2, 1568.4, 5.4, GUM),
         (-1031.7, 1572.4, 5.4, PAPERBARK), (-1014.5, 1543.5, 4, ROUND), (-1008.1, 1551, 4.6, PAPERBARK), (-1014.2, 1559.6, 4.8, GUM), (-1018.8, 1569.2, 5.6, GUM), (-1014.5, 1585.3, 5, GUM), (-999.5, 1578.9, 4.6, PAPERBARK), (-1056.8, 1580.5, 4, ROUND), (-1077.2, 1527.4, 6, PAPERBARK), (-1059, 1528.5, 6, PAPERBARK), (-1030, 1521, 4.4, PAPERBARK), (-1014, 1530.6, 2.8, ROUND)],
         strip=[([(-1070.5, 1536), (-1070.5, 1531)], .8, CONCRETE), ([(-1007.5, 1538.6), (-1001, 1547), (-990, 1556)], 1.4, SAND)],
         things=[('bollard', (-1049.92, 1543.15), dict(path=[[-1048.6, 1543.2], [-1040.2, 1542.9], [-1034.8, 1544.3], [-1027.3, 1547.3], [-1019, 1551.1]], step=1.7)), ('rock', (-1030.7, 1553.03), dict(at=[-1017.4, 1554.6])), ('bin', (-1046.4, 1539.32), dict(note='dark green wheelie bin with a red lid, beside a post'))]),
    dict(box=(-1012, 1512, -800, 1700), strip=[([(-844.6, 1570.4), (-850, 1602), (-856.6, 1641), (-863.9, 1683)], 1.5, CONCRETE)], copse=[(-940, 1548, 5, GUM), (-927, 1552, 5, GUM), (-908.8, 1565, 5.4, GUM), (-850, 1587.6, 3.6, PAPERBARK), (-840.3, 1589.8, 3.6, PAPERBARK), (-987, 1597, 4.4, GUM), (-1002, 1582, 4, GUM), (-931, 1530.6, 3.6, PAPERBARK)]),
    # ---- Selby Street ends in a round head, and only a brick path comes on from there
    dict(box=(-724, 1656, -690, 1764), seal=dict(cloth=ASPHALT, wipe=[(-713.5, 1662), (-699, 1662), (-699, 1746), (-713.5, 1746)], into=[[(-705.3 + 6.6 * math.cos(a / 10 * math.pi), 1752 + 6.6 * math.sin(a / 10 * math.pi)) for a in range(20)]])), dict(box=(-724, 1650, -690, 1764), strip=[([(-706, 1657), (-706, 1748)], 1.5, RED)]),
    dict(box=(-670, 1624, -570, 1680), copse=[(-649, 1661, 4.4, GUM), (-639, 1668, 4.4, PAPERBARK), (-603, 1647, 4.2, GUM), (-616, 1659, 4.2, PAPERBARK), (-583, 1640, 4, PAPERBARK)]),
    dict(box=(-560, 1560, -400, 1650), copse=[(x, z, 4.4, BUSHY if k % 3 else PAPERBARK) for k, (x, z) in enumerate([(-543, 1618), (-530, 1617), (-517, 1618), (-504, 1617), (-491, 1617), (-477, 1611), (-468, 1609), (-457, 1617), (-444, 1617), (-431, 1616), (-419, 1616)])] + [(-466, 1590, 4.6, PAPERBARK), (-442, 1569, 5, PAPERBARK), (-451, 1581, 4.6, PAPERBARK), (-531.3, 1632.8, 3.3, ROUND), (-514.2, 1639.6, 3.5, ROUND), (-516.2, 1650.8, 2.7, ROUND), (-515, 1660, 3, ROUND), (-509, 1633.5, 3, ROUND), (-491.6, 1634.6, 2.7, ROUND)]),
    dict(box=(-575, 1600, -400, 1700), spread=PLUM, along=(3862, 4040), things=[('kerb', (-470.7, 1626.1), None)]),
    # ---- 3.9 to 4.2 km, and the grey car park
    dict(box=(-390, 1560, -226, 1630), copse=[(-373, 1612, 3.4, PAPERBARK), (-338, 1616, 3.4, PAPERBARK), (-311, 1577, 6, BUSHY), (-300, 1592, 2.8, ROUND), (-276, 1599, 4.2, GUM), (-249, 1588, 3, ROUND), (-254, 1571, 3, ROUND), (-242, 1607, 3.4, GUM)]),
    dict(box=(-216, 1510, -124, 1566), swing=(4258, 4336, [(-203, 1552.9), (-190, 1546.8), (-178, 1541.2), (-166.4, 1535.9), (-163.2, 1534.6), (-159.9, 1533.5), (-155.6, 1531.7), (-150, 1529.3), (-143.5, 1526.9), (-134.2, 1524.2)], 1.45, WORN)),
    dict(box=box(MOONDINE, room=16), seal=dict(cloth=GREYED, wipe=[(-204, 1568), (-203, 1558), (-182, 1549), (-172, 1546), (-150, 1537), (-146, 1542), (-150, 1549), (-166, 1556), (-160, 1571), (-170, 1575), (-178, 1558)], into=[MOONDINE], out=[MOONDINE_ISLE], verge=2.15), level=MOONDINE,
         cars=dict(out=[MOONDINE], at=[(-165.2, 1546.4, 1.15, 0, 0), (-190.6, 1558.6, 1.2, 2, 3)])),
    dict(box=box(MOONDINE, room=22), clear=[(-212, 1556.4), (-204, 1555), (-193.8, 1552.6), (-181, 1548.6), (-176, 1546.6), (-168, 1540.6), (-148.6, 1530.6), (-140, 1536), (-140, 1548), (-152, 1564), (-159, 1566), (-172, 1572), (-206, 1577), (-213, 1570)], lawn=None, copse=[(-200.2, 1545.4, 5.6, PAPERBARK), (-188.6, 1550.4, 3.4, PAPERBARK), (-170.2, 1528, 6, PAPERBARK), (-154.2, 1556, 6.4, BUSHY),
         (-198.1, 1577.4, 4.6, GUM), (-215.2, 1583.9, 4.6, GUM), (-134.9, 1537.8, 6, PAPERBARK), (-119.9, 1535.6, 6.4, PAPERBARK)],
         things=[('bollard', (-182.67, 1550.23), dict(path=[[-173.9, 1542.4], [-170.7, 1541.1], [-165.3, 1538.7], [-163.2, 1537.9], [-159.8, 1536.1], [-157.1, 1534.9], [-154.4, 1533.6], [-151.6, 1532.3], [-148.9, 1531.2]], step=1.45)), ('sign', (-157.66, 1536.6), dict(at=[-146.4, 1532]))],
         more=[dict(kind='bollard', s=4252, side='right', off=4, step=1.7, note='short round timber posts, 60 cm high, 20 cm thick, nearly black, round the car park', path=p) for p in ([[-173.7, 1543.9], [-173.1, 1545.5], [-173, 1548.3], [-175.6, 1549.7], [-178.7, 1549.7], [-179.6, 1547.5]], [[-208.6, 1573.9], [-210, 1565.6], [-209.4, 1558.4], [-204.2, 1555.9], [-194, 1554.3], [-181.7, 1550]], [[-207.4, 1574.4], [-203.3, 1573.7], [-188.3, 1568.4], [-173.3, 1562.9], [-170.4, 1569.6]], [[-145.5, 1544.9], [-153.9, 1547.5], [-160.1, 1551.1], [-164.3, 1557.3], [-165.9, 1559.2], [-164.3, 1564.3], [-160.8, 1568.8]])]),
    # ---- 4.25 to 4.4 km: a way off to the marsh, a bridge to the road, a white hardstand
    dict(box=(-130, 1396, 40, 1530), strip=[([(-58, 1407), (-46, 1424), (-35, 1447), (-35, 1471)], 1.25, WORN), ([(-8, 1478.4), (-5, 1483), (-3, 1489)], 1.2, CONCRETE), ([(17, 1444), (20, 1458), (22, 1474)], 3.6, CONCRETE)],
         copse=[(-101, 1492, 4.6, PAPERBARK), (-94, 1487, 4.2, PAPERBARK), (-86, 1486, 4.4, PAPERBARK), (-79, 1474.6, 3.6, PAPERBARK), (-87, 1520, 6.6, GUM), (-66, 1498, 4.2, GUM), (-54, 1508, 4.2, GUM), (-32, 1490, 6.4, PAPERBARK), (-20, 1488, 4.4, PAPERBARK), (-70, 1466, 4, PAPERBARK), (-62, 1457, 4.4, PAPERBARK), (-52, 1464, 4, PAPERBARK), (-46, 1451, 4, PAPERBARK), (-66, 1449, 4, PAPERBARK)]),
    # ---- 4.45 to 4.75 km: the trees by the path, the flats' car park, the bed in the road and its round end
    dict(box=(40, 1320, 260, 1460), copse=[(89.6, 1384.9, 5, GUM), (98.7, 1385.4, 3.6, GUM), (92.3, 1392.4, 5, GUM), (80.6, 1382.2, 3.6, GUM), (85.8, 1407.4, 6, GUM), (77.6, 1417.6, 5.4, PAPERBARK), (59, 1385, 4.4, PAPERBARK), (66.5, 1371, 6, PAPERBARK), (126.5, 1341.2, 2.2, ROUND), (111.5, 1344.4, 2.2, ROUND), (104, 1350.8, 2, ROUND), (119, 1350.3, 2.2, ROUND)]),
    dict(box=box(FLATS, room=30), seal=dict(cloth=PALE, wipe=[(128, 1384), (133, 1380), (140, 1386), (160, 1360), (176, 1372), (150, 1400), (140, 1396)], into=[FLATS]), level=FLATS, cars=dict(out=[FLATS, [(100, 1420), (160, 1330), (175, 1330), (120, 1420)]], at=FLATS_CARS)),
    dict(box=(196, 1180, 270, 1330), seal=dict(cloth=ASPHALT, into=[[(224.7 + 7.5 * math.cos(a / 10 * math.pi), 1249 + 7.5 * math.sin(a / 10 * math.pi)) for a in range(20)]]), strip=[([(216.4, 1243), (211.2, 1238.4)], 1, CONCRETE)], copse=[(192.6, 1243, 2.4, ROUND), (238.7, 1199, 2.4, ROUND), (252.6, 1196, 2.4, ROUND)]),
    dict(box=(160, 1256, 200, 1286), copse=[(178.5, 1267, 2.2, ROUND), (177.4, 1276, 2.2, ROUND)]),
    dict(box=(280, 1100, 330, 1136), copse=[(310, 1116.5, 4.6, GUM), (297.5, 1122.4, 2.6, ROUND)]),
    # ---- Glendalough's pond, 5.0 km: the path round it, the island full of trees, and the open sedge on the left of the lap
    dict(box=(330, 860, 500, 1060), strip=[([(362.4, 918.3), (375, 917), (390, 913), (422.5, 917), (446, 915.6), (463, 923.7), (476, 949.4), (469.7, 968.7), (452.6, 984.8), (435.4, 991), (415, 998.7), (390.4, 1009.4), (367.8, 1012.7)], 1.25, CONCRETE), ([(415, 998.7), (420, 1016), (421.5, 1035)], 1.25, CONCRETE)],
         dry=[(411.8 + 24 * math.cos(a / 12 * math.pi), 958 + 15 * math.sin(a / 12 * math.pi)) for a in range(24)]),
    dict(box=(330, 860, 500, 1060), copse=[(411.8 + x, 958 + z, r, PAPERBARK if k % 4 else GUM) for k, (x, z, r) in enumerate([(-18, 0, 4), (-12, -7, 4.4), (-11, 6, 4.4), (-4, -9, 4.4), (-3, 0, 5), (-4, 9, 4.4), (5, -7, 4.6), (6, 4, 4.8), (12, -3, 4.4), (13, 6, 4), (18, 1, 4)])]),
    dict(box=(220, 860, 350, 1030), grow=[('long', .95, [(268, 880), (335, 878), (332, 910), (336, 950), (330, 1000), (312, 1020), (280, 1012), (268, 960)]), ('long', .9, [(229, 878), (315, 878), (315, 904), (232, 904)])]),
    dict(box=(284, 700, 440, 800), strip=[([(298, 711), (323.5, 738.5), (353.5, 764), (375, 781), (401, 779), (428.5, 773)], 1.3, CONCRETE)]),
    # ---- Hasler Road's bays, 6.6 to 7.0 km
    dict(box=box(HASLER, room=8), seal=dict(cloth=WORN, wipe=HASLER, into=[HASLER], out=BEDS), cars=dict(out=[HASLER, [(-120, -300), (-60, -290), (0, -230), (-10, -215), (-100, -262)]], at=HASLER_CARS)),
    dict(box=box(HASLER, room=8), strip=[(AISLE, 3, PLUM)], copse=STREET_TREES, more=[dict(kind='bays', s=6900, side='right', off=30, path=[[x, z] for x, z in line], step=2.75, deep=deep, slant=1.5, note='white lines') for line, deep in ((HASLER_N, 5.2), (HASLER_S, -5.2))]),
    # ---- the lake's side just before the pony club, 7.4 km
    dict(box=(-770, -430, -716, -370), copse=[(-735.5, -418, 4, PAPERBARK), (-733, -402, 3.2, PAPERBARK), (-735.4, -383, 4.2, PAPERBARK)], reeds=[([(-748, -428), (-747, -410), (-748, -390), (-750, -374)], 1.6)]),
    # ---- the pony club's car park, 7.6 km. The road that crossed its yard is a sandy track.
    dict(box=(-760, -604, -620, -484), seal=dict(cloth=GREYED, wipe=[(-741, -592), (-728, -596), (-716, -590), (-640, -536), (-622, -520), (-622, -500), (-660, -520), (-712, -556), (-712, -500), (-726, -500), (-728, -560), (-736, -584)], into=[PONIES], verge=3.2), level=PONIES, flat=([(-704.3, -549.4), (-690, -544.5), (-698.6, -523.6), (-712.9, -529)], 2.98, 7),
         cars=dict(out=[], at=[(-725.3, -548.6, 3.14, 0, 2), (-725.2, -537.3, 3.16, 3, 0), (-725.3, -526, 0, 2, 5), (-725.1, -514.7, 3.12, 0, 6)]), gone=[(-700.2, -535.9)]),
    *[dict(box=(-760, -604, -700, -500), great=dict(at=at, high=high, wide=wide, alone=3.4)) for at, high, wide in [((-730.9, -529), 16, 9), ((-729.6, -566.5), 15, 9), ((-729, -574.8), 13, 8), ((-712.8, -547.6), 10, 6), ((-715, -535.6), 9, 5), ((-675.4, -530.9), 13, 7), ((-686.3, -512.4), 14, 8)]],
    dict(box=(-760, -604, -620, -484), clear=[(-730.4, -577), (-728, -503), (-664, -503), (-664, -545), (-690, -570), (-712, -580), (-724, -580)], lawn=None, strip=[([(-717.4, -578), (-706.1, -572.9), (-690, -562), (-672.4, -549.9)], 1.5, SAND)],
         copse=[(-685.2, -539.4, 5.6, ROUND), (-713, -580, 4.4, GUM), (-711.6, -566, 4.4, PAPERBARK), (-733.4, -501.7, 2.6, ROUND)],
         more=[dict(kind='bays', s=7740, side='right', off=6, path=[[-728.1, -547.2], [-728.1, -507.7]], step=2.82, deep=-5.6, note='white lines'), dict(kind='bays', s=7722, side='right', off=6, path=[[-728.1, -507.6], [-728.1, -506]], step=.8, deep=-5.6, note='white lines, hatched'),
               dict(kind='bollard', s=7720, side='right', off=11, path=[[-727.6, -503.7], [-717.4, -503.7]], step=2, note='short round timber posts, 60 cm high'),
               dict(kind='bollard', s=7780, side='right', off=11, path=[[-727.4, -561.6], [-725.8, -564.6], [-725, -569], [-724.8, -573.2], [-726.2, -577.3], [-729.2, -581.4], [-736.4, -586.2]], step=1.9, note='round timber posts, grey-brown, 60 cm high'),
               dict(kind='bollard', s=7716, side='right', off=24, at=[-714.4, -506], note='a yellow pole, 2.1 m high, 9 cm thick'),
               dict(kind='log', s=7720, side='right', off=2.9, at=[-735.3, -506.4], turn=20, note='two bare grey stumps, 2.5 m and 1.2 m, that a living tree with white limbs has grown out of'),
               dict(kind='log', s=7745, side='right', off=6, path=[[-728.7, -558.6], [-728.7, -505.4]], note='dark round logs, raised off the ground on short blocks, with gaps, 21 cm thick, along the heads of the bays'),
               dict(kind='bench', s=7738, side='right', off=5, at=[-730.1, -523.8], turn=282, note='dark slats with a back, facing the lake'),
               dict(kind='gate', s=7785, side='right', off=20, at=[-715.6, -575.8], turn=294, note='two leaves of grey steel pipe, across the sandy track'),
               dict(kind='clubhouse', s=7750, side='right', off=33, at=[-701.45, -536.6], turn=292.4, note='brick house of the pony club, cream iron roof, veranda on posts')]),
    # ---- the lawn of the park by Lakeside Road had been laid over the trail as well, 2.24 to 3.14 km: the cream path runs through it, its edge sharp against the grass
    dict(box=box(PARK, room=6), sand=(.9, 2.2)),
    # The playground there: white sand, 13 by 16 m, with a low edge of timber, 2.4 m clear of the trail. What stands on it is measured too: `playground` in src/sets/along.js.
    dict(box=(-1424, 776, -1372, 822), grass=[(-1399.5, 786.5), (-1386, 786.5), (-1386, 812.5), (-1399.5, 812.5)], seal=dict(cloth=SAND, into=[PLAY]), level=PLAY, sand=(.9, 2.2),
         things=[('playground', (-1399.83, 807.58), dict(at=[-1396.8, 799.7], turn=153.8, edge=[[x, z] for x, z in PLAY + PLAY[:1]])), ('fence', (-1393.65, 790.17), dict(path=[[-1392.4, 789.75], [-1385.23, 804.26], [-1392.5, 807.7]]))]),
    # By the pony club's car park grass had half covered some twenty metres of it.
    dict(box=(-790, -620, -724, -540), sand=(.9, 2.2)),
]
