"""What the buildings round the lake look like: roofs, walls, floors, heights and fences.

The map has true outlines but knows little else. Its heights are averages over a whole building, so tall blocks come out two to
three times too low. Everything here was read by eye, roofs from the 2026 satellite view and walls from the lake path, and the
tall blocks were measured from two viewpoints each. Buildings are found by their middle, in metres east and south of the timber bridge.
"""
import math

# Roofs of the houses. K charcoal tile, G dark grey, S silver or pale grey, W white metal, O terracotta, T tan, R red-brown, B brown, F flat,
# P the low pale green-grey ones of the Discovery Centre.
ROOFS = dict(
    K=[(-1345, -331), (-1332, -340), (-1324, -421), (-1510, -167), (-1470, -208), (-1355, -155), (-1335, -209),
       (-1304, -216), (-1291, -182), (-1188, -258), (-1186, -160), (-1184, -296), (-1422, -25), (-1384, -81),
       (-1332, -60), (-1314, -51), (-1270, -90), (-1256, -23), (-1246, -127), (-1208, -80), (-1207, -116),
       (-1167, -86), (-1512, 116), (-1387, 91), (-1362, 144), (-1322, 69), (-1304, 85), (-1233, 95), (-1433, 203),
       (-1432, 161), (-1342, 194), (-1276, 178), (-1618, 593), (-1603, 519), (-609, 1713), (-606, 1685),
       (-569, 1662)],
    G=[(-1186, -687), (-1182, -630), (-1172, -653), (-1367, -311), (-1356, -318), (-1352, -422), (-1369, -171),
       (-1305, -260), (-1267, -262), (-1188, -280), (-1187, -219), (-1523, -35), (-1438, -2), (-1360, -29),
       (-1339, -127), (-1294, -42), (-1273, -136), (-1249, -82), (-1542, 8), (-1524, 83), (-1411, 132),
       (-1393, 105), (-1381, 74), (-1368, 60), (-1360, 46), (-1353, 30), (-1351, 127), (-1303, 38), (-1294, 90),
       (-1285, 8), (-1259, 8), (-1259, 87), (-1520, 225), (-1444, 185), (-1388, 171), (-1377, 177), (-1338, 167),
       (-1274, 156), (-1691, 624), (-1687, 637), (-1668, 636), (-1656, 635), (-683, 1732), (-579, 1696),
       (-563, 1688), (-536, 1669)],
    S=[(-1360, -498), (-1349, -383), (-1283, -392), (-1379, -300), (-1238, -171), (-1230, -193), (-1182, -179),
       (-1529, -12), (-1470, -109), (-1327, -18), (-1442, 18), (-1431, 96), (-1424, 147), (-1406, 116),
       (-1270, 132), (-1471, 217), (-1639, 446), (-1585, 570), (-1657, 608), (-681, 1749), (-646, 1695),
       (-624, 1692), (-593, 1671)],
    W=[(-1307, -622), (-1307, -561), (-1306, -599), (-1303, -582), (-1366, -408), (-1319, -359), (-1301, -367),
       (-1290, -383), (-1255, -424), (-1189, -240), (-1188, -200), (-1369, -13), (-1311, 131), (-1280, 50),
       (-1462, 152), (-686, 1717), (-682, 1700), (-650, 1708)],
    O=[(-1358, -526), (-1309, -544), (-1382, -377), (-1379, -396), (-1362, -370), (-1228, -336), (-1183, -312),
       (-1309, -169), (-1287, -269), (-1216, -169), (-1483, -70), (-1480, -41), (-1438, -34), (-1419, -99),
       (-1385, -122), (-1385, -146), (-1355, -111), (-1326, -141), (-1229, -75), (-1515, 62), (-1503, 26),
       (-1493, 99), (-1444, 114), (-1416, 82), (-1403, 63), (-1381, 7), (-1327, 82), (-1319, 50), (-1276, 94),
       (-1261, 59), (-1524, 165), (-1524, 184), (-1373, 154), (-1300, 183), (-535, 1646), (-643, 1743),
       (-624, 1740), (-555, 1655), (-547, 1681)],
    T=[(-1325, -523), (-1317, -454), (-1246, -306), (-1203, -310), (-1322, -192), (-1318, -239), (-1229, -248),
       (-1226, -207), (-1224, -296), (-1223, -227), (-1486, -94), (-1408, -75), (-1397, -57), (-1370, -95),
       (-1295, -99), (-1286, -116), (-1276, -35), (-1261, -147), (-1227, -114), (-1484, 27), (-1483, 80),
       (-1456, 132), (-1451, 31), (-1389, 26), (-1346, 13), (-1472, 196), (-1675, 566), (-1625, 532)],
    R=[(-1252, -717), (-1208, -608), (-1254, -580), (-1217, -323), (-1187, -340), (-1429, -152), (-1272, -291),
       (-1268, -221), (-1467, -19), (-1466, -60), (-1449, -46), (-1298, -3), (-1341, 117), (-1472, 170),
       (-1362, 186), (-1701, 571), (-1657, 522), (-644, 1726)],
    B=[(-1344, -515), (-1235, -586), (-1344, -224), (-1276, -201), (-1221, -272), (-1509, -55), (-1479, 0),
       (-1453, -119), (-1441, -137), (-1429, -82), (-1399, -107), (-1344, -45), (-1341, -1), (-1322, 145),
       (-1528, 206), (-1694, 599), (-1676, 599), (-1637, 545), (-1604, 582), (-1582, 522), (-1559, 526),
       (-1634, 616), (-681, 1683)],
    F=[(-1224, -22), (-1231, -9), (-1320, 175)])

