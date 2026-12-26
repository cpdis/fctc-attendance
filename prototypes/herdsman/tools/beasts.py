"""Sculpts the two big ones of the swim, the great white and the saltwater crocodile, and writes data/beasts.bin for src/beasts.js.

    python3 tools/beasts.py [shark|crocodile] [--quick]

Each is one skin: body, fins, legs, jaws and the inside of the mouth flow into each other, as they would in clay. It is a field that says how far any place is from
the skin; the skin is found in it, and then thinned to the triangles worth having. Forward is +z, up is +y, all in metres. Needs numpy, scipy, scikit-image and
fast-simplification. Nothing here is taken from anybody's model: the measures are those of field guides, as shares of the length.
"""
import struct
import sys
import zlib
from pathlib import Path

import fast_simplification
import numpy as np
from scipy.interpolate import PchipInterpolator
from skimage.measure import marching_cubes

OUT, QUICK = Path(__file__).parents[1] / 'data/beasts.bin', '--quick' in sys.argv
V = lambda *a: np.array(a, 'float32')
ease = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


# ---------------------------------------------------------------- clay
def join(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)


def cut(a, b, k):
    return -join(-a, b, k)


def egg(p, c, r):
    q = (p - V(*c)) / V(*r); a = np.sqrt((q * q).sum(1)); q /= V(*r); return a * (a - 1) / np.maximum(np.sqrt((q * q).sum(1)), 1e-6)


def rod(p, a, b, ra, rb, flat=None):
    """A limb from a to b. `flat` squashes it: how much thinner it is along that way."""
    a, b = V(*a), V(*b); d = p - a; u = b - a; t = np.clip(d @ u / (u @ u), 0, 1); d = d - t[:, None] * u
    if flat: way, k = V(*flat[0]), flat[1]; d = d + (d @ way)[:, None] * way * (1 / k - 1)
    return np.sqrt((d * d).sum(1)) - (ra + (rb - ra) * t)


class Loft:
    """A body along z: rows of how far behind the nose, the height of its middle, and half its width, the height above and below that, and how square it is."""

    def __init__(self, nose, rows, square=None):
        r = np.array(rows, float); self.nose, self.end = nose, r[-1, 0]; self.f = PchipInterpolator(r[:, 0], r[:, 1:5]); self.square = PchipInterpolator(*np.array(square, float).T) if square else None

    def at(self, s):
        return self.f(np.clip(s, 0, self.end)).astype('float32')

    def __call__(self, p):
        s = self.nose - p[:, 2]; y, w, u, d = self.at(s).T; up = p[:, 1] > y; h = np.where(up, u, d); e = self.square(np.clip(s, 0, self.end)).astype('float32') if self.square else 2.
        X, Y = np.abs(p[:, 0]) / w, np.abs(p[:, 1] - y) / h; r = np.maximum((X ** e + Y ** e) ** (1 / e), 1e-4); g = np.sqrt((X ** (e - 1) / w) ** 2 + (Y ** (e - 1) / h) ** 2) * r ** (1 - e)
        return np.maximum((r - 1) / np.maximum(g, 1e-3), np.maximum(-s, s - self.end))

    def side(self, s, y):
        """Half the width at a height."""
        c, w, u, d = self.at(np.array([s]))[0]; e = float(self.square(s)) if self.square else 2; h = u if y > c else d; return w * max(0, 1 - (abs(y - c) / h) ** e) ** (1 / e)


def smooth_line(points, n=14):
    p = np.array(points, float); a, b, c, d = (np.roll(p, k, 0) for k in (1, 0, -1, -2)); t = np.linspace(0, 1, n, endpoint=False)[:, None, None]
    return (.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3)).transpose(1, 0, 2).reshape(-1, 2)


