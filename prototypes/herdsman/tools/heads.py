"""The runners' heads: a face each, skin at a finer grain than the body's, eyes, lashes, teeth, and hair from hair.py.

Every face is a mix of MakeHuman's shapes, picked to be ordinary and unlike one another. None is meant to look like anybody.
"""
import cv2
import numpy as np
from PIL import Image
from embreex import rtcore_scene as rtcs
from embreex.mesh_construction import TriangleMesh
from scipy.spatial import cKDTree
import hair
from body import *
from hair import Scalp, smooth

SKULL = np.isin(B['regions'], (0, 1)); CELLS = faces[SKULL[faces].all(1)]; CELL_UV = fuv[SKULL[faces].all(1)]
PIX = np.stack([uvs[:, 0], 1 - uvs[:, 1]], 1) * 1024  # places on the skin pictures, in 1024ths
ON_FACE = PIX[CELL_UV][:, :, 0].min(1) > 645; _c = PIX[CELL_UV].mean(1)
IN_FACE = ON_FACE & (_c[:, 1] > 180) & (_c[:, 1] < 876); MOUTH = ~IN_FACE & (((_c[:, 0] > 255) & (_c[:, 0] < 445) & (_c[:, 1] > 650) & (_c[:, 1] < 860)) | ((_c[:, 0] > 770) & (_c[:, 1] > 876))); SOCKET = ~IN_FACE & (_c[:, 0] < 160)

