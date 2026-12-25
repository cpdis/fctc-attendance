"""What is really there along the parts of the lap that were never modelled: 538-1130, 1500-1715, 2197-3581, 3952-6056 and 6675-7301 metres
round, by the index of `path` in data/lap.json. Plain data to build from, for tools/world.py and src/sets/along.js.

Where it comes from: Google Street View (the path in July 2019, Jon Sanders Drive in January 2024), which was only looked at and written down in
our own words, with no picture kept or used; 155 photographs of the route, also only looked at; the map (OpenStreetMap, by way of Overture) and
the canopy heights in data/canopy-lake.npy. July is winter: greener and wetter than the middle of October, so colours here are already moved
towards October. Water stands about as high in October as in July.

Places are metres from the timber bridge, +x east, +z south. Left is the lake side, for the lap runs anticlockwise. Distances to the side are from
the middle of the path. They were read off the pictures by where things meet the ground, so they are good to about a fifth of their length.
Anything marked guess=True was not seen well enough to be sure of.

WATCH OUT: data/canopy-lake.npy ends at x = 300, but the lap reaches x = 368 between 4943 and 5290 metres. There are trees there all the same (see
SIDES and TREES). data/canopy-far10.npy covers it in cells of 5 m.
"""


def grow(density, height, from_, **kinds):
    """Trees beside the path: how close they stand, the height most of them reach, metres from the path to the first trunks, and shares by kind."""
    return dict(kinds=kinds, density=density, height=height, from_=from_)


NONE = dict(kinds={}, density='none', height=0, from_=None)

# ---------------------------------------------------------------- the path itself
# `line`: a painted line down the middle. `edge`: what the sides of it wear to.
WAY = [
    (468, 612, dict(surface='limestone', width=2.6, line=False, edge='ragged, grey dirt and thin grass', state='pale cream crushed limestone, firm, a few hollows; the lake is close on the left')),
    (612, 686, dict(surface='red asphalt', width=3.2, line=False, edge='clean, leaves along it', state='dull plum red, smooth, old')),
    (686, 1130, dict(surface='limestone', width=2.8, line=False, edge='half a metre to a metre of brown dirt each side', state='grey-cream, two faint wheel tracks, dark damp patches under the trees to 760, paler and drier in the open after 860')),
    (1500, 1715, dict(surface='limestone', width=3.2, line=False, edge='brown dirt, then grass', state='grey-cream with wheel tracks and shallow hollows; sweeps right round the south end of Floreat Lake from 1590 to 1630')),
    (2140, 2256, dict(surface='red asphalt', width=2.6, line=False, edge='a pale line of dry leaves; mower and car tracks in the grass on the left', state='brick red, plain, dry')),
    (2256, 3581, dict(surface='limestone', width=2.4, line=False, edge='a hand of reddish dirt and leaves, sharp against the lawn', state='cream, well kept, gently winding; puddles right across it at 3372-3384')),
    (3952, 4127, dict(surface='red asphalt', width=2.4, line=False, edge='pale flush kerb on the right to 4010, then dirt and thin grass', state='rust red, beside the end of a street, then alone')),
    (4127, 4586, dict(surface='asphalt', width=2.8, line=False, edge='a wide band of leaves and dirt on both sides', state='old blue-grey asphalt, a few patches and cracks')),
    (4586, 4850, dict(surface='asphalt', width=2.8, line=False, edge='a band of leaves', state='grey with a violet cast, long easy curves')),
    (4850, 5224, dict(surface='red asphalt', width=2.8, line=False, edge='bare dirt a hand to a foot wide', state='faded red going grey, cracks; dark plum red under the trees from 5080')),
    (5224, 5273, dict(surface='red asphalt', width=3.6, line=True, edge='pale flush edge strip', state='shared path of Jon Sanders Drive: deep plum red with a worn dashed line; the road is close on the right')),
    (5273, 5973, dict(surface='limestone', width=2.2, line=False, edge='bark and leaves run into it from both sides', state='really a dirt track: dark brown earth over old limestone, wet and rutted in the low parts (5400-5480), bark litter on it all the way')),
    (5973, 6126, dict(surface='limestone', width=2.0, line=False, edge='bark and leaves', state='the same dirt track, narrower, under tall trees')),
    (6606, 6745, dict(surface='red asphalt', width=3.4, line=True, edge='bark mulch on the left, flush kerb and the road on the right', state='shared path beside Jon Sanders Drive, faded red, dashed white line')),
    (6745, 6913, dict(surface='limestone', width=1.6, line=False, edge='none: leaves everywhere', state='really a dirt track through the trees, six to nine metres left of the shared path, covered in bark and leaves')),
    (6913, 7109, dict(surface='red asphalt', width=3.4, line=True, edge='sand and leaves on the left, white edge line and a pale kerb on the right', state='shared path beside Jon Sanders Drive, faded red and cracked, dashed white line')),
    (7109, 7371, dict(surface='limestone', width=1.9, line=False, edge='leaves', state='brown dirt path, firm, under leaning gums')),
]