class Fin:
    """A blade with this outline: pairs of how far back and how far out. It is thick at the root and along the middle, and runs out to an edge."""

    def __init__(self, outline, at, out, back=(0, 0, -1), thick=.05, tip=.2, wide=.2, droop=0):
        self.line = smooth_line(outline); self.o, u, v = V(*at), V(*out), V(*back); self.u = u / np.linalg.norm(u); v = v - (v @ self.u) * self.u; self.v = v / np.linalg.norm(v); self.n = np.cross(self.u, self.v)
        self.long = self.line[:, 1].max(); self.thick, self.tip, self.wide, self.droop = thick, tip, wide, droop; self.r = np.abs(self.line).max() * 1.5 + .1

    def __call__(self, p):
        d = p - self.o; out = np.sqrt((d * d).sum(1)) - self.r; near = out < .12; f = np.maximum(out, .12)  # farther off than any join reaches, or its rim would show on the other fins
        if near.any():
            d = d[near]; u, v, n = d @ self.u, d @ self.v, d @ self.n; n = n - self.droop * np.clip(u / self.long, 0, 1) ** 2; q = np.stack([v, u], 1); best = np.full(len(q), 9., 'float32'); inside = np.zeros(len(q), bool); a = self.line.astype('float32'); b = np.roll(a, -1, 0)
            for i in range(len(a)):
                e = b[i] - a[i]; w = q - a[i]; t = np.clip(w @ e / max(e @ e, 1e-9), 0, 1); r = w - t[:, None] * e; best = np.minimum(best, (r * r).sum(1)); up = (a[i, 1] <= q[:, 1]) != (b[i, 1] <= q[:, 1])
                if abs(e[1]) > 1e-9: inside ^= up & (q[:, 0] < a[i, 0] + (q[:, 1] - a[i, 1]) / e[1] * e[0])
            best = np.sqrt(best); k = np.clip(best / self.wide, 0, 1); t = (.0055 + self.thick * (1 - (1 - self.tip) * np.clip(u / self.long, 0, 1)) * (1 - (1 - k) ** 2) * inside); f[near] = np.maximum(np.abs(n) - t, np.where(inside, -best, best)) * .9
        return f


# ---------------------------------------------------------------- from clay to skin
def skin(field, low, high, h, keep, detail):
    """Looks for the skin only in the blocks it runs through, so the rest costs nothing. `detail` is from where along z there is to be more of it, and how many times."""
    low, high = V(*low), V(*high); B = 8; n = np.ceil((high - low) / h / B).astype(int); c = np.stack(np.meshgrid(*[np.arange(k) for k in n], indexing='ij'), -1).reshape(-1, 3); mid = low + (c + .5) * B * h
    c = c[np.abs(field(mid.astype('float32'))) < B * h * 1.25]; vol = np.full(tuple(n * B + 1), 1., 'float32'); o = np.stack(np.meshgrid(*[np.arange(B + 1)] * 3, indexing='ij'), -1).reshape(-1, 3)
    far = field((low + (np.stack(np.meshgrid(*[np.arange(k) for k in n], indexing='ij'), -1).reshape(-1, 3) + .5) * B * h).astype('float32')).reshape(tuple(n)); vol[:-1, :-1, :-1] = np.repeat(np.repeat(np.repeat(np.where(far < 0, -1., 1.), B, 0), B, 1), B, 2)
    for k in range(0, len(c), 400):
        g = (c[k:k + 400, None] * B + o[None]).reshape(-1, 3); vol[g[:, 0], g[:, 1], g[:, 2]] = field((low + g * h).astype('float32'))
    p, t, _, _ = marching_cubes(vol, 0); p = (low + p * h).astype('float32'); print(len(p), 'points', len(t), 'triangles')
    # Where it matters, such as the head, triangles stay small: for the thinning that part is blown up, all in one piece so that nothing tears.
    at, big = detail; z = np.linspace(low[2], high[2], 2000); m = 1 + (big - 1) * ease(at - .25, at + .15, z); Z = np.r_[0, np.cumsum((m[1:] + m[:-1]) / 2 * np.diff(z))]; k = np.interp(p[:, 2], z, m)
    p, t = fast_simplification.simplify(np.stack([p[:, 0] * k, p[:, 1] * k, np.interp(p[:, 2], z, Z)], 1).astype('float32'), t.astype('int32'), target_count=int(min(keep, len(t) * .5)), agg=3); back = np.interp(p[:, 2], Z, z); k = np.interp(back, z, m); p = np.stack([p[:, 0] / k, p[:, 1] / k, back], 1).astype('float32'); print(len(t), 'left')
    e = h * .35; g = np.stack([field(p + V(*[e * (i == k) for i in range(3)])) - field(p - V(*[e * (i == k) for i in range(3)])) for k in range(3)], 1); g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); flip = np.einsum('ij,ij->i', f, g[t].sum(1)); print('inside out:', (flip < 0).mean().round(3))
    if (flip < 0).mean() > .5: t = t[:, ::-1]
    return p, g.astype('float32'), t


