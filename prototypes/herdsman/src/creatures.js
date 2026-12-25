// The animals of the lake. Where the birds are is worked out from the ground beforehand (tools/birds.mjs, data/birds.json). Here a fixed number of
// figures of each kind goes round: they are handed to the places nearest to you, far enough off that nobody sees them come, and taken back when you
// have gone past. The timber bridge has a wagtail on its rail and a turtle by the creek, and now and then a flock comes over.
//   on foot: swamphen, ibis, egret, magpie, corella, wagtail. On the water: coot, duck, pelican, grebe, swans. On a stump: cormorant.
import * as THREE from 'three'
import {BRIDGE, DECK, clamp, height, lapNear, lerp, noise, onDeck, pathDistance, random, reeds, smooth, wet} from './world.js'
import {OUT, material} from './light.js'
import {Solid, solidMaterial} from './solid.js'
import list from '../data/birds.json'

function swanShape(young) {
  const S = new Solid(), B = young ? [.30, .28, .25] : [.022, .021, .022], W = young ? [.36, .34, .30] : [.04, .038, .038], bill = young ? [.10, .09, .09] : [.42, .035, .03]
  S.loft([[0, .20, -.56, .03, .02], [0, .19, -.44, .13, .07], [0, .15, -.24, .215, .14], [0, .13, 0, .245, .17], [0, .13, .22, .20, .165], [0, .16, .37, .11, .13], [0, .20, .43, .05, .06]], 18, B)
  for (const s of [-1, 1]) S.loft([[s * .10, .26, -.50, .03, .02], [s * .15, .25, -.34, .085, .055], [s * .175, .245, -.1, .10, .085], [s * .155, .235, .13, .07, .08], [s * .11, .22, .25, .02, .03]], 12, W)
  const neck = [[.16, .35, .078], [.27, .43, .058], [.42, .445, .044], [.58, .40, .037], [.72, .355, .034], [.82, .37, .035], [.875, .42, .038]]
  S.loft(neck.map(([y, z, r]) => [0, y, z, r, r]), 12, B); S.ball(0, .885, .445, .042, .044, .062, B)
  S.loft([[0, .885, .485, .026, .026], [0, .872, .53, .020, .018], [0, .862, .575, .016, .010], [0, .858, .60, .008, .006]], 10, bill)
  return S.geometry()
}
function turtleShape() {
  const S = new Solid(), D = [.055, .048, .030], K = [.10, .095, .06]
  S.loft([[0, .02, -.15, .03, .012], [0, .035, -.12, .085, .035], [0, .045, -.03, .108, .058], [0, .045, .06, .095, .050], [0, .035, .12, .05, .022]], 16, D)
  S.loft([[0, .03, .10, .022, .018], [.02, .045, .17, .018, .015], [.045, .075, .22, .017, .014], [.06, .095, .25, .022, .014], [.066, .096, .285, .012, .008]], 10, K, {side: [1, 0, 0]})
  for (const [x, z] of [[-.10, .07], [.10, .07], [-.09, -.10], [.09, -.10]]) S.loft([[x * .8, .025, z, .020, .013], [x * 1.45, .008, z * 1.2, .024, .008]], 8, K, {side: [0, 0, 1]})
  return S.geometry()
}
function wagtailShape() {
  const B = [.018, .018, .02], W = [.62, .62, .60], body = new Solid(), tail = new Solid()
  body.loft([[0, .062, -.045, .010, .010], [0, .058, -.02, .024, .022], [0, .062, .012, .027, .026], [0, .082, .034, .021, .022], [0, .10, .044, .010, .010]], 12, B); body.ball(0, .047, .012, .020, .017, .028, W); body.ball(0, .104, .043, .019, .019, .021, B); body.loft([[0, .104, .060, .005, .004], [0, .102, .080, .001, .001]], 6, B)
  for (const s of [-1, 1]) { body.loft([[s * .009, .035, .006, .0018, .0018], [s * .010, .0, .010, .0016, .0016]], 5, B); body.ball(s * .014, .1135, .054, .004, .0022, .008, W, 4, 6) }
  tail.loft([[0, 0, 0, .008, .004], [0, .008, -.05, .013, .003], [0, .014, -.10, .019, .002]], 8, B); return [body.geometry(), tail.geometry()]
}