# ---------------------------------------------------------------- both sides of it
# verge: what is beside the path at once, and how wide. near: what follows. then: what closes the view. lawn: how much of the open ground is mown.
# reeds, water: metres to the first reeds and to open water. long, shrubs: how much of the open ground they take.
SIDES = [
    # --- 538-1130: Popeye Lake, the red corner, the paperbarks and the first drain
    (538, 612, 'left', dict(verge=('thin grass', 1.5), near='knee-high coarse grass and a thin line of reeds at the water', then='open water, a dark line of trees on the far shore', lawn=.2, reeds=6, water=8, trees=NONE, under='long grass', long=.7, shrubs=.1, note='a shoulder of grass falls 1 m to the water; you look along the shore')),
    (538, 612, 'right', dict(verge=('dry dirt and leaves', .8), near='flat mown park', then='single dark gums at 60-90 m, houses behind', lawn=1, reeds=None, water=None, trees=grow('single', 11, 35, gum=.8, round=.2), under='mown grass', long=0, shrubs=0, note='wide and open: the last of the big lawn')),
    (612, 690, 'left', dict(verge=('sparse green weeds', 1.2), near='bare grey earth under old paperbarks', then='a wall of grey-green paperbark, open water in chinks between the trunks', lawn=0, reeds=None, water=9, trees=grow('closed', 8, 2.6, paperbark=.9, round=.1), under='litter', long=.15, shrubs=.2, note='foliage hangs to the ground; thick black trunks')),
    (612, 690, 'right', dict(verge=('dirt', .5), near='mown grass', then='small dark trees, a pale pipe rail where the path of the houses crosses the drain, houses', lawn=.9, reeds=None, water=26, trees=grow('single', 6, 8, round=.7, paperbark=.3), under='mown grass', long=.05, shrubs=.1, note='at 686 the red path goes straight on over the drain and the lap forks off left as limestone')),
    (690, 770, 'left', dict(verge=('dirt and short moss-green weeds', 1), near='bare earth, roots, heaps of dead grey branches', then='dark paperbarks, water glinting behind them', lawn=0, reeds=None, water=11, trees=grow('closed', 10, 2.2, paperbark=1), under='litter', long=.1, shrubs=.1, note='low twisted trunks lie along the ground, branches reach over the path')),
    (690, 770, 'right', dict(verge=('mown bank', 5), near='drain, 5-6 m of still dark water', then='more lawn, a loose row of paperbarks, houses beyond', lawn=.95, reeds=None, water=8, trees=grow('single', 8, 6, paperbark=.8, round=.2), under='mown grass', long=.15, shrubs=0, note='three or four big paperbarks stand on the edge of the water between 690 and 730; the drain bends away left with the path at 730')),
    (770, 880, 'left', dict(verge=('brown dirt', 1), near='mown grass', then='a grove of round paperbarks standing on lawn, bases bare', lawn=.95, reeds=None, water=None, trees=grow('loose', 8, 5, paperbark=.6, round=.4), under='mown grass', long=.05, shrubs=0, note='you can see in between the trunks; the grove ends in a single tree at 875')),
    (770, 880, 'right', dict(verge=('dirt then mown bank', 6), near='long green grass at the water', then='drain, 7-8 m wide, a mown strip, reeds, a few round trees', lawn=.8, reeds=22, water=10, trees=grow('single', 7, 7, round=.8, gum=.2), under='mown grass', long=.25, shrubs=0, note='one slim round tree right on the bank at 872')),
    (880, 1000, 'left', dict(verge=('mown', 4.5), near='a low bank of long green grass', then='bulrush, straw-brown, 2 m high, to the horizon; the city towers just show over it', lawn=.5, reeds=6, water=None, trees=NONE, under='mown grass', long=.3, shrubs=0, note='first wide open view: flat, all sky')),
    (880, 1000, 'right', dict(verge=('dirt and thin grass', 2), near='drain, open and wide here', then='a mown strip, reeds, single round trees', lawn=.5, reeds=28, water=5, trees=grow('single', 10, 4, gum=1), under='mown grass', long=.35, shrubs=0, note='at 948 one big weeping gum hangs right over path and water, 10 m, many stems: the mark of this stretch')),
    (1000, 1130, 'left', dict(verge=('mown, then dry tracks', 4), near='long green grass, half a metre', then='pale straw bulrush 2 m high, a few round trees over it', lawn=.45, reeds=5.5, water=None, trees=grow('single', 7, 45, round=1), under='mown grass', long=.3, shrubs=0, note='')),
    (1000, 1130, 'right', dict(verge=('mown bank', 3), near='rushes and weed trailing in the water', then='drain, 8-10 m, then a mown strip and low round trees, houses', lawn=.6, reeds=20, water=5, trees=grow('single', 8, 30, round=1), under='mown grass', long=.3, shrubs=0, note='the banks are ragged here: clumps of brown rush along both edges; from 1080 Floreat Lake opens behind the trees')),
    # --- 1500-1715: round the south end of Floreat Lake
    (1500, 1590, 'left', dict(verge=('green grass', 1.2), near='long soft green grass, knee-high', then='main drain, 10-12 m of grey water, a mown strip, reeds', lawn=.3, reeds=24, water=5, trees=grow('single', 7, 3.5, gum=1), under='long grass', long=.7, shrubs=0, note='one young gum with drooping leaves close on the left at 1503')),
    (1500, 1590, 'right', dict(verge=('dirt and tufts', 1), near='rough gold-green grass and humps, thigh-high', then='dead grey trunks, reeds, Floreat Lake', lawn=0, reeds=12, water=16, trees=grow('single', 5, 6, round=.6, gum=.4), under='long grass', long=.9, shrubs=.25, note='a bushy wattle at 1522, 5 m; a bare white dead tree at 1530 where a cormorant or a darter sits')),
    (1590, 1650, 'left', dict(verge=('dirt', .6), near='a mown corner', then='willows with bare yellow-brown whips and one big dead twisted tree over a backwater of the drain', lawn=.8, reeds=None, water=11, trees=grow('loose', 8, 9, round=1), under='mown grass', long=.15, shrubs=.1, note='the drain turns off left here; the only willows of the lap')),
    (1590, 1650, 'right', dict(verge=('dirt and thin grass', 1.2), near='a bank of long gold-green grass', then='round shrubs, straw reeds, Floreat Lake; the dirt mound shows ahead over the trees', lawn=.05, reeds=7, water=14, trees=NONE, under='long grass', long=.85, shrubs=.3, note='inside of the bend')),
    (1650, 1715, 'left', dict(verge=('short grass', .7), near='long green grass, half a metre', then='broken straw reeds with a dark pond behind, 25-40 m across, a hedge of trees beyond', lawn=.05, reeds=4, water=6, trees=NONE, under='long grass', long=.85, shrubs=.1, note='')),
    (1650, 1715, 'right', dict(verge=('dirt, one mown strip', 2.2), near='long pale grass', then='straw reeds in front of Floreat Lake, round trees and the mound', lawn=.3, reeds=6, water=13, trees=NONE, under='long grass', long=.65, shrubs=0, note='')),
    # --- 2197-3581: Maurice Hamer Park and the lawn along the west shore
    (2197, 2256, 'left', dict(verge=('thin green grass with wheel tracks', 5), near='a strip of long bright grass', then='a loose wood of small grey gums and paperbarks, standing water behind', lawn=.6, reeds=None, water=12, trees=grow('loose', 8, 6.5, paperbark=.5, gum=.5), under='mown grass', long=.25, shrubs=.05, note='')),
    (2197, 2256, 'right', dict(verge=('grass and leaves', 2), near='thin park grass, a wide puddle at 2212 in the wet months', then='spreading gums, houses of Halcyon Way', lawn=.85, reeds=None, water=None, trees=grow('loose', 9, 7, gum=.8, round=.2), under='mown grass', long=0, shrubs=0, note='fallen limbs under the big trees')),
    (2256, 2345, 'left', dict(verge=('mown', 5), near='shade, long grass at the foot of the trees', then='old paperbarks and big leaning gums at the water', lawn=.7, reeds=None, water=11, trees=grow('closed', 10, 6, gum=.55, paperbark=.45), under='mown grass', long=.25, shrubs=.05, note='at 2326 a great gum leans right over the path from 8 m away, its branches reach the other side')),
    (2256, 2345, 'right', dict(verge=('reddish dirt, then lawn', .6), near='wide smooth lawn', then='a dark orange-tinged tree, Lakeside Road, houses, the playground ahead', lawn=1, reeds=None, water=None, trees=grow('single', 10, 14, gum=.5, round=.5), under='mown grass', long=0, shrubs=0, note='')),
    (2345, 2455, 'left', dict(verge=('mown', 8), near='lawn under one or two gums', then='big dark shrubs and wattles at the shore, water and reeds in the gaps', lawn=.95, reeds=20, water=17, trees=grow('loose', 7, 4, gum=.5, round=.5), under='mown grass', long=.05, shrubs=.15, note='a gum spreads over the path at 2430')),
    (2345, 2455, 'right', dict(verge=('dirt and leaves', .7), near='lawn, the playground at 2391-2407', then='large spreading gums, the road', lawn=1, reeds=None, water=None, trees=grow('single', 12, 12, gum=.9, round=.1), under='mown grass', long=0, shrubs=0, note='')),
    (2455, 2600, 'left', dict(verge=('mown', 11), near='open lawn where ducks and wood ducks graze', then='a belt of straw bulrush with grey dead bushes, the lake behind', lawn=1, reeds=12, water=26, trees=grow('single', 4, 9, gum=1), under='mown grass', long=0, shrubs=.1, note='a few young staked gums')),
    (2455, 2600, 'right', dict(verge=('dirt', .5), near='wide lawn', then='one huge gum at 2556, 20 m high and as wide, dark round trees, red-roofed houses across the road', lawn=1, reeds=None, water=None, trees=grow('single', 16, 11, gum=.7, round=.3), under='mown grass', long=0, shrubs=0, note='')),
    (2600, 2700, 'left', dict(verge=('mown', 3), near='still dark water in a long pool along the path', then='straw bulrush from 13 m, single gums and round bushes in it', lawn=1, reeds=13, water=4, trees=grow('single', 6, 14, gum=.6, round=.4), under='mown grass', long=.1, shrubs=.1, note='the closest the water comes on the west side: reflections right beside you. In a dry year this pool is mud and grass')),
    (2600, 2700, 'right', dict(verge=('dirt', .6), near='wide lawn', then='a group of tall gums, a palm, clipped hedges, houses', lawn=1, reeds=None, water=None, trees=grow('single', 14, 18, gum=.8, round=.2), under='mown grass', long=0, shrubs=0, note='')),
    (2700, 2800, 'left', dict(verge=('mown', 9), near='lawn worn bare under a big she-oak', then='a flooded edge with straw reeds standing in it, open lake', lawn=1, reeds=16, water=10, trees=grow('single', 10, 4, round=.6, gum=.4), under='mown grass', long=0, shrubs=0, note='the she-oak at 2757 has a branch low across the view of the water')),
    (2700, 2800, 'right', dict(verge=('leaves', 1.2), near='lawn', then='slim gums in ones and twos, low houses', lawn=1, reeds=None, water=None, trees=grow('loose', 9, 7, gum=1), under='mown grass', long=0, shrubs=0, note='')),
    (2800, 2915, 'left', dict(verge=('mown', 6.5), near='the lawn runs down to the lake: no reeds at all', then='open water, a low bushy point at 60 m', lawn=1, reeds=None, water=7.5, trees=grow('single', 7, 5, gum=1), under='mown grass', long=0, shrubs=0, note='swans, ducks and coots come out onto the grass here; the widest plain view of water on the west side')),
    (2800, 2915, 'right', dict(verge=('reddish dirt', .5), near='lawn', then='two-storey brick and rendered houses across Lakeside Road, 45-55 m away', lawn=1, reeds=None, water=None, trees=grow('single', 11, 9, round=.7, gum=.3), under='mown grass', long=0, shrubs=0, note='')),
    (2915, 3040, 'left', dict(verge=('mown', 10), near='lawn', then='an avenue of slim gums, a dark bush at the shore, open water', lawn=1, reeds=None, water=12, trees=grow('loose', 9, 4, gum=.85, round=.15), under='mown grass', long=0, shrubs=.05, note='')),
    (2915, 3040, 'right', dict(verge=('leaves and dirt', 1.5), near='lawn, leaves under the trees', then='tall gums, a picnic table, the road', lawn=1, reeds=None, water=None, trees=grow('loose', 11, 6, gum=.9, round=.1), under='mown grass', long=0, shrubs=0, note='')),
    (3040, 3135, 'left', dict(verge=('mown', 14), near='lawn, a sawn stump', then='a shallow bay with mud banks and waders, dead bushes in it, reeds beyond', lawn=1, reeds=35, water=15, trees=grow('single', 6, 7, round=.6, gum=.4), under='mown grass', long=0, shrubs=.05, note='')),
    (3040, 3135, 'right', dict(verge=('dirt', .8), near='lawn', then='a clump of dark wattles close to the path at 3080, gums, the road', lawn=1, reeds=None, water=None, trees=grow('single', 7, 3, round=.6, gum=.4), under='mown grass', long=0, shrubs=.05, note='')),
    (3135, 3260, 'left', dict(verge=('mown', 9), near='picnic lawn: shelter, tables, a few play things', then='straw reeds and round bushes, a jetty, the lake', lawn=1, reeds=18, water=24, trees=grow('single', 9, 6, round=.7, gum=.3), under='mown grass', long=0, shrubs=.05, note='')),
    (3135, 3260, 'right', dict(verge=('dirt and needles', 1.2), near='bare ground under a row of great she-oaks', then='lawn, the road', lawn=.6, reeds=None, water=None, trees=grow('loose', 13, 5, round=.85, gum=.15), under='litter', long=0, shrubs=0, note='thick furrowed trunks, grey feathery crowns down to head height: a dark tunnel edge after all the lawn')),
    (3260, 3345, 'left', dict(verge=('mown', 6), near='damp lawn, bare earth in the shade', then='broken reeds with pools between them, bushes', lawn=.9, reeds=13, water=11, trees=grow('single', 8, 6, round=.6, gum=.4), under='mown grass', long=.05, shrubs=.05, note='')),
    (3260, 3345, 'right', dict(verge=('dirt', .8), near='grass', then='red asphalt car park behind a row of short posts, she-oaks and brick houses beyond', lawn=.95, reeds=None, water=None, trees=grow('single', 10, 6, gum=.8, round=.2), under='mown grass', long=0, shrubs=0, note='')),
    (3345, 3440, 'left', dict(verge=('mud and moss', 1), near='flooded paperbarks standing in tea-brown water', then='the lake through them', lawn=.05, reeds=None, water=2.5, trees=grow('closed', 7, 3, paperbark=.95, round=.05), under='weeds', long=.15, shrubs=.1, note='the path is almost at the level of the water')),
    (3345, 3440, 'right', dict(verge=('wet clay and leaves', 1.8), near='bark litter', then='a soft grey thicket of young paperbark and wattle, tall gums over it', lawn=.05, reeds=None, water=None, trees=grow('closed', 10, 5, paperbark=.45, gum=.35, round=.2), under='litter', long=.05, shrubs=.5, note='')),
    (3440, 3581, 'left', dict(verge=('short grass', 2), near='grass and leaves in shade', then='dark many-stemmed paperbarks and gums leaning to open water', lawn=.5, reeds=None, water=8, trees=grow('loose', 9, 3, paperbark=.5, gum=.5), under='mown grass', long=.05, shrubs=.05, note='silver water between black trunks all along')),
    (3440, 3581, 'right', dict(verge=('leaves', .8), near='thin green grass with fallen branches', then='an open wood of slim gums, houses through it', lawn=.4, reeds=None, water=None, trees=grow('loose', 12, 3, gum=.75, paperbark=.25), under='litter', long=.1, shrubs=.15, note='')),
    # --- 3952-6056: Whistler Cove, Moondine Park, the red-brick flats, then the dirt track up the east side
    (3952, 4012, 'left', dict(verge=('rough grass', 1), near='long green grass, a slope down', then='grey reeds and flooded meadow, tree line far off', lawn=.1, reeds=22, water=35, trees=grow('single', 15, 3, gum=1), under='long grass', long=.8, shrubs=.05, note='a clump of four or five great gums right at the path at 4000, 15 m, over path and street')),
    (3952, 4012, 'right', dict(verge=('flush kerb', .3), near='the end of Whistler Cove, reddish asphalt, parked cars', then='two-storey rendered houses behind low walls', lawn=0, reeds=None, water=None, trees=NONE, under='mown grass', long=0, shrubs=.1, note='')),
    (4012, 4127, 'left', dict(verge=('mown', 7), near='a mown slope', then='straw bulrush and dark round trees', lawn=1, reeds=7.5, water=13, trees=grow('single', 7, 8, round=.9, gum=.1), under='mown grass', long=.05, shrubs=.05, note='a big dome of wattle or paperbark at 4093')),
    (4012, 4127, 'right', dict(verge=('grass', 3), near='tall dark green steel fence', then='hard courts or a yard, long cream two-storey school-like block, orange-brick flats', lawn=.8, reeds=None, water=None, trees=NONE, under='mown grass', long=0, shrubs=0, note='')),
    (4127, 4262, 'left', dict(verge=('dirt and leaves', 1), near='park lawn', then='old gums and spreading wattles, a dark edge of trees at the reeds', lawn=1, reeds=30, water=36, trees=grow('single', 10, 4, gum=.7, round=.3), under='mown grass', long=0, shrubs=0, note='')),
    (4127, 4262, 'right', dict(verge=('grass', 3), near='lawn with stumps and short posts', then='Moondine Drive, orange-brick houses', lawn=1, reeds=None, water=None, trees=grow('single', 11, 4, gum=.8, round=.2), under='mown grass', long=0, shrubs=0, note='')),
    (4262, 4350, 'left', dict(verge=('leaves', 1), near='thin lawn in shade', then='broad old gums with limbs almost to the ground, lawn beyond', lawn=.8, reeds=None, water=60, trees=grow('loose', 12, 5, gum=.85, round=.15), under='litter', long=0, shrubs=.05, note='')),
    (4262, 4350, 'right', dict(verge=('leaves', 3), near='a row of short round posts', then='grey car park to 4312, then trees, Moondine Drive', lawn=.2, reeds=None, water=None, trees=grow('loose', 11, 7, gum=.9, round=.1), under='litter', long=0, shrubs=.1, note='')),
    (4350, 4470, 'left', dict(verge=('leaves', 1.6), near='lawn', then='scattered dark gums, a closed wood at 60 m', lawn=1, reeds=None, water=None, trees=grow('loose', 10, 5, gum=.8, round=.2), under='mown grass', long=0, shrubs=0, note='')),
    (4350, 4470, 'right', dict(verge=('leaves', 2), near='lawn', then='round trees, Moondine Drive with orange-brick units', lawn=1, reeds=None, water=None, trees=grow('loose', 8, 6, round=.5, gum=.5), under='mown grass', long=0, shrubs=0, note='')),
    (4470, 4600, 'left', dict(verge=('dirt', 1.5), near='lawn falling to a dark creek', then='pepper trees and a thicket on the drain, big gums', lawn=.8, reeds=None, water=22, trees=grow('loose', 10, 7, round=.6, gum=.4), under='mown grass', long=.05, shrubs=.1, note='')),
    (4470, 4600, 'right', dict(verge=('grass', 2.8), near='a row of squat square posts', then='Moondine Drive 6 m away, low orange-brick units, tall palms', lawn=1, reeds=None, water=None, trees=NONE, under='mown grass', long=0, shrubs=0, note='')),
    (4600, 4750, 'left', dict(verge=('leaves', 1), near='a wide field of mown grass, 60 m across', then='a dark line of trees along the drain and the reeds', lawn=1, reeds=None, water=None, trees=grow('single', 12, 14, gum=.6, round=.4), under='mown grass', long=0, shrubs=0, note='open as a football ground')),
    (4600, 4750, 'right', dict(verge=('leaves and dirt', 1), near='lawn', then='posts along the road at 12 m, the tavern and its car park at 4600-4640, three-storey red-brick flats', lawn=1, reeds=None, water=None, trees=grow('single', 14, 5, gum=1), under='mown grass', long=0, shrubs=0, note='')),
    (4750, 4860, 'left', dict(verge=('dirt', .5), near='wide lawn, dry patches', then='a closed belt of gums and she-oaks at 35-50 m', lawn=1, reeds=None, water=None, trees=grow('single', 13, 30, gum=.7, round=.3), under='mown grass', long=0, shrubs=0, note='')),
    (4750, 4860, 'right', dict(verge=('dirt', 1), near='grass', then='a great spreading gum at 4757, then cream three-storey flats with date palms, low brick walls', lawn=1, reeds=None, water=None, trees=grow('single', 13, 6, gum=.7, round=.3), under='mown grass', long=0, shrubs=.1, note='')),
    (4860, 5000, 'left', dict(verge=('dirt', .8), near='mown grass 20 m wide', then='a tall closed wood of straight gums, dark inside', lawn=1, reeds=None, water=None, trees=grow('closed', 14, 18, gum=.8, paperbark=.2), under='mown grass', long=0, shrubs=0, note='')),
    (4860, 5000, 'right', dict(verge=('grass', 5), near='grass', then='back fences: brick piers with black rails, then grey steel; brick flats and gardens', lawn=1, reeds=None, water=None, trees=grow('single', 9, 8, gum=.6, round=.4), under='mown grass', long=0, shrubs=.3, note='')),
    (5000, 5080, 'left', dict(verge=('mown', 5), near='tufts of long bright grass and ivy-green scrub', then='dark round trees, reeds behind them', lawn=.6, reeds=30, water=None, trees=grow('single', 9, 8, round=.5, gum=.5), under='mown grass', long=.35, shrubs=.25, note='')),
    (5000, 5080, 'right', dict(verge=('wet bare edge', 3), near='a dark pond right beside the path', then='tall pale-trunked paperbarks standing in it and in lawn, a street behind', lawn=.7, reeds=None, water=4, trees=grow('loose', 12, 6, paperbark=.9, gum=.1), under='mown grass', long=0, shrubs=0, note='black water with the trunks mirrored in it: flooded lawn in the wet months')),
    (5080, 5205, 'left', dict(verge=('dirt and short grass', 1.2), near='moss-green ground', then='huge many-stemmed paperbarks, shrubs', lawn=.1, reeds=None, water=None, trees=grow('closed', 11, 2.2, paperbark=.9, round=.1), under='litter', long=.2, shrubs=.25, note='flaking pale trunks as thick as a person is wide stand almost on the edge of the path')),
    (5080, 5205, 'right', dict(verge=('litter', 1.5), near='roots and litter', then='great paperbarks leaning over the path, a pond behind them', lawn=.1, reeds=None, water=11, trees=grow('closed', 11, 3.5, paperbark=.95, gum=.05), under='litter', long=.15, shrubs=.15, note='')),
    (5205, 5273, 'left', dict(verge=('mown and dusty', 7), near='lawn', then='three or four tall smooth-barked gums, straw reeds and dark trees behind', lawn=.9, reeds=28, water=None, trees=grow('single', 18, 6, gum=1), under='mown grass', long=.15, shrubs=0, note='')),
    (5205, 5273, 'right', dict(verge=('grass', 5), near='low log rail', then='Jon Sanders Drive: two lanes, a median with gums, two lanes, parkland', lawn=.8, reeds=None, water=None, trees=grow('single', 12, 20, gum=.9, round=.1), under='mown grass', long=0, shrubs=0, note='')),
    (5273, 5395, 'left', dict(verge=('bark and leaves', 1), near='long bright grass', then='reddish gum trunks, then reeds and a glimpse of water', lawn=0, reeds=12, water=16, trees=grow('closed', 16, 1.8, gum=.65, paperbark=.35), under='long grass', long=.8, shrubs=.1, note='')),
    (5273, 5395, 'right', dict(verge=('bark and leaves', 1.6), near='a tangle of grey fallen branches', then='leaning paperbarks, the road 25 m off beyond', lawn=0, reeds=None, water=None, trees=grow('closed', 18, 2, paperbark=.6, gum=.4), under='litter', long=.1, shrubs=.2, note='')),
    (5395, 5490, 'left', dict(verge=('grass tufts and mud', 1.5), near='roots, long grass', then='paperbarks with their feet in the lake, bright water behind', lawn=0, reeds=None, water=7, trees=grow('closed', 13, 2, paperbark=.95, gum=.05), under='litter', long=.45, shrubs=.05, note='')),
    (5395, 5490, 'right', dict(verge=('leaves and dead sticks', 1.8), near='fallen pale trunks', then='black swamp water under a low roof of paperbark', lawn=0, reeds=None, water=5, trees=grow('closed', 14, 2, paperbark=1), under='litter', long=.05, shrubs=.05, note='water on both sides: the path is a low causeway here. The map has no water on the right, so it must be added (see FLOOD)')),
    (5490, 5610, 'left', dict(verge=('bright low green', 2.5), near='ankle-high creeping green', then='leaning paperbarks, the lake 30 m off', lawn=0, reeds=None, water=31, trees=grow('closed', 11, 2.5, paperbark=.85, gum=.15), under='weeds', long=.35, shrubs=.15, note='')),
    (5490, 5610, 'right', dict(verge=('bark chips, then low green', 2), near='ankle-high creeping green', then='great paperbarks bent to the path, an open wood', lawn=0, reeds=None, water=None, trees=grow('closed', 13, 3, paperbark=.85, gum=.15), under='weeds', long=.3, shrubs=.15, note='')),
    (5610, 5720, 'left', dict(verge=('leaves', 1), near='grass, logs, dead branches', then='gums and paperbarks, dark shrubs, the lake 37 m off', lawn=0, reeds=None, water=37, trees=grow('closed', 16, 3, gum=.55, paperbark=.45), under='litter', long=.35, shrubs=.3, note='')),
    (5610, 5720, 'right', dict(verge=('bark and leaves', 2.5), near='sawn logs and split wood lying about', then='slim grey trunks over green grass, the road 40 m off', lawn=0, reeds=None, water=None, trees=grow('closed', 15, 2.5, paperbark=.55, gum=.45), under='litter', long=.3, shrubs=.1, note='')),
    (5720, 5820, 'left', dict(verge=('bark and leaves', 1.5), near='green grass and litter', then='gums, a thicket, the lake 60 m off', lawn=0, reeds=None, water=60, trees=grow('closed', 15, 3, gum=.6, paperbark=.4), under='litter', long=.3, shrubs=.25, note='')),
    (5720, 5820, 'right', dict(verge=('bark and leaves', 3), near='pine-coloured litter', then='the red shared path 1-6 m away, Jon Sanders Drive behind slim gums', lawn=0, reeds=None, water=None, trees=grow('loose', 13, 3, gum=.9, paperbark=.1), under='litter', long=.05, shrubs=.05, note='the track comes right up to the road here and turns away again')),
    (5820, 5920, 'left', dict(verge=('leaves', 1), near='long bright grass', then='low spreading paperbarks', lawn=0, reeds=None, water=45, trees=grow('closed', 13, 2, paperbark=.6, gum=.4), under='long grass', long=.75, shrubs=.15, note='')),
    (5820, 5920, 'right', dict(verge=('leaves', 1.2), near='an open meadow of bright knee-high grass', then='clumps of thin-stemmed gums, a white office block across the road', lawn=0, reeds=None, water=None, trees=grow('loose', 11, 1.8, gum=.85, paperbark=.15), under='long grass', long=.9, shrubs=0, note='a sunny gap after the dark wood')),
    (5920, 6056, 'left', dict(verge=('long green grass', 1.2), near='dense dark shrubs, waist to head high', then='water of Powis Lake 20-30 m off, seen in chinks', lawn=0, reeds=None, water=25, trees=grow('closed', 11, 2, gum=.5, paperbark=.4, round=.1), under='shrubs', long=.35, shrubs=.6, note='')),
    (5920, 6056, 'right', dict(verge=('bark and leaves', 2), near='litter, broken stumps, bright low grass', then='tall dark rough-barked gums, the road and a roundabout behind', lawn=0, reeds=None, water=None, trees=grow('loose', 14, 2.5, gum=.95, paperbark=.05), under='litter', long=.35, shrubs=.1, note='')),
    # --- 6675-7301: beside Jon Sanders Drive, in the trees and out again, to the pony paddock
    (6675, 6745, 'left', dict(verge=('bark mulch and thin grass', 2.5), near='a low wire fence, litter', then='a dark hedge of weeping wattle and gum, 9-12 m', lawn=.1, reeds=None, water=None, trees=grow('closed', 11, 5, round=.55, gum=.45), under='litter', long=.05, shrubs=.4, note='')),
    (6675, 6745, 'right', dict(verge=('white line and flush kerb', .3), near='Jon Sanders Drive, two lanes', then='mulched median with young gums, two lanes, car yards and brick offices', lawn=0, reeds=None, water=None, trees=grow('single', 9, 11, gum=1), under='litter', long=0, shrubs=0, note='')),
    (6745, 6830, 'left', dict(verge=('leaves and dead grass', 1.5), near='an old low wire fence on black steel pickets', then='an open wood of gums over bright grass, wet ground deeper in', lawn=0, reeds=None, water=None, trees=grow('closed', 12, 2.5, gum=.8, paperbark=.2), under='litter', long=.35, shrubs=.15, note='')),
    (6830, 6913, 'left', dict(verge=('leaves and dead grass', 1.5), near='an old low wire fence on black steel pickets', then='an open wood of gums over bright grass, wet ground deeper in', lawn=0, reeds=None, water=None, trees=grow('closed', 12, 2.5, gum=.8, paperbark=.2), under='litter', long=.35, shrubs=.15, note='')),
    (6745, 6830, 'right', dict(verge=('leaves', 1.2), near='bright green grass under big rough gums', then='the red shared path 6-9 m off, Jon Sanders Drive, glass offices', lawn=.1, reeds=None, water=None, trees=grow('loose', 11, 1.5, gum=1), under='long grass', long=.6, shrubs=.1, note='')),
    (6830, 6913, 'right', dict(verge=('leaves', 1.2), near='bright green grass under big rough gums', then='the red shared path 6-9 m off, Jon Sanders Drive, glass offices', lawn=.1, reeds=None, water=None, trees=grow('loose', 11, 1.5, gum=1), under='long grass', long=.6, shrubs=.1, note='')),
    (6913, 7030, 'left', dict(verge=('sand and leaves', 2.5), near='litter, ferny green', then='a leaning wall of gums and wattle', lawn=0, reeds=None, water=None, trees=grow('closed', 12, 4, gum=.7, round=.3), under='litter', long=.1, shrubs=.35, note='the trees lean out over the red path')),
    (6913, 7030, 'right', dict(verge=('white line and kerb', .4), near='Jon Sanders Drive', then='median with gums, car dealers with rows of cars', lawn=0, reeds=None, water=None, trees=grow('single', 10, 9, gum=1), under='litter', long=0, shrubs=0, note='Hasler Road joins on the far side at 6950')),
    (7030, 7109, 'left', dict(verge=('pale sand', 2), near='litter', then='wattles and shrubs, gums; the horse paddock behind a rail at the end', lawn=0, reeds=None, water=None, trees=grow('closed', 10, 4, gum=.6, round=.4), under='bare sand', long=.1, shrubs=.4, note='')),
    (7030, 7109, 'right', dict(verge=('white line and kerb', .4), near='Jon Sanders Drive', then='median with gums, a dealer\'s car park', lawn=0, reeds=None, water=None, trees=grow('single', 10, 9, gum=1), under='litter', long=0, shrubs=0, note='')),
    (7109, 7215, 'left', dict(verge=('long green grass', 2.5), near='bright knee-high grass, bare reddish shrubs', then='a grey thicket of paperbark, wet at its feet', lawn=0, reeds=None, water=None, trees=grow('closed', 12, 3, paperbark=.6, gum=.4), under='long grass', long=.65, shrubs=.3, note='')),
    (7109, 7215, 'right', dict(verge=('short green grass', 2), near='grass, shade', then='gums leaning over the path, a timber post-and-rail fence, the flat bright paddock', lawn=.3, reeds=None, water=None, trees=grow('loose', 11, 1.8, gum=1), under='mown grass', long=.3, shrubs=0, note='')),
    (7215, 7301, 'left', dict(verge=('leaves', 1), near='litter and grass', then='old paperbarks', lawn=0, reeds=None, water=None, trees=grow('closed', 13, 2, paperbark=.85, gum=.15), under='litter', long=.3, shrubs=.1, note='')),
    (7215, 7301, 'right', dict(verge=('leaves', 1), near='litter', then='a row of paperbarks, the paddock through them', lawn=0, reeds=None, water=None, trees=grow('closed', 12, 2, paperbark=.8, gum=.2), under='litter', long=.2, shrubs=.05, note='')),
]

