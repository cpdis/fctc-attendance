"""The dirt mound at the south end of Floreat Lake, and the short timber bridge over the main drain.

The mound was measured from an aerial picture and from three points in Street View: 10 to 12 m high, sides of 30 to 35 degrees.
Shrubs, ponds and meadows come from the aerial, and which of them were wet or green from the satellite picture of 12 October 2026.
"""
from .common import CONCRETE, RED, SAND

# The mapped path from the gums to the end of the stretch. The recorded track cuts its corners at the bridge.
WAY = [(-1447, 466.7), (-1458.1, 471.3), (-1469, 472.6), (-1475.5, 474.5), (-1479, 479), (-1479.8, 484.5), (-1479.8, 490), (-1479.8, 494), (-1479.8, 498),
       (-1479.8, 502), (-1479.8, 506), (-1480.1, 510), (-1482.5, 514.2), (-1488.3, 519.6), (-1496, 526.6), (-1503.6, 533.4), (-1515.1, 542.4),
       (-1522, 548), (-1527.8, 553.9), (-1533.6, 562.8), (-1537, 573.3), (-1537.6, 585), (-1535.6, 597.5), (-1530, 609.5), (-1523.7, 620.8), (-1518.7, 630.9)]
# The sealed path down the west side of Floreat Lake, which stops at the foot of the mound.
LAKESIDE = [(-1205, 201.5), (-1215.2, 248.4), (-1216.7, 258.3), (-1216.5, 280.4), (-1217.4, 293.8), (-1226.1, 307.5), (-1237.6, 330.5), (-1256.2, 353.9), (-1273.2, 381.4), (-1287.8, 392.7)]
# Where people scramble straight up the east end instead.
SCARS = [[(-1310, 409), (-1316, 405), (-1323, 401), (-1330, 398)], [(-1309, 403), (-1315, 400.5), (-1322, 399.5), (-1329, 398)], [(-1384, 389.5), (-1372, 390.5), (-1352, 393), (-1335, 396.5)]]

PLACE = dict(
    wide=1.75, rough=.8, green=.2, long=2.2, mix=(.35, .3), apart=(4, 5.4, 8), side_narrow=1.75, trods=SCARS,
    pave=[(RED, LAKESIDE, 2.8), (RED, WAY[11:] + [(-1516.4, 642.1), (-1516.1, 666.9), (-1512.9, 686.1), (-1496, 710.3)], 3.1),
          # The horse ring behind the mound: worn grey sand round a green middle.
          (CONCRETE, [(-1423, 324), (-1399, 314), (-1359, 314), (-1340, 328), (-1340, 337), (-1362, 337), (-1368, 324), (-1380, 320), (-1392, 324), (-1399, 337), (-1423, 337)]),
          (CONCRETE, [(-1423, 333), (-1399, 333), (-1392, 349), (-1379, 353), (-1367, 348), (-1362, 333), (-1340, 333), (-1339, 351), (-1359, 361), (-1403, 361), (-1423, 347)]),
          (SAND, [(-1624, 507), (-1582, 484), (-1556, 493), (-1541, 506), (-1554, 508)])],
    # What was a dark pond in summer was thick and bright green in October, with a few pools left open.
    flood=[[(-1332, 446), (-1318, 443), (-1306, 450), (-1306, 464), (-1318, 470), (-1331, 464)], [(-1372, 452), (-1356, 448), (-1346, 456), (-1350, 468), (-1366, 471)]],
    meadow=[[(-1303, 430), (-1290, 422), (-1264, 424), (-1240, 440), (-1214, 460), (-1220, 480), (-1260, 486), (-1290, 482), (-1300, 468)],
            [(-1475, 536), (-1403, 532), (-1379, 526), (-1184, 530), (-1188, 578), (-1304, 580), (-1363, 572), (-1403, 612), (-1459, 597)], [(-1451, 663), (-1343, 661), (-1340, 705), (-1447, 709)]],
    dry=[[(-1470, 272), (-1215, 272), (-1215, 294), (-1470, 294)]], bare=1)
