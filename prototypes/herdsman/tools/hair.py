"""Hair as it grows: thin strips rooted in the scalp, combed by a rule for each cut, laid round the skull and frayed at the ends.

A strip is a line of points with a width. src/people.js turns it into a ribbon when the page loads, so the file only holds the lines.
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.spatial import cKDTree
from body import unit

smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
UP = np.array([0., 1, 0]); FORE = np.array([0., 0, 1])

# Where hair grows, on the flattened head: for each distance from the middle of the face to the side, how far towards the face it reaches.
# Forehead, temple, sideburn, round the ear, and the nape.
LINE = np.array([(0, 766), (56, 768), (78, 776), (85, 800), (101, 820), (113, 836), (120, 858), (127, 858), (131, 838), (146, 820), (166, 830), (181, 850), (192, 880), (216, 903), (262, 911), (352, 914)], float)
def line(a, high=0, temples=0, burns=0):
    """`high` moves the front of the hairline back, `temples` the corners, and `burns` shortens the sideburns."""
    a = np.abs(a); y = np.interp(a, LINE[:, 0], LINE[:, 1]); return y - high * smooth(96, 60, a) - temples * np.exp(-((a - 66) / 24) ** 2) - burns * smooth(108, 116, a) * smooth(133, 127, a)

class Scalp:
    """The skin that hair grows from, with places picked evenly over it."""
    def __init__(s, p, n, tri, flat, **shape):
        s.p, s.n, s.tri, s.flat = p, n, tri, flat; s.shape = shape; s.tree = cKDTree(p)
        top = p[p[:, 1] > np.percentile(p[:, 1], 40)]; s.mid = np.array([0, p[:, 1].max() - .95, (top[:, 2].min() + top[:, 2].max()) / 2]); s.top = p[:, 1].max()
        s.crown = s.near(np.array([.12, s.top - .10, s.mid[2] - .55]))[0]
        a, b, c = (p[tri[:, i]] for i in range(3)); s.area = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2
    def near(s, q): d, i = s.tree.query(q); return s.p[i], s.n[i]
    def rim(s, f): return line(f[:, 1], **s.shape) - f[:, 0]  # how far inside the hairline
    def sow(s, count, rng, where=None, soft=5):
        out = []
        while sum(len(o[0]) for o in out) < count:
            k = rng.choice(len(s.tri), count * 3, p=s.area / s.area.sum()); u, v = rng.random((2, len(k))); m = u + v > 1; u[m], v[m] = 1 - u[m], 1 - v[m]; w = np.stack([1 - u - v, u, v], 1)[..., None]
            p, n, f = ((x[s.tri[k]] * w).sum(1) for x in (s.p, s.n, s.flat)); r = s.rim(f); ok = r + rng.normal(0, soft, len(r)) > 0
            if where is not None: ok = rng.random(len(p)) < where(p, f)
            out.append((p[ok], unit(n[ok]), r[ok], f[ok]))
        return [np.concatenate(x)[:count] for x in zip(*out)]

def clumps(p, size, rng, k=3):
    """A direction shared by the hair that grows close together."""
    seeds = p[rng.choice(len(p), max(4, int(len(p) / size)), replace=False)]; way = unit(rng.normal(size=(len(seeds), 3))); return way[cKDTree(seeds).query(p)[1]]

def grow(scalp, p, n, way, length, *, lift, steps, rest, rng, drop=0., curl=0., bend=None, clear=.0, root=-.02):
    """Lines that leave the scalp at `lift`, turn along `way`, sink by `drop` and lie at a height of `rest` above the skin."""
    L = np.broadcast_to(length, len(p))[:, None]; lift = np.broadcast_to(lift, len(p))[:, None]; rest = np.broadcast_to(rest, len(p)); d = unit(way + n * lift); q = p + n * root; P, N = [q], [n]; h = L / steps
    for i in range(steps):
        t = (i + 1) / steps
        if bend is not None: d = unit(d + bend(q, t) * (h / .1))
        d = unit(d - UP * drop * h * 6 + unit(rng.normal(size=q.shape)) * curl); q = q + d * h; v, m = scalp.near(q); high = ((q - v) * m).sum(1); low = rest * min(1, t * 1.8) + clear; q = q + m * np.clip(low - high, 0, None)[:, None]
        d = unit(q - P[-1]); P.append(q); N.append(unit(m + unit(q - scalp.mid) * .6))
    return np.stack(P, 1), np.stack(N, 1)

def flat(v, n): return unit(v - n * (v * n).sum(1, keepdims=True))

def short(scalp, rng, *, count=2000, top=.42, side=.22, nape=.15, comb=(0, 0, 1), swirl=1., lift=.55, mess=.25, wide=.085, forward=.75, curl=.05, steps=3):
    """Cut short: `top` to `nape` are lengths in tenths of a metre, `comb` is the way it is brushed on top."""
    p, n, r, f = scalp.sow(count, rng); up = (p[:, 1] - scalp.mid[1]) / .95; crown = smooth(.30, .74, up); low = smooth(.05, -.55, up)
    away = flat(p - scalp.crown, n); down = flat(np.tile(-UP, (len(p), 1)) + FORE * .25 * smooth(-.2, .4, p[:, 2:3] - scalp.mid[2]) - FORE * .25 * smooth(.2, -.4, p[:, 2:3] - scalp.mid[2]), n); front = smooth(-.35, .35, p[:, 2] - scalp.mid[2])
    brush = flat(np.tile(np.array(comb, float), (len(p), 1)), n); way = away * swirl * (1 - front * forward)[:, None] + brush * (front * forward * 1.6 * crown)[:, None]; way = way * crown[:, None] + down * (1 - crown)[:, None]; way = unit(way + clumps(p, 9, rng) * mess + unit(rng.normal(size=p.shape)) * mess * .5)
    edge = .55 + .45 * smooth(0, 26, r); L = (side + (top - side) * crown) * (1 - low) + nape * low; L = L * edge * rng.uniform(.72, 1.12, len(p))
    P, N = grow(scalp, p, n, way, L, lift=lift * (.45 + .55 * crown) * rng.uniform(.6, 1.3, len(p)), steps=steps, rest=.035 + .11 * crown * rng.random(len(p)) + .035 * rng.random(len(p)), rng=rng, drop=.12 + .16 * (1 - crown[:, None]) + .5 * L[:, None] * crown[:, None], curl=curl)
    return P, N, wide * (.7 + .3 * crown) * rng.uniform(.8, 1.2, len(p)), np.where(rng.random(len(p)) < .72, 0, 1)

def bob(scalp, rng, *, count=1700, part=.20, reach=-1.62, wide=.13, tuck=.10, steps=6):
    """Parted on one side and cut level at the jaw, `reach` below the top of the head."""
    reach = scalp.top + reach
    p, n, r, f = scalp.sow(count, rng, soft=3, where=lambda p, f: (scalp.rim(f) > 0) * (.45 + .55 * np.maximum(smooth(20, 6, scalp.rim(f)), smooth(.25, .08, np.abs(p[:, 0] - part)) * (p[:, 1] > scalp.mid[1] + .4)))); s = np.where(p[:, 0] > part, 1., -1.); up = smooth(-.1, .8, (p[:, 1] - scalp.mid[1]) / .95); fore = p[:, 2] - scalp.mid[2]
    out = np.stack([s, np.zeros(len(p)), -.30 * smooth(.2, .9, fore) + .18 * smooth(-.1, -.9, fore) * 0 - .9 * smooth(-.2, -.9, fore)], 1); way = unit(flat(out, n) * (.35 + up)[:, None] + flat(np.tile(-UP, (len(p), 1)), n) * (1.2 - up)[:, None] + clumps(p, 14, rng) * .10)
    end = reach + .10 * rng.normal(size=len(p)) * .6 - .06 * smooth(.2, -.9, fore) + .10 * smooth(.3, 1., fore); L = np.clip((p[:, 1] - end) * 1.02 + .55 * up * np.abs(p[:, 0] - part).clip(0, .5) + .28 * up, .25, 3.2)
    def bend(q, t):  # it hangs, and turns in under the jaw
        side = np.stack([np.sign(q[:, 0]), np.zeros(len(q)), np.clip((q[:, 2] - scalp.mid[2]) * .8, -1, .1)], 1); below = smooth(reach + .45, reach, q[:, 1])[:, None]; return -UP * .55 * (.4 + t) - unit(side) * tuck * below * 2.2
    P, N = grow(scalp, p, n, way, L, lift=.42 * rng.uniform(.5, 1.3, len(p)), steps=steps, rest=.05 + .15 * rng.random(len(p)) * (.4 + .6 * up) + .04, rng=rng, drop=.05, curl=.012, bend=bend, root=.012)
    low = smooth(scalp.mid[1] + .35, scalp.mid[1] - .05, P[:, :, 1]) * smooth(scalp.mid[2] + .35, scalp.mid[2] + .75, P[:, :, 2]); P[:, :, 0] = np.where(low > 0, s[:, None] * np.maximum(P[:, :, 0] * s[:, None], .74 * low + P[:, :, 0] * s[:, None] * (1 - low)), P[:, :, 0]); P[:, :, 2] -= low * .10  # it frames the face
    P[:, :, 1] = np.maximum(P[:, :, 1], end[:, None] - .02); return P, N, wide * rng.uniform(.75, 1.2, len(p)), np.where(rng.random(len(p)) < .8, 2, 1)

def band(scalp, down):
    """Where the band goes: on the middle of the back of the head, so far below its top."""
    v, n = scalp.near(np.array([0, scalp.top - down, scalp.mid[2] - (1.4 if down > .3 else .7)])); return v * [0, 1, 1] + n * [0, .09, .09]

def tied(scalp, rng, *, count=1300, tie=.55, tail=2.1, thick=.20, wide=.11, steps=5, strands=150, knot=False):
    """Drawn back to a band, with the tail that hangs from it, or rolled into a bun."""
    T = band(scalp, tie); p, n, r, f = scalp.sow(count, rng, soft=3, where=lambda p, f: np.where((scalp.rim(f) < 14) & (scalp.rim(f) > 0), 1, .45 * (scalp.rim(f) > 0))); to = T - p; far = np.linalg.norm(to, axis=1)
    def bend(q, t): return unit(T - q) * (.5 + 2.2 * t * t)
    P, N = grow(scalp, p, n, flat(to, n) + clumps(p, 14, rng) * .05, far * 1.06, lift=.06, steps=steps, rest=.03 + .05 * rng.random(len(p)), rng=rng, curl=.004, bend=bend, root=.012, clear=.012); stop = np.linalg.norm(P - T, axis=2, keepdims=True); P = T + (P - T) * np.maximum(1, .12 / np.maximum(stop, 1e-6))
    W = wide * rng.uniform(.8, 1.25, len(p)) * (.45 + .55 * smooth(2, 26, r)); K = np.where((r < 16) & (rng.random(len(p)) < .5), 1, 2); own = np.zeros(len(p), bool)
    if knot:  # a bun: loops wound round a ball
        m = strands; a = rng.uniform(0, 2 * np.pi, m); tilt = np.arcsin(rng.uniform(-1, 1, m)) * 1.12; R = thick * rng.uniform(.8, 1.15, m); back = unit(T - scalp.mid); e1 = unit(np.cross(back, UP)); e2 = np.cross(e1, back); c = T + back * thick * .75; Q = []
        for i in range(steps + 1): b = a + i / steps * 2.3; ring = np.cos(b)[:, None] * e1 + np.sin(b)[:, None] * e2; Q.append(c + (ring * np.cos(tilt * .8)[:, None] + back * np.sin(tilt * .8)[:, None]) * R[:, None])
        Q = np.stack(Q, 1); M = unit(Q - c); tw = np.full(m, wide * .95)
    else:
        m = strands; a = rng.uniform(0, 2 * np.pi, m); rad = np.sqrt(rng.random(m)); back = unit(np.array([0, .25, -1.])); L = tail * rng.uniform(.72, 1.05, m); Q = []; M = []
        for i in range(steps + 1):
            t = i / steps; out = thick * (.35 + 1.15 * np.sin(np.pi * min(1, t * 1.05) ** .7) * .62) * (1 - .55 * t ** 3); c = T + back * (.10 + .22 * (1 - (1 - min(1, t * 2.4)) ** 2)) - UP * (L * t ** 1.08)[:, None] - FORE * .06 * t; ring = np.stack([np.cos(a), np.zeros(m), np.sin(a) * .85], 1); Q.append(c + ring * (rad * out)[:, None]); M.append(unit(ring + back * .35))
        Q, M = np.stack(Q, 1), np.stack(M, 1); tw = np.full(m, wide * 1.05) * rng.uniform(.8, 1.2, m)
    P, N = np.concatenate([P, Q]), np.concatenate([N, M]); W = np.concatenate([W, tw]); K = np.concatenate([K, np.where(rng.random(m) < .7, 2, 1)]); own = np.concatenate([own, np.full(m, not knot)])
    return P, N, W, K, own

def beard(scalp, rng, zone, *, count=700, length=.09, wide=.036):
    """Short whiskers, down and a little forward."""
    p, n, r, f = scalp.sow(count, rng, where=zone); way = unit(flat(np.tile(np.array([0, -1., .25]), (len(p), 1)), n) + clumps(p, 8, rng) * .28 + unit(rng.normal(size=p.shape)) * .16)
    P, N = grow(scalp, p, n, way, length * rng.uniform(.6, 1.2, len(p)), lift=.55, steps=2, rest=.012, rng=rng, drop=.1, curl=.02); return P, N, wide * rng.uniform(.8, 1.25, len(p)), np.full(len(p), 3)

def strands(w=512, h=256, seed=5):
    """The picture on the strips. Eight columns, root at the top: two tight, one loose, two long and full, one sparse, and two for whiskers.
    Red is how light a hair is, green where it lies in the clump, and alpha is the hair itself."""
    k = 4; rng = np.random.default_rng(seed); W, H = w // 8 * k, h * k; out = Image.new('RGBA', (w, h))
    for c, (count, fray, spread, thin) in enumerate([(30, .58, .78, 1.5), (24, .66, .66, 1.6), (9, .60, .66, 1.7), (44, .22, .84, 1.5), (36, .28, .80, 1.7), (11, .60, .80, 1.7), (8, .60, .80, 1.8), (6, .55, .85, 1.9)]):
        A = Image.new('L', (W, H), 0); R = Image.new('L', (W, H), 128); G = Image.new('L', (W, H), 128); da, dr, dg = (ImageDraw.Draw(x) for x in (A, R, G)); y = np.linspace(0, 1, 26)
        for i in np.argsort(rng.random(count)):
            x0 = .5 + (rng.random() - .5) * .80; x1 = .5 + (x0 - .5) * spread + rng.normal() * .05; end = 1 - fray * rng.random() ** 1.4 * (.4 + 1.2 * abs(x0 - .5)); bow = rng.normal() * .05; wave = rng.normal() * .012; ph = rng.random() * 6
            from_ = rng.random() * (.10 if c in (3, 4) else .02); t = from_ + y * (end - from_); x = x0 + (x1 - x0) * t ** 1.5 + bow * np.sin(t * 3.14) + wave * np.sin(t * 14 + ph); tone = int(np.clip(rng.normal(138, 34), 40, 235)); size = max(1, rng.uniform(1.3, 2.7) * k * .55 * thin)
            q = [(a * W, b * H) for a, b in zip(x, t)]
            for j in range(len(q) - 1): s = max(1, int(round(size * (1 - .85 * (j / 24) ** 1.8) * (min(1, .3 + j * .25) if c in (3, 4) else 1)))); da.line([q[j], q[j + 1]], fill=255, width=s); dr.line([q[j], q[j + 1]], fill=tone, width=s + 1); dg.line([q[j], q[j + 1]], fill=int(255 * np.clip(x0, 0, 1)), width=s + 1)
        fill = lambda im: Image.fromarray(np.asarray(im)); im = Image.merge('RGBA', (R, G, Image.new('L', (W, H), 128), A)).resize((w // 8, h), Image.BOX); out.paste(im, (c * (w // 8), 0))
    a = np.asarray(out).astype(float).copy(); m = a[..., 3:] / 255
    for ch in (0, 1): a[..., ch] = np.where(a[..., 3] > 0, a[..., ch], 128)
    return Image.fromarray(np.clip(a, 0, 255).astype('u1'))
COLUMN = {0: (0, 1), 1: (2, 5), 2: (3, 4), 3: (5, 6, 7)}