def shade(field, p, n, far=.30):
    """How open the skin is at each point: 1 out in the water, less in a fold or under a fin."""
    s = 0
    for k, w in ((.02, .30), (.05, .28), (.12, .24), (far, .18)): s = s + w * np.clip(1 - field(p + n * k) / k, 0, 1)
    return np.clip(1 - s * 1.1, .12, 1)


class Bits:
    """Teeth, claws and eyes: small things with a skin of their own, set in afterwards."""

    def __init__(self): self.p, self.n, self.t, self.a, self.k = [], [], [], [], []

    def put(self, p, n, t, kind, jaw):
        o = sum(len(a) for a in self.p); self.p.append(p); self.n.append(n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)); self.t.append(t + o); self.a.append(np.full(len(p), jaw)); self.k.append(np.full(len(p), kind))

    def spike(self, at, tip, across, wide, deep, kind, jaw, bend=(0, 0, 0), sides=6, rings=4):
        """A tooth or claw from its root to its tip: half as wide as `wide` along `across`, and `deep` the other way."""
        at, tip, across, bend = V(*at), V(*tip), V(*across), V(*bend); u = tip - at; across = across - (across @ u) / (u @ u) * u; across /= np.linalg.norm(across); other = np.cross(u / np.linalg.norm(u), across); P, N = [], []
        for k in range(rings + 1):
            f = k / rings; r = (1 - f) ** .85 if wide > deep * 1.8 else (1 - f * f) ** .7
            for j in range(sides): q = j / sides * 2 * np.pi; P.append(at + u * f + bend * np.sin(f * np.pi) + (across * np.cos(q) * wide + other * np.sin(q) * deep) * max(r, .04)); N.append(across * np.cos(q) * deep + other * np.sin(q) * wide + u / np.linalg.norm(u) * .25 * wide)
        T = [(k * sides + a, k * sides + b, (k + 1) * sides + c) for k in range(rings) for j in range(sides) for a, b, c in ((j, (j + 1) % sides, (j + 1) % sides), (j, (j + 1) % sides + sides, j))]
        T = [(k * sides + j, k * sides + (j + 1) % sides, (k + 1) * sides + (j + 1) % sides) for k in range(rings) for j in range(sides)] + [(k * sides + j, (k + 1) * sides + (j + 1) % sides, (k + 1) * sides + j) for k in range(rings) for j in range(sides)]; self.put(np.array(P), np.array(N), np.array(T), kind, jaw)

    def ball(self, at, r, kind, n=8, m=12):
        a, b = np.meshgrid(np.linspace(0, np.pi, n + 1), np.arange(m) / m * 2 * np.pi, indexing='ij'); N = np.stack([np.cos(a), np.sin(a) * np.cos(b), np.sin(a) * np.sin(b)], -1).reshape(-1, 3); T = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m) for i in range(n) for j in range(m)] + [(i * m + j, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n) for j in range(m)]; self.put(V(*at) + N * V(*r), N / V(*r), np.array(T), kind, 0)


class Mouth:
    """The mouth is modelled open, by `wide` radians, so that the lips stay two separate edges. `lip` gives the height of the line where they meet, `corner` how far behind the nose it
    ends, `hinge` is z and y of the joint, and `stretch` how far behind the nose the jaw is wholly loose and where it is wholly fixed. What the jaw does here, src/dive.js does the same way."""

    def __init__(self, nose, lip, corner, hinge, stretch, soft, wide): self.nose, self.lip, self.corner, self.hinge, self.stretch, self.soft, self.wide = nose, lip, corner, hinge, stretch, soft, wide

    def swing(self, p, a):
        z, y = p[:, 2] - self.hinge[0], p[:, 1] - self.hinge[1]; c, s = np.cos(a), np.sin(a); return np.stack([p[:, 0], z * s + y * c + self.hinge[1], z * c - y * s + self.hinge[0]], 1).astype('float32')

    def __call__(self, clay, hollow, p):
        s = self.nose - p[:, 2]; loose = ease(self.stretch[1], self.stretch[0], s); front = s < self.corner; under = self.lip(p) - p[:, 1]
        low = self.swing(p, self.wide * loose * np.where(front, 1, ease(-self.soft, self.soft, under))); f = np.empty(len(p), 'float32'); q = low[~front]; f[~front] = cut(clay(q), hollow(q), .008) if len(q) else 0
        if front.any():
            q, l = p[front], low[front]; a, b = np.maximum(cut(clay(q), hollow(q), .008), under[front]), np.maximum(cut(clay(l), hollow(l), .008), l[:, 1] - self.lip(l)); f[front] = np.minimum(a, b)
        return f

    def loose(self, p):
        """How much of the jaw's swing each point of the skin goes along with, and where it is when the mouth is shut."""
        s = self.nose - p[:, 2]; k = ease(self.stretch[1], self.stretch[0], s); under = self.lip(p) - p[:, 1]; front = s < self.corner; w = k * np.where(front, under > .4 * self.wide * np.maximum(self.nose - self.hinge[0] - s, 0), ease(-self.soft, self.soft, under)); return w, self.swing(p, self.wide * w)


