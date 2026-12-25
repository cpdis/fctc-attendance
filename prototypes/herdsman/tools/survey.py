"""What is really there along the parts of the lap that were never modelled: 538-1130, 1500-1715, 2197-3581, 3952-6056 and 6675-7301 metres
round. Plain data to build from, for tools/world.py and src/sets/along.js.

WHICH METRES: every s, and every place in THINGS, is on the first draft of the lap (8075 m; stops at 0, 1130, 1715, 3581, 6056 and 7301), which is
what draft() in tools/world.py gives. The path in data/lap.json has been laid anew since and is some 50 m longer: +7 at 1130, +13 at 2500, +16 at
3581, +24 at 5000, +38 at 5450, +52 at 6056, +49 at 7301. The class Survey in tools/world.py moves all of this onto the new line. Anybody else can do
it with MARKS, or with now(path) at the end of this file.

Where it comes from: Google Street View (the path in July 2019, Jon Sanders Drive in March 2022 and January 2024), which was only looked at and written down in
our own words, with no picture kept or used; 155 photographs of the route, also only looked at; the map (OpenStreetMap, by way of Overture) and
the canopy heights in data/canopy-lake.npy. July is winter: greener and wetter than the middle of October, so colours here are already moved
towards October. Water stands about as high in October as in July.

Places are metres from the timber bridge, +x east, +z south. Left is the lake side, for the lap runs anticlockwise. Distances to the side are from
the middle of the path. They were read off the pictures by where things meet the ground, so they are good to about a fifth of their length.
Anything marked guess=True was not seen well enough to be sure of.

WATCH OUT: data/canopy-lake.npy ends at x = 300, but the lap reaches x = 368 between 4943 and 5290 metres. There are trees there all the same, some
of the biggest (see SIDES). data/canopy-far10.npy covers it in cells of 5 m.
"""


def grow(density, height, from_, **kinds):
    """Trees beside the path: how close they stand, the height most of them reach, metres from the path to the first trunks, and shares by kind."""
    return dict(kinds=kinds, density=density, height=height, from_=from_)


NONE = dict(kinds={}, density='none', height=0, from_=None)

