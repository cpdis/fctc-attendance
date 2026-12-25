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
  mix      (gums, paperbarks) as shares of the trees; the rest are domes.   plant  puts in one: (x, z, height, kind).
  birds    [(kind, metres along the path, metres to its right, how many)]. On foot: swamphen, ibis, egret. On the water, well out
           from the bank: coot, duck, pelican, swans. Left of the path is less than nothing. See src/creatures.js.
The way through:
  centre, run   the middle of the square, and where the stretch starts and ends along the Cup track. None: the door, or the end of the lap.
  wide     half the width that is worn bare.   ease  how far the line may leave the recording to run smooth.
  follow   [(from, to, line)]: the map's own line for the path where the recording strays from it, in metres along the Cup track.
  path     the whole way through, one point a metre, with `ends` (start, end) on it, where the Cup track is not good enough at all.
  side     a way you can take and come back by, with `at_side` for what it is called.   side_narrow  how much narrower than the path it is.
  trods    lines worn by feet, one foot wide.   unworn  polygons of mown grass that the path has not worn.
  signs    [(metres along the path, 1 right or -1 left)]. The path begins 70 m before the run does.
The shape of the ground, the water and the trees:
  drain    (half width, its name on the map), moved sideways by `shift`.   only_named  leaves out the drains without a name.
  stream   [(line, half width)]: a creek the map does not have.
  flood, dry    polygons that are water, or are not, whatever the map says.   isles  [(x, z, radius)]: humps of roots and reeds in open water.
  meadow   polygons of wet grass where the map has reeds.   reed_gap  metres from the path to the first reeds.
  beds     [(deep, polygon)]: reeds the map leaves out, from the shore to so many metres into the water.
  rise     (height, from, to): the land climbs away from the water.   bumps  how uneven it is.   mound  line, width and height of a heap.
  decks    boards: points, width, y. `bank` 'start' heaps earth against the first end only, and `over` leaves the ground under it dry.
  clear    polygons where the tall trees are left out.   treeless  polygons without a trunk, but still in the shade of the trees round them.
  creep    drifts of the creeper of `cover` under the trees near the path, 0 to 1.
  apart    (near the path, to 36 m, beyond) metres between trunks.   domes  past so many metres from the path a paperbark is a plain dome.
Paving and buildings:
  pave     [(what, polygon)] or [(what, line, width)], the later over the earlier.   islands  polygons left out of it.   kerb  how high its edge stands.
  drawn_roads   True: only what `pave` says, nothing from the map.   no_roads  kinds of road on the map to leave out.
  own      [(wall height, outline)]: buildings that a set models itself. Here they only throw shade. See OWN in looks.py.
  props    anything else a set wants to know, handed on as it is.
The light:
  sun      (azimuth, height) in degrees, if not the real one.   light  colours of its own, by the names in src/light.js.   dim  how far the eye opens, 1 for the usual.
Lamps are not here: a set hands them back as `lamps`: [{at: [x, y, z], col: [r, g, b], reach}], see src/lamps.js.
"""
import math

# From the warehouse door to the lake path, the way the club runs it: down the lane, over Pearson Way and both halves of Jon Sanders Drive, left
# along the red path, right down the car park's own road, and out at the bottom of it onto the trail. Six recorded Wednesdays agree on it.
APPROACH = [(-952.9, -759.7), (-949, -759.3), (-945.4, -758.2), (-943.1, -757.4), (-941.6, -756.6), (-940.8, -755.1), (-940.6, -752.8), (-940.8, -748), (-941, -740), (-940.4, -733), (-936.5, -725), (-930.4, -718.4), (-924.8, -711.2),
            (-921.4, -703.6), (-917.6, -697), (-912.4, -689.4), (-907, -682), (-902.4, -676), (-897.2, -672.3), (-889.6, -670.6), (-880, -669.3), (-870, -667.7),
            (-860, -665.5), (-851, -662.9), (-844.4, -659.2), (-840.6, -653.4), (-839.6, -646), (-840.6, -638), (-843.4, -630), (-846.8, -622.4), (-850, -615), (-854.4, -607.6), (-861.4, -603.2)]
# Coming home you turn up that road straight off the trail, before the car park.
TURN = [(-829.5, -598.6), (-838, -601.4), (-845, -607)]
# Where the approach meets the Cup track, and how far that is from the door.
JOIN, WALK = 28, 0
WALK = round(sum(math.dist(p, q) for p, q in zip(APPROACH, APPROACH[1:] + [(-871, -601.7)])))


def lap_at(cup_s):
    """Metres run since the door."""
    return cup_s - JOIN + WALK


def clock(metres):
    """Minutes past midnight. Away at half past five and a bit, 6:11 per km, at the timber bridge by 6:12."""
    return 332.5 + metres / 1000 * 6.182


ASPHALT, RED, CONCRETE, SAND, BARK = 0, 64, 128, 192, 255
BROWN = 72  # a street of red-brown bitumen, with a kerb
# A dome of leaves stands down to the grass (ROUND) or on a trunk you can see (CLEAR).
PAPERBARK, GUM, ROUND, CLEAR = 0, 1, 2, 3