both = lambda n, w: {n.format(s): w for s in 'lr'}
def E(**k): return {'expression/units/caucasian/' + n.replace('_', '-'): w for n, w in k.items()}
LOOKS = {'blink': E(eye_left_closure=1, eye_right_closure=1), 'grin': E(mouth_corner_puller=.62, eye_left_slit=.22, eye_right_slit=.22, eyebrows_left_up=.12, eyebrows_right_up=.12) | both('cheek/{}-cheek-trans-up', .25), 'jaw': E(mouth_open=.55, mouth_part_later=.2)}
CALM = E(mouth_corner_puller=.17, mouth_open=-.05, eyebrows_left_inner_up=.30, eyebrows_right_inner_up=.30)
# body: whose neck it sits on. skin: which of MakeHuman's pictures. tone: laid over it. cut: which hair, and how.
def F(*parts): return {k: v for p in parts for k, v in p.items()}
HEADS = {
  'beard': dict(body='lead', skin='middleage_caucasian_male', shape=F({'head/head-rectangular': .35, 'chin/chin-width-incr': .35, 'chin/chin-prominent-incr': .25, 'nose/nose-width2-incr': .25, 'nose/nose-hump-incr': .25, 'forehead/forehead-scale-vert-incr': .15, 'mouth/mouth-scale-horiz-incr': .2, 'eyebrows/eyebrows-trans-down': .1}, both('cheek/{}-cheek-bones-incr', .3), both('eyes/{}-eye-scale-decr', .15), both('ears/{}-ear-wing-incr', .2)),
      brow='eyebrow002', stubble=.5, cut=('short', dict(count=2100, top=.66, side=.30, nape=.17, comb=(.55, .1, .75), mess=.34, lift=.60, wide=.095, curl=.07, steps=4)), line=dict(high=-10, temples=6), whiskers=.11, seed=1),
  'crop': dict(body='one', skin='young_caucasian_male', shape=F({'head/head-oval': .5, 'nose/nose-scale-vert-incr': .3, 'nose/nose-point-up': .3, 'chin/chin-height-incr': .25, 'mouth/mouth-lowerlip-volume-incr': .3, 'mouth/mouth-scale-horiz-incr': .3}, both('eyes/{}-eye-scale-incr', .15), both('ears/{}-ear-wing-incr', .5)),
      brow='eyebrow001', stubble=.35, cut=('short', dict(count=2100, top=.40, side=.20, nape=.13, comb=(-.3, 0, 1), mess=.18, lift=.5)), line=dict(high=-12), seed=2),
  'mop': dict(body='one', skin='young_caucasian_male2', shape=F({'head/head-round': .4, 'nose/nose-volume-incr': .4, 'nose/nose-width3-incr': .3, 'chin/chin-prominent-decr': .2, 'mouth/mouth-upperlip-volume-incr': .25, 'eyebrows/eyebrows-angle-up': .15}, both('cheek/{}-cheek-volume-incr', .4), both('eyes/{}-eye-trans-out', .25)),
      brow='eyebrow003', stubble=.25, cut=('short', dict(count=1900, top=.80, side=.42, nape=.24, comb=(.8, 0, .7), mess=.22, lift=.42, wide=.10, curl=.04, steps=4)), line=dict(high=-18, temples=-10), seed=3),
  'dark': dict(body='three', skin='young_caucasian_male2', shape=F({'head/head-square': .3, 'head/head-fat-decr': .3, 'nose/nose-scale-depth-incr': .3, 'nose/nose-curve-convex': .3, 'chin/chin-jaw-drop-incr': .2, 'mouth/mouth-scale-horiz-incr': .25}, both('cheek/{}-cheek-bones-incr', .4), both('eyes/{}-eye-height2-decr', .2)),
      brow='eyebrow002', stubble=.8, cut=('short', dict(count=2100, top=.48, side=.21, nape=.13, comb=(-.6, .1, .7), mess=.20, lift=.62, forward=.6)), line=dict(high=-10, temples=6), seed=4),
  'cap': dict(body='three', skin='middleage_caucasian_male', shape=F({'head/head-diamond': .4, 'nose/nose-scale-vert-incr': .3, 'nose/nose-width1-decr': .4, 'chin/chin-width-decr': .25, 'chin/chin-prominent-incr': .3, 'mouth/mouth-lowerlip-volume-decr': .2}, both('eyes/{}-eye-trans-in', .15), both('cheek/{}-cheek-volume-decr', .5)),
      brow='eyebrow001', stubble=.45, hat=True, cut=('short', dict(count=1500, top=.20, side=.22, nape=.15, mess=.15, lift=.25)), seed=5),
  'grey': dict(body='three', skin='middleage_caucasian_male', shape=F({'head/head-oval': .3, 'head/head-age-incr': .25, 'head/head-fat-incr': .25, 'nose/nose-volume-incr': .5, 'nose/nose-point-down': .3, 'chin/chin-width-incr': .4, 'mouth/mouth-upperlip-height-decr': .3}, both('eyes/{}-eye-bag-incr', .3), both('ears/{}-ear-scale-incr', .3)),
      brow='eyebrow003', stubble=.6, cut=('short', dict(count=1900, top=.26, side=.18, nape=.12, comb=(0, 0, 1), mess=.12, lift=.4)), line=dict(high=16, temples=30, burns=6), seed=6),
  'bob': dict(body='tall', skin='young_caucasian_male', shape=F({'head/head-rectangular': .5, 'nose/nose-greek-incr': .3, 'nose/nose-scale-horiz-incr': .2, 'chin/chin-height-incr': .3, 'chin/chin-cleft-incr': .3, 'mouth/mouth-scale-horiz-incr': .3}, both('cheek/{}-cheek-bones-incr', .3), both('eyes/{}-eye-corner2-up', .2)),
      brow='eyebrow001', stubble=.4, cut=('bob', {}), line=dict(high=-22, temples=-14, burns=10), seed=7),
  'pony': dict(body='two', skin='young_caucasian_female', shape=F({'head/head-oval': .5, 'nose/nose-point-up': .3, 'nose/nose-scale-vert-decr': .15, 'mouth/mouth-scale-horiz-incr': .25, 'chin/chin-width-decr': .2}, both('eyes/{}-eye-scale-incr', .15), both('cheek/{}-cheek-bones-incr', .3)),
      brow='eyebrow006', cut=('tied', dict(tie=.62, tail=2.3)), line=dict(high=-36, temples=-24), seed=8),
  'bun': dict(body='two', skin='young_caucasian_female2', shape=F({'head/head-round': .3, 'nose/nose-width3-incr': .4, 'nose/nose-volume-incr': .2, 'mouth/mouth-upperlip-volume-incr': .3, 'mouth/mouth-lowerlip-volume-incr': .3, 'chin/chin-prominent-decr': .1}, both('eyes/{}-eye-corner2-up', .3), both('cheek/{}-cheek-volume-incr', .3)),
      brow='eyebrow010', cut=('tied', dict(tie=.30, knot=True, thick=.27, strands=190)), line=dict(high=-32, temples=-20), seed=9),
  'low': dict(body='two', skin='middleage_caucasian_female', shape=F({'head/head-square': .2, 'nose/nose-scale-vert-incr': .25, 'nose/nose-hump-incr': .2, 'mouth/mouth-scale-horiz-incr': .35, 'chin/chin-height-incr': .15}, both('eyes/{}-eye-bag-incr', .15), both('cheek/{}-cheek-bones-incr', .4)),
      brow='eyebrow007', cut=('tied', dict(tie=1.12, tail=1.7, thick=.18)), line=dict(high=-34, temples=-22), seed=10),
  'pixie': dict(body='two', skin='young_caucasian_female', shape=F({'head/head-invertedtriangular': .3, 'nose/nose-scale-horiz-incr': .2, 'nose/nose-curve-concave': .3, 'mouth/mouth-lowerlip-volume-incr': .3, 'chin/chin-prominent-incr': .2}, both('eyes/{}-eye-trans-out', .2), both('ears/{}-ear-scale-decr', .2)),
      brow='eyebrow006', cut=('short', dict(count=1900, top=.72, side=.50, nape=.24, comb=(.8, 0, .6), mess=.18, lift=.36, wide=.10, steps=4)), line=dict(high=-26, temples=-16), seed=11)}
