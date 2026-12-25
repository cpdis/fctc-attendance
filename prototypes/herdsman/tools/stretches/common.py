"""What the places share: the way out of the door, and names for paving.

What a place's PLACE may say, all of it optional, in world metres:
  wide     half the width that is worn bare.   side_narrow  how much narrower the way to the side is.   trods  lines worn by feet, one foot wide.
  rough    1: the open ground is wild. Left out, it is mown.   green  how green the wild ground is, 0 to 1.
  long     (by a drain, by a lake) metres of long soft grass at the water. One number does both.
  gold     how dry that grass is, 0 green to 1 straw. It is always greener at the waterline.
  straw    bulrush colour, 0 this year's green to 1 last year's mauve-brown. .6 to .7 suits July to October.
  edge     single reeds along every wet edge, 0 to 1. Beds on the map are always planted.
  shrub    saltbush and low coastal shrubs, silver and green: [(how much 0..1, polygon)] or [(how much, line, width)].
  cover    round-leaved green creeper at ankle height: asks like `shrub`.   creep  drifts of it under the trees near the path, 0 to 1.
  limbs    fallen grey branches under trees, 0 to 1.   puddles  how full the pools are, 0 to 1.
  turf     0 bark litter by the path, as in the woods; 1 dry flattened grass and pale limestone (the default).
  bare     bare sand on steep ground, 0 to 1.   mist, haze  more or less of each.
  mix      (gums, paperbarks) as shares of the trees; the rest are domes.   domes  past so many metres from the path a paperbark is a plain dome.
  apart    (near the path, to 36 m, beyond) metres between trunks.
  flood, dry    polygons that are water, or are not, whatever the map says.   meadow  polygons of wet grass where the map has reeds.
  clear    polygons where the tall trees are left out.
  pave     [(what, polygon)] or [(what, line, width)], the later over the earlier.   islands  polygons left out of it.
  own      [(wall height, outline)]: buildings that a set models itself. Here they only throw shade. See OWN in looks.py.
"""

# From the warehouse door to the lake path, the way the club runs it: down the lane, over Pearson Way and both halves of Jon Sanders Drive, left
# along the red path, right down the car park's own road, and out at the bottom of it onto the trail. Six recorded Wednesdays agree on it.
APPROACH = [(-952.9, -759.7), (-949, -759.3), (-945.4, -758.2), (-943.1, -757.4), (-941.6, -756.6), (-940.8, -755.1), (-940.6, -752.8), (-940.8, -748), (-941, -740), (-940.4, -733), (-936.5, -725), (-930.4, -718.4), (-924.8, -711.2),
            (-921.4, -703.6), (-917.6, -697), (-912.4, -689.4), (-907, -682), (-902.4, -676), (-897.2, -672.3), (-889.6, -670.6), (-880, -669.3), (-870, -667.7),
            (-860, -665.5), (-851, -662.9), (-844.4, -659.2), (-840.6, -653.4), (-839.6, -646), (-840.6, -638), (-843.4, -630), (-846.8, -622.4), (-850, -615), (-854.4, -607.6), (-861.4, -603.2)]
# Coming home you turn up that road straight off the trail, before the car park.
TURN = [(-829.5, -598.6), (-838, -601.4), (-845, -607)]
# Where the approach meets the Cup track, in metres along that.
JOIN = 28

ASPHALT, RED, CONCRETE, SAND, BARK = 0, 64, 128, 192, 255
BROWN = 72  # a street of red-brown bitumen, with a kerb