# ---------------------------------------------------------------- the great white
def shark():
    """Six metres to the tips of the tail, stout, with a blunt cone of a snout and a mouth slung well under it."""
    nose = 3.0; body = Loft(nose, [(0, .055, .006, .006, .006), (.02, .054, .052, .042, .036), (.06, .053, .092, .074, .060), (.12, .050, .130, .105, .084), (.22, .046, .180, .146, .116), (.34, .040, .230, .185, .154), (.48, .034, .276, .224, .198), (.66, .028, .325, .266, .255), (.90, .018, .380, .328, .322), (1.2, .008, .430, .388, .385), (1.6, 0, .500, .470, .460), (2.0, 0, .535, .535, .515), (2.45, 0, .540, .560, .550), (2.9, 0, .512, .535, .535), (3.4, .004, .445, .465, .470), (3.9, .012, .355, .368, .372), (4.35, .022, .262, .272, .275), (4.75, .032, .182, .190, .188), (5.05, .040, .130, .136, .130), (5.3, .046, .092, .104, .100), (5.5, .050, .055, .080, .076), (5.68, .050, .012, .030, .030)])
    line = lambda x: -.098 - .95 * x * x; jaws = Mouth(nose, lambda p: line(np.minimum(np.abs(p[:, 0]), .4)), .70, (nose - .77, -.13), (.60, .92), .05, .26)
    dorsal = Fin([(-.02, -.16), (-.01, 0), (.09, .13), (.23, .33), (.39, .52), (.53, .635), (.60, .650), (.625, .60), (.60, .47), (.585, .32), (.62, .17), (.72, .055), (.80, .01), (.70, -.03), (.62, -.16)], (0, .50, nose - 2.16), (0, 1, 0), thick=.050, wide=.22)
    pectoral = Fin([(-.02, -.22), (0, 0), (.07, .22), (.19, .52), (.35, .82), (.54, 1.06), (.68, 1.17), (.735, 1.165), (.715, 1.04), (.64, .80), (.56, .56), (.53, .34), (.565, .15), (.58, .03), (.50, -.22)], (.36, -.24, nose - 1.60), (1, -.46, -.02), thick=.052, wide=.20, droop=-.10)
    pelvic = Fin([(0, -.10), (.02, 0), (.12, .14), (.24, .25), (.32, .28), (.33, .22), (.33, .10), (.38, .02), (.30, -.10)], (.17, -.32, nose - 3.52), (.62, -.78, 0), thick=.022, wide=.10)
    second = Fin([(0, -.08), (.02, 0), (.09, .08), (.14, .11), (.16, .09), (.15, .04), (.22, .01), (.16, -.08)], (0, .24, nose - 4.36), (0, 1, 0), thick=.012, wide=.05); anal = Fin([(0, -.08), (.02, 0), (.09, .08), (.14, .11), (.16, .09), (.15, .04), (.22, .01), (.16, -.08)], (0, -.20, nose - 4.50), (0, -1, 0), thick=.012, wide=.05)
    tail = Fin([(-.10, .02), (.02, .10), (.17, .27), (.38, .58), (.60, .88), (.72, 1.00), (.765, .985), (.735, .86), (.645, .66), (.55, .44), (.475, .22), (.44, .05), (.47, -.12), (.53, -.34), (.60, -.56), (.665, -.735), (.66, -.795), (.60, -.78), (.44, -.60), (.22, -.32), (.06, -.10), (-.10, -.04)], (0, .045, nose - 5.23), (0, 1, 0), thick=.042, wide=.20, tip=.35)
    def clay(p):
        q = p.copy(); q[:, 0] = np.abs(q[:, 0]); s = nose - q[:, 2]; f = body(q); f = join(f, egg(q, (0, -.195, nose - .70), (.285, .165, .37)), .10); f = join(f, egg(q, (.15, -.075, nose - .52), (.10, .060, .24)), .07)  # the muscle of the jaws, and the roll of the upper lip
        f = join(f, egg(q, (0, .045, nose - 5.10), (.205, .030, .46)), .06)  # the keels before the tail
        f = f - .012 * np.exp(-((s - .47) / .10) ** 2 - ((q[:, 1] - .145) / .035) ** 2)  # a brow over the eye
        for k in range(5): z = 1.30 + k * .088 + .10 * (q[:, 1] + .05) ** 2 / .1; d = s - z; f = f + (.014 * np.exp(-(d / .011) ** 2) - .008 * ease(-.07, -.012, d) * (d < 0)) * ease(.31, .20, np.abs(q[:, 1] + .03)) * (q[:, 0] > .2)  # each gill cover lies over the next
        for fin, k in ((dorsal, .09), (pectoral, .09), (pelvic, .05), (second, .03), (anal, .03), (tail, .05)): f = join(f, fin(q), k)
        return f
    hollow = lambda p: egg(np.stack([p[:, 0], p[:, 1] - jaws.lip(p), p[:, 2]], 1), (0, 0, nose - .65), (.215, .060, .27))
    eye = (body.side(.47, .105) - .012, .105, nose - .47)
    def field(p):
        f = jaws(clay, hollow, p); q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1); f = cut(f, egg(q, eye, (.030, .034, .036)), .008); return cut(f, rod(q, (.108, -.012, nose - .205), (.140, .004, nose - .235), .010, .007), .006)
    P = skin(field, (-1.55, -1.15, -3.15), (1.55, 1.25, 3.05), .018 if QUICK else .0085, 26000, (nose - .95, 2.4))
    jaw, shut = jaws.loose(P[0]); maw = (clay(shut) < -.012) & (nose - shut[:, 2] < 1.0) & (np.abs(shut[:, 1] - jaws.lip(shut)) < .10)
    B = Bits()
    for q in (-1, 1): B.ball((q * (eye[0] + .000), eye[1], eye[2]), (.024, .031, .032), 4)
    rim = lambda a, inset: next(r for r in np.arange(.02, .8, .002) if clay(V(r * np.sin(a), line(r * np.sin(a)), nose - .66 + r * np.cos(a))[None])[0] > -inset)
    for up, n, size, inset in ((1, 25, .052, .020), (0, 23, .044, .030)):
        for i in range(n):
            a = (i / (n - 1) - .5) * 2.9; r = rim(a, inset); x, z = r * np.sin(a), nose - .66 + r * np.cos(a); c = np.cos(a * .62); h = size * (.45 + .55 * c) * (1 + .10 * (i % 2)); w = h * (.44 if up else .28); y = line(x) + (.010 if up else -.010); along = (np.cos(a), 0, -np.sin(a)); lean = -.010 if up else .002
            B.spike((x, y, z), (x + np.sin(a) * lean, y - h if up else y + h, z + np.cos(a) * lean), along, w, h * .13, 2, 0 if up else 1, sides=6, rings=3)
            if i % 2 == 0: r -= .026; x, z = r * np.sin(a), nose - .66 + r * np.cos(a); B.spike((x, y, z), (x - np.sin(a) * .02, y + (-.7 if up else .7) * h, z - np.cos(a) * .02), along, w * .9, h * .12, 2, 0 if up else 1, sides=5, rings=2)  # the next row, waiting
    return field, P, jaw, maw, B, jaws