# Colours are the share of red, green and blue that a surface sends back.
ROOF_TONES = dict(K=(.040, .040, .045), G=(.098, .100, .105), S=(.330, .350, .370), W=(.600, .610, .600), O=(.330, .130, .068),
                  T=(.360, .215, .125), R=(.165, .070, .052), B=(.140, .092, .066), F=(.480, .480, .470), P=(.330, .350, .280))
METAL = 'SWP'
WALL_TONES = dict(white=(.530, .515, .480), cream=(.470, .410, .305), grey=(.290, .290, .285), beige=(.420, .350, .255), tan=(.340, .235, .155),
                  red=(.200, .088, .062), stone=(.480, .385, .245), dark=(.085, .085, .090), pale=(.450, .458, .458), silver=(.390, .405, .415),
                  timber=(.110, .075, .052), ochre=(.440, .230, .100), black=(.030, .031, .034), blue=(.120, .170, .240), orange=(.500, .170, .040),
                  paling=(.140, .110, .085), iron=(.020, .020, .022), louvre=(.500, .500, .480), brown=(.170, .117, .085),
                  clinker=(.175, .085, .060), facebrick=(.330, .215, .125), butter=(.430, .330, .185), creambrick=(.450, .385, .280), pink=(.470, .370, .290), concrete=(.385, .380, .350), zinc=(.150, .160, .170),
                  teal=(.090, .190, .200), hedge=(.030, .046, .018), pine=(.330, .165, .070), sage=(.120, .150, .125))
# Colours that are face brick wherever they are a wall, and not paint or render.
BRICKS = 'red', 'clinker', 'facebrick', 'creambrick', 'butter', 'tan', 'brown'

# Houses whose walls were seen: middle, walls, floors, and a balcony or porch.
WALLS = {
    (-1167, -86): ('red', 2, ''), (-1208, -80): ('red', 2, ''), (-1259, 8): ('cream', 2, 'posts'), (-1261, 59): ('beige', 2, ''),
    (-1259, 87): ('white', 2, 'balcony'), (-1233, 95): ('white', 2, 'balcony'), (-1274, 156): ('beige', 2, ''), (-1342, 194): ('beige', 2, ''),
    (-1231, -9): ('white', 2, ''), (-1224, -22): ('white', 2, ''), (-1639, 446): ('stone', 1, 'posts'), (-698, -537): ('brown', 1, 'posts'),
    # South of the Wildlife Centre, from the path in front of them.
    (-1270, 132): ('cream', 1, ''),
    (-535, 1646): ('clinker', 2, 'balcony'), (-555, 1655): ('beige', 2, 'posts'), (-569, 1662): ('cream', 2, 'posts'), (-593, 1671): ('cream', 2, ''), (-606, 1685): ('stone', 2, ''),
    (-681, 1683): ('butter', 2, ''), (-682, 1700): ('pink', 2, ''), (-683, 1732): ('butter', 2, ''), (-646, 1695): ('stone', 2, ''),
    # By the western bridge.
    (-1585, 570): ('white', 2, ''), (-1582, 522): ('brown', 2, ''), (-1604, 582): ('facebrick', 2, ''), (-1618, 593): ('cream', 2, ''), (-1559, 526): ('tan', 1, ''), (-1603, 519): ('cream', 1, '')}