BROWS = sorted({h['brow'] for h in HEADS.values()}); SKINS = sorted({h['skin'] for h in HEADS.values()})

# ------------------------------------------------------------------------------------ the flattened face
SPREAD = 2.6
def tileplace(q):  # opens the picture up round the eyes, nose and mouth. In: places on the skin picture. Out: 0..1 across the face's own tile.
    t = np.clip((q[:, 1] - 528) / 350, -1, 1); s = np.clip((q[:, 0] - 640) / 384, 0, 1); return np.stack([.5 + .5 * t * SPREAD / (1 + (SPREAD - 1) * np.abs(t)), s ** 1.5], 1)
FLAT = np.stack([PIX[:, 0], PIX[:, 1] - 528], 1)  # towards the chin, and away from the middle
SIZE = 512
def rasters():
    """For each dot of a face tile: which triangle it is on, and where in it."""
    q = CELL_UV[IN_FACE]; v = CELLS[IN_FACE]; T = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); V = np.concatenate([v[:, [0, 1, 2]], v[:, [0, 2, 3]]]); X = tileplace(PIX) * SIZE - .5; who = np.full((SIZE, SIZE), -1); bary = np.zeros((SIZE, SIZE, 3), np.float32)
    for k, t in enumerate(T):
        a, b, c = X[t]; x0, y0 = np.maximum(np.floor(np.minimum(np.minimum(a, b), c)), 0).astype(int); x1, y1 = np.minimum(np.ceil(np.maximum(np.maximum(a, b), c)) + 1, SIZE).astype(int); d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9 or x1 <= x0 or y1 <= y0: continue
        gx, gy = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); u = ((gx - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (gy - a[1])) / d; w = ((b[0] - a[0]) * (gy - a[1]) - (gx - a[0]) * (b[1] - a[1])) / d; ok = (u >= -.02) & (w >= -.02) & (u + w <= 1.02)
        who[y0:y1, x0:x1][ok] = k; bary[y0:y1, x0:x1][ok] = np.stack([1 - u - w, u, w], -1)[ok]
    return who, bary, T, V
RASTER = None
def spill(a, ok):  # fills what has no paint from the nearest that has
    lv = [(a * ok[..., None], ok.astype(np.float32)[..., None])]
    while lv[-1][0].shape[0] > 1: lv.append(tuple(sum(q[i::2, j::2] for i in (0, 1) for j in (0, 1)) for q in lv[-1]))
    fill = lv[-1][0] / np.maximum(lv[-1][1], 1e-6)
    for c, w in reversed(lv[:-1]): up = cv2.resize(np.asarray(fill, np.float32), c.shape[1::-1], interpolation=cv2.INTER_LINEAR).reshape(c.shape); k = np.clip(w, 0, 1); fill = c / np.maximum(w, 1e-6) * k + up * (1 - k)
    return fill
def source(name): return np.asarray(Image.open(os.path.join(SRC, 'textures', f'skin_{name}.jpg')).convert('RGB').resize((2048, 2048), Image.LANCZOS)).astype(np.float32) / 255
def grade(a, name):  # the pictures are not all lit alike: brought to one middle, with their own marks kept
    if 'female' in name: a = a * np.array([.955, .925, .89], np.float32)
    return a
def noise(size, s, rng): a = cv2.GaussianBlur(rng.normal(size=(size, size)).astype(np.float32), (0, 0), s); return a / a.std()
def paint(name, spec, P, n, pic):
    """The face's own picture. Alpha is bare skin; under the hair it falls to nothing, and the page puts the colour of the hair there."""
    global RASTER
    if RASTER is None: RASTER = rasters()
    who, bary, T, V = RASTER; ok = who >= 0; k = np.where(ok, who, 0); at = lambda A, I: (A[I[k]] * bary[..., None]).sum(2); q = at(PIX, T); p = at(P, V); rng = np.random.default_rng(spec['seed'] + 40)
    c = cv2.remap(pic, (q[..., 0] * 2 - .5).astype(np.float32), (q[..., 1] * 2 - .5).astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); f = at(FLAT, T); a = np.abs(f[..., 1]); man = 'female' not in spec['skin']
    # Where the hair starts, broken up the way a hairline is.
    soft = .45 if spec['cut'][0] == 'tied' else 1; fuzz = (noise(SIZE, 1.1, rng) * 3.4 + noise(SIZE, 4, rng) * 2.2) * soft; rim = f[..., 0] - hair.line(f[..., 1], **spec.get('line', {})); bare = smooth(-7, 7 + 5 * (1 - soft), rim + fuzz); clear = smooth(4, 16, rim)
    # The pictures have a shaved head: their stubble goes, and plain skin from beside it comes in.
    c = spill(c, ok & (rim > 9)) * (1 - clear[..., None]) + c * clear[..., None]
    lum = c.mean(2, keepdims=True); red = c[..., 0] - c[..., 1]; h = joint(P, 'head'); r = (p - h) * .1; lips = smooth(.13, .24, red - np.median(red[ok])) * (np.abs(r[..., 0]) < .036) * (np.abs(r[..., 1] + .036) < .024)
    if man: c = c + (lum * np.array([1.12, .955, .925], np.float32) - c) * (lips * .55)[..., None]
    else: c = c + (lum * np.array([1.16, .94, .92], np.float32) - c) * (lips * .30)[..., None]
    # Blood near the surface after a run: cheeks, nose, ears.
    blob = lambda x, y, s: np.exp(-(((np.abs(r[..., 0]) - x) / s) ** 2 + ((r[..., 1] - y) / s) ** 2)); warm = .85 * blob(.040, -.008, .020) + .55 * blob(0, -.004, .013) + .6 * smooth(.066, .078, np.abs(r[..., 0])) * smooth(-.05, -.02, r[..., 1]) + .25 * blob(0, -.068, .016)
    c = c * (1 - warm[..., None] * np.array([.01, .085, .085], np.float32) * (1 + .25 * noise(SIZE, 7, rng)[..., None]))
    # Pores and small unevenness, a few moles, and on men the shadow of a beard.
    grain = noise(SIZE, .8, rng) * .55 + noise(SIZE, 1.7, rng) * .45; c = c * (1 + .020 * grain + .018 * noise(SIZE, 9, rng))[..., None]
    for _ in range(rng.integers(2, 6)): x, y = rng.uniform(.24, .76) * SIZE, rng.uniform(.28, .85) * SIZE; yy, xx = np.mgrid[:SIZE, :SIZE]; c = c * (1 - .38 * np.exp(-((xx - x) ** 2 + (yy - y) ** 2) / rng.uniform(.7, 1.8) ** 2)[..., None] * np.array([.7, 1, 1.05], np.float32))
    if spec.get('stubble'):
        zone = whiskers(r); c = c * (1 - spec['stubble'] * (zone * (.17 + .05 * noise(SIZE, .8, rng) + .04 * noise(SIZE, 3, rng)).clip(0, .4))[..., None] * np.array([1.12, 1, .88], np.float32))
    c = spill(np.clip(c, 0, 1).astype(np.float32), ok); bare = spill(bare[..., None].astype(np.float32), ok); return Image.fromarray(np.clip(np.concatenate([c, bare], 2) * 255 + .5, 0, 255).astype('u1'))
def whiskers(r):  # r: metres from the head joint. Along the jaw from the ears, round the mouth and under the chin; the cheeks stay clean.
    x = np.abs(r[..., 0]); s = x / .075; up = -.018 - .022 * smooth(.40, .68, s) + .080 * smooth(.050, .018, r[..., 2]); low = -.052 - .050 * smooth(.010, .085, r[..., 2])
    return smooth(up + .007, up - .007, r[..., 1]) * smooth(low - .010, low + .006, r[..., 1]) * smooth(-.002, .016, r[..., 2]) * smooth(.80, 1.2, np.hypot(r[..., 0] / .026, (r[..., 1] + .0365) / .0090))

# ------------------------------------------------------------------------------------ light that reaches each point
class Rays:
    def __init__(s, tris): s.scene = rtcs.EmbreeScene(); TriangleMesh(s.scene, np.asarray(tris, np.float32))
    def open(s, p, n, count=160, far=9., lift=.02, seed=0):
        """The middle of the directions that are clear, how wide that cone is (its cosine), and how much light from all round gets in."""
        k = np.arange(count) + .5; z = 1 - k / count; ph = np.pi * (1 + 5 ** .5) * k; D = np.stack([np.sqrt(1 - z * z) * np.cos(ph), np.sqrt(1 - z * z) * np.sin(ph), z], 1); t = unit(np.cross(n, np.where(np.abs(n[:, 1:2]) < .9, [[0., 1, 0]], [[1., 0, 0]]))); b = np.cross(n, t)
        free = np.zeros((len(p), count), bool); o = (p + n * lift).astype(np.float32); mean = np.zeros_like(p); wsum = np.zeros(len(p))
        for i, d in enumerate(D):
            w = t * d[0] + b * d[1] + n * d[2]; hit = s.scene.run(o, w.astype(np.float32), np.full(len(p), far, np.float32)); ok = hit < 0; free[:, i] = ok; mean += w * ok[:, None]; wsum += ok * d[2]
        part = free.mean(1); bent = np.where(part[:, None] > .01, mean, n); return unit(bent), np.clip(1 - part, 0, 1), np.clip(wsum / D[:, 2].sum(), 0, 1)

# ------------------------------------------------------------------------------------ putting a head together
def cap(P, own):
    """A running cap in six panels: crown, band, button, and a curved peak as thick as card."""
    h = joint(P, 'head'); q = P[own & (P[:, 1] > h[1] + .35)]; top = q[:, 1].max(); q = q[q[:, 1] > top - 1.05]; c = np.array([0, top - .79, (q[:, 2].min() + q[:, 2].max()) / 2]); R = np.array([np.abs(q[:, 0]).max() + .055, .81, np.ptp(q[:, 2]) / 2 + .075])
    n, m = 48, 12; a = np.linspace(0, 2 * np.pi, n + 1); band = lambda a: -.10 + .17 * np.cos(a) - .05 * np.cos(2 * a); rows = []
    for j in range(m + 1):
        t = j / m; e = band(a) + (np.pi / 2 - band(a)) * t; tall = 1 + .07 * np.clip(np.cos(a), 0, 1) * np.sin(np.pi * t) ** 1.2; seam = 1 - .012 * np.exp(-(((a + np.pi / 6) % (np.pi / 3) - np.pi / 6) / .05) ** 2) * (t < .97); rows.append(np.stack([np.sin(a) * np.cos(e) ** .92 * seam, np.sin(e) * tall, np.cos(a) * np.cos(e) ** .92 * seam], 1) * R + c)
    p = np.concatenate(rows); k = n + 1; quad = [[j * k + i, j * k + i + 1, (j + 1) * k + i + 1, (j + 1) * k + i] for j in range(m) for i in range(n)]; o = len(p)
    inner = np.stack([np.sin(a) * np.cos(band(a)), np.sin(band(a)) - .01, np.cos(a) * np.cos(band(a))], 1) * (R - .05) + c; p = np.concatenate([p, inner]); quad += [[o + i + 1, o + i, i, i + 1][::-1] for i in range(n)]
    b = np.linspace(-.92, .92, 25); root = np.stack([np.sin(b) * np.cos(band(b)), np.sin(band(b)), np.cos(b) * np.cos(band(b))], 1) * R + c; x = b / .92; reach = .70 * np.sqrt(np.clip(1 - np.abs(x) ** 2.6, 0, 1)); out = root + np.stack([-np.sign(b) * .03 * np.abs(x) ** 3, -.17 * reach - .12 * np.abs(x) ** 2.0 * np.sqrt(np.clip(1 - np.abs(x) ** 4, 0, 1)), reach], 1)
    for lift, flip in ((.010, 1), (-.016, -1)):
        o = len(p); rows = [root + (out - root) * t + np.stack([0 * b, lift + .07 * np.sin(np.pi * t) * (1 - .5 * np.abs(x)), 0 * b], 1) for t in np.linspace(0, 1, 6)]; p = np.concatenate([p] + rows); w = len(b); quad += [[o + j * w + i, o + (j + 1) * w + i, o + (j + 1) * w + i + 1, o + j * w + i + 1][::flip] for j in range(5) for i in range(w - 1)]
    f = np.array(quad); over = lambda x: x[:, 1] > c[1] + R[1] * np.sin(band(np.arctan2(x[:, 0], x[:, 2] - c[2]))) - .015; return p, np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]), over

