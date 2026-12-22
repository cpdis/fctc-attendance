"""What every stretch shares: the way out of the door, the clock, and names for paving and trees.

What grows and lies on the ground, all optional, in a stretch's PLACE. Places are in world metres, as for `grass`.
  rough    1: the open ground is wild unless `grass` says otherwise. Left out, it is mown.
  mow      True: with `rough`, whatever is not long grass, reeds or trees is still mown (canal banks, park edges).
  green    how green the wild ground is, 0 to 1.
  long     (by a drain, by a lake) metres of long soft grass, 0.4 to 0.8 m tall, at the water. One number does both.
  longs    more long grass: [(how much 0..1, polygon)] or [(how much, line, width)].
  gold     how dry that grass is, 0 green to 1 straw. It is always greener at the waterline.
  straw    bulrush colour, 0 this year's green to 1 last year's mauve-brown. .6 to .7 suits July to October.
  edge     single reeds along every wet edge, 0 to 1. Beds on the map are always planted.
  shrub    saltbush and low coastal shrubs, silver and green: asks like `longs`.
  cover    round-leaved green creeper at ankle height: asks like `longs`.
  limbs    fallen grey branches under trees, 0 to 1.
  turf     0 bark litter by the path, as in the woods; 1 dry flattened grass and pale limestone (the default).
  pools    where water stands: asks like `longs`.   puddles  how full those are, 0 to 1.
  bare     bare sand on steep ground, 0 to 1.   mist, haze  more or less of each.
  mix, far (gums, paperbarks) as shares of the trees near and far; the rest are domes. `plant` puts in one: (x, z, height, kind).
  birds    [(kind, metres along the path, metres to its right, how many)]. On foot: swamphen, ibis, egret. On the water, well out
           from the bank: coot, duck, pelican, swans. Left of the path is less than nothing. See src/creatures.js.
The shape of the ground, the water and the trees, again all optional:
  path     the way through, one point a metre, with `ends` (start, end) on it, where the Cup track is not good enough.
  stream   [(line, half width)]: a creek the map does not have.
  beds     [(deep, polygon)]: reeds the map leaves out, from the shore to so many metres into the water.
  clear    polygons where the tall trees are left out.   keep  polygons without a trunk, but still in the shade of the trees round them.
  creep    drifts of the creeper of `cover` under the trees near the path, 0 to 1.
  apart    (near the path, to 36 m, beyond) metres between trunks.   domes  past so many metres from the path a paperbark is a plain dome.
  decks    boards: points, width, y. `bank` 'start' heaps earth against the first end only, and `over` leaves the ground under it dry.
Lamps are not here: a set hands them back as `lamps`: [{at: [x, y, z], col: [r, g, b], reach}], see src/lamps.js.
"""

# From the warehouse door to the lake path, as Colin drew it: down the lane, across Pearson Way, over Jon Sanders Drive.
APPROACH = [(-942.5, -766), (-941.3, -760), (-940.9, -750), (-941, -740), (-940.4, -733), (-936.5, -725), (-930.4, -718.4), (-924.8, -711.2),
            (-921.2, -703.6), (-916.9, -697), (-910.9, -689.2), (-904, -681), (-898.5, -672.5), (-895, -663), (-892, -650), (-890.3, -638), (-890.8, -625),
            (-896, -613), (-902.6, -604)]
# Where the approach meets the Cup track, and how far that is from the door.
JOIN, WALK = 66, 186


def lap_at(cup_s):
    """Metres run since the door."""
    return cup_s - JOIN + WALK


def clock(metres):
    """Minutes past midnight. Away at half past five and a bit, 6:11 per km, at the timber bridge by 6:12."""
    return 332.5 + metres / 1000 * 6.182


ASPHALT, RED, CONCRETE, SAND, BARK = 0, 64, 128, 192, 255
# A dome of leaves stands down to the grass (ROUND) or on a trunk you can see (CLEAR).
PAPERBARK, GUM, ROUND, CLEAR = 0, 1, 2, 3