# Areas where the houses are alike: x from, x to, z from, z to, walls or None, and the least outline in m2 that has a second floor.
ESTATES = [(-1470, -1160, -350, 262, None, 215), (-700, -520, 1640, 1790, None, 120), (-1700, -1480, 420, 700, None, 330)]
# Houses with solar panels on them.
SOLAR = [(-535, 1646), (-555, 1655), (-593, 1671), (-681, 1683), (-606, 1685)]
# Rows of townhouses: middle, roof, walls.
TERRACES = {(-1470, -208): ('K', 'white'), (-1510, -167): ('K', 'white'), (-862, 1614): ('S', 'white'), (-814, 1613): ('S', 'white'), 
            (-833, 1765): ('S', 'white'), (-804, 1760): ('S', 'white'), (-807, 1744): ('S', 'white'), (-807, 1732): ('S', 'white'), (-830, 1716): ('S', 'white'),
            (-871, 1643): ('S', 'white'), (-899, 1610): ('S', 'white'), (-760, 1767): ('S', 'white'), (-788, 1730): ('S', 'white')}

# Offices, sheds and public buildings. Each is a stack of parts from the ground up:
#   (how far in from the outline, height at the foot, height at the top, front, walls, second colour, metres per floor, metres per bay)
# and then, if one side is different, which way it looks in degrees from north and its own front.
# Fronts: blank panels, bands of glass, fins over glass, louvres over glass, grid of windows, shed with ribs, open parking decks with blades,
# large pale screens, slats that lean across the glass, shops, an awning (it stands OUT by the first number), an open storey, a thin ribbon
# of glass between panels, a wall of glass, and framed windows.
BIG = {
    # 2 Hasler Road: shops, then parking decks behind blades in a concrete frame with pale screens on its long south-eastern side, an open
    # storey, and a tower of white panels with five ribbons of blue glass.
    (-630, -685): [(0, 0, 4.4, 'shops', 'concrete', 'black', 4.4, 6.2), (0, 4.4, 22.6, 'decks', 'concrete', 'zinc', 4.55, 7.4, 140, 'screens'), (1.4, 22.6, 24.2, 'open', 'zinc', 'black', 1.6, 6),
                   (0, 24.2, 45, 'ribbon', 'white', 'blue', 4.16, 3.2), (0, 45, 48.2, 'blank', 'white', 'grey', 3.2, 6.4), (9, 48.2, 50.4, 'blank', 'grey', 'grey', 2.2, 5)],
    # The tower to the east of it: black below, blue glass behind silver slats above, dark panels on the roof.
    (-328, -606): [(0, 0, 17, 'bands', 'black', 'black', 4.25, 4), (2.5, 17, 50, 'slats', 'louvre', 'blue', 4.1, 1.6), (9, 50, 52.5, 'blank', 'dark', 'dark', 2.5, 5)],
    (-683, -766): [(0, 0, 4.2, 'shops', 'grey', 'black', 4.2, 5), (0, 4.2, 25.5, 'louvres', 'louvre', 'black', 3.55, 1.5), (8, 25.5, 28, 'blank', 'grey', 'grey', 2.5, 5)],
    # Two floors in white and grey with an orange awning, in front of the tower.
    (-656, -650): [(0, 0, 3.7, 'shops', 'grey', 'black', 3.7, 4.6), (0, 3.7, 7.7, 'ribbon', 'white', 'black', 4, 3.4), (1.5, 3.0, 3.5, 'awning', 'orange', 'orange', 1, 1)],
    (-681, -719): [(0, 0, 3.6, 'shops', 'grey', 'black', 3.6, 4.4), (0, 3.6, 13.8, 'bands', 'grey', 'black', 3.4, 3.4)],
    # Charcoal showrooms, white windows upstairs.
    (-690, -677): [(0, 0, 3.6, 'shops', 'dark', 'black', 3.6, 4.4), (0, 3.6, 7.1, 'rooms', 'dark', 'white', 3.5, 4.4), (1.6, 2.9, 3.15, 'awning', 'white', 'white', 1, 1)],
    (-639, -719): [(0, 0, 3.3, 'shops', 'pale', 'black', 3.3, 4.2), (0, 3.3, 6.6, 'rooms', 'pale', 'black', 3.3, 4.2)],
    (-547, -662): [(0, 0, 4.4, 'shops', 'pale', 'black', 4.4, 5), (0, 4.4, 8.5, 'rooms', 'pale', 'dark', 4.1, 7), (1.8, 3.3, 3.6, 'awning', 'white', 'white', 1, 1)],
    (-494, -608): [(0, 0, 4.2, 'shops', 'white', 'black', 4.2, 4.4), (0, 4.2, 8.3, 'ribbon', 'white', 'black', 4.1, 3.6)],
    (-433, -558): [(0, 0, 6.6, 'blank', 'creambrick', 'grey', 6.6, 9, 200, 'shops')],
    # Two floors of dark silver metal with ribbons of dark glass.
    (-394, -537): [(0, 0, 4.4, 'shops', 'zinc', 'black', 4.4, 4.2), (0, 4.4, 9, 'ribbon', 'silver', 'black', 4.6, 2.4), (1.2, 4.1, 4.4, 'awning', 'grey', 'grey', 1, 1)],
    (-371, -532): [(0, 0, 4.4, 'shops', 'zinc', 'black', 4.4, 4.2), (0, 4.4, 9, 'ribbon', 'silver', 'black', 4.6, 2.4), (1.2, 4.1, 4.4, 'awning', 'grey', 'grey', 1, 1)],
    # Six floors behind the eastern trees.
    (395, 210): [(0, 0, 3.8, 'bands', 'grey', 'black', 3.8, 5), (0, 3.8, 22.5, 'bands', 'white', 'blue', 3.74, 3), (12, 22.5, 25.3, 'blank', 'blue', 'grey', 2.8, 6)],
    (417, 154): [(0, 0, 22.5, 'grid', 'pale', 'blue', 3.75, 3.2)],
    (390, 331): [(0, 0, 26, 'grid', 'cream', 'black', 3.7, 3)],
    (620, -30): [(0, 0, 25, 'bands', 'white', 'black', 3.6, 3), (9, 25, 28, 'blank', 'pale', 'grey', 3, 6)],
    # Metal sheds and offices round the edge of the industrial area.
    (-979, -765): [(0, 0, 7.4, 'shed', 'silver', 'grey', 7.4, 10)],
    (-874, -834): [(0, 0, 7, 'shed', 'white', 'dark', 7, 9)], (-878, -777): [(0, 0, 4.6, 'glass', 'white', 'black', 4.6, 3.2), (0, 4.6, 8.6, 'glass', 'white', 'black', 4, 3.2), (0, 8.6, 9.3, 'blank', 'white', 'white', .7, 9)],
    (-862, -792): [(0, 0, 7.3, 'shed', 'brown', 'dark', 7.3, 9)],
    # A blank grey hall along the drive.
    (-782, -707): [(0, 0, 5.8, 'blank', 'grey', 'dark', 5.8, 7.5)], (-796, -785): [(0, 0, 7, 'shed', 'white', 'grey', 7, 10)], (-796, -872): [(0, 0, 7, 'shed', 'white', 'grey', 7, 10)],
    (-232, -632): [(0, 0, 13.5, 'bands', 'pale', 'blue', 3.4, 3.6)], (-267, -462): [(0, 0, 9.5, 'bands', 'pale', 'black', 3.2, 3.6)],
    # The television building: white panels and sea-green glass under a wide white roof.
    (27, -301): [(0, 0, 4.2, 'shops', 'white', 'teal', 4.2, 4.8), (0, 4.2, 11.4, 'bands', 'white', 'teal', 3.6, 4.2), (2.6, 11.4, 12.1, 'awning', 'white', 'white', 1, 1), (0, 11.4, 12.1, 'blank', 'white', 'grey', .7, 6)],
    (-64, -324): [(0, 0, 9.4, 'bands', 'pale', 'black', 3.15, 3.6)], (-211, -514): [(0, 0, 7.6, 'shed', 'pale', 'grey', 7.6, 9)],
    (-299, -562): [(0, 0, 8, 'bands', 'pale', 'black', 4, 3.6)], (-313, -509): [(0, 0, 7, 'shed', 'pale', 'grey', 7, 9)],
    (-581, -487): [(0, 0, 3.1, 'shed', 'pale', 'grey', 3.1, 11)],
    (-942, -788): [(0, 0, 5.8, 'shed', 'blue', 'grey', 5.8, 10)], (-912, -781): [(0, 0, 6.2, 'shed', 'dark', 'grey', 6.2, 10)]}