FACE, EYE, LASH, BROW, INSIDE, TEETH, WHISKER, HAIR, SKIN, TRIM = 7, 8, 9, 10, 11, 12, 13, 5, 0, 2
def eyeballs(P):
    p, w, q, u, uv, _ = fit('eyes_low-poly', P); out = []; f = []
    for s in (1, -1):
        e = p[p[:, 0] * s > 0]; A = np.concatenate([e * 2, np.ones((len(e), 1))], 1); x = np.linalg.lstsq(A, (e ** 2).sum(1), rcond=None)[0]; c = x[:3]; r = np.sqrt(x[3] + c @ c); o = sum(len(v[0]) for v in out); fwd = unit(np.array([s * .07, -.02, 1.])); e1 = unit(np.cross(UP, fwd)); e2 = np.cross(fwd, e1); pol = np.array([0, .12, .24, .36, .5, .7, .95, 1.25, 1.5]); m = 20; d = [fwd]
        for t in pol[1:]: a = np.arange(m) / m * 2 * np.pi; d += list(np.sin(t) * (np.cos(a)[:, None] * e1 + np.sin(a)[:, None] * e2) + np.cos(t) * fwd)
        d = np.array(d); out.append((c + d * r, d, np.stack([d @ e1, d @ e2], 1) * .5 + .5)); f += [[o, o + 1 + i, o + 1 + (i + 1) % m] for i in range(m)]
        for j in range(len(pol) - 2): a = o + 1 + j * m; f += [t for i in range(m) for t in ([a + i, a + m + i, a + m + (i + 1) % m], [a + i, a + m + (i + 1) % m, a + (i + 1) % m])]
    return tuple(np.concatenate(x) for x in zip(*out)) + (np.array(f),)