// The birds of the lake. Parts are numbered: 0 body, 1 neck and head, which turn about `neck`, 2 and 3 legs, which swing from `hip`.
const BIRDS = {
  swamphen: {name: 'Purple swamphens', many: 2, neck: [.29, .09], hip: [.23, -.01], dip: 1.25, range: 14, reach: 95, pool: 7, shy: 5.5, pace: 1.9, bolt: 1.1, flies: [[.03, .04, .12], [.02, .022, .03], .25, .5], shape(S) {
    const B = [.026, .034, .135], K = [.018, .020, .026], RED = [.50, .035, .02], L = [.34, .10, .07]
    S.loft([[0, .285, -.185, .006, .006, [.7, .7, .68]], [0, .275, -.15, .035, .03, [.7, .7, .68]], [0, .262, -.09, .062, .056, K], [0, .255, -.01, .078, .076], [0, .265, .06, .070, .076], [0, .295, .105, .045, .052], [0, .32, .12, .02, .02]], 12, B)
    for (const s of [-1, 1]) S.loft([[s * .012, .30, -.19, .008, .008], [s * .045, .285, -.10, .030, .040], [s * .060, .278, .0, .026, .046], [s * .052, .275, .07, .012, .02]], 8, K)
    S.bone = 1; S.loft([[0, .285, .085, .046, .05], [0, .34, .125, .030, .030], [0, .39, .14, .025, .024], [0, .425, .15, .026, .026]], 10, B); S.ball(0, .435, .158, .026, .027, .034, B)
    S.loft([[0, .468, .160, .012, .008], [0, .458, .178, .014, .016], [0, .442, .205, .011, .014], [0, .425, .235, .003, .004]], 8, RED)
    for (const s of [-1, 1]) { S.bone = s < 0 ? 2 : 3; S.loft([[s * .032, .23, -.01, .018, .018, B], [s * .033, .17, -.018, .009, .009], [s * .034, .09, -.026, .0065, .0065], [s * .036, .008, -.004, .006, .006]], 6, L, {side: [1, 0, 0]}); for (const a of [-.5, 0, .5]) S.loft([[s * .036, .006, -.004, .005, .004], [s * .036 + Math.sin(a) * .075, .004, Math.cos(a) * .075, .003, .003]], 5, L, {side: [0, 1, 0]}) }
  }},
  ibis: {name: 'White ibis', many: 5, neck: [.40, .15], hip: [.31, -.02], dip: 1.5, range: 24, reach: 150, pool: 12, shy: 5.5, pace: 1.5, bolt: 1.8, flies: [[.66, .64, .60], [.05, .05, .05], .55, 1], shape(S) {
    const W = [.62, .60, .54], K = [.022, .020, .020], P = [.10, .075, .07]
    S.loft([[0, .37, -.27, .010, .010, K], [0, .375, -.235, .045, .035, K], [0, .37, -.19, .072, .062, [.40, .38, .34]], [0, .36, -.07, .098, .095], [0, .365, .05, .092, .10], [0, .40, .13, .058, .070], [0, .44, .165, .028, .030]], 14, W)
    for (const s of [-1, 1]) S.loft([[s * .02, .40, -.29, .010, .012, K], [s * .055, .395, -.19, .030, .050, [.30, .28, .25]], [s * .075, .39, -.05, .028, .066], [s * .062, .38, .07, .012, .03]], 8, W)
    S.bone = 1; S.loft([[0, .40, .13, .050, .056], [0, .47, .19, .028, .030], [0, .535, .205, .019, .019, [.28, .25, .23]], [0, .59, .205, .016, .016, K], [0, .625, .222, .018, .018, K]], 10, W); S.ball(0, .632, .236, .021, .022, .030, K)
    S.loft([[0, .632, .258, .010, .011], [0, .622, .305, .008, .009], [0, .595, .355, .0065, .007], [0, .555, .395, .005, .006], [0, .512, .418, .003, .004]], 7, K)
    for (const s of [-1, 1]) { S.bone = s < 0 ? 2 : 3; S.loft([[s * .038, .31, -.02, .024, .024, W], [s * .038, .235, -.03, .009, .009], [s * .038, .12, -.04, .007, .007], [s * .040, .008, -.012, .006, .006]], 6, P); S.loft([[s * .04, .006, -.03, .005, .004], [s * .04, .005, .055, .007, .003]], 5, P, {side: [1, 0, 0]}) }
  }},
  egret: {name: 'Great egret', many: 1, neck: [.60, .14], hip: [.50, -.02], dip: .35, range: 34, reach: 190, pool: 3, shy: 0, pace: 0, bolt: 4.2, flies: [[.76, .76, .73], [.76, .76, .73], .25, 1.05], shape(S) {
    const W = [.76, .76, .73], K = [.025, .022, .020], Y = [.62, .36, .04]
    S.loft([[0, .53, -.30, .010, .008], [0, .55, -.22, .045, .035], [0, .565, -.09, .082, .078], [0, .585, .04, .078, .082], [0, .62, .12, .046, .058], [0, .65, .15, .02, .024]], 14, W); for (const s of [-1, 1]) S.loft([[s * .02, .54, -.31, .010, .012], [s * .05, .58, -.15, .026, .05], [s * .058, .60, .0, .024, .058], [s * .045, .60, .09, .01, .02]], 8, W)
    S.bone = 1; S.loft([[0, .60, .11, .040, .046], [0, .68, .20, .024, .026], [0, .76, .215, .017, .018], [0, .83, .165, .014, .015], [0, .905, .145, .0135, .014], [0, .965, .172, .015, .015]], 10, W); S.ball(0, .972, .195, .018, .019, .036, W); S.loft([[0, .972, .225, .010, .011], [0, .966, .28, .006, .007], [0, .960, .335, .002, .002]], 7, Y)
    for (const s of [-1, 1]) { S.bone = s < 0 ? 2 : 3; S.loft([[s * .034, .52, -.02, .020, .020, W], [s * .034, .43, -.03, .008, .008], [s * .034, .22, -.04, .006, .006], [s * .036, -.05, -.015, .006, .006]], 6, K) }
  }},
  coot: {name: 'Coots', many: 4, floats: true, neck: [.10, .10], dip: .5, most: 50, range: 40, reach: 125, pool: 18, shy: 9, pace: .8, shape(S) {
    const B = [.030, .031, .034], K = [.014, .014, .015], W = [.78, .75, .70]
    S.loft([[0, .075, -.17, .010, .010], [0, .06, -.13, .055, .040], [0, .045, -.04, .085, .070], [0, .045, .05, .078, .070], [0, .07, .11, .046, .050], [0, .10, .13, .02, .02]], 12, B); S.bone = 1; S.loft([[0, .08, .095, .040, .042], [0, .14, .125, .026, .026], [0, .18, .13, .024, .024]], 10, K); S.ball(0, .192, .138, .025, .026, .031, K); S.loft([[0, .218, .152, .008, .006], [0, .202, .172, .010, .013], [0, .185, .205, .003, .004]], 7, W)
  }},
  duck: {name: 'Black ducks', many: 3, floats: true, neck: [.12, .15], dip: .5, most: 58, range: 34, reach: 140, pool: 9, shy: 10, pace: .9, bolt: 2.6, flies: [[.10, .07, .045], [.16, .12, .09], .5, .85], shape(S) {
    const B = [.085, .058, .036], D = [.045, .032, .024], F = [.34, .28, .19], G = [.12, .13, .12]
    S.loft([[0, .115, -.27, .012, .008, D], [0, .085, -.21, .055, .035, D], [0, .055, -.09, .098, .075], [0, .055, .05, .095, .078], [0, .075, .14, .060, .058], [0, .10, .17, .025, .025]], 14, B); for (const s of [-1, 1]) S.loft([[s * .02, .13, -.25, .010, .012], [s * .070, .105, -.12, .024, .045], [s * .078, .09, .03, .018, .045], [s * .055, .08, .11, .008, .02]], 8, D)
    S.bone = 1; S.loft([[0, .09, .14, .045, .045], [0, .16, .175, .028, .028, [.18, .14, .09]], [0, .205, .185, .026, .027, F]], 10, B); S.ball(0, .225, .198, .029, .030, .044, F); S.loft([[0, .252, .165, .012, .008], [0, .257, .198, .020, .008], [0, .240, .236, .010, .006]], 8, D); for (const s of [-1, 1]) S.loft([[s * .026, .229, .170, .004, .006], [s * .029, .229, .20, .004, .006], [s * .018, .222, .235, .004, .005]], 5, D); S.loft([[0, .222, .232, .014, .013], [0, .212, .262, .014, .007], [0, .207, .288, .011, .004]], 8, G)
  }},
  pelican: {name: 'Australian pelicans', many: 2, floats: true, neck: [.30, .36], dip: .16, range: 70, reach: 260, pool: 7, shy: 12, pace: .7, shape(S) {
    const W = [.76, .75, .71], K = [.022, .021, .022], P = [.72, .36, .30], Q = [.66, .42, .30]
    S.loft([[0, .27, -.60, .03, .015, K], [0, .24, -.50, .13, .07, K], [0, .19, -.28, .225, .155], [0, .17, 0, .255, .19], [0, .19, .24, .20, .17], [0, .26, .38, .11, .12], [0, .32, .43, .05, .05]], 18, W); for (const s of [-1, 1]) S.loft([[s * .06, .32, -.58, .03, .03, K], [s * .155, .32, -.34, .075, .085, K], [s * .20, .31, -.08, .062, .105, [.35, .35, .34]], [s * .185, .29, .14, .040, .08, K], [s * .13, .27, .27, .012, .02, K]], 10, K)
    S.bone = 1; S.loft([[0, .28, .33, .095, .105], [0, .42, .43, .062, .066], [0, .56, .42, .046, .046], [0, .68, .375, .040, .040], [0, .775, .375, .041, .042]], 14, W); S.ball(0, .80, .40, .046, .048, .072, W); for (const s of [-1, 1]) S.ball(s * .036, .812, .425, .012, .017, .020, [.70, .50, .12], 4, 8)
    S.loft([[0, .802, .455, .030, .020], [0, .775, .60, .024, .010], [0, .735, .76, .024, .008], [0, .712, .84, .010, .008, [.40, .30, .50]]], 9, P); S.loft([[0, .770, .455, .022, .030], [0, .735, .56, .022, .042], [0, .715, .69, .016, .026], [0, .708, .82, .006, .006]], 9, Q)
  }},
  grebe: {name: 'Great crested grebes', many: 2, floats: true, neck: [.10, .13], dip: .4, most: 70, range: 44, reach: 130, pool: 4, shy: 14, pace: 1, shape(S) {
    const B = [.085, .065, .05], W = [.66, .63, .58], K = [.022, .018, .017], R = [.19, .072, .028]
    S.loft([[0, .09, -.23, .012, .010, B], [0, .07, -.18, .060, .045, B], [0, .045, -.05, .092, .066, B], [0, .045, .07, .080, .062, B], [0, .07, .14, .045, .045, W], [0, .10, .16, .02, .02, W]], 12, B)
    S.bone = 1; S.loft([[0, .07, .14, .036, .036, W], [0, .17, .165, .022, .024, W], [0, .27, .150, .017, .018, W], [0, .335, .150, .019, .020, W]], 10, W); S.loft([[0, .315, .125, .012, .020, R], [0, .345, .135, .044, .040, R], [0, .372, .150, .026, .030, K]], 10, R); S.ball(0, .375, .165, .022, .022, .034, W, 5, 8); S.loft([[0, .392, .185, .012, .010], [0, .402, .155, .022, .014], [0, .425, .118, .016, .010], [0, .440, .095, .003, .003]], 7, K)
    S.loft([[0, .374, .195, .009, .009], [0, .368, .235, .005, .005], [0, .364, .262, .001, .001]], 6, [.42, .20, .15])
  }},
  magpie: {name: 'Magpies', many: 2, neck: [.20, .06], hip: [.155, -.01], dip: 1.35, range: 17, reach: 100, pool: 6, shy: 4, pace: 1.7, bolt: 1.6, flies: [[.03, .03, .034], [.45, .45, .44], .3, .5], shape(S) {
    const K = [.016, .016, .020], W = [.72, .71, .68], L = [.03, .03, .032]
    S.loft([[0, .175, -.235, .022, .008, K], [0, .180, -.15, .024, .012, W], [0, .188, -.10, .046, .036, W], [0, .190, -.02, .062, .056, K], [0, .205, .045, .054, .054, K], [0, .235, .08, .032, .034, K]], 12, K); S.loft([[0, .222, -.12, .020, .012], [0, .240, -.04, .036, .018], [0, .256, .035, .034, .020], [0, .27, .07, .016, .012]], 8, W); for (const s of [-1, 1]) S.loft([[s * .020, .195, -.17, .006, .010], [s * .048, .205, -.06, .014, .030], [s * .050, .21, .03, .010, .020]], 7, K)
    S.bone = 1; S.loft([[0, .225, .062, .034, .036], [0, .272, .088, .024, .025], [0, .292, .098, .024, .024]], 9, K); S.ball(0, .298, .106, .024, .023, .031, K, 5, 9); S.loft([[0, .298, .132, .010, .010, [.36, .38, .42]], [0, .292, .165, .006, .007, [.30, .32, .36]], [0, .286, .192, .001, .002, K]], 7, [.36, .38, .42])
    for (const s of [-1, 1]) { S.bone = s < 0 ? 2 : 3; S.loft([[s * .024, .155, -.01, .013, .013, K], [s * .024, .09, -.016, .005, .005], [s * .025, .008, -.004, .0045, .0045]], 5, L); S.loft([[s * .025, .005, -.03, .004, .003], [s * .025, .004, .035, .004, .003]], 4, L, {side: [1, 0, 0]}) }
  }},
  corella: {name: 'Little corellas', many: 9, neck: [.20, .06], hip: [.10, 0], dip: 1.1, range: 30, reach: 140, pool: 14, shy: 5, pace: .7, bolt: 4.6, flies: [[.66, .65, .61], [.68, .66, .54], .12, .5], shape(S) {
    const W = [.64, .63, .58], G = [.30, .30, .32]
    S.loft([[0, .10, -.21, .020, .008], [0, .13, -.13, .038, .026], [0, .155, -.03, .064, .058], [0, .185, .04, .058, .056], [0, .22, .07, .036, .036]], 11, W); S.bone = 1; S.loft([[0, .205, .055, .040, .042], [0, .25, .08, .034, .036]], 9, W); S.ball(0, .268, .092, .034, .035, .040, W, 6, 10); S.loft([[0, .294, .082, .014, .008], [0, .302, .060, .005, .004]], 6, W); S.loft([[0, .276, .126, .013, .014], [0, .262, .147, .010, .010], [0, .246, .145, .003, .004]], 7, [.55, .53, .48]); for (const s of [-1, 1]) S.ball(s * .030, .272, .102, .005, .012, .013, G, 4, 6)
    for (const s of [-1, 1]) { S.bone = s < 0 ? 2 : 3; S.loft([[s * .026, .11, 0, .014, .014, W], [s * .026, .03, 0, .007, .007], [s * .026, .006, .014, .012, .005]], 5, G) }
  }},
  // Willie wagtail on the grass. What turns about the "neck" is its tail.
  wagtail: {name: 'Willie wagtail', many: 1, neck: [.066, -.042], hip: [.035, .006], dip: 0, range: 13, reach: 50, pool: 3, shy: 3.4, pace: 2.4, bolt: 2.0, flies: [[.02, .02, .022], [.03, .03, .03], .05, .24], shape(S) {
    const B = [.018, .018, .02], W = [.62, .62, .60]; S.loft([[0, .062, -.045, .010, .010], [0, .058, -.02, .024, .022], [0, .062, .012, .027, .026], [0, .082, .034, .021, .022], [0, .10, .044, .010, .010]], 10, B); S.ball(0, .047, .012, .020, .017, .028, W, 5, 8); S.ball(0, .104, .043, .019, .019, .021, B, 6, 9); S.loft([[0, .104, .060, .005, .004], [0, .102, .080, .001, .001]], 5, B); for (const s of [-1, 1]) S.ball(s * .014, .1135, .054, .004, .0022, .008, W, 3, 5)
    S.bone = 1; S.loft([[0, .064, -.040, .008, .004], [0, .078, -.09, .013, .003], [0, .092, -.145, .019, .002]], 7, B); for (const s of [-1, 1]) { S.bone = s < 0 ? 2 : 3; S.loft([[s * .009, .035, .006, .0018, .0018], [s * .010, 0, .010, .0016, .0016]], 4, B) }
  }},
  cormorant: {name: 'Little pied cormorant', many: 1, perch: true, neck: [.52, .02], dip: .25, range: 32, reach: 130, pool: 3, shy: 0, pace: 0, shape(S) {
    const K = [.020, .021, .024], W = [.70, .69, .65], D = [.070, .062, .054]
    S.loft([[-.05, -.6, .02, .075, .080], [0, -.02, 0, .056, .064], [.018, .10, .012, .066, .052], [.006, .20, .004, .046, .050], [.012, .27, .012, .050, .040], [.016, .30, .010, .012, .020]], 8, D, {side: [0, 0, 1]}); S.loft([[.03, .02, .02, .034, .030], [.13, .12, .06, .024, .020], [.17, .24, .05, .017, .015], [.27, .33, .09, .006, .006]], 6, D, {side: [0, 0, 1]}); S.loft([[-.03, .08, -.02, .020, .020], [-.10, .17, -.05, .012, .012], [-.12, .23, -.04, .008, .008]], 5, D, {side: [0, 0, 1]})
    S.loft([[0, .20, -.17, .030, .008, K], [0, .25, -.11, .030, .016, K], [0, .29, -.05, .052, .045, K], [0, .38, 0, .062, .060], [0, .47, .02, .052, .052], [0, .54, .03, .030, .032]], 12, W); for (const s of [-1, 1]) S.loft([[s * .02, .25, -.13, .012, .020], [s * .045, .33, -.045, .022, .040], [s * .050, .43, -.015, .020, .040], [s * .036, .50, 0, .008, .016]], 8, K); S.loft([[0, .30, -.075, .03, .02], [0, .42, -.045, .045, .022], [0, .52, -.005, .030, .018]], 8, K)
    S.bone = 1; S.loft([[0, .51, .02, .030, .032], [0, .59, .045, .019, .020], [0, .655, .035, .018, .019]], 9, W); S.loft([[0, .53, -.012, .018, .012], [0, .60, .024, .014, .010], [0, .665, .012, .015, .012]], 7, K); S.ball(0, .672, .046, .019, .020, .032, K, 5, 9); S.loft([[0, .670, .075, .008, .009], [0, .667, .125, .004, .005], [0, .660, .135, .002, .003]], 6, [.50, .40, .12])
  }},
  swans: {name: 'Black swans', many: 5, floats: true, family: true, neck: [.30, .42], dip: 0, range: 60, reach: 230, pool: 4, shy: 11, pace: .8, geometry: () => swanShape(false)},
  // The young of the swans: never a place of its own.
  cygnet: {name: 'Cygnets', many: 3, floats: true, neck: [.30, .42], dip: 0, range: 60, reach: 120, pool: 6, shy: 11, pace: .8, geometry: () => swanShape(true)}
}
const KIN = [[0, 0], [-1.7, 1.2], [-1.1, -.9], [-1.9, -.6], [-2.5, .1]] // metres ahead and to the side, in a family of swans
const birdMaterial = ({neck: [ny, nz], hip: [hy, hz] = [0, 0]}) => material({
  side: THREE.DoubleSide, vertex: `in vec3 tone;in float bone;in vec4 iA;in vec3 iB;out vec3 vP,vN,vC;
  vec2 turn(vec2 q,float a){float c=cos(a),s=sin(a);return vec2(q.x*c-q.y*s,q.x*s+q.y*c);}
  void main(){vec3 p=position,n=normal;float d=distance(iA.xz,cameraPosition.xz);
    // Legs no thinner than a pixel, so they do not flicker.
    if(bone>1.5){p.xz+=n.xz*max(0.,d*pix*.55-.006);float a=iB.z*(bone>2.5?1.:-1.);p.yz=turn(p.yz-vec2(${hy},${hz}),a)+vec2(${hy},${hz});n.yz=turn(n.yz,a);}
    else if(bone>.5){float k=iB.y*smoothstep(0.,.07,length(p.yz-vec2(${ny},${nz})));p.yz=turn(p.yz-vec2(${ny},${nz}),k)+vec2(${ny},${nz});n.yz=turn(n.yz,k);}
    float c=cos(iA.w),s=sin(iA.w);p*=iB.x;vP=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)+iA.xyz;vN=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c);vC=tone;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fragment: `in vec3 vP,vN,vC;void main(){if(vP.y<clipY)discard;vec3 col=shade(vC*(.86+.28*vnoise(vP.xz*70.+vP.y*53.)),normalize(vN),vP,1.,.08,.10);${OUT}}`
})
// A bird on the wing, any bird: `iC` paints its body, `iD` its wing tips, and a long neck is a matter of pulling the front out.
function flyerShape() {
  const S = new Solid(), B = [1, 0, 0], W = [1, 0, 0], T = [0, 1, 0]
  S.loft([[0, -.01, -.50, .07, .008], [0, 0, -.30, .055, .035], [0, 0, -.05, .085, .080], [0, .005, .16, .070, .070], [0, .02, .26, .030, .032]], 8, B); S.bone = 1; S.loft([[0, .02, .24, .030, .032], [0, .025, .36, .028, .030], [0, .03, .43, .032, .034], [0, .02, .47, .014, .014], [0, .015, .54, .003, .003, T]], 7, B); S.bone = 4
  for (const s of [-1, 1]) { const o = S.p.length / 3, R = [[.05, .13, -.13], [.30, .20, -.12], [.55, .13, -.13], [.78, .02, -.13], [.95, -.10, -.14]]; R.forEach(([x, a, b], i) => { for (const z of [a, b]) { S.p.push(s * x, .03, z); S.c.push(...i > 2 ? T : W); S.b.push(4) } }); for (let i = 0; i < R.length - 1; i++) { const k = o + i * 2; s > 0 ? S.i.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) : S.i.push(k, k + 2, k + 1, k + 1, k + 2, k + 3) } }
  return S.geometry()
}
const flyerMaterial = () => material({
  side: THREE.DoubleSide, vertex: `in vec3 tone;in float bone;in vec4 iA,iB,iC,iD;out vec3 vP,vN,vC;
  void main(){vec3 p=position,n=normal;if(bone>.5&&bone<1.5)p.z+=iC.w*(p.z-.24)*2.4;
    if(bone>3.5){float x=abs(p.x),a=iB.w*sin(iB.y-x*1.3)+.06;p.y+=sin(a)*x;p.x*=cos(a);p.z+=.10*sin(iB.y+1.4)*iB.w*x;n=normalize(vec3(-sign(p.x)*sin(a),cos(a),0.));}
    float r=iD.w,cr=cos(r),sr=sin(r);p.xy=vec2(p.x*cr-p.y*sr,p.x*sr+p.y*cr);n.xy=vec2(n.x*cr-n.y*sr,n.x*sr+n.y*cr);float cp=cos(iB.z),sp=sin(iB.z);p.yz=vec2(p.y*cp+p.z*sp,p.z*cp-p.y*sp);
    float c=cos(iA.w),s=sin(iA.w);p*=iB.x;vP=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)+iA.xyz;vN=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c);vC=iC.rgb*tone.x+iD.rgb*tone.y;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fragment: `in vec3 vP,vN,vC;void main(){if(vP.y<clipY)discard;vec3 col=shade(vC,normalize(vN)*(gl_FrontFacing?1.:-1.),vP,1.,.10,.06);${OUT}}`
})
/** Many of one thing in a single draw. `sizes` says how many numbers each figure brings under which name. */
function crowd(shape, mat, n, sizes, scene, mirror) {
  const g = new THREE.InstancedBufferGeometry(); for (const k in shape.attributes) if (k !== 'uv') g.setAttribute(k, shape.attributes[k]); g.setIndex(shape.index); g.instanceCount = 0
  const out = {}; for (const [k, size] of Object.entries(sizes)) { const a = out[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a) }
  const m = out.mesh = new THREE.Mesh(g, mat); m.frustumCulled = false; m.visible = false; m.layers.enable(mirror); scene.add(m); return out
}
// What comes over: how many, metres a second, how high, beats a second, how far each beat goes, body, wing tips, neck, size, and how they keep together.
const OVER = {
  ibis: {name: 'White ibis', many: 7, v: 12, high: [16, 34], beat: 3.1, amp: .42, body: [.62, .60, .56], wing: [.05, .05, .05], neck: .5, size: .85, vee: 1.5, wet: 1},
  pelican: {name: 'Australian pelicans', many: 3, v: 11, high: [22, 46], beat: 1.1, amp: .16, body: [.70, .69, .66], wing: [.03, .03, .035], neck: .08, size: 1.6, vee: 3.2, wet: 2},
  lorikeet: {name: 'Rainbow lorikeets', many: 6, v: 17, high: [9, 18], beat: 8.5, amp: .62, body: [.07, .22, .05], wing: [.05, .10, .04], neck: 0, size: .32, loose: 1.6, wet: 1},
  corella: {name: 'Little corellas', many: 9, v: 13, high: [12, 24], beat: 4.6, amp: .55, body: [.74, .74, .70], wing: [.74, .72, .62], neck: .05, size: .45, loose: 2.6, wet: 1},
  duck: {name: 'Black ducks', many: 4, v: 18, high: [8, 20], beat: 6.5, amp: .45, body: [.10, .07, .05], wing: [.14, .11, .08], neck: .5, size: .6, vee: 1.4, wet: 2}
}, FLYERS = 24, V = new THREE.Vector3()
const turn = a => a - 6.283185307 * Math.round(a / 6.283185307), stand = (x, z) => wet(x, z) > .15 && pathDistance(x, z) > 1.2 && !onDeck(x, z)