# Blocks that the map draws as one outline and are really two: a point on the cut, which way the second part lies, and the parts of each.
SPLITS = {
    # Three storeys of dark blue glass with thin white floors, sunshades along the top, and a blank panelled tower at its east end.
    (-1019, -723): ((-1009, -722), (.97, .24), [(0, 0, 3.9, 'shops', 'white', 'blue', 3.9, 4), (0, 3.9, 11.6, 'glass', 'white', 'blue', 3.85, 2), (1.3, 11.3, 11.6, 'awning', 'white', 'white', 1, 1), (2.4, 3.7, 4.05, 'awning', 'white', 'white', 1, 1)], [(0, 0, 13.4, 'blank', 'zinc', 'grey', 4.4, 3)]),
    # A hall of cream brick with no windows toward the path, and a lower wing on its south side.
    (-763, 1624): ((-763, 1624), (0, 1), [(0, 0, 5.2, 'blank', 'creambrick', 'grey', 5.2, 50)], [(0, 0, 3.5, 'blank', 'creambrick', 'grey', 3.5, 50)]),
    # A long low shed with a white-roofed pair of offices at its west end.
    (-573, -760): ((-571, -760), (-1, 0), [(0, 0, 7.2, 'shed', 'pale', 'grey', 7.2, 10)], [(0, 0, 25, 'bands', 'white', 'black', 3.55, 3.2), (10, 25, 27, 'blank', 'white', 'grey', 2, 6)]),
    # A low shed with a white block at its east end: three blank levels, and five floors of dark windows above them.
    (-453, -647): ((-452, -655.6), (.848, .53), [(0, 0, 7, 'shed', 'pale', 'grey', 7, 10)], [(0, 0, 13.5, 'blank', 'grey', 'pale', 4.5, 6), (0, 13.5, 32, 'grid', 'white', 'black', 3.7, 3.4), (11, 32, 34, 'blank', 'pale', 'grey', 2, 6)])}