UP = np.array([0., 1, 0])

def even(d):  # the shapes for a look come from people whose faces were not quite even; here both sides do the same
    global TWIN
    if TWIN is None: r = morph({}); TWIN = cKDTree(r).query(r * [-1, 1, 1])[1]
    return (d + d[TWIN] * [-1, 1, 1]) / 2
TWIN = None
def build(name, P0, scale, clothes, fine):
    """All of one head. P0 is the undressed body and `clothes` the triangles of what it wears. Gives parts of position, normal, picture place, material, light and looks."""
    spec = HEADS[name]; rng = np.random.default_rng(spec['seed']); neck = joint(P0, 'neck03'); chin = P0[:, 1] + (P0[:, 2] - .5); hold = np.maximum(smooth(7.25, 7.75, chin), smooth(7.5, 8.0, P0[:, 1]))[:, None]; none = np.zeros((N, 3)); rest = morph({}); move = lambda mix: even(morph(mix) - rest) * scale * hold
    P = P0 + move(spec['shape'] | CALM); D = {k: move(v) for k, v in LOOKS.items()}; tri = np.concatenate([CELLS[:, [0, 1, 2]], CELLS[:, [0, 2, 3]]]); own = np.zeros(N, bool); own[CELLS] = True
    nrm = np.zeros((N, 3)); g = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]])
    whole = np.concatenate([faces[:, [0, 1, 2]], faces[:, [0, 2, 3]]]); whole = whole[(B['regions'][whole] != 255).all(1)]; g = np.cross(P[whole[:, 1]] - P[whole[:, 0]], P[whole[:, 2]] - P[whole[:, 0]])
    for i in range(3): np.add.at(nrm, whole[:, i], g)
    nrm = unit(nrm); parts = []
    def add(p, n, uv, tri, mat, looks=None, target=None, w=None): parts.append(dict(p=p, n=n, uv=uv, tri=tri, mat=np.full(len(p), mat), looks=looks or {}, target=target, w=w))
    def shell(cells, cuv, mat, place, target=None):
        key, inv = np.unique(np.stack([cells.ravel(), cuv.ravel()], 1), axis=0, return_inverse=True); q = inv.reshape(cells.shape); v = key[:, 0]; add(P[v], nrm[v], place(key[:, 1]), np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]), mat, {k: d[v] for k, d in D.items()}, target, W[v])
    shell(CELLS[IN_FACE], CELL_UV[IN_FACE], FACE, lambda i: tileplace(PIX[i]), fine[0]); rest_ = ~IN_FACE & ~MOUTH & ~SOCKET
    if rest_.any(): shell(CELLS[rest_], CELL_UV[rest_], SKIN, lambda i: PIX[i] / 1024, fine[1])
    shell(CELLS[MOUTH], CELL_UV[MOUTH], INSIDE, lambda i: PIX[i] / 1024, fine[2])
    # Everything that is made to fit the face moves with it.
    def follow(kind, mat, target=None, off=0.):
        p, w, q, u, uv, _ = fit(kind, P); d = {k: fit(kind, P + v)[0] - p for k, v in D.items()}; key, inv = np.unique(np.stack([q.ravel(), u.ravel()], 1), axis=0, return_inverse=True); q = inv.reshape(q.shape); v = key[:, 0]; t = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); n = np.zeros((len(key), 3)); g = np.cross(p[v][t[:, 1]] - p[v][t[:, 0]], p[v][t[:, 2]] - p[v][t[:, 0]])
        for i in range(3): np.add.at(n, t[:, i], g)
        n = unit(n); add(p[v] + n * 0 + np.array([0, 0, off]), n, np.stack([uv[key[:, 1], 0], 1 - uv[key[:, 1], 1]], 1), t, mat, {k: x[v] for k, x in d.items()}, target)
    e = eyeballs(P); add(e[0], e[1], e[2], e[3], EYE); follow('eyelashes_eyelashes0' + ('1' if 'female' in spec['skin'] else '3'), LASH, off=.004); follow('eyebrows_' + spec['brow'], BROW, off=.02); follow('teeth_teeth_base', TEETH, fine[3])
    t = parts[-1]; c = t['p'].mean(0); up = t['looks']['jaw'][:, 1] > t['looks']['jaw'][:, 1].min() * .3; t['p'] = np.stack([c[0] + (t['p'][:, 0] - c[0]) * .93, t['p'][:, 1] - .045 * up - .055 * ~up, t['p'][:, 2] - .02 - .03 * ~up], 1)  # the upper teeth show a little under the lip when it lifts
    # Hair.
    k = CELLS[IN_FACE]; ku = CELL_UV[IN_FACE]; kt = np.concatenate([k[:, [0, 1, 2]], k[:, [0, 2, 3]]]); ut = np.concatenate([ku[:, [0, 1, 2]], ku[:, [0, 2, 3]]]); key, inv = np.unique(np.stack([kt.ravel(), ut.ravel()], 1), axis=0, return_inverse=True); scalp = Scalp(P[key[:, 0]], nrm[key[:, 0]], inv.reshape(-1, 3), FLAT[key[:, 1]], **spec.get('line', {})); kind, how = spec['cut']; made = getattr(hair, kind)(scalp, rng, **how); G, Gn, Gw, Gk = made[:4]; tail = made[4] if len(made) > 4 else np.zeros(len(G), bool); hat = None
    if spec.get('hat'): hp, hf, over = cap(P, own); hat = (hp, hf); ok = ~over(G.reshape(-1, 3)).reshape(G.shape[:2]).any(1); G, Gn, Gw, Gk, tail = (x[ok] for x in (G, Gn, Gw, Gk, tail)); hn = np.zeros((len(hp), 3)); g = np.cross(hp[hf[:, 1]] - hp[hf[:, 0]], hp[hf[:, 2]] - hp[hf[:, 0]]); [np.add.at(hn, hf[:, i], g) for i in range(3)]; add(hp, unit(hn), np.tile([[.5, .5]], (len(hp), 1)), hf, TRIM)
    order = rng.permutation(len(G)); G, Gn, Gw, Gk, tail = (x[order] for x in (G, Gn, Gw, Gk, tail)); strips = [(G, Gn, Gw, Gk, tail, HAIR)]
    if spec.get('whiskers'): h = joint(P, 'head'); b = hair.beard(scalp, rng, lambda p, f: whiskers((p - h) * .1) ** 1.5, count=2300, length=spec['whiskers']); strips.append((*b, np.zeros(len(b[0]), bool), WHISKER))
    # What the sky and the sun can see of it: the head itself, what is worn, and two in five of the hairs.
    def ribbon(G, Gn, w):
        t = np.gradient(G, axis=1); s = unit(np.cross(t, Gn)) * w[:, None, None] / 2; a, b = G - s, G + s; q = np.stack([a[:, :-1], b[:, :-1], b[:, 1:], a[:, 1:]], 2).reshape(-1, 4, 3); return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
    solid = [P[tri], clothes] + ([hat[0][hat[1]]] if hat else []); some = rng.random(len(G)) < .4; rays = Rays(np.concatenate(solid + [ribbon(G[some], Gn[some], Gw[some])])); bare = Rays(np.concatenate(solid))
    for q in parts: q['open'], q['cone'], q['ao'] = rays.open(q['p'], q['n'], lift=.012 if q['mat'][0] in (FACE, SKIN, EYE) else .03)
    out = []
    for G, Gn, Gw, Gk, tail, mat in strips:
        m, k = G.shape[:2]; o, c, a = rays.open(G.reshape(-1, 3), Gn.reshape(-1, 3), count=64, lift=.05); out.append(dict(p=G, n=Gn, width=Gw, kind=np.array([hair.COLUMN[i][j % len(hair.COLUMN[i])] for i, j in zip(Gk, rng.integers(0, 6, m))]), roll=rng.normal(0, .35, m), tone=rng.random(m), tail=tail, mat=mat, open=o.reshape(m, k, 3), cone=c.reshape(m, k), ao=a.reshape(m, k)))
    return P, nrm, parts, out, hair.band(scalp, how['tie']) if kind == 'tied' and not how.get('knot') else None