# ---------------------------------------------------------------- the things that stand there
# off: metres from the middle of the path, always positive, on `side`. turn: the way its front faces, in degrees from north. Rows of posts and fences have a
# `path`; `step` is the distance between posts. dead=True: a tree without leaves. on_map=True: also on the map.
THINGS = [
    dict(kind='tree', s=872, side='right', off=5.5, at=[-991.4, -158.7], note='slim round-headed tree alone on the bank of the drain, 5 m'),
    dict(kind='tree', s=948, side='right', off=3.5, at=[-943.6, -106.2], note='big weeping gum with many stems on the bank of the drain, 10 m tall and as wide, its leaves hang to head height over the path'),
    dict(kind='tree', s=1503, side='left', off=3.6, at=[-1093.9, 387.2], note='young gum, 7 m, leaves drooping to the ground beside the path'),
    dict(kind='tree', s=1522, side='right', off=5.5, at=[-1109.7, 401.3], note='bushy wattle, 5 m, many thin stems from the ground'),
    dict(kind='tree', s=1530, side='right', off=14, at=[-1119.7, 405.5], dead=True, note='bare grey dead tree, 5 m, four or five limbs: a perch for cormorants and darters'),
    dict(kind='tree', s=1618, side='left', off=14, at=[-1148.4, 496.6], dead=True, note='big dead tree, 9 m, twisted grey limbs, willows with bare yellow-brown whips round it'),
    dict(kind='tree', s=2326, side='left', off=8.5, at=[-1438.4, 727.6], note='great gum leaning right over the path, trunk half a metre thick, branches over both sides, 11 m'),
    dict(kind='playground', s=2399, side='right', off=14, at=[-1405.0, 788.3], on_map=True, note='small playground on the lawn: low frame in blue with a red part, about 16 x 9 m'),
    dict(kind='tree', s=2556, side='right', off=16, at=[-1395.0, 937.3], note='the biggest gum of the west shore: 20 m high, crown 20 m wide, pale trunk'),
    dict(kind='tree', s=2757, side='left', off=4.5, at=[-1317.3, 1125.3], note='she-oak, 10 m, dark feathery crown, one long low branch towards the water'),
    dict(kind='bench', s=2759, side='left', off=5, at=[-1316.3, 1126.9], turn=71, note='timber bench under the she-oak, dark, seen from behind the trunk'),
    dict(kind='bench', s=2806, side='left', off=3, at=[-1306.6, 1173.7], turn=86, guess=True, note='blue-grey bench at the shore, just off the path'),
    dict(kind='tree', s=2866, side='left', off=7, at=[-1302.6, 1233.9], note='single gum on the open shore, 7 m'),
    dict(kind='table', s=2985, side='right', off=16, at=[-1287.8, 1354.3], turn=56, note='picnic table with fixed benches, grey, in the open lawn'),
    dict(kind='log', s=3063, side='left', off=7, at=[-1221.3, 1399.5], note='sawn stump, pale top, 45 cm high, 60 cm across'),
    dict(kind='shelter', s=3174, side='left', off=11.5, at=[-1143.4, 1472.2], turn=212, note='open picnic shelter: gable roof of brown-grey corrugated steel, about 5 x 4 m, eaves 2.1 m, on six dark green posts, low green rails between some; concrete floor'),
    dict(kind='table', s=3199, side='left', off=6, at=[-1125.8, 1493.0], turn=223, note='long grey concrete picnic table with two benches'),
    dict(kind='table', s=3206, side='left', off=4, at=[-1122.0, 1499.4], turn=225, note='second picnic table, the same'),
    dict(kind='rock', s=3209, side='right', off=1.8, at=[-1124.0, 1505.6], note='low blocks of pale limestone at the edge of the path'),
    dict(kind='sign', s=3278, side='right', off=4.8, at=[-1065.5, 1542.3], turn=266, note='back of a square sign on a round grey steel pole, 2.4 m, grey plate 45 cm'),
    dict(kind='bollard', s=3280, side='right', off=7.5, path=[[-1063.2, 1544.8], [-1056.9, 1544.1], [-1050.9, 1543.3], [-1045.1, 1542.5], [-1039.4, 1541.9], [-1033.8, 1541.6]], s1=3312, step=1.8, note='short round timber posts, 60 cm high, along the edge of the car park, a gap for walkers'),
    dict(kind='bin', s=3284, side='right', off=4.2, at=[-1059.4, 1541.1], turn=354, note='dark green wheelie bin beside a post'),
    dict(kind='rock', s=3300, side='right', off=19, at=[-1041.7, 1553.7], note='limestone boulder, 1 m, in the car park bed'),
    dict(kind='log', s=3380, side='left', off=8, at=[-968.5, 1507.2], note='an old squared timber rail, 4 m long, grey, lying in the water at the edge'),
    dict(kind='kerb', s=3952, side='right', off=1.4, path=[[-486.5, 1625.3], [-478.6, 1625.3], [-470.7, 1626.1], [-462.8, 1627.1], [-454.8, 1628.1], [-446.7, 1628.6], [-438.6, 1628.5], [-430.6, 1627.9], [-428.6, 1627.7]], s1=4010, note='pale concrete kerb, flush, between the red path and the street; the path is level with the road'),
    dict(kind='lamp', s=3996, side='right', off=9, at=[-442.6, 1636.2], turn=359, note='street lamp, single curved arm, galvanised, 7 m'),
    dict(kind='tree', s=4000, side='left', off=3.2, at=[-438.8, 1623.9], note='clump of four or five big gums from one foot, 15 m, over path and street'),
    dict(kind='fence', s=4063, side='right', off=4.5, path=[[-375.9, 1629.4], [-367.9, 1629.6], [-359.9, 1629.7], [-351.8, 1629.7], [-343.7, 1629.6], [-335.5, 1629.2], [-327.4, 1628.6], [-319.2, 1627.6], [-315.1, 1626.9]], s1=4123, note='steel palisade fence, dark green, 2.4 m high, flat pales 7 cm wide every 14 cm with split spiked tops, two rails'),
    dict(kind='bollard', s=4200, side='right', off=11, path=[[-243.7, 1591.3], [-239.6, 1587.3], [-235.5, 1583.5], [-231.3, 1580.0], [-227.0, 1576.7], [-222.7, 1573.8]], s1=4232, step=3, note='short old timber posts in a curve on the lawn, 50 cm, some leaning'),
    dict(kind='log', s=4205, side='right', off=10, at=[-241.0, 1587.3], note='sawn stump, 90 cm high, 60 cm across, rough'),
    dict(kind='bollard', s=4262, side='right', off=4.6, path=[[-197.7, 1555.6], [-192.0, 1553.6], [-186.4, 1551.6], [-180.7, 1549.6], [-175.0, 1547.3], [-169.3, 1545.0], [-163.7, 1542.4], [-158.2, 1539.7], [-152.9, 1537.0]], s1=4312, step=2.2, note='short round timber posts, 60 cm high, 20 cm thick, grey-brown with dark tops, along the car park'),
    dict(kind='sign', s=4289, side='right', off=2.1, at=[-173.1, 1543.9], turn=337, on_map=True, guess=True, note='information board about wildlife, on the map'),
    dict(kind='bollard', s=4472, side='right', off=4.1, path=[[-18.2, 1479.7], [-12.0, 1481.1], [-5.3, 1481.6], [1.4, 1480.8], [7.8, 1479.0], [13.7, 1476.3], [19.2, 1473.0], [24.3, 1469.5], [29.1, 1465.9], [33.9, 1462.3], [38.7, 1458.8], [43.6, 1455.4], [48.6, 1451.8], [53.6, 1447.9], [58.2, 1443.3]], s1=4560, step=2.6, note='squat square timber posts, 55 cm high, 18 cm wide, dark, tops bleached, between grass and road'),
    dict(kind='bin', s=4514, side='left', off=4.2, at=[19.4, 1462.8], turn=144, note='dark green bin on a post under the pepper tree'),
    dict(kind='tree', s=4522, side='left', off=7.5, at=[23.8, 1455.4], note='pepper tree, 11 m, wide round crown, weeping twigs, thick forked trunk'),
    dict(kind='bench', s=4524, side='left', off=12, at=[22.7, 1450.6], turn=323, note='dark bench under the pepper tree, looking over the lawn to the creek'),
    dict(kind='bollard', s=4640, side='right', off=12.5, path=[[106.7, 1385.0], [112.1, 1382.1], [117.5, 1378.9], [123.2, 1375.4], [128.8, 1371.3], [134.2, 1366.6], [139.0, 1361.7], [143.3, 1356.8], [147.4, 1351.9], [151.1, 1347.0], [154.8, 1342.3], [158.5, 1337.5], [162.1, 1332.8], [165.9, 1328.0], [169.6, 1323.1], [173.2, 1318.3], [176.8, 1313.4], [180.4, 1308.4], [184.0, 1303.3], [187.4, 1298.1], [190.9, 1292.9]], s1=4760, step=3, note='the same squat timber posts along Moondine Drive'),
    dict(kind='tree', s=4757, side='right', off=5, at=[182.9, 1291.4], note='spreading gum clump, 13 m high and wider than that, the only tree on the field side of the road'),
    dict(kind='wall', s=4818, side='right', off=15, path=[[222.7, 1249.1], [226.9, 1245.7], [231.8, 1243.2], [238.3, 1240.7], [246.2, 1237.9]], s1=4850, note='low red-brown brick wall, 90 cm, piers to 1.2 m, in front of cream flats with date palms'),
    dict(kind='fence', s=4893, side='right', off=10.5, path=[[276.6, 1195.7], [279.3, 1188.8], [282.4, 1181.9], [285.9, 1175.1], [289.6, 1168.2], [293.5, 1161.3], [297.5, 1154.2], [301.4, 1147.0], [305.1, 1139.4], [305.5, 1138.4]], s1=4958, note='back fences of flats: red-orange brick piers 40 cm square and 1.7 m high every 3 m on a low brick footing, black steel bars between'),
    dict(kind='fence', s=4960, side='right', off=12, path=[[307.8, 1137.0], [311.0, 1129.0], [313.8, 1121.1], [316.3, 1113.7], [318.8, 1106.8], [319.5, 1105.3]], s1=4994, note='pale grey steel sheet fence, 1.8 m'),
    dict(kind='rail', s=5221, side='left', off=2.2, at=[358.6, 893.6], turn=5, note='hoop rail across the inside of the corner, round steel, bent like a U, 1.1 m high and 2 m long, painted in red and yellow bands'),
    dict(kind='fence', s=5226, side='right', off=8.5, path=[[369.8, 889.7], [370.6, 881.8], [371.4, 873.2], [370.3, 862.4], [363.7, 852.3], [356.4, 846.8], [351.9, 843.4]], s1=5272, note='log rail: one round brown rail 40 cm off the ground on short posts every 3 m, in lengths of 6 m with gaps between'),
    dict(kind='lamp', s=5262, side='right', off=11, at=[361.3, 847.2], turn=217, note='street light of Jon Sanders Drive, tall, single straight arm, galvanised, 10 m'),
    dict(kind='log', s=5648, side='left', off=9, at=[144.9, 626.2], note='fallen trunk, 5 m, reddish, bark half off'),
    dict(kind='log', s=5652, side='right', off=3.2, at=[156.8, 621.3], note='heap of split pale wood and bark on the litter'),
    dict(kind='log', s=5970, side='right', off=4.5, at=[164.0, 352.5], note='two bare grey stumps, 2.5 m and 1.2 m, cut clean, from one foot'),
    dict(kind='sign', s=6692, side='left', off=2.4, at=[-112.9, -229.6], turn=314, note='way sign: a leaning slab of rust-brown steel, 1.1 m high and 60 cm wide, with a lime green plate on the side you see as you come the other way'),
    dict(kind='fence', s=6700, side='left', off=5.5, path=[[-120.9, -232.9], [-126.7, -238.6], [-132.3, -244.6], [-137.7, -250.6], [-142.7, -255.8], [-148.6, -259.8], [-152.9, -262.3]], s1=6745, note='low wire fence at the edge of the trees: dark steel pickets 1.1 m high every 4 m, two or three slack wires'),
    dict(kind='fence', s=6760, side='left', off=2.1, path=[[-163.5, -274.2], [-169.6, -279.5], [-175.7, -284.6], [-181.8, -289.6], [-188.2, -294.0], [-195.0, -297.8], [-202.2, -300.8], [-209.7, -303.3], [-217.4, -305.7], [-225.0, -308.2], [-232.6, -311.1], [-240.0, -314.5], [-247.2, -318.4], [-254.1, -322.4], [-260.9, -326.6], [-267.8, -330.5], [-274.8, -334.4], [-281.8, -338.2], [-288.8, -342.3], [-295.6, -346.7]], s1=6912, note='the same old wire fence close beside the track, black steel pickets 1.1 m high every 4 to 5 m, wires low or gone, dead grass in it'),
    dict(kind='lamp', s=6906, side='right', off=14, at=[-282.0, -357.0], turn=212, note='street light of Jon Sanders Drive, single arm, 10 m'),
]