# The Discovery Centre and its office: low, dark timber, wide pale green-grey roofs. Middle: roof, walls, floors.
LOW = {(-646, 1544): ('P', 'timber'), (-623, 1588): ('P', 'timber')}
# Stretches that model a building themselves, close up. It is left out there, and drawn as below from everywhere else.
OWN = dict(door=[(-942, -788), (-912, -781)], home=[(-942, -788), (-912, -781)], centre=list(LOW),
           along=[(-1394, 797.5)])  # the map's "building" by the west lawn is the canopy over the playground: src/sets/along.js

# Things seen from the path that the map does not have: outline or (middle, radius), parts, roof.
MADE = [
    # The charcoal showrooms that look over the car park beside the shed, taller in the middle, with a white awning.
    ([(-922.4, -764.2), (-889.4, -764.2), (-889.4, -765.1), (-922.4, -765.1)], [(0, 0, 3.5, 'shops', 'dark', 'black', 3.5, 5.5), (0, 3.5, 6.9, 'blank', 'dark', 'dark', 3.4, 5.5), (1.5, 3.05, 3.3, 'awning', 'white', 'white', 1, 1, 180)], 'G'),
    ([(-913, -763.9), (-905.4, -763.9), (-905.4, -765.2), (-913, -765.2)], [(0, 3.5, 7.9, 'rooms', 'dark', 'white', 4.4, 7.6)], 'G'),
    (((-26, -276), 6.8), [(0, 0, 13.8, 'shed', 'grey', 'zinc', 13.8, 1)], 'G'), (((-37, -286), 4.6), [(0, 0, 11.2, 'shed', 'grey', 'zinc', 11.2, 1)], 'G'),
]
# Fences and walls: kind, height, and the points along it. The kinds are in town.js.
FENCES = [
    ('hedge', 1.7, [(-1256, 124), (-1256, 146)]), ('brick', 1.9, [(-1256, 146), (-1256, 179)]), ('paling', 1.8, [(-1256, 179), (-1256, 190), (-1301, 210)]),
    ('low', .95, [(-1240, 70), (-1213, 70), (-1213, 109)]),
    ('redbrick', 2.2, [(-533, 1636), (-554, 1643)]), ('hedge', .55, [(-534, 1635), (-553, 1641.5)]), ('pine', 1.8, [(-671, 1685), (-671, 1670), (-689, 1670), (-689, 1692)]),
    ('limestone', 1.0, [(-668, 1687), (-676, 1683)]), ('pickets', 1.1, [(-736, 1636), (-738, 1602), (-756, 1602)]),
    ('pillars', 1.8, [(-1552, 540), (-1552, 506), (-1612, 506), (-1660, 520)]), ('pillars', 1.8, [(-1570, 556), (-1574.5, 575)]),
    ('tanbrick', 1.9, [(-1574.5, 575), (-1590, 598), (-1612, 622), (-1638, 634)]),
    # In front of the offices across the paddock.
    ('hedge', .9, [(-700, -664), (-678, -663)]), ('hedge', .8, [(-404, -520), (-382, -512)])]