/** Where a kind of bird is close by, for src/sound.js: a song comes from whoever sings it. */
export const about = {seen: () => null}
export class Creatures {
  constructor(scene, mirror) {
    about.seen = kind => this.seen(kind); this.t = 0; this.tick = 0; this.next = 14; this.kinds = {}; this.targets = []; this.eye = new THREE.Vector3(1e6, 0, 0); this.vx = this.vz = 0; this.over = null
    for (const [id, K] of Object.entries(BIRDS)) {
      const S = K.geometry ? null : new Solid(); K.shape?.(S); this.kinds[id] = {id, ...K, ...crowd(K.geometry?.() ?? S.geometry(), birdMaterial(K), K.pool, {iA: 4, iB: 3}, scene, mirror), free: Array.from({length: K.pool}, (_, i) => ({n: i, pos: new THREE.Vector3(), rot: 0, seed: 0, k: 1, a: 0, r: 0, ox: 0, oz: 0, run: 0, off: 0, gone: false, on: null, spots: new Float32Array(16)})), count: 0, least: K.pool}
    }
    const n = {}; this.places = JSON.parse(list).map(([kind, x, z, many, s], i) => {
      const K = this.kinds[kind], p = {K, x, z, x0: x, z0: z, many, s, i, on: false, bad: false, grow: 0, d: 1e9, birds: [], fled: -1, near: null, home: new THREE.Vector3(x, .2, z)}
      n[kind] = (n[kind] ?? 0) + 1; p.target = {id: kind + '-' + n[kind], kind, s, name: many > 1 ? K.name : K.name.replace(/s$/, ''), range: K.range, most: K.most, tall: Math.max(.2, K.neck[0] * 1.1), at: () => (p.near ? p.near.pos : p.home), live: () => p.on && p.fled < 0 && p.grow > .6}
      this.targets.push(p.target); return p
    })
    this.air = {...crowd(flyerShape(), flyerMaterial(), FLYERS, {iA: 4, iB: 4, iC: 4, iD: 4}, scene, mirror), list: Array.from({length: FLYERS}, () => ({on: false, pos: new THREE.Vector3(), yaw: 0, v: 0, up: 0, age: 0, phase: 0, look: null, size: 1, past: false, a: 0, b: 0, curve: 0, bank: 0}))}
    if (BRIDGE) { const mat = solidMaterial(.18); this.addBridge(scene, (g, m) => { const k = new THREE.Mesh(g, m); k.layers.enable(mirror); scene.add(k); return k }, mat, solidMaterial(.5)) }
    this.targets.sort((a, b) => a.s - b.s)
  }
  /** Where one of this kind is, close by, for the song it sings. */
  seen(kind) { let best = null, d = 75; for (const p of this.places) if (p.on && p.fled < 0 && p.K.id === kind && p.d < d) { d = p.d; best = p } return best ? best.target.at() : this.over?.kind === kind ? this.over.lead.pos : null }
  come(tile) { if (this.turtle && Math.floor((BRIDGE.x0 - tile.x) / 64) === 0 && Math.floor((BRIDGE.z - tile.z) / 64) === 0) this.lay = true }
  /** Straight after a jump: everybody in their place, nobody on the wing. */
  bring(x, z) { for (const p of this.places) if (p.back) { [p.x0, p.z0] = p.back; p.back = null; p.home.set(p.x0, .2, p.z0) } this.eye.set(x, 1.6, z); this.vx = this.vz = 0; for (const f of this.air.list) f.on = false; this.over = null; this.hand(99); this.jumped = true }
  /** Gives the figures of what lies behind you to what comes up. `most` is how many places may be filled now. */
  hand(most) {
    const {x, z} = this.eye; for (const p of this.places) { p.d = Math.hypot(p.x - x, p.z - z); if (p.on && p.d > p.K.reach * 1.06) this.leave(p); if (p.bad && p.d > p.K.reach * 1.3) p.bad = false }
    for (let i = 0; i < most; i++) {
      let best = null; for (const p of this.places) if (!p.on && !p.bad && p.d < p.K.reach && (!best || p.d < best.d) && (p.K.free.length || this.spare(p))) best = p; if (!best) return
      if (!best.K.free.length) this.leave(this.spare(best)); this.fill(best)
    }
  }
  /** For somebody who goes where they like. When there is nothing on the way that they have not met, birds from the far side of the lake move there: as far off as
   *  birds are ever drawn, so nobody sees them come. `on(d)` is where you are in d metres, `known` whom you have met already,
   *  and after a long wait (`due`) somebody comes whatever else there may be behind the reeds, or over your head where there is nowhere to stand. The slower you go, the nearer they are. */
  meet(on, v, known, due) {
    const K = this.kinds[v < 2.4 ? 'wagtail' : v < 7 ? 'magpie' : v < 12 ? 'corella' : 'ibis'], far = K.reach * .95; if (!due) for (let d = 4; d < far + 12; d += 9) { const [x, z] = on(d); if (this.places.some(p => !p.bad && p.fled < 0 && !known(p.target) && Math.hypot(p.x - x, p.z - z) < p.K.range * .8)) return false }
    const [x0, z0] = on(far - 14), open = (x, z) => { if (!stand(x, z) || pathDistance(x, z) < 2.6) return false; for (let f = 0; f <= 1; f += .1) if (reeds(lerp(x0, x, f), lerp(z0, z, f)) > .2) return false; return true }
    let spot = null; for (let k = 0; k < 24 && !spot; k++) { const [x, z] = on(far - (k >> 2) * 5), [a, b] = on(far - (k >> 2) * 5 + 2), l = Math.hypot(a - x, b - z) || 1, r = (k & 1 ? 1 : -1) * (k & 2 ? 8 : 4.5), X = x - (b - z) / l * r, Z = z + (a - x) / l * r; if (open(X, Z)) spot = [X, Z] }
    if (!spot) { if (due) this.pass(); return due } let who = null; for (const p of this.places) if (p.K === K && !p.on && !known(p.target) && p.d > 200 && (!who || p.d > who.d)) who = p; if (!who) return false
    who.back ??= [who.x0, who.z0]; [who.x0, who.z0] = [who.x, who.z] = spot; who.home.set(spot[0], .2, spot[1]); who.bad = false; return true
  }
  /** Somebody of the same kind much further off, who can be sent for without being missed. */
  spare(p) { let far = null; for (const q of this.places) if (q.on && q.K === p.K && q.d > p.d + 25 && (q.d > q.K.reach * .9 || !this.facing(q.x, q.z, 8)) && (!far || q.d > far.d)) far = q; return far }
  leave(p) { for (const b of p.birds) { b.on = null; b.home.free.push(b) } p.birds.length = 0; p.on = false; p.near = null; p.fled = -1; p.grow = 0 }
  fill(p) {
    const {K} = p, R = random(p.i * 7919 + 13); p.x = p.x0; p.z = p.z0
    // The ground may have been drawn anew since the birds were placed. Then they look for the nearest spot that suits them, or stay away.
    const fits = K.floats ? (a, b) => wet(a, b) < -.8 && wet(a + 2.6, b) < -.3 && wet(a - 2.6, b) < -.3 && wet(a, b + 2.6) < -.3 && wet(a, b - 2.6) < -.3 : K.perch ? (a, b) => wet(a, b) < -.6 && reeds(a, b) < 0 : p.K.id === 'egret' ? (a, b) => wet(a, b) > -.9 && wet(a, b) < 3 && pathDistance(a, b) > 1.8 : (a, b) => wet(a, b) > .15 && pathDistance(a, b) > 1.8 && !onDeck(a, b, .5)
    if (!fits(p.x, p.z)) { let ok = false; for (let r = 1.5; r < 16 && !ok; r += 1.5) for (let a = 0; a < 6.28; a += .6) if (fits(p.x0 + Math.cos(a) * r, p.z0 + Math.sin(a) * r)) { p.x = p.x0 + Math.cos(a) * r; p.z = p.z0 + Math.sin(a) * r; ok = true; break } if (!ok) { p.bad = true; return } }
    for (let i = 0; i < p.many; i++) {
      const Q = K.family && i > 1 ? this.kinds.cygnet : K; if (!Q.free.length) break; const b = Q.free.pop(); Q.least = Math.min(Q.least, Q.free.length); b.home = Q; b.on = p; b.i = i; p.birds.push(b)
      b.seed = R() * 99; b.k = (1.06 + (R() - .5) * .16) * (K.family ? i > 1 ? .44 : 1.12 - i * .07 : 1); b.a = i / p.many * 6.283 + R(); b.r = p.many > 1 ? (K.floats ? .5 + R() * 1.9 : Math.sqrt(p.many) * (.35 + R() * .45)) : 0; b.rot = R() * 6.283; b.ox = b.oz = b.run = 0; b.gone = false; b.off = -1; b.y = 0
      if (!K.floats && !K.perch) this.ground(p, b); b.pos.set(p.x, 0, p.z)
    }
    p.on = true; p.fled = -1; p.near = p.birds[0]; p.grow = 0; p.phase = R() * 50
  }
  /** Eight dry places to walk between, off the path. An egret may stand in the shallows. */
  ground(p, b) { const R = random(Math.round(b.seed * 1000)), wade = p.K.id === 'egret', reach = wade ? .7 : 1.9, x0 = p.x + Math.cos(b.a) * b.r, z0 = p.z + Math.sin(b.a) * b.r, ok = (x, z) => pathDistance(x, z) > 1.8 && wet(x, z) > (wade ? -.9 : .15); let lx = p.x, lz = p.z; for (let i = 0; i < 8; i++) { for (let t = 0; t < 10; t++) { const a = R() * 6.283, r = Math.sqrt(R()) * reach, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r; if (ok(x, z)) { lx = x; lz = z; break } } b.spots[i * 2] = lx; b.spots[i * 2 + 1] = lz } }
  /** Whether a round thing of so many metres might be in the picture. */
  facing(x, z, wide) { const dx = x - this.eye.x, dz = z - this.eye.z, d = Math.hypot(dx, dz); if (d < wide + 3) return true; const f = (dx * this.fx + dz * this.fz) / d; return Math.acos(clamp(f, -1, 1)) < this.half + wide / d }
  update(camera, dt) {
    if (!camera?.isCamera) return // the page used to call this itself
    const jump = dt > 1 || this.jumped; dt = Math.min(dt, .1); this.jumped = false; const t = this.t += dt, e = camera.position, m = camera.matrixWorld.elements, l = Math.hypot(m[8], m[10]) || 1; this.fx = -m[8] / l; this.fz = -m[10] / l; this.half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + .12
    if (dt > 0) { const vx = (e.x - this.eye.x) / dt, vz = (e.z - this.eye.z) / dt; if (Math.hypot(vx, vz) < 40) { this.vx = lerp(this.vx, vx, 1 - Math.exp(-dt * 2)); this.vz = lerp(this.vz, vz, 1 - Math.exp(-dt * 2)) } } this.eye.copy(e)
    if (jump) this.hand(99); else if ((this.tick -= dt) < 0) { this.tick = .16; this.hand(1) }
    for (const k in this.kinds) this.kinds[k].count = 0
    for (const p of this.places) if (p.on) this.live(p, t, dt)
    for (const k in this.kinds) { const K = this.kinds[k], n = K.count; K.mesh.visible = n > 0; K.mesh.geometry.instanceCount = n; if (n) K.iA.needsUpdate = K.iB.needsUpdate = true }
    this.aloft(t, dt); if (this.bird) { const near = Math.hypot(this.perch.x - e.x, this.perch.z - e.z) < 130; this.log.visible = this.turtle.visible = near; if (this.lay) this.logOn(); if (near) this.perched(t, dt, e); else this.bird.visible = false }
  }
  live(p, t, dt) {
    const {K} = p, {eye} = this, d = p.d = Math.hypot(p.x - eye.x, p.z - eye.z), {birds} = p; p.grow = smooth(K.reach, K.reach * .86, d); if (p.fled < 0 && !this.facing(p.x, p.z, K.family ? 11 : 7) && d > K.shy + 8) return
    let best = 1e9, alarm = false
    if (p.fled < 0 && K.family) { const a = t * .035 + p.phase, vx = Math.cos(a) * 5.5, vz = Math.cos(a * 1.3) * 2.86; p.cx = p.x + Math.sin(a) * 5.5; p.cz = p.z + Math.sin(a * 1.3) * 2.2; p.way = Math.atan2(vx, vz) }
    for (const b of birds) {
      if (b.gone) continue; if (b.off >= 0 && (b.off -= dt) < 0) { this.leap(p, b); continue }
      let dip = 0, swing = 0, x, z; const dd = Math.hypot(b.pos.x - eye.x, b.pos.z - eye.z), scared = K.pace ? smooth(K.shy, Math.min(2.2, K.shy * .5), dd) : 0
      if (scared > .01) { // away from you, but only where the ground or the water lets them
        const ax = (b.pos.x - eye.x) / (dd || 1), az = (b.pos.z - eye.z) / (dd || 1), step = K.pace * scared * dt, far = K.floats ? 14 : 7; for (const q of [0, .9, -.9]) { const c = Math.cos(q), s = Math.sin(q), sx = (ax * c - az * s) * step, sz = (ax * s + az * c) * step, X = b.pos.x + sx * 4, Z = b.pos.z + sz * 4; if (Math.hypot(b.ox + sx, b.oz + sz) < far && (K.floats ? wet(X, Z) < -.5 && reeds(X, Z) < .5 : stand(X, Z))) { b.ox += sx; b.oz += sz; b.run = lerp(b.run, scared, 1 - Math.exp(-dt * 6)); b.flee = Math.atan2(sx, sz); break } }
      } else { b.run = lerp(b.run, 0, 1 - Math.exp(-dt * 3)); const o = Math.hypot(b.ox, b.oz); if (o > .02 && dd > K.shy + 4) { const k = Math.max(0, 1 - .3 * dt / o); b.ox *= k; b.oz *= k } }
      if (K.bolt && dd < K.bolt && p.fled < 0) alarm = true
      if (K.family) { const c = Math.cos(p.way), q = Math.sin(p.way), [a, s] = KIN[b.i], n = noise(t * .3 + a * 9, s * 5) - .5; x = p.cx + a * q + s * c + n * .25 + b.ox; z = p.cz + a * c - s * q + b.oz; b.pos.set(x, -.015 + Math.sin(t * 1.3 + a) * .006, z); b.rot += turn((b.run > .3 ? b.flee : p.way + n * .35) - b.rot) * (1 - Math.exp(-dt * 3)) }
      else if (K.floats) { // slow loops, everybody facing roughly the way they go
        const w = K.range > 60 ? .022 : .05, q = t * w + b.seed * .07, r = 2.6; x = p.x + Math.cos(b.a) * b.r + Math.sin(q * 1.7 + b.a) * r + b.ox; z = p.z + Math.sin(b.a) * b.r + Math.cos(q * 1.3 + b.seed) * r + b.oz; const way = Math.atan2(Math.cos(q * 1.7 + b.a) * 1.7, -Math.sin(q * 1.3 + b.seed) * 1.3)
        b.rot += turn((b.run > .3 ? b.flee : way) - b.rot) * (1 - Math.exp(-dt * 4)); b.pos.set(x, -.012 + Math.sin(t * 1.5 + b.seed) * .005, z); dip = Math.max(0, noise(t * .35 + b.seed, 5) - .62) * 2.4 * K.dip * (1 - b.run) + Math.sin(t * 2.2 + b.seed) * .03
      } else if (K.perch) { b.pos.set(p.x, 0, p.z); dip = -.15 + K.dip * (noise(t * .3 + b.seed, 7) - .4); b.rot = b.seed + (noise(t * .11 + b.seed, 3) - .5) * .8 }
      else {
        const still = K.id === 'egret', hop = K.id === 'wagtail', T = still ? 17 : hop ? 2.4 : 6.5, q = t / T + b.seed, k = Math.floor(q), f = q - k, i = k % 8 * 2, j = (k + 1) % 8 * 2, S = b.spots, go = still ? .3 : hop ? .22 : .42, e = smooth(0, go, f), dx = S[j] - S[i], dz = S[j + 1] - S[i + 1], l = Math.hypot(dx, dz)
        x = S[i] + dx * e + b.ox; z = S[i + 1] + dz * e + b.oz; const walk = f < go && l > .15 && b.run < .2 ? Math.sin(f / go * Math.PI) : 0, want = b.run > .15 ? b.flee : l > .15 ? Math.atan2(dx, dz) : b.rot; b.rot += turn(want - b.rot) * (1 - Math.exp(-dt * (hop ? 12 : 5)))
        const y = still ? Math.max(-.25, height(x, z)) : height(x, z); b.pos.set(x, y, z); swing = Math.sin(t * (hop ? 26 : 6 + b.run * 9) + b.seed) * .5 * Math.max(walk, b.run); const peck = f > go ? smooth(go, go + .06, f) * smooth(1, .93, f) : 0
        dip = still ? K.dip * smooth(.45, .62, noise(t * .16 + b.seed, 2)) - .05 : hop ? .15 + Math.max(0, Math.sin(t * 7 + b.seed)) * .6 * smooth(.1, .6, Math.sin(t * 1.3 + b.seed)) : K.dip * peck * (1 - b.run) * smooth(-.35, .4, Math.sin(t * 2.6 + b.seed * 3)) + walk * .06 * Math.sin(t * 12 + b.seed)
      }
      const Q = b.home, n = Q.count++, near = Math.hypot(b.pos.x - eye.x, b.pos.z - eye.z); Q.iA.setXYZW(n, b.pos.x, b.pos.y, b.pos.z, b.rot); Q.iB.setXYZ(n, b.k * p.grow * (K.family && b.i > 1 ? smooth(118, 100, d) : 1), dip, swing); if (near < best) { best = near; p.near = b }
    }
    if (alarm) { p.fled = t; const o = p.near ?? birds[0]; for (const b of birds) b.off = Math.hypot(b.pos.x - o.pos.x, b.pos.z - o.pos.z) * .13 + noise(b.seed, 9) * .25 }
  }
  /** One of them is off, up and away from you. */
  leap(p, b) {
    b.gone = true; const f = this.air.list.find(f => !f.on); if (!f) return; const [body, wing, neck, size] = p.K.flies, away = Math.atan2(b.pos.x - this.eye.x, b.pos.z - this.eye.z)
    f.on = true; f.past = false; f.age = 0; f.pos.copy(b.pos); f.pos.y += .25 * size; f.yaw = b.rot; f.to = away + (noise(b.seed, 4) - .5) * 1.1; f.v = 1.2; f.up = 2.4 + noise(b.seed, 8) * 1.2; f.phase = b.seed; f.size = size * b.k; f.body = body; f.wing = wing; f.neck = neck; f.beat = clamp(2.9 / Math.sqrt(size), 2.8, 8); f.amp = .75; f.curve = (noise(b.seed, 6) - .5) * .25; f.bank = 0
  }
  /** A flock comes over: from out of sight, across the way you go, and out of sight again. */
  pass() {
    if (this.over || this.air.list.some(f => f.on)) return; const {x, y, z} = this.eye, R = Math.random, water = wet(x + this.fx * 40, z + this.fz * 40) < 0 ? 2 : 1, names = Object.keys(OVER).filter(k => OVER[k].wet <= water && k !== this.last), kind = names[Math.floor(R() * names.length)], O = OVER[kind], T = 210 / O.v, v = Math.hypot(this.vx, this.vz), k = v > .5 ? Math.min(v * T, 260) / v : 0, ahead = 26 + R() * 40
    const way = Math.atan2(this.fx, this.fz) + (R() < .5 ? 1 : -1) * (1.0 + R() * .9), sx = Math.sin(way), sz = Math.cos(way), cx = x + this.vx * k + this.fx * ahead, cz = z + this.vz * k + this.fz * ahead, high = y + O.high[0] + R() * (O.high[1] - O.high[0]); this.last = kind; let lead = null
    for (let i = 0, n = Math.max(2, Math.round(O.many * (.6 + R() * .4))); i < n; i++) { const f = this.air.list[i], row = Math.ceil(i / 2), side = i % 2 ? 1 : -1; f.on = f.past = true; f.age = 0; f.yaw = f.to = way; f.v = O.v; f.up = 0; f.phase = R() * 6; f.size = O.size * (.95 + R() * .1); f.body = O.body; f.wing = O.wing; f.neck = O.neck; f.beat = O.beat * (.95 + R() * .1); f.amp = O.amp; f.curve = 0; f.bank = 0; f.seed = R() * 50; f.glide = kind === 'pelican'
      const a = O.vee ? -row * O.vee * .9 : (R() - .5) * O.loose * 4, b = O.vee ? side * row * O.vee : (R() - .5) * O.loose * 3; f.pos.set(cx - sx * 210 + sx * a + sz * b, high + (O.vee ? row * .1 : (R() - .5) * O.loose), cz - sz * 210 + sz * a - sx * b); f.loose = O.loose ?? .25; lead ??= f }
    this.over = {kind, name: O.name, lead}
  }
  aloft(t, dt) {
    const {iA, iB, iC, iD, mesh, list} = this.air, {eye} = this; if ((this.next -= dt) < 0) { this.next = 32 + Math.random() * 45; this.pass() } let n = 0
    for (const f of list) if (f.on) {
      f.age += dt; const d = Math.hypot(f.pos.x - eye.x, f.pos.z - eye.z); if (f.age > 45 || d > 235 && (!f.past || f.age > 12)) { f.on = false; if (this.over?.lead === f) this.over = null; continue }
      if (f.past) f.pos.y += Math.sin(t * .9 + f.seed) * f.loose * .25 * dt; else { f.v = lerp(f.v, 9, 1 - Math.exp(-dt * .9)); f.up = lerp(f.up, .35, 1 - Math.exp(-dt * .45)); f.to += f.curve * dt; const q = turn(f.to - f.yaw); f.yaw += q * (1 - Math.exp(-dt * 2.4)); f.bank = lerp(f.bank, clamp(-q, -.6, .6), 1 - Math.exp(-dt * 4)); f.amp = lerp(f.amp, .42, 1 - Math.exp(-dt * .5)); f.pos.y += f.up * dt }
      f.pos.x += Math.sin(f.yaw) * f.v * dt; f.pos.z += Math.cos(f.yaw) * f.v * dt; const rest = f.glide ? smooth(-.2, .5, Math.sin(t * .35 + f.seed * .02)) : 1; f.phase += dt * f.beat * 6.283 * (f.glide ? rest : 1)
      iA.setXYZW(n, f.pos.x, f.pos.y, f.pos.z, f.yaw); iB.setXYZW(n, f.size * smooth(235, 185, d), f.phase, clamp(Math.atan2(f.up, Math.max(f.v, 3)), -.5, .7) * .8, f.amp * (f.glide ? .25 + .75 * rest : 1)); iC.setXYZW(n, f.body[0], f.body[1], f.body[2], f.neck); iD.setXYZW(n, f.wing[0], f.wing[1], f.wing[2], f.bank); n++
    }
    mesh.visible = n > 0; mesh.geometry.instanceCount = n; if (n) iA.needsUpdate = iB.needsUpdate = iC.needsUpdate = iD.needsUpdate = true
  }
  addBridge(scene, add, mat, wet_) {
    // A turtle on a log, on the sunny side of the creek.
    const log = new Solid(); log.loft([[-1.5, -.18, .3, .10, .10], [-.7, -.02, .1, .115, .11], [.2, .055, 0, .10, .10], [1.0, .15, -.15, .08, .08], [1.5, .27, -.25, .05, .05]], 12, [.17, .145, .12], {side: [0, 1, 0]})
    this.log = add(log.geometry(), solidMaterial(.08)); this.turtle = add(turtleShape(), wet_); this.logOn(); this.turtle.rotation.set(-.08, 1.9, 0, 'YXZ'); this.turtle.scale.setScalar(1.25)
    // Willie wagtail, on the right-hand rail.
    const [b, t] = wagtailShape(); this.bird = new THREE.Group(); this.bird.add(add(b, mat), this.tail = add(t, mat)); this.tail.position.set(0, .062, -.042); scene.add(this.bird); this.perch = new THREE.Vector3(6.4, DECK + 1.042, BRIDGE.z - BRIDGE.width / 2 - .05); this.bird.position.copy(this.perch); this.fly = -1; this.bird.scale.setScalar(1.35)
    const s = Math.round(lapNear(4, BRIDGE.z)); this.targets.push(
      {id: 'wagtail', kind: 'wagtail', s, name: 'Willie wagtail', at: () => this.bird.position, range: 13, live: () => this.bird.visible && this.fly < .6},
      {id: 'turtle', kind: 'turtle', s, name: 'Oblong turtle', at: () => this.turtle.position, range: 15, live: () => this.turtle.visible})
  }
  /** The log lies where the creek is as deep as it needs, which is only known once the ground is here. */
  logOn() {
    this.lay = false; let spot = [6, 8.4], best = 1e9; for (let x = -4; x <= 14; x += .5) for (const s of [-1, 1]) for (let d = 3; d < 7; d += .4) { const z = BRIDGE.z + s * d, w = wet(x, z), e = Math.abs(w + .45) + Math.abs(d - 4) * .25 + Math.abs(x - 3) * .06 + (s < 0 ? 0 : .3); if (e < best) { best = e; spot = [x, z] } }
    this.log.position.set(spot[0], .02, spot[1]); this.turtle.position.set(spot[0] + .15, .168, spot[1])
  }
  perched(t, dt, eye) {
    this.turtle.rotation.x = -.08 + Math.max(0, Math.sin(t * .4)) * .02
    const d = eye.distanceTo(this.perch); if (this.fly < 0 && d < 2.9) this.fly = 0; if (d > 40) this.fly = -1
    if (this.fly >= 0) { this.fly += dt; const k = Math.min(1, this.fly / 2.6), e = k * k * (3 - 2 * k); this.bird.position.set(this.perch.x - e * 9, this.perch.y + Math.sin(e * 2.4) * 2.1 + Math.abs(Math.sin(this.fly * 21)) * .06, this.perch.z - e * 7); this.bird.rotation.y = -2.2; this.tail.rotation.set(0, 0, 0); this.bird.visible = k < 1 }
    else { const w = Math.sin(t * 5.5) * smooth(.15, .6, Math.sin(t * 1.1)); this.bird.visible = true; this.bird.position.copy(this.perch); this.bird.rotation.y = 1.2 + Math.round(noise(t * .5, 3) * 4) * .7; this.tail.rotation.set(-.35 - Math.max(0, w) * .3, w * .75, 0) }
  }
}