# ---------------------------------------------------------------- the crocodile
def crocodile():
    """Four and a half metres: a seventh of it head, half of it tail, and the legs laid back along its sides as it swims."""
    nose = 1.9; body = Loft(nose, [(0, .012, .012, .008, .008), (.015, .010, .054, .030, .036), (.05, .010, .086, .046, .056), (.10, .010, .086, .048, .062), (.17, .010, .108, .054, .070), (.26, .010, .104, .056, .072), (.36, .012, .122, .064, .080), (.46, .014, .156, .078, .092), (.56, .012, .194, .090, .114), (.66, .006, .218, .102, .142), (.78, 0, .216, .110, .156), (.95, 0, .222, .124, .168), (1.15, 0, .268, .150, .195), (1.4, 0, .318, .172, .218), (1.7, 0, .345, .182, .236), (2.0, 0, .326, .180, .226), (2.2, 0, .278, .172, .202), (2.45, 0, .206, .164, .172), (2.8, 0, .150, .158, .148), (3.2, 0, .104, .146, .124), (3.6, 0, .070, .124, .100), (4.0, 0, .042, .092, .072), (4.3, 0, .022, .058, .046), (4.5, 0, .005, .012, .012)], [(0, 2.2), (.1, 2.6), (.4, 2.8), (.8, 2.4), (1.5, 2.3), (2.4, 2.2), (4.5, 2.1)])
    curve = PchipInterpolator([0, .05, .10, .17, .27, .38, .50, .60, .70], [-.002, -.010, .008, -.016, .008, -.012, -.002, .022, .030]); lip = lambda s: curve(np.clip(s, 0, .7)).astype('float32'); corner = .60; jaws = Mouth(nose, lambda p: lip(nose - p[:, 2]), corner, (nose - .635, .02), (.57, .74), .025, .24)
    eye = (.092, .092, nose - .445)
    def scutes(q, s):
        """The armour, as height on the skin: keeled plates in rows, larger along the middle, and a shield of big ones on the neck."""
        x, y = q[:, 0], q[:, 1]; h = 0; pitch = .086; k = s / pitch; row = np.floor(k); t = k - row; ridge = np.where(t < .72, .25 + .75 * t / .72, 1 - (t - .72) / .28); long = np.minimum(1, np.minimum(t, 1 - t) / .10)
        for i, c in enumerate((.040, .118, .192)): e = np.abs(x - c * np.interp(s, [1.0, 1.7, 2.3, 2.9], [.85, 1.12, .82, .55])) / .034; h = h + (.0060 * np.clip(1.25 - e, 0, .45) / .45 + .0155 * ridge * np.clip(1 - e / .42, 0, 1) * (1 - .14 * i)) * long
        h = h * ease(1.02, 1.12, s) * ease(3.0, 2.7, s)
        for cx, cs, r in ((.040, .885, .036), (.046, .965, .038), (.105, .925, .032), (.035, .765, .018), (.080, .775, .018)): e = np.hypot((x - cx) / r, (s - cs) / (r * 1.15)); h = h + .017 * np.clip(1.15 - e, 0, .4) / .4 + .010 * np.clip(1 - np.abs(x - cx) / (r * .35), 0, 1) * np.clip(1 - e, 0, 1)
        return h * ease(-.02, .05, y)
    def clay(p):
        q = p.copy(); q[:, 0] = np.abs(q[:, 0]); s = nose - q[:, 2]; f = body(q)
        r = np.abs(q - V(0, .070, nose - .545)) - V(.088, .020, .080); f = join(f, np.sqrt((np.maximum(r, 0) ** 2).sum(1)) + np.minimum(r.max(1), 0) - .012, .035)  # the flat top of the skull
        f = join(f, egg(q, (.075, .098, nose - .445), (.036, .030, .052)), .022); f = join(f, rod(q, (.070, .082, nose - .40), (.044, .050, nose - .25), .014, .008), .028)  # the eyes stand up on it, and a ridge runs from each toward the nose
        f = join(f, egg(q, (0, .046, nose - .058), (.048, .024, .046)), .020); f = join(f, egg(q, (.165, -.035, nose - .640), (.060, .080, .125)), .055)  # the nose, and the great muscles behind the jaws
        for z in (.13, .20, .28, .36): f = f - .006 * np.exp(-((s - z) / .020) ** 2 - ((q[:, 0] - .055) / .022) ** 2) * (q[:, 1] > 0)  # lumps along the snout
        under = lip(s) - q[:, 1]; f = f + .010 * ease(0, .012, under) * ease(corner, corner - .06, s)  # the lower jaw is a little narrower, so the teeth of the upper one hang down outside it
        for a, b, ra, rb, k in (((.215, -.055, nose - 1.13), (.350, -.105, nose - 1.35), .082, .056, .06), ((.350, -.105, nose - 1.35), (.395, -.165, nose - 1.56), .056, .036, .02), ((.200, -.045, nose - 2.12), (.345, -.075, nose - 2.36), .118, .076, .07), ((.345, -.075, nose - 2.36), (.360, -.150, nose - 2.66), .070, .040, .025)): f = join(f, rod(q, a, b, ra, rb, ((0, .92, .39), .82)), k)
        for a, n, wide, long, r in (((.395, -.165, nose - 1.56), 5, .62, .150, .0135), ((.360, -.150, nose - 2.66), 4, .50, .235, .0165)):
            f = join(f, egg(q, (a[0], a[1] - .006, a[2] - .025), (.038 if n == 5 else .044, .020, .055)), .02); toes = 9.
            for i in range(n): w = (i / (n - 1) - .5) * 2 * wide; l = long * (1 - .22 * abs(i / (n - 1) - .45) * 2); toes = join(toes, rod(q, (a[0] + np.sin(w) * .03, a[1] - .008, a[2] - .045), (a[0] + np.sin(w) * l, a[1] - .030, a[2] - .045 - np.cos(w) * l), r, r * .72), .030 if n == 4 else .014)
            f = join(f, toes, .012)
        return f - scutes(q, s)
    def hollow(p):
        x, s = np.abs(p[:, 0]), nose - p[:, 2]; y = p[:, 1] - lip(s); w = np.interp(s, [.02, .06, .17, .36, .56, .62], [.02, .052, .070, .082, .125, .02]).astype('float32'); return np.maximum(np.hypot(x / w, y / .022) * .022 - .022, np.maximum(.03 - s, s - .61))
    def field(p):
        f = jaws(clay, hollow, p); q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1); f = cut(f, egg(q, (eye[0] + .012, eye[1], eye[2]), (.022, .0175, .026)), .005); f = cut(f, rod(q, (.014, .072, nose - .050), (.024, .070, nose - .068), .006, .005), .004); return cut(f, rod(q, (.098, .078, nose - .545), (.112, .066, nose - .600), .007, .004), .006)  # eyes, nostrils and ears
    P = skin(field, (-.62, -.36, -2.68), (.62, .30, 1.95), .013 if QUICK else .0062, 34000, (nose - .75, 2.2))
    jaw, shut = jaws.loose(P[0]); maw = (clay(shut) < -.008) & (nose - shut[:, 2] < .66) & (np.abs(shut[:, 1] - jaws.lip(shut)) < .035)
    B = Bits(); wide = lambda s, y: next(x for x in np.arange(.30, 0, -.001) if clay(V(x, y, nose - s)[None])[0] < 0)
    for q in (-1, 1):
        B.ball((q * (eye[0] + .004), eye[1], eye[2]), (.0195, .0155, .0215), 5)
        for i, z in enumerate(np.linspace(.028, .53, 17)):
            big = 1 + .75 * np.exp(-((z - .165) / .035) ** 2) + .35 * np.exp(-((z - .36) / .05) ** 2) - .35 * ease(.42, .53, z); x = wide(z, float(lip(z)) + .006) - .008; h = .021 * big; y = float(lip(z)) + .006; B.spike((q * x, y, nose - z), (q * (x + .003), y - h - .006, nose - z - .002), (0, 0, 1), .0068 * big ** .5, .0062 * big ** .5, 2, 0, sides=6, rings=4)
            z2 = z + .0157; big = 1 + .9 * np.exp(-((z2 - .105) / .02) ** 2) + .25 * np.exp(-((z2 - .28) / .05) ** 2) - .35 * ease(.42, .53, z2); x = wide(z2, float(lip(z2)) - .008) - (.004 if abs(z2 - .105) < .016 else .010); h = .019 * big; y = float(lip(z2)) - .006; B.spike((q * x, y, nose - z2), (q * x, y + h + .006, nose - z2 - .002), (0, 0, 1), .0064 * big ** .5, .0058 * big ** .5, 2, 1, sides=6, rings=4)
        for a, n, spread, long in (((.395, -.165, nose - 1.56), 5, .62, .150), ((.360, -.150, nose - 2.66), 4, .50, .235)):
            for i in range(3): w = (i / (n - 1) - .5) * 2 * spread; l = long * (1 - .22 * abs(i / (n - 1) - .45) * 2); c = V(a[0] + np.sin(w) * l, a[1] - .030, a[2] - .045 - np.cos(w) * l); d = V(np.sin(w), -.35, -np.cos(w)) * .034; c[0] *= q; d[0] *= q; B.spike(c - d * .2, c + d, (1, 0, 0), .0072, .0062, 3, 0, bend=(0, .004, 0), sides=6, rings=3)
    # The crest: two rows of tall thin plates from the hips, which run together into one along the last of the tail.
    for z in np.arange(2.36, 4.44, .078):
        two = z < 3.34; h = np.interp(z, [2.36, 2.9, 3.34, 3.36, 3.9, 4.44], [.020, .048, .062, .080, .076, .030]); c, w, u, _ = body.at(np.array([z]))[0]
        for q in ((-1, 1) if two else (0,)): x = q * w * np.interp(z, [2.36, 3.34], [.60, .22]); y = c + u * max(0, 1 - (abs(x) / w) ** 2.2) ** (1 / 2.2) - .012; B.spike((x, y, nose - z), (x * 1.03, y + h + .012, nose - z - .036), (0, 0, 1), .044, .0085, 6, 0, bend=(0, .006, .012), sides=8, rings=4)
    return field, P, jaw, maw, B, jaws