# Street lights about 8 m high: foot, and which way the arm points in degrees from north.
LIGHTS = [(-1200, 194, 270), (-1200, 142, 270), (-1200, 17, 270), (-575.6, 1649, 330), (-667, 1685, 60)]
# Plants that no tree of the forest looks like: kind, x, z, height.
PLANTS = [
    ('pencil', -572.5, 1652, 8), ('pencil', -587.6, 1661, 9), ('pencil', -606, 1670, 9), *[('pencil', -52 + i * 3.1, -301 + i * 1.1, 6.5 + i % 2) for i in range(5)],
    ('fan', -1577, 588, 16), ('fan', -1580, 590, 12.7), ('cocos', -1576.1, 577.1, 12.5), ('cocos', -1574.6, 574.4, 12), ('cocos', -1574.4, 571.8, 11.5), ('cocos', -1575.5, 567, 14.5),
    ('cocos', -556, -648, 9), ('cocos', -549, -646.5, 8.4), ('cocos', -541, -645, 9.3)]
# Trees seen in Street View that the survey of tree heights misses or is too old for: x, z, height, kind (0 round, 1 gum, 2 paperbark).
GROWN = [(-839, -688, 4.6, 0), (-833.5, -688.5, 3.6, 2), (-831, -688, 4, 1), (-828, -688.5, 4.5, 2), (-825, -688, 5, 1),
         (-547.6, 1636.5, 7, 1), (-557, 1640, 8, 1), (-521, 1640, 9, 1), (-672, 1676, 4.5, 0), (-692, 1675, 5, 0),
         (-1592.6, 555, 12, 0), (-1563, 549, 8.3, 0), (-1553.5, 540, 9, 1)]
# Rows of parked cars: middle, which way the row runs in degrees from east, how many places, metres between them.
CARS = [(-1016, -696, 0, 8, 2.8), (-637, -645, 12, 7, 2.8), (-545, -640, 8, 9, 2.9), (-388, -511, 24, 8, 2.8), (-70, -272, 10, 12, 2.7), (-66, -258, 10, 11, 2.7), (-36, -244, 10, 8, 2.7)]

def near(table, x, z, reach=4.5):
    """The entry whose middle is nearest, if it is near enough. Outlines shift by a metre or two between map releases."""
    best = min(table, key=lambda q: math.hypot(q[0] - x, q[1] - z), default=None)
    return best if best is not None and math.hypot(best[0] - x, best[1] - z) < reach else None


def roof(x, z):
    return next((k for k, ps in ROOFS.items() if near(ps, x, z)), None)


def top(x, z, area, height=None, floors=None):
    """How high a building is, from the notes first and the map's own figure last."""
    if k := near(BIG, x, z):
        return max(p[2] for p in BIG[k])
    if k := near(SPLITS, x, z):
        return max(p[2] for s in SPLITS[k][2:] for p in s)
    if floors and floors > 2:
        return floors * 3.5
    if area < 420:
        return 7.6 if two(x, z, area, height) else 4.6
    return max(5.5, 1.18 * height) if height else 6.2


def two(x, z, area, height=None):
    """Whether a house has a second floor."""
    if k := near(WALLS, x, z):
        return WALLS[k][1] > 1
    if near(TERRACES, x, z):
        return True
    if any(a < x < b and c < z < d and area > least for a, b, c, d, _, least in ESTATES):
        return True
    return bool(height and height > 4.9 and area > 110)