# Water that the map does not have, as polygons: it is there from winter to late spring, and dark.
FLOOD = [
    dict(s=(2600, 2700), side='left', near=4, far=12, note='long pool between lawn and reeds'),
    dict(s=(3345, 3425), side='left', near=2.5, far=17, note='tea-brown water among the paperbarks, joins the lake'),
    dict(s=(5008, 5075), side='right', near=4, far=22, note='shallow black pond, pale paperbarks standing in it'),
    dict(s=(5400, 5485), side='right', near=5, far=20, note='black swamp water under low paperbarks'),
]

# ---------------------------------------------------------------- how it looks: the same numbers as in the old stretches (see tools/stretches/common.py)
# green: how green the wild ground is. rough: 0 mown, 1 wild. straw: bulrush, 0 this year's green, 1 last year's brown. gold: how dry the long grass is.
# bare: bare sand on steep ground. turf: 0 bark litter beside the path, 1 pale limestone and dry flattened grass. puddles: how full the hollows are.
def look(green, rough, straw, gold, bare, turf, puddles):
    return dict(green=green, rough=rough, straw=straw, gold=gold, bare=bare, turf=turf, puddles=puddles)


NATURE = [
    (538, look(.34, .2, .45, .4, 0, 1, 0)), (612, look(.3, .5, .45, .35, 0, .4, .1)), (690, look(.35, .6, .5, .3, 0, .3, .25)), (770, look(.4, .4, .55, .35, 0, .7, .1)),
    (880, look(.35, .8, .62, .5, 0, 1, 0)), (1130, look(.28, 1, .62, .75, 0, 1, 0)),
    (1500, look(.28, 1, .62, .7, 0, 1, 0)), (1590, look(.32, .8, .62, .55, 0, 1, .05)), (1650, look(.3, .9, .62, .5, 0, 1, .05)), (1715, look(.2, .8, .62, .6, .6, 1, 0)),
    (2197, look(.35, .6, .5, .3, .2, .7, .3)), (2256, look(.45, .1, .5, .3, 0, 1, .1)), (2455, look(.5, 0, .6, .4, 0, 1, 0)), (2650, look(.5, 0, .62, .35, 0, 1, .15)), (2850, look(.5, 0, .5, .3, 0, 1, 0)),
    (3040, look(.48, 0, .5, .35, 0, 1, .05)), (3160, look(.42, .1, .55, .35, 0, .8, 0)), (3300, look(.42, .1, .55, .35, 0, 1, .15)), (3390, look(.3, .9, .45, .2, 0, .4, .8)), (3500, look(.35, .5, .4, .25, 0, .6, .15)), (3581, look(.3, .2, .35, .3, 0, .8, .1)),
    (3952, look(.45, .7, .45, .25, 0, .8, .05)), (4060, look(.45, .2, .6, .35, 0, 1, 0)), (4180, look(.45, 0, .6, .35, 0, .8, 0)), (4300, look(.38, .2, .6, .35, 0, .4, 0)), (4500, look(.45, 0, .5, .35, 0, .8, 0)),
    (4700, look(.42, 0, .5, .45, 0, 1, 0)), (4900, look(.42, .1, .5, .4, 0, .9, 0)), (5040, look(.45, .3, .5, .3, 0, .7, .3)), (5140, look(.4, .8, .5, .25, 0, .2, .1)), (5240, look(.4, .3, .55, .45, 0, .8, 0)),
    (5300, look(.45, 1, .5, .2, 0, 0, .15)), (5440, look(.3, 1, .5, .15, 0, 0, .8)), (5550, look(.6, 1, .5, .1, 0, 0, .25)), (5680, look(.35, 1, .5, .2, 0, 0, .1)), (5770, look(.3, 1, .5, .3, 0, 0, 0)), (5870, look(.6, 1, .5, .15, 0, .1, .1)),
    (5980, look(.35, 1, .5, .1, 0, 0, .3)), (6056, look(.1, 1, .5, .1, 0, 0, .55)),
    (6675, look(.25, .9, .5, .3, 0, .1, 0)), (6800, look(.45, 1, .5, .35, 0, 0, .1)), (6913, look(.3, 1, .5, .4, .1, .2, 0)), (7070, look(.25, 1, .5, .45, .3, .5, 0)), (7160, look(.55, 1, .5, .2, 0, .2, .1)), (7301, look(.5, 1, .5, .15, 0, .1, .3)),
]