# ---------------------------------------------------------------- the path itself
# `line`: a painted line down the middle. `edge`: what the sides of it wear to.
WAY = [
    (468, 606, dict(surface='limestone', width=2.6, line=False, edge='ragged, grey dirt and thin grass', state='pale cream crushed limestone, firm, a few hollows; the lake is close on the left; it runs out in a ragged tongue of sand where the red path comes in')),
    (606, 686, dict(surface='red asphalt', width=3.2, line=False, edge='clean, leaves along it', state='dull plum red, old, small cracks; it comes in from the right at 606 and swings wide to the right round a mown lawn')),
    (686, 1130, dict(surface='limestone', width=2.8, line=False, edge='half a metre to a metre of brown dirt each side', state='grey-cream, two faint wheel tracks, dark damp patches under the trees to 760, paler and drier in the open after 860')),
    (1500, 1715, dict(surface='limestone', width=3.2, line=False, edge='brown dirt, then grass', state='grey-cream with wheel tracks and shallow hollows; sweeps right round the south end of Floreat Lake from 1590 to 1630')),
    (2140, 2256, dict(surface='red asphalt', width=2.6, line=False, edge='a pale line of dry leaves; mower and car tracks in the grass on the left', state='brick red, plain, dry')),
    (2256, 3581, dict(surface='limestone', width=2.4, line=False, edge='a hand of reddish dirt and leaves, sharp against the lawn', state='cream, well kept, gently winding; puddles right across it at 3372-3384')),
    (3952, 4127, dict(surface='red asphalt', width=2.4, line=False, edge='pale flush kerb on the right to 4010, then dirt and thin grass', state='rust red, beside the end of a street, then alone')),
    (4127, 4505, dict(surface='asphalt', width=2.8, line=False, edge='a wide band of leaves and dirt on both sides', state='old blue-grey asphalt, a few patches and cracks')),
    (4505, 4586, dict(surface='red asphalt', width=2.6, line=False, edge='dirt and thin grass', state='dull old red, over the drain')),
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

# ---------------------------------------------------------------- where other ways meet it. go: the compass bearing it leaves on
JOINS = [
    dict(s=606, side='right', surface='red asphalt', width=3.2, go=335, note='the red path of the park comes in; the lap goes on along it'),
    dict(s=690, side='right', surface='red asphalt', width=3.0, go=265, note='the red path goes straight on over the drain by a short low bridge, to the houses; the lap forks left as limestone'),
    dict(s=2256, side='right', surface='red asphalt', width=2.8, go=125, note='the red path goes straight on up a gentle rise to the houses; the lap forks left as limestone; a gravel track crosses the lawn on the right'),
    dict(s=5079, side='right', surface='concrete', width=1.8, go=82, note='pale concrete path, splayed to 6 m where it joins, across lawn to a small shelter 65 m away'),
    dict(s=5224, side='right', surface='red asphalt', width=3.4, go=100, note='shared path along Jon Sanders Drive, from the east'),
    dict(s=5278, side='right', surface='red asphalt', width=3.4, go=290, note='the shared path goes on beside the road; the lap drops off it to the left, into the trees'),
    dict(s=6745, side='right', surface='red asphalt', width=3.4, go=300, note='the shared path goes on beside the road; the lap drops left into the trees'),
    dict(s=6913, side='right', surface='red asphalt', width=3.4, go=120, note='and comes back up to it'),
    dict(s=7109, side='right', surface='red asphalt', width=3.4, go=305, note='the shared path goes on beside the road; the lap turns left, along the paddock'),
]


# ---------------------------------------------------------------- both sides of it
# verge: what is beside the path at once, and how wide. near: what follows. then: what closes the view. lawn: how much of the open ground is mown.
# reeds, water: metres to the first reeds and to open water. long, shrubs: how much of the open ground they take.
SIDES = [
    # --- 538-1130: Popeye Lake, the red corner, the paperbarks and the first drain
    (538, 612, 'left', dict(verge=('thin grass', 1.5), near='knee-high coarse grass and a thin line of reeds at the water', then='open water, a dark line of trees on the far shore', lawn=.2, reeds=6, water=8, trees=NONE, under='long grass', long=.7, shrubs=.1, note='a shoulder of grass falls 1 m to the water; you look along the shore')),
    (538, 612, 'right', dict(verge=('dry dirt and leaves', .8), near='flat mown park', then='single dark gums at 60-90 m, houses behind', lawn=1, reeds=None, water=None, trees=grow('single', 11, 35, gum=.8, round=.2), under='mown grass', long=0, shrubs=0, note='wide and open: the last of the big lawn')),
    (612, 690, 'left', dict(verge=('mown grass to 630, then sparse green weeds', 1.2), near='bare grey earth under old paperbarks', then='a wall of grey-green paperbark, open water in chinks between the trunks', lawn=0, reeds=None, water=9, trees=grow('closed', 8, 2.6, paperbark=.9, round=.1), under='litter', long=.15, shrubs=.2, note='foliage hangs to the ground; thick black trunks')),
    (612, 690, 'right', dict(verge=('dirt', .5), near='a mown lawn that the path bends round, brown and dusty at its edge', then='round dark bushes and small trees, a pale pipe rail where the path of the houses crosses the drain, houses', lawn=.9, reeds=None, water=26, trees=grow('single', 6, 8, round=.7, paperbark=.3), under='mown grass', long=.05, shrubs=.1, note='at 686 the red path goes straight on over the drain and the lap forks off left as limestone')),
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
    (3135, 3260, 'left', dict(verge=('mown', 9), near='picnic lawn: shelter, grey tables, a swing', then='straw bulrush 2 m high with a dark bush in it, one gap where a tongue of water comes in to the lawn, the lake behind', lawn=1, reeds=18, water=24, trees=grow('single', 9, 6, round=.7, gum=.3), under='mown grass', long=0, shrubs=.05, note='')),
    (3135, 3260, 'right', dict(verge=('dirt and needles', 1.2), near='bare ground under a row of great she-oaks', then='lawn, the road', lawn=.6, reeds=None, water=None, trees=grow('loose', 13, 5, round=.85, gum=.15), under='litter', long=0, shrubs=0, note='thick furrowed trunks, grey feathery crowns down to head height: a dark tunnel edge after all the lawn')),
    (3260, 3345, 'left', dict(verge=('mown', 6), near='damp lawn, bare earth in the shade', then='broken reeds with pools between them, bushes', lawn=.9, reeds=13, water=11, trees=grow('single', 8, 6, round=.6, gum=.4), under='mown grass', long=.05, shrubs=.05, note='')),
    (3260, 3345, 'right', dict(verge=('dirt', .8), near='grass', then='red asphalt car park behind a row of short posts, she-oaks and brick houses beyond', lawn=.95, reeds=None, water=None, trees=grow('single', 10, 6, gum=.8, round=.2), under='mown grass', long=0, shrubs=0, note='')),
    (3345, 3440, 'left', dict(verge=('mud and moss', 1), near='flooded paperbarks standing in tea-brown water', then='the lake through them', lawn=.05, reeds=None, water=2.5, trees=grow('closed', 7, 3, paperbark=.95, round=.05), under='weeds', long=.15, shrubs=.1, note='the path is almost at the level of the water')),
    (3345, 3385, 'right', dict(verge=('wet clay and leaves', 1.8), near='bark litter', then='a soft grey thicket of young paperbark and wattle, tall gums over it', lawn=.05, reeds=None, water=None, trees=grow('closed', 10, 5, paperbark=.45, gum=.35, round=.2), under='litter', long=.05, shrubs=.5, note='')),
    (3385, 3440, 'right', dict(verge=('wet brown dirt with wheel tracks', 4), near='lawn, a blue bench on a pale slab', then='clumps of gum and wattle, two-storey brick houses behind', lawn=.7, reeds=None, water=None, trees=grow('loose', 10, 9, gum=.6, round=.4), under='mown grass', long=.05, shrubs=.2, note='the view opens again for fifty metres')),
    (3440, 3581, 'left', dict(verge=('short grass', 2), near='grass and leaves in shade', then='dark many-stemmed gums and paperbarks leaning to open water', lawn=.5, reeds=None, water=8, trees=grow('loose', 9, 3, paperbark=.35, gum=.65), under='mown grass', long=.05, shrubs=.05, note='silver water between black trunks all along')),
    (3440, 3581, 'right', dict(verge=('leaves', .8), near='thin green grass with fallen branches', then='an open wood of slim gums, houses through it', lawn=.4, reeds=None, water=None, trees=grow('loose', 12, 3, gum=.75, paperbark=.25), under='litter', long=.1, shrubs=.15, note='')),
    # --- 3952-6056: Whistler Cove, Moondine Park, the red-brick flats, then the dirt track up the east side
    (3952, 4012, 'left', dict(verge=('rough grass', 1), near='long green grass, a slope down', then='grey reeds and flooded meadow, tree line far off', lawn=.1, reeds=22, water=35, trees=grow('single', 15, 3, gum=1), under='long grass', long=.8, shrubs=.05, note='a clump of four or five great gums right at the path at 4000, 15 m, over path and street')),
    (3952, 4012, 'right', dict(verge=('flush kerb', .3), near='the end of Whistler Cove, reddish asphalt, parked cars', then='two-storey rendered houses behind low walls', lawn=0, reeds=None, water=None, trees=NONE, under='mown grass', long=0, shrubs=.1, note='')),
    (4012, 4060, 'left', dict(verge=('rough grass', 2.5), near='clumps of straw reed and green wet meadow with small pools', then='one big round paperbark, reeds, a far line of trees', lawn=.05, reeds=2.5, water=8, trees=grow('single', 8, 12, paperbark=1), under='long grass', long=.7, shrubs=.05, note='wild right up to the path')),
    (4060, 4127, 'left', dict(verge=('mown', 7), near='a mown slope', then='straw bulrush and dark round trees', lawn=1, reeds=7.5, water=13, trees=grow('single', 7, 8, round=.9, gum=.1), under='mown grass', long=.05, shrubs=.05, note='a big dome of wattle or paperbark at 4093')),
    (4012, 4052, 'right', dict(verge=('grass', 2.5), near='black steel fence with spear tops, 1.8 m', then='a garden with palms, a weeping willow over the path at 4045, houses', lawn=.3, reeds=None, water=None, trees=grow('single', 7, 4, round=1), under='mown grass', long=0, shrubs=.4, note='')),
    (4052, 4127, 'right', dict(verge=('grass', 3), near='tall dark green steel fence', then='hard courts or a yard, long cream two-storey school-like block, orange-brick flats', lawn=.8, reeds=None, water=None, trees=NONE, under='mown grass', long=0, shrubs=0, note='')),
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
    (5080, 5122, 'left', dict(verge=('bark chips, then mown', 1), near='smooth lawn, 12-15 m wide', then='two or three white-trunked gums leaning over the lawn, straw reeds and grey thicket behind', lawn=.95, reeds=26, water=None, trees=grow('single', 9, 10, gum=.9, paperbark=.1), under='mown grass', long=0, shrubs=0, note='the last lawn before the great paperbarks')),
    (5122, 5205, 'left', dict(verge=('dirt and short grass', 1.2), near='moss-green ground', then='huge many-stemmed paperbarks, shrubs', lawn=.1, reeds=None, water=None, trees=grow('closed', 11, 2.2, paperbark=.9, round=.1), under='litter', long=.2, shrubs=.25, note='flaking pale trunks as thick as a person is wide stand almost on the edge of the path')),
    (5080, 5122, 'right', dict(verge=('short green grass', 2), near='creeping green and low round bushes, knee to waist high', then='a dark thicket of young gums and paperbarks leaning to the light', lawn=.1, reeds=None, water=11, trees=grow('closed', 10, 5, gum=.5, paperbark=.5), under='weeds', long=.2, shrubs=.5, note='')),
    (5122, 5205, 'right', dict(verge=('litter', 1.5), near='roots and litter', then='great paperbarks leaning over the path, a pond behind them', lawn=.1, reeds=None, water=11, trees=grow('closed', 11, 3.5, paperbark=.95, gum=.05), under='litter', long=.15, shrubs=.15, note='')),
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
    (5920, 5985, 'left', dict(verge=('long green grass', 1.2), near='dense dark shrubs, waist to head high', then='water of Powis Lake 20-30 m off, seen in chinks', lawn=0, reeds=None, water=25, trees=grow('closed', 11, 2, gum=.5, paperbark=.4, round=.1), under='shrubs', long=.35, shrubs=.6, note='')),
    (5985, 6056, 'left', dict(verge=('bark, then ankle-high bright green', 1.2), near='a smooth carpet of creeping green under open trees, a few grey limbs lying in it', then='water of Powis Lake 20 m off, bright between dark leaning trunks', lawn=0, reeds=None, water=20, trees=grow('loose', 12, 3.5, gum=.7, paperbark=.3), under='weeds', long=.1, shrubs=.05, note='you can see right through under the crowns to the water')),
    (5920, 5985, 'right', dict(verge=('bark and leaves', 2), near='litter, broken stumps, bright low grass', then='tall dark rough-barked gums, the road and a roundabout behind', lawn=0, reeds=None, water=None, trees=grow('loose', 14, 2.5, gum=.95, paperbark=.05), under='litter', long=.35, shrubs=.1, note='')),
    (5985, 6056, 'right', dict(verge=('bark and leaves', 2.2), near='grey logs lying along the edge of the path, brushwood, a long white fallen trunk', then='tall dark rough-barked gums over grey twigs, the road behind', lawn=0, reeds=None, water=None, trees=grow('loose', 14, 4, gum=.95, paperbark=.05), under='litter', long=.05, shrubs=.3, note='the wildest edge of the whole track: dead wood everywhere')),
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
    (7109, 7215, 'right', dict(verge=('short green grass', 2), near='grass, shade, heaps of cut sticks', then='gums with trunks half a metre thick leaning over the path, a low fence of round logs, the flat bright paddock with a pale green shed far off', lawn=.3, reeds=None, water=None, trees=grow('loose', 11, 1.8, gum=1), under='mown grass', long=.3, shrubs=0, note='')),
    (7215, 7258, 'left', dict(verge=('long bright grass', 1.5), near='broken straw reeds under the trees', then='a wall of weeping gum and wattle leaves, right beside you', lawn=0, reeds=None, water=None, trees=grow('closed', 13, 2, gum=.6, round=.4), under='litter', long=.3, shrubs=.1, note='')),
    (7258, 7301, 'left', dict(verge=('bare earth and leaves', 3.5), near='a still black pool with grey branches lying in it', then='low green scum and weeds, gums and paperbarks leaning over the water', lawn=0, reeds=None, water=4.5, trees=grow('closed', 10, 3.5, gum=.6, paperbark=.4), under='litter', long=.05, shrubs=.1, note='')),
    (7215, 7258, 'right', dict(verge=('long green grass', 2), near='the log fence, close beside the path', then='the open paddock, a dark line of trees at 120 m', lawn=.6, reeds=None, water=None, trees=grow('single', 9, 2.5, paperbark=.6, gum=.4), under='mown grass', long=.2, shrubs=.05, note='wide open, all sky after the trees')),
    (7258, 7301, 'right', dict(verge=('leaves and bark', 2.5), near='bright low grass', then='big reddish rough gums, thin grey paperbarks, the log fence and the paddock 12 to 17 m off', lawn=.1, reeds=None, water=None, trees=grow('loose', 14, 4, gum=.7, paperbark=.3), under='weeds', long=.1, shrubs=.05, note='the lake shines at the end of the tunnel ahead')),
]

# ---------------------------------------------------------------- the things that stand there
# off: metres from the middle of the path, always positive, on `side`. turn: the way its front faces, in degrees from north. Rows of posts and fences have a
# `path`; `step` is the distance between posts. at: as far off the draft line as the thing stood off the real path, so that it moves with the line. dead=True: a tree without leaves. on_map=True: also on the map.
THINGS = [
    dict(kind='tree', s=615, side='left', off=9.5, at=[-1054.5, -327.1], note='big round paperbark, 7 m high and 11 m wide, leaves to the ground on the lake side, alone on the grass above the reeds'),
    dict(kind='bollard', s=688, side='right', off=6.5, at=[-1116.6, -277.2], note='one short white post, 80 cm high, at the near end of the bridge'),
    dict(kind='footbridge', s=690, side='right', off=9, path=[[-1121.5, -274.3], [-1133.7, -271.8]], s1=695, note='short low bridge that takes the red path over the drain: red deck level with the path, pale galvanised pipe rail 1.1 m high on both sides, 12 m long. Not timber'),
    dict(kind='tree', s=872, side='right', off=5.5, at=[-989.8, -155.0], note='slim round-headed tree alone on the bank of the drain, 5 m'),
    dict(kind='tree', s=948, side='right', off=3.5, at=[-944.9, -101.7], note='big weeping gum with many stems on the bank of the drain, 10 m tall and as wide, its leaves hang to head height over the path'),
    dict(kind='tree', s=1503, side='left', off=3.6, at=[-1097.0, 393.0], note='young gum, 7 m, leaves drooping to the ground beside the path'),
    dict(kind='tree', s=1522, side='right', off=5.5, at=[-1112.9, 406.7], note='bushy wattle, 5 m, many thin stems from the ground'),
    dict(kind='tree', s=1530, side='right', off=14, at=[-1123.9, 410.6], dead=True, note='bare grey dead tree, 5 m, four or five limbs: a perch for cormorants and darters'),
    dict(kind='tree', s=1618, side='left', off=14, at=[-1159.8, 495.3], dead=True, note='big dead tree, 9 m, twisted grey limbs, willows with bare yellow-brown whips round it'),
    dict(kind='tree', s=2247, side='left', off=4.5, at=[-1495.0, 697.6], note='gum with a rough dark trunk 40 cm thick, forked at head height, right beside the path'),
    dict(kind='sign', s=2269, side='right', off=14.3, at=[-1486.8, 725.9], turn=295, note='way sign: a leaning slab of rust-brown steel, 1.1 m high and 60 cm wide, with a lime green plate, on the lawn beside the red path where it goes up to the houses'),
    dict(kind='tree', s=2326, side='left', off=8.5, at=[-1427.3, 733.3], note='great gum leaning right over the path, trunk half a metre thick, branches over both sides, 11 m'),
    dict(kind='fence', s=2392, side='right', off=4.3, path=[[-1392.1, 789.1], [-1384.4, 806.4], [-1392.3, 816.7]], s1=2419, note='chain-link mesh fence, galvanised, 1.0 m high, along the path side of the playground and round its south corner; the north end was not seen'),
    dict(kind='playground', s=2405, side='right', off=17.0, at=[-1398.4, 806.1], turn=66, on_map=True, note='small playground, 16 x 9 m, on white sand: frame with bright blue posts, a red canopy, a yellow slide, a climbing net in red and yellow; a seesaw with two brown animals on a blue beam at the near end'),
    dict(kind='bollard', s=2432, side='right', off=3.0, at=[-1378.2, 825.1], note='one short post, 55 cm high, 15 cm thick, painted in bands of black, yellow and red'),
    dict(kind='table', s=2435, side='right', off=12.2, at=[-1387.2, 828.4], turn=87, note='grey picnic table on a round concrete slab'),
    dict(kind='tree', s=2556, side='right', off=16, at=[-1390.0, 948.5], note='the biggest gum of the west shore: 20 m high, crown 20 m wide, pale trunk'),
    dict(kind='tree', s=2757, side='left', off=4.5, at=[-1311.5, 1137.3], note='she-oak, 10 m, dark feathery crown, one long low branch towards the water'),
    dict(kind='bench', s=2759, side='left', off=5, at=[-1310.4, 1139.0], turn=72, note='timber bench under the she-oak, dark, seen from behind the trunk'),
    dict(kind='bench', s=2806, side='left', off=3, at=[-1305.0, 1186.7], turn=89, guess=True, note='blue-grey bench at the shore, just off the path'),
    dict(kind='tree', s=2866, side='left', off=7, at=[-1303.0, 1246.7], note='single gum on the open shore, 7 m'),
    dict(kind='table', s=2985, side='right', off=16, at=[-1281.7, 1364.3], turn=57, note='picnic table with fixed benches, grey, in the open lawn'),
    dict(kind='log', s=3063, side='left', off=7, at=[-1212.9, 1409.2], note='sawn stump, pale top, 45 cm high, 60 cm across'),
    dict(kind='shelter', s=3174, side='left', off=14, at=[-1133.4, 1478.3], turn=210, note='open picnic shelter: low gable roof, brown-grey and weathered, 5 x 4 m, eaves 2.1 m, on six dark green posts, low green rails between some; brown sand worn bare round it'),
    dict(kind='table', s=3191, side='left', off=14.2, at=[-1117.1, 1490.8], turn=225, note='grey concrete picnic table, long top, two benches, on the grass'),
    dict(kind='table', s=3200, side='left', off=20.5, at=[-1105.9, 1493.2], turn=227, note='grey concrete picnic table, long top, two benches, on the grass'),
    dict(kind='table', s=3207, side='left', off=11.1, at=[-1107.9, 1505.1], turn=228, note='grey concrete picnic table, long top, two benches, on the grass'),
    dict(kind='rock', s=3209, side='right', off=1.8, at=[-1116.2, 1515.2], note='low blocks of pale limestone at the edge of the path'),
    dict(kind='table', s=3214, side='left', off=18.1, at=[-1099.1, 1504.0], turn=222, note='grey concrete picnic table, long top, two benches, on the grass'),
    dict(kind='tree', s=3217, side='left', off=7.3, at=[-1104.2, 1513.9], note='big gum with many stems from one foot, 12 m'),
    dict(kind='swing', s=3229, side='left', off=8.8, at=[-1094.7, 1519.5], turn=34, on_map=True, note='swing: grey-green steel A-frame, 2.4 m high, 4 m long, two black seats, on a bed of grey chips and sand 14 x 9 m with a pale kerb'),
    dict(kind='bench', s=3234, side='left', off=24.2, at=[-1083.7, 1508.1], turn=34, note='bench near the water, looking out over the lake'),
    dict(kind='sign', s=3278, side='right', off=4.8, at=[-1052.1, 1540.9], turn=264, note='back of a square sign on a round grey steel pole, 2.4 m, grey plate 45 cm'),
    dict(kind='bollard', s=3280, side='right', off=7.5, path=[[-1049.9, 1543.4], [-1043.9, 1542.8], [-1037.9, 1542.2], [-1032.2, 1541.7], [-1026.7, 1541.5], [-1020.3, 1541.5]], s1=3312, step=1.8, note='short round timber posts, 60 cm high, along the edge of the car park, a gap for walkers'),
    dict(kind='bin', s=3284, side='right', off=4.2, at=[-1046.2, 1539.7], turn=354, note='dark green wheelie bin beside a post'),
    dict(kind='rock', s=3300, side='right', off=19, at=[-1029.8, 1553.0], note='limestone boulder, 1 m, in the car park bed'),
    dict(kind='log', s=3380, side='left', off=8, at=[-951.5, 1513.0], note='an old squared timber rail, 4 m long, grey, lying in the water at the edge'),
    dict(kind='bollard', s=3400, side='right', off=3.4, at=[-940.4, 1533.4], note='one short dark post, 60 cm high, with a pale cap'),
    dict(kind='bench', s=3408, side='right', off=4.6, at=[-934.8, 1539.2], turn=37, note='blue-grey bench with a back, on a pale concrete slab, looking across the path to the water'),
    dict(kind='tree', s=3414, side='left', off=7, at=[-923.2, 1533.4], dead=True, note='bare pale dead tree, 4 m, standing in the flooded edge'),
    dict(kind='tree', s=3455, side='right', off=4.6, at=[-892.3, 1562.4], note='gum leaning over the lawn beside the path, 9 m, pale thin trunk'),
    dict(kind='kerb', s=3952, side='right', off=1.4, path=[[-470.6, 1626.1], [-462.5, 1625.8], [-454.5, 1625.6], [-446.5, 1625.4], [-438.6, 1625.4], [-430.5, 1625.4], [-422.5, 1625.0], [-414.6, 1624.4], [-412.6, 1624.4]], s1=4010, note='pale concrete kerb, flush, between the red path and the street; the path is level with the road'),
    dict(kind='lamp', s=3996, side='right', off=9, at=[-426.1, 1632.9], turn=357, note='street lamp, single curved arm, galvanised, 7 m'),
    dict(kind='tree', s=4000, side='left', off=3.2, at=[-422.9, 1620.4], note='clump of four or five big gums from one foot, 15 m, over path and street'),
    dict(kind='fence', s=4008, side='right', off=2.7, path=[[-414.5, 1625.7], [-406.6, 1625.7], [-398.6, 1625.7], [-390.6, 1625.7], [-382.6, 1625.7], [-374.6, 1625.7], [-372.6, 1625.7]], s1=4050, note='black steel palisade fence of thin round bars with spear tops, 1.8 m high, a garden with palms behind'),
    dict(kind='tree', s=4025, side='left', off=12, at=[-397.6, 1611.0], note='big round paperbark alone in the wet meadow, 8 m'),
    dict(kind='tree', s=4045, side='right', off=3.2, at=[-377.6, 1626.2], note='weeping willow, 7 m, its whips hang over the fence and the path'),
    dict(kind='fence', s=4052, side='right', off=4.5, path=[[-370.6, 1627.5], [-362.6, 1627.5], [-354.6, 1627.5], [-346.6, 1627.5], [-338.5, 1627.5], [-330.2, 1626.8], [-322.2, 1626.0], [-313.9, 1624.9], [-305.8, 1623.0], [-298.8, 1620.9]], s1=4123, note='steel palisade fence, dark green, 2.4 m high, flat pales 7 cm wide every 14 cm with split spiked tops, two rails'),
    dict(kind='bollard', s=4200, side='right', off=11, path=[[-232.5, 1578.0], [-229.2, 1575.0], [-225.0, 1572.4], [-220.1, 1569.6], [-215.3, 1566.9], [-210.3, 1564.7]], s1=4232, step=3, note='short old timber posts in a curve on the lawn, 50 cm, some leaning'),
    dict(kind='log', s=4205, side='right', off=10, at=[-230.4, 1574.6], note='sawn stump, 90 cm high, 60 cm across, rough'),
    dict(kind='bollard', s=4262, side='right', off=4.6, path=[[-183.5, 1546.2], [-178.0, 1543.8], [-172.5, 1541.4], [-167.0, 1538.9], [-161.5, 1536.5], [-156.0, 1534.1], [-150.6, 1531.6], [-145.4, 1529.3], [-139.8, 1527.7]], s1=4312, step=2.2, note='short round timber posts, 60 cm high, 20 cm thick, grey-brown with dark tops, along the car park'),
    dict(kind='sign', s=4289, side='right', off=2.1, at=[-159.8, 1533.0], turn=336, on_map=True, guess=True, note='information board about wildlife, on the map'),
    dict(kind='bollard', s=4472, side='right', off=4.1, path=[[2.3, 1476.2], [8.8, 1474.7], [14.7, 1471.7], [20.1, 1468.5], [25.1, 1465.2], [30.1, 1462.0], [35.2, 1458.8], [40.4, 1455.6], [45.5, 1451.7], [50.2, 1447.5], [54.5, 1442.7], [58.4, 1437.7], [61.8, 1432.3], [64.6, 1426.6], [67.0, 1420.8]], s1=4560, step=2.6, note='squat square timber posts, 55 cm high, 18 cm wide, dark, tops bleached, between grass and road'),
    dict(kind='bin', s=4504, side='left', off=4.2, at=[27.4, 1453.9], turn=148, note='dark green bin on a post under the pepper tree'),
    dict(kind='bench', s=4505, side='left', off=12, at=[24.1, 1446.8], turn=328, guess=True, note='dark bench under the pepper tree, looking over the lawn to the creek'),
    dict(kind='tree', s=4508, side='left', off=8, at=[28.8, 1448.6], note='pepper tree, 11 m, wide round crown, weeping twigs, thick forked trunk'),
    dict(kind='fence', s=4522, side='left', off=13.5, path=[[35.4, 1437.1], [43.3, 1446.0], [50.1, 1439.1], [41.0, 1431.4]], s1=4532, note='chain-link mesh fence, galvanised, 1.1 m high, on three sides of the mouth of the culvert, right against the path; a white steel brace at the near corner'),
    dict(kind='culvert', s=4527, side='left', off=3, at=[46.0, 1441.8], turn=315, note='big concrete mouth of the culvert that takes the drain under path and road; dark creek with strappy reeds below it'),
    dict(kind='tree', s=4531, side='left', off=19, at=[36.4, 1428.3], note='big gum with a pale trunk, 14 m, beyond the creek'),
    dict(kind='bollard', s=4640, side='right', off=12.5, path=[[123.1, 1368.6], [128.2, 1364.6], [133.2, 1360.3], [137.9, 1355.7], [142.5, 1351.1], [146.7, 1346.4], [150.4, 1342.3], [154.8, 1337.9], [159.3, 1332.4], [163.0, 1327.5], [166.7, 1322.6], [170.5, 1317.2], [173.6, 1312.1], [176.8, 1307.8], [180.3, 1303.0], [183.9, 1298.2], [187.5, 1293.4], [191.3, 1288.4], [194.9, 1283.1], [198.4, 1278.0], [201.7, 1272.7]], s1=4760, step=3, note='the same squat timber posts along Moondine Drive'),
    dict(kind='tree', s=4757, side='right', off=5, at=[193.7, 1271.3], note='spreading gum clump, 13 m high and wider than that, the only tree on the field side of the road'),
    dict(kind='wall', s=4818, side='right', off=15, path=[[234.8, 1240.7], [244.2, 1237.2], [253.2, 1232.1], [261.1, 1226.1], [267.9, 1219.2]], s1=4850, note='low red-brown brick wall, 90 cm, piers to 1.2 m, in front of cream flats with date palms'),
    dict(kind='fence', s=4893, side='right', off=10.5, path=[[287.4, 1176.9], [291.4, 1169.7], [294.7, 1162.3], [298.2, 1155.7], [302.1, 1147.9], [305.4, 1140.5], [308.9, 1132.5], [311.3, 1124.6], [313.9, 1118.0], [314.4, 1117.0]], s1=4958, note='back fences of flats: red-orange brick piers 40 cm square and 1.7 m high every 3 m on a low brick footing, black steel bars between'),
    dict(kind='fence', s=4960, side='right', off=12, path=[[316.7, 1115.6], [319.5, 1107.5], [322.1, 1100.5], [324.8, 1094.7], [328.5, 1089.0], [329.6, 1087.6]], s1=4994, note='pale grey steel sheet fence, 1.8 m'),
    dict(kind='shelter', s=5085, side='right', off=65, at=[426.9, 996.3], turn=264, guess=True, note='small picnic shelter with a green roof, 4 x 3 m, at the end of the concrete path'),
    dict(kind='tree', s=5112, side='left', off=11, at=[346.6, 979.2], note='gum with two smooth white trunks leaning over the lawn, 9 m, crown wider than it is high'),
    dict(kind='tree', s=5123, side='right', off=8, at=[364.0, 966.0], note='gum with a thin white trunk leaning over the path, 11 m'),
    dict(kind='rail', s=5221, side='left', off=2.2, at=[356.7, 869.4], turn=342, note='hoop rail across the inside of the corner, round steel, bent like a U, 1.1 m high and 2 m long, painted in red and yellow bands'),
    dict(kind='fence', s=5226, side='right', off=8.5, path=[[364.4, 859.8], [357.8, 851.9], [350.6, 846.1], [343.5, 841.3], [336.7, 837.1], [327.9, 832.5], [319.9, 830.8]], s1=5272, note='log rail: one round brown rail 40 cm off the ground on short posts every 3 m, in lengths of 6 m with gaps between'),
    dict(kind='lamp', s=5262, side='right', off=11, at=[333.7, 832.3], turn=207, note='street light of Jon Sanders Drive, tall, single straight arm, galvanised, 10 m'),
    dict(kind='log', s=5267, side='left', off=6.5, at=[322.4, 846.6], note='pale fallen limb, 5 m, bent, one end still a metre off the ground'),
    dict(kind='tree', s=5280, side='left', off=4, at=[312.5, 844.3], note='group of rough-barked gums with many trunks, 14 m, where the track leaves the shared path'),
    dict(kind='log', s=5648, side='left', off=9, at=[143.2, 587.3], note='fallen trunk, 5 m, reddish, bark half off'),
    dict(kind='log', s=5652, side='right', off=3.2, at=[154.9, 582.1], note='heap of split pale wood and bark on the litter'),
    dict(kind='log', s=5970, side='right', off=4.5, at=[179.5, 300.4], note='two bare grey stumps, 2.5 m and 1.2 m, cut clean, from one foot'),
    dict(kind='log', s=6007, side='right', off=3.0, path=[[168.9, 264.5], [167.7, 258.8], [166.8, 251.7]], s1=6020, note='grey logs end to end along the edge of the path, 25 cm thick'),
    dict(kind='log', s=6009, side='left', off=3.2, at=[162.3, 264.2], note='pale limb, 3 m, lying in the green'),
    dict(kind='log', s=6013, side='right', off=7.5, path=[[171.8, 257.8], [168.9, 253.3], [165.7, 248.7]], s1=6023, note='big fallen trunk, white and smooth, 11 m long and 35 cm thick, lying aslant towards the path, held off the ground by its branches; two sawn ends of pale wood beside it'),
    dict(kind='sign', s=6692, side='left', off=2.4, at=[-148.3, -267.9], turn=318, note='way sign: a leaning slab of rust-brown steel, 1.1 m high and 60 cm wide, with a lime green plate on the side you see as you come the other way'),
    dict(kind='fence', s=6700, side='left', off=5.5, path=[[-155.9, -271.1], [-161.6, -275.8], [-168.0, -280.6], [-174.2, -285.2], [-180.2, -289.0], [-187.2, -291.0], [-192.1, -292.6]], s1=6745, note='low wire fence at the edge of the trees: dark steel pickets 1.1 m high every 4 m, two or three slack wires'),
    dict(kind='fence', s=6760, side='left', off=2.1, path=[[-205.3, -299.5], [-213.1, -301.2], [-221.0, -303.3], [-228.7, -305.9], [-236.1, -309.2], [-243.5, -312.5], [-250.6, -316.3], [-257.6, -320.2], [-264.6, -324.2], [-271.4, -328.4], [-278.3, -332.2], [-285.3, -336.1], [-292.3, -340.2], [-299.1, -344.7], [-305.6, -349.6], [-311.4, -355.4], [-316.8, -361.5], [-321.8, -367.9], [-326.6, -374.3], [-331.4, -380.5]], s1=6912, note='the same old wire fence close beside the track, black steel pickets 1.1 m high every 4 to 5 m, wires low or gone, dead grass in it'),
    dict(kind='lamp', s=6906, side='right', off=14, at=[-314.9, -385.6], turn=233, note='street light of Jon Sanders Drive, single arm, 10 m'),
    dict(kind='fence', s=7112, side='right', off=12.5, path=[[-504.0, -489.5], [-527.5, -479.2], [-539.3, -466.5], [-557.3, -448.8], [-576.5, -432.2], [-585.7, -418.7], [-585.8, -383.7], [-584.9, -370.6], [-587.1, -359.2], [-587.9, -347.0], [-588.8, -334.4]], s1=7296, note='log rail round the paddock: one thick round dark brown rail 95 cm off the ground, on round posts 1.1 m high every 3 m'),
    dict(kind='log', s=7122, side='right', off=3.2, at=[-511.5, -476.9], note='heap of cut sticks and thin branches, 3 m long, 70 cm high'),
    dict(kind='tree', s=7125, side='right', off=10.5, at=[-517.4, -482.3], note='gum with two trunks from one foot, leaning apart, 12 m, at the fence'),
    dict(kind='tree', s=7173, side='right', off=2.7, at=[-553.9, -447.7], note='big old gum right beside the path: rough brown trunk 60 cm thick with a second as thick leaning off to the right, 14 m'),
    dict(kind='tree', s=7288, side='right', off=5.3, at=[-579.4, -345.1], note='very big gum with two trunks, reddish rough bark, the thicker 80 cm, 16 m'),
    dict(kind='tree', s=7289, side='left', off=3.9, at=[-570.3, -346.4], note='gum with a thin grey trunk leaning in over the path from the edge of the pool, 9 m'),
]

# Water that the map does not have, as polygons: it is there from winter to late spring, and dark.
FLOOD = [
    dict(s=(2600, 2700), side='left', near=4, far=12, note='long pool between lawn and reeds'),
    dict(s=(3345, 3425), side='left', near=2.5, far=17, note='tea-brown water among the paperbarks, joins the lake'),
    dict(s=(5008, 5075), side='right', near=4, far=22, note='shallow black pond, pale paperbarks standing in it'),
    dict(s=(5696, 5712), side='right', near=4, far=8, note='a pool the size of a room, black, among wattle and green weeds'),
    dict(s=(5400, 5485), side='right', near=5, far=20, note='black swamp water under low paperbarks'),
    dict(s=(7268, 7301), side='left', near=4.5, far=10, note='still black pool, branches lying in it; the grass between it and the lake is under water too'),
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
# Every place in `views` was seen in Street View, from the path unless it says otherwise, and set against the map and the tree heights. `photos` are the
# numbers of the photographs that show the same kind of ground. Only one of them (at the bridge) says where it was taken: the rest were placed by eye.
CHECKED = {
    '538-1130': dict(sure='good', views=[538, 598, 655, 674, 700, 722, 750, 845, 940, 1035, 1093], photos=[26, 54, 56, 60, 71, 75, 94, 112, 115, 117, 124, 126, 128, 131, 138, 142, 143], open='how long the bridge at 686 is and how it meets the far bank'),
    '1500-1715': dict(sure='good', views=[1500, 1600, 1700], photos=[], open='1530-1580 only from the ends'),
    '2197-3581': dict(sure='good', views=[2215, 2244, 2320, 2406, 2425, 2530, 2635, 2740, 2845, 2950, 3055, 3160, 3178, 3225, 3265, 3370, 3384, 3439, 3475, 3524], photos=[5, 6, 20, 53, 62, 76, 81, 89, 90, 97, 98, 99, 114, 130, 133, 134, 137, 139, 144, 150, 153, 154], open='the north end of the playground; a small timber jetty with dark rails, in photograph 108, whose place is not known and which is therefore not in THINGS'),
    '3952-6056': dict(sure='good to 5273, fair to good after it', views=[3965, 4013, 4070, 4175, 4280, 4385, 4490, 4517, 4595, 4700, 4805, 4910, 5015, 5079, 5092, 5120, 5225, 5258, 5330, 5435, 5540, 5645, 5690, 5750, 5855, 5960, 6004], photos=[25, 36, 39, 41, 46, 65, 96, 140, 141], open='5258 and 5750 from the road only; the shelter off the path at 5085 only from 65 m'),
    '6675-7301': dict(sure='good, fair from 6745 to 6913', views=[6690, 6730, 6790, 6890, 6990, 7090, 7115, 7167, 7190, 7244, 7281], photos=[], open='6730, 6990 and 7090 from the road (2022 and 2024); the points where the track leaves the shared path and comes back to it'),
}

# ---------------------------------------------------------------- the draft line itself: metres round, x, z
MARKS = [
    (0, -953.4, -759.5), (25, -941.3, -743.9), (50, -932.5, -721.2), (75, -919.3, -700.0), (100, -904.9, -679.6), (125, -883.2, -668.8), (150, -858.5, -665.6),
    (175, -840.2, -650.6), (200, -844.6, -626.3), (225, -857.8, -605.5), (250, -882.0, -600.5), (275, -906.6, -596.1), (300, -930.8, -589.8), (325, -949.8, -574.2),
    (350, -964.7, -554.1), (375, -981.8, -535.8), (400, -997.9, -516.7), (425, -1014.9, -498.4), (450, -1029.8, -478.4), (475, -1044.7, -458.5), (500, -1063.2, -442.3),
    (525, -1065.1, -417.5), (550, -1065.1, -392.5), (575, -1065.0, -367.5), (600, -1064.0, -342.6), (625, -1066.0, -317.9), (650, -1082.9, -300.0), (675, -1103.3, -285.6),
    (700, -1112.5, -263.2), (725, -1106.5, -239.3), (750, -1092.6, -218.6), (775, -1072.3, -204.4), (800, -1049.2, -195.0), (825, -1026.9, -183.8), (850, -1005.2, -171.4),
    (875, -984.2, -157.9), (900, -964.2, -142.9), (925, -948.6, -123.5), (950, -941.2, -99.9), (975, -944.7, -75.3), (1000, -953.6, -52.0), (1025, -966.0, -30.3),
    (1050, -982.4, -11.6), (1075, -1002.7, 3.0), (1100, -1023.6, 16.7), (1125, -1039.1, 36.1), (1150, -1060.4, 47.6), (1175, -1065.5, 70.6), (1200, -1063.4, 95.5),
    (1225, -1063.6, 120.5), (1250, -1065.2, 145.5), (1275, -1068.5, 170.2), (1300, -1073.5, 194.7), (1325, -1078.7, 219.2), (1350, -1081.5, 244.0), (1375, -1079.0, 268.8),
    (1400, -1074.1, 293.3), (1425, -1074.6, 318.2), (1450, -1081.0, 342.3), (1475, -1088.5, 366.2), (1500, -1099.1, 388.7), (1525, -1109.1, 411.7), (1550, -1118.4, 434.9),
    (1575, -1126.7, 458.6), (1600, -1140.4, 478.8), (1625, -1164.3, 479.8), (1650, -1185.7, 466.9), (1675, -1205.0, 451.0), (1700, -1222.8, 433.3), (1725, -1240.3, 415.4),
    (1750, -1260.8, 402.3), (1775, -1285.6, 399.2), (1800, -1307.2, 408.9), (1825, -1325.5, 425.7), (1850, -1350.0, 429.2), (1875, -1375.0, 429.7), (1900, -1399.7, 432.9),
    (1925, -1420.7, 446.2), (1950, -1439.9, 462.3), (1975, -1462.6, 471.7), (2000, -1480.1, 485.2), (2025, -1480.6, 510.0), (2050, -1497.3, 528.3), (2075, -1517.2, 543.5),
    (2100, -1533.1, 562.6), (2125, -1537.6, 586.7), (2150, -1529.7, 610.3), (2175, -1517.9, 632.4), (2200, -1513.4, 656.7), (2225, -1508.6, 681.1), (2250, -1496.4, 702.6),
    (2275, -1475.2, 715.4), (2300, -1453.7, 728.1), (2325, -1432.0, 740.5), (2350, -1409.9, 752.0), (2375, -1395.9, 772.2), (2400, -1384.9, 794.6), (2425, -1376.0, 817.9),
    (2450, -1375.6, 842.8), (2475, -1379.1, 867.5), (2500, -1379.4, 892.5), (2525, -1375.9, 917.2), (2550, -1374.4, 942.1), (2575, -1371.7, 966.8), (2600, -1362.3, 990.0),
    (2625, -1351.4, 1012.4), (2650, -1341.2, 1035.2), (2675, -1332.5, 1058.6), (2700, -1326.6, 1082.9), (2725, -1323.7, 1107.7), (2750, -1317.9, 1132.0), (2775, -1310.8, 1155.9),
    (2800, -1308.3, 1180.8), (2825, -1309.0, 1205.7), (2850, -1309.7, 1230.7), (2875, -1309.7, 1255.6), (2900, -1306.5, 1280.4), (2925, -1299.1, 1304.1), (2950, -1287.2, 1326.1),
    (2975, -1273.7, 1347.0), (3000, -1259.7, 1367.7), (3025, -1245.1, 1387.9), (3050, -1227.4, 1405.6), (3075, -1209.7, 1423.1), (3100, -1196.9, 1444.6), (3125, -1181.6, 1464.1),
    (3150, -1161.1, 1478.3), (3175, -1139.5, 1490.9), (3200, -1120.8, 1507.2), (3225, -1102.8, 1524.4), (3250, -1080.3, 1534.9), (3275, -1055.6, 1536.5), (3300, -1030.7, 1534.0),
    (3325, -1006.1, 1531.2), (3350, -983.8, 1520.0), (3375, -959.7, 1517.8), (3400, -938.4, 1530.7), (3425, -917.9, 1545.0), (3450, -895.5, 1556.0), (3475, -871.2, 1561.0),
    (3500, -846.2, 1562.0), (3525, -821.3, 1563.0), (3550, -796.5, 1565.9), (3575, -772.0, 1570.9), (3600, -747.3, 1571.4), (3625, -727.5, 1584.5), (3650, -724.8, 1609.1),
    (3675, -724.8, 1634.1), (3700, -716.0, 1653.9), (3725, -691.3, 1656.6), (3750, -666.3, 1657.0), (3775, -641.8, 1652.3), (3800, -620.2, 1640.2), (3825, -597.2, 1631.4),
    (3850, -572.4, 1628.7), (3875, -547.4, 1627.6), (3900, -522.4, 1626.6), (3925, -497.5, 1624.5), (3950, -472.5, 1624.4), (3975, -447.6, 1624.0), (4000, -422.6, 1623.6),
    (4025, -397.6, 1623.0), (4050, -372.6, 1623.0), (4075, -347.6, 1623.0), (4100, -322.7, 1621.6), (4125, -298.4, 1616.1), (4150, -276.2, 1604.6), (4175, -257.4, 1588.3),
    (4200, -240.2, 1570.2), (4225, -219.3, 1556.7), (4250, -196.4, 1546.7), (4275, -173.4, 1536.8), (4300, -150.6, 1526.6), (4325, -127.7, 1516.9), (4350, -112.1, 1497.7),
    (4375, -94.0, 1481.2), (4400, -69.6, 1477.0), (4425, -45.0, 1472.9), (4450, -20.2, 1471.2), (4475, 4.5, 1471.6), (4500, 26.2, 1459.6), (4525, 46.6, 1445.2),
    (4550, 60.8, 1424.9), (4575, 68.9, 1401.3), (4600, 82.1, 1380.5), (4625, 102.8, 1366.5), (4650, 123.3, 1352.3), (4675, 140.6, 1334.4), (4700, 156.6, 1315.2),
    (4725, 170.9, 1294.7), (4750, 185.7, 1274.5), (4775, 198.5, 1253.1), (4800, 214.3, 1234.0), (4825, 237.0, 1224.0), (4850, 256.8, 1209.2), (4875, 270.6, 1188.4),
    (4900, 281.5, 1165.9), (4925, 292.5, 1143.5), (4950, 301.6, 1120.3), (4975, 310.6, 1097.0), (5000, 323.5, 1075.7), (5025, 339.7, 1056.8), (5050, 355.0, 1037.0),
    (5075, 362.6, 1013.6), (5100, 359.8, 988.8), (5125, 356.0, 964.2), (5150, 357.0, 939.3), (5175, 358.7, 914.4), (5200, 360.2, 889.4), (5225, 357.4, 865.0),
    (5250, 339.0, 848.5), (5275, 316.4, 839.4), (5300, 292.9, 847.5), (5325, 269.0, 854.0), (5350, 244.2, 852.2), (5375, 221.1, 842.8), (5400, 202.0, 827.0),
    (5425, 189.1, 805.7), (5450, 181.9, 781.8), (5475, 175.9, 757.6), (5500, 171.0, 733.1), (5525, 168.5, 708.2), (5550, 165.9, 683.3), (5575, 161.5, 658.7),
    (5600, 158.0, 634.0), (5625, 155.0, 609.2), (5650, 151.9, 584.4), (5675, 152.2, 559.6), (5700, 164.0, 537.9), (5725, 181.7, 520.3), (5750, 195.5, 499.8),
    (5775, 198.0, 475.1), (5800, 192.5, 451.1), (5825, 172.5, 436.9), (5850, 157.6, 417.8), (5875, 155.3, 393.1), (5900, 159.5, 368.6), (5925, 167.1, 344.7),
    (5950, 174.8, 321.0), (5975, 174.0, 296.2), (6000, 168.0, 272.0), (6025, 161.6, 247.9), (6050, 157.4, 223.3), (6075, 151.9, 198.9), (6100, 141.6, 176.3),
    (6125, 119.2, 165.8), (6150, 97.3, 153.8), (6175, 80.3, 136.0), (6200, 83.0, 112.0), (6225, 92.5, 89.2), (6250, 77.3, 71.2), (6275, 56.7, 57.2),
    (6300, 43.1, 36.3), (6325, 32.2, 13.9), (6350, 10.7, 3.9), (6375, -11.9, -1.3), (6400, -21.6, -24.3), (6425, -31.8, -47.1), (6450, -43.8, -69.0),
    (6475, -57.6, -89.9), (6500, -74.9, -107.9), (6525, -90.7, -127.0), (6550, -97.0, -151.0), (6575, -92.1, -175.3), (6600, -87.7, -199.6), (6625, -100.8, -220.6),
    (6650, -118.5, -238.3), (6675, -135.6, -256.5), (6700, -152.2, -275.2), (6725, -172.0, -290.3), (6750, -195.1, -299.4), (6775, -219.4, -305.0), (6800, -242.6, -314.4),
    (6825, -264.4, -326.5), (6850, -286.0, -338.9), (6875, -306.3, -353.3), (6900, -322.5, -372.3), (6925, -338.7, -391.3), (6950, -359.2, -405.5), (6975, -380.4, -418.6),
    (7000, -401.2, -432.5), (7025, -422.2, -446.0), (7050, -444.3, -457.6), (7075, -465.9, -470.1), (7100, -489.0, -479.0), (7125, -513.0, -472.8), (7150, -533.9, -459.3),
    (7175, -553.9, -444.3), (7200, -573.8, -429.2), (7225, -585.4, -407.9), (7250, -583.4, -383.2), (7275, -577.6, -358.9), (7300, -571.3, -334.7), (7325, -588.0, -317.4),
    (7350, -607.8, -302.2), (7375, -631.1, -293.9), (7400, -655.9, -295.4), (7425, -680.4, -300.2), (7450, -705.3, -299.8), (7475, -725.2, -313.9), (7500, -728.3, -338.1),
    (7525, -728.9, -362.8), (7550, -727.0, -387.5), (7575, -725.6, -412.4), (7600, -725.2, -437.4), (7625, -726.2, -462.3), (7650, -735.6, -485.4), (7675, -737.7, -510.0),
    (7700, -733.9, -534.7), (7725, -735.7, -559.5), (7750, -748.6, -580.6), (7775, -770.0, -593.0), (7800, -794.9, -594.3), (7825, -819.3, -599.1), (7850, -842.9, -604.4),
    (7875, -845.4, -626.6), (7900, -840.2, -650.2), (7925, -858.1, -666.1), (7950, -882.9, -669.0), (7975, -905.0, -679.3), (8000, -919.0, -699.9), (8025, -932.5, -720.9),
    (8050, -940.7, -743.1), (8075, -952.6, -759.6),
]


def now(path):
    """A function from the metres used here to the index of the nearest point of `path`, a list of [x, z] a metre apart, as in data/lap.json."""
    out, last = [], 0
    for s, x, z in MARKS:
        guess = round(s * (len(path) - 1) / 8075); near = range(max(last, guess - 90), min(len(path), guess + 91))
        last = min(near, key=lambda i: (path[i][0] - x) ** 2 + (path[i][1] - z) ** 2); out.append(last)

    def to(s):
        k = min(int(s // 25), len(MARKS) - 2); a, b = MARKS[k][0], MARKS[k + 1][0]
        return round(out[k] + (out[k + 1] - out[k]) * (s - a) / (b - a))
    return to