# ---------------------------------------------------------------- packed small
def pack(field, skin_, jaw, maw, bits, jaws):
    for k, a in enumerate(bits.a):  # the lower teeth were set in a shut mouth
        if a[0] > .5: bits.p[k] = jaws.swing(bits.p[k].astype('float32'), -jaws.wide); bits.n[k] = jaws.swing(bits.n[k].astype('float32') + V(0, jaws.hinge[1], jaws.hinge[0]), -jaws.wide) - V(0, jaws.hinge[1], jaws.hinge[0])
    p, n, t = skin_; ao = shade(field, p, n); kind = np.where(maw, 1, 0); P, N = np.concatenate([p, *bits.p]), np.concatenate([n, *bits.n]); T = np.concatenate([t, *[k + len(p) for k in bits.t]]); inside = [shade(field, a.astype('float32'), b.astype('float32')) for a, b in zip(bits.p, bits.n)]
    A, J, K = np.concatenate([ao, *inside]), np.concatenate([jaw, *bits.a]), np.concatenate([kind, *bits.k]); ok = (K == 0) | (K == 1); A = np.where(ok, A, np.maximum(A, .45))
    c = P[T].mean(1); key = np.zeros(len(T), int); q = np.clip((c - P.min(0)) / (P.max(0) - P.min(0)) * 63, 0, 63).astype(int)
    for b in range(6): key |= ((q[:, 2] >> b & 1) << 3 * b + 2) | ((q[:, 1] >> b & 1) << 3 * b + 1) | ((q[:, 0] >> b & 1) << 3 * b)
    T = T[np.argsort(key, kind='stable')]; _, first = np.unique(T, return_index=True); order = T.ravel()[np.sort(first)]; new = np.zeros(len(P), int); new[order] = np.arange(len(order)); T = new[T]; P, N, A, J, K = P[order], N[order], A[order], J[order], K[order]
    l = np.abs(N).sum(1, keepdims=True); o = N[:, :2] / l; back = N[:, 2] < 0; o[back] = (1 - np.abs(o[back][:, ::-1])) * np.where(o[back] >= 0, 1, -1); zig = lambda a: np.where(a < 0, -2 * a - 1, 2 * a).astype('<u2'); step = lambda a: zig(np.diff(np.rint(a).astype(int), axis=0, prepend=0))
    top = np.maximum.accumulate(np.r_[-1, T.ravel()])[:-1]; near = (top + 1 - T.ravel()).astype('<u2')
    parts = [step(P[:, k] * 8000).tobytes() for k in range(3)] + [step(o[:, k] * 511).tobytes() for k in (0, 1)] + [near.tobytes(), np.rint(A * 255).astype('uint8').tobytes(), np.rint(J * 255).astype('uint8').tobytes(), K.astype('uint8').tobytes()]
    print(len(P), 'points,', len(T), 'triangles'); return struct.pack('<II', len(P), len(T)) + b''.join(parts)


if __name__ == '__main__':
    old = {}
    if OUT.exists():
        d = zlib.decompress(OUT.read_bytes()); a, b = struct.unpack('<II', d[:8]); old = {'shark': d[8:8 + a], 'crocodile': d[8 + a:8 + a + b]}
    for name, make in (('shark', shark), ('crocodile', crocodile)):
        if name in sys.argv or len([a for a in sys.argv[1:] if a[0] != '-']) == 0 or name not in old: print(name); old[name] = pack(*make())
    OUT.write_bytes(zlib.compress(struct.pack('<II', len(old['shark']), len(old['crocodile'])) + old['shark'] + old['crocodile'], 9)); print(OUT.stat().st_size // 1024, 'KB')