# ---------------------------------------------------------------- what you see beyond, by compass
VIEWS = [
    (575, 'left', 'open water of Popeye Lake to the east and south-east, a low dark line of trees on the far shore'),
    (940, 'left', 'the widest reed view of the lap: flat straw reeds from east to south, the towers of the city small on the skyline, 125 to 135 degrees'),
    (1100, 'right', 'Floreat Lake, houses behind it to the west'),
    (1640, 'right', 'the dirt mound, long and dark green, over the reeds to the north-west and west'),
    (2640, 'left', 'reeds and lake to the east; nothing built shows over them'),
    (2850, 'left', 'open lake from north-east to south-east, trees on the horizon, no houses; behind you to the right, roofs along Lakeside Road'),
    (3060, 'left', 'a bay of still water with dead trees in it, east and north-east'),
    (4070, 'left', 'reeds to the north, a far line of trees; on the right flats and a long cream block'),
    (4700, 'left', 'no lake at all: a dark line of trees along the drain, north-west'),
    (5230, 'right', 'Jon Sanders Drive and open parkland to the north'),
    (5430, 'left', 'the lake to the west, bright between black trunks: the low sun comes from the right, through the trees'),
    (5870, 'right', 'the sun comes in low from the east across the meadow and the road; a white office block beyond'),
    (6890, 'right', 'six-storey glass office block with blue and white bands across the road, to the north'),
    (7150, 'right', 'the flat paddock, bright green, trees round it, north-west'),
]

# ---------------------------------------------------------------- the places worth slowing down for, in the order you reach them
SIGHTS = [
    (730, 'Paperbark corner', 'the path leaves the red asphalt and bends between old paperbarks lying on their elbows and a still drain'),
    (948, 'The weeping gum', 'one great gum hangs over path and water on the right; on the left nothing but reeds, sky and the towers of the city'),
    (1610, 'The willow bend', 'bare willows and a big dead tree on the left, a wide right turn round the end of Floreat Lake, the mound ahead'),
    (2326, 'The leaning gum', 'you run under a trunk that leans across the whole path, out of the wood and into the park, with the lake opening ahead'),
    (2850, 'Swan lawn', 'the grass runs straight into the open lake: birds on it, no reeds, the widest water of the west shore'),
    (3174, 'The picnic shelter', 'green shelter, tables and a row of huge dark she-oaks with trunks like old ropes'),
    (3380, 'The flooded paperbarks', 'brown water on the left at the level of the path, puddles right across it, trunks mirrored'),
    (4290, 'Moondine gums', 'broad old gums with their limbs almost on the ground beside the little car park'),
    (4757, 'The lone gum', 'a wide-open field, and one enormous spreading tree beside the road'),
    (5040, 'The mirror pond', 'black water close on the right with pale trunks standing in it'),
    (5120, 'The paperbark gate', 'the red path squeezes between the biggest paperbarks of the lap, bark hanging off in sheets'),
    (5440, 'The causeway', 'a muddy track with black swamp on the right and the lake on the left, under a low roof of branches'),
]

# ---------------------------------------------------------------- what each part rests on
CHECKED = {}
