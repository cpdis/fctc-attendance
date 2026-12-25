"""Works out the light inside the warehouse, at the start (before dawn, lamps on) and when the lap comes home (daylight through the door).

    node tools/room.mjs /tmp/room && python3 tools/room.py /tmp/room .

It reads the shapes that tools/room.mjs wrote and follows light round the room until it settles: from the lamps, the open door and the
high windows, and from every wall to every other. It writes
    textures/room-dawn.webp, room-day.webp   the light on every larger flat piece (sRGB-like: squared it is light, times `most`)
    textures/seen-dawn.webp, seen-day.webp   the whole room as seen from one point in the middle, for things that shine
    data/room.bin                            where each piece lies in those pictures, the light on small and round things by corner,
                                             and which way the light mostly comes from all over the room
Needs numpy, scipy, Pillow, embreex and oidn.
"""
import json, os, sys, time, zlib
import numpy as np
from multiprocessing import get_context
from PIL import Image
from scipy import ndimage

SRC, OUT = sys.argv[1], sys.argv[2]
RAYS = int(os.environ.get('RAYS', 96)); ROUNDS = 7; JOBS = 4
info = json.load(open(f'{SRC}/room.json')); KIND = info['kinds']; (SX, SZ, BZ), (D0, D1, HIGH) = info['size'], info['door']
P = np.fromfile(f'{SRC}/p.f32', np.float32).reshape(-1, 3); VN = np.fromfile(f'{SRC}/n.f32', np.float32).reshape(-1, 3); TONE = np.fromfile(f'{SRC}/tone.f32', np.float32).reshape(-1, 3)
K = np.fromfile(f'{SRC}/kind.f32', np.float32).round().astype(int); I = np.fromfile(f'{SRC}/i.u32', np.uint32).reshape(-1, 3).astype(np.int64); F = np.fromfile(f'{SRC}/f.u32', np.uint32).reshape(-1, 2).astype(np.int64)

# ---------------------------------------------------------------- how the light starts out, for both mornings
def outside(d, day):
    """What stands beyond the open door, by direction: the lane, the building opposite with a pink wall beside it, and the sky."""
    el = np.degrees(np.arcsin(np.clip(d[:, 1], -1, 1))); south = d[:, 2] / np.maximum(1e-3, np.hypot(d[:, 0], d[:, 2])); c = np.empty((len(d), 3), np.float32)
    if day: ground, wall, pink, sky, low = [.62, .63, .66], [.86, .82, .78], [.92, .52, .43], [1.05, 1.30, 1.75], [2.7, 2.15, 1.45]
    else: ground, wall, pink, sky, low = [.060, .062, .085], [.075, .075, .10], [.07, .05, .06], [.17, .21, .34], [.34, .24, .22]
    c[:] = sky; open_ = south > .12; t = np.clip((el - 8) / 30, 0, 1)[:, None]; c[:] = np.where(open_[:, None], np.array(low) * (1 - t) + np.array(sky) * t, sky)
    c[~open_ & (el < 42)] = wall; c[open_ & (el < 9)] = pink; c[el < -3] = ground; return c
PANE = {False: [.075, .10, .19], True: [.95, 1.15, 1.45]} # the frosted windows
BULB, WARM = np.array([1, .87, .70]) * 145, np.array([1, .56, .20]) * 30; ASHORE = {False: 1.8, True: 5.2} # the round lamps, the work lamp on the keg shelves, and how much an eye that has got used to the room makes of the light from outside
FILL = {False: [.004, .0036, .0034], True: [.012, .012, .013]}
AIM = np.array([.60, .66, -.45]); AIM = AIM / np.linalg.norm(AIM)
# What share of the light each thing gives back, beside its own colour.
GIVES = {KIND['foil']: .95, KIND['steel']: .72, KIND['corr']: .93, KIND['block']: .93, KIND['glow']: 0, KIND['sky']: 0, KIND['lens']: 0}

def used_to(c, day):
    """An eye that has got used to a room lifts its dark corners, as a phone does with a photograph."""
    l = np.maximum(1e-4, c @ np.array([.2126, .7152, .0722]))[..., None]; return (c * np.where(l < .62, (.62 / l) ** (.42 if day else .16), (.62 / l) ** .30)).astype(np.float32)

# ---------------------------------------------------------------- the places where light is worked out
FINE = {KIND['floor']: .020, KIND['foil']: .055, KIND['corr']: .036, KIND['block']: .036}
def flat_pieces():
    big, small = [], []
    for k, (o, n) in enumerate(F):
        q = P[o:o + n].astype(float); nn = np.cross(q[1] - q[0], q[2] - q[0]); area = sum(np.linalg.norm(np.cross(q[j] - q[0], q[j + 1] - q[0])) / 2 for j in range(1, n - 1)); L = np.linalg.norm(nn)
        (big if area > .035 and K[o] not in (KIND['glow'], KIND['sky'], KIND['lens']) else small).append(k)
    return big, small
def lay_out(big):
    out = []
    for k in big:
        o, n = F[k]; q = P[o:o + n].astype(float); nn = np.cross(q[1] - q[0], q[2] - q[0]); nn /= np.linalg.norm(nn); e = q[1] - q[0]; t = e / np.linalg.norm(e); b = np.cross(nn, t); s, r = (q - q[0]) @ t, (q - q[0]) @ b
        d = FINE.get(K[o], .030); w, h = max(1, round((s.max() - s.min()) / d)), max(1, round((r.max() - r.min()) / d)); out.append(dict(k=k, o=o, n=n, q=q, nn=nn, t=t, b=b, s=(s.min(), s.max()), r=(r.min(), r.max()), poly=np.c_[s, r], w=w, h=h))
    # Shelves of pieces, tallest first. A piece that is taller than wide is laid on its side.
    for a in out: a['turn'] = a['h'] > a['w']; a['W'], a['H'] = ((a['h'], a['w']) if a['turn'] else (a['w'], a['h'])); a['W'] += 2; a['H'] += 2
    side = 1024; order = sorted(range(len(out)), key=lambda i: (-out[i]['H'], -out[i]['W'])); shelves = []; top = 0
    for i in order:
        a = out[i]
        for sh in shelves:
            if sh[2] + a['W'] <= side and a['H'] <= sh[1]: a['x'], a['y'] = sh[2], sh[0]; sh[2] += a['W']; break
        else: a['x'], a['y'] = 0, top; shelves.append([top, a['H'], a['W']]); top += a['H']
    return out, side, (top + 7) // 8 * 8

big, small = flat_pieces(); RECT, AW, AH = lay_out(big)
at_flat, nn_flat, cell_flat, ok_flat, piece = [], [], [], [], []
for m, a in enumerate(RECT):
    i, j = np.meshgrid(np.arange(a['w']), np.arange(a['h'])); i, j = i.ravel(), j.ravel(); s = a['s'][0] + (i + .5) / a['w'] * (a['s'][1] - a['s'][0]); r = a['r'][0] + (j + .5) / a['h'] * (a['r'][1] - a['r'][0])
    inside = np.ones(len(s), bool); poly = a['poly']; c = np.roll(poly, -1, 0) - poly; far = poly[2] - poly[0]; turn = np.sign(c[0, 0] * far[1] - c[0, 1] * far[0])
    for e in range(len(poly)): inside &= (c[e, 0] * (r - poly[e, 1]) - c[e, 1] * (s - poly[e, 0])) * turn >= -1e-6
    if not inside.any(): inside[:] = True
    x, y = (j, i) if a['turn'] else (i, j); at_flat.append(a['q'][0] + s[:, None] * a['t'] + r[:, None] * a['b']); nn_flat.append(np.repeat(a['nn'][None], len(s), 0)); cell_flat.append((a['y'] + 1 + y) * AW + a['x'] + 1 + x); ok_flat.append(inside); piece.append(np.full(len(s), m)); a['first'] = sum(map(len, at_flat[:-1]))
at_flat, nn_flat, cell_flat, ok_flat, piece = map(np.concatenate, (at_flat, nn_flat, cell_flat, ok_flat, piece)); NF = len(at_flat)
# Corners of everything else. A corner of a small flat piece is moved in a little, so that it does not start inside its neighbour.
of = np.full(len(P), -1); lone = np.ones(len(P), bool)
for k in big: o, n = F[k]; lone[o:o + n] = False
at_corner = P.astype(np.float64).copy()
for k in small: o, n = F[k]; at_corner[o:o + n] += (P[o:o + n].mean(0) - P[o:o + n]) * .16
corner = np.nonzero(lone)[0]; NC = len(corner); of[corner] = NF + np.arange(NC)
at, nn = np.concatenate([at_flat, at_corner[corner]]), np.concatenate([nn_flat, VN[corner] / np.maximum(1e-6, np.linalg.norm(VN[corner], axis=1))[:, None]]); NE = len(at)
kind = np.concatenate([K[[a['o'] for a in RECT]][piece], K[corner]]); tone = np.concatenate([TONE[[a['o'] for a in RECT]][piece], TONE[corner]]); gives = tone * np.array([GIVES.get(k, 1.) for k in range(12)])[kind][:, None]
print(f'{len(big)} pieces in {AW} x {AH}, {NF} cells, {NC} corners', flush=True)
# From a triangle to the place that knows its light.
tri_piece = np.full(len(I), -1); piece_of = np.full(len(P), -1)
for m, a in enumerate(RECT): piece_of[a['o']:a['o'] + a['n']] = m
tri_piece = piece_of[I[:, 0]]
A = {k: np.array([a[k] for a in RECT]) for k in ('t', 'b', 'w', 'h', 'first', 's', 'r')}; A['q'] = np.array([a['q'][0] for a in RECT])

# ---------------------------------------------------------------- rays
from embreex import rtcore_scene as rtcs
from embreex.mesh_construction import TriangleMesh
def make(): s = rtcs.EmbreeScene(); TriangleMesh(s, P[I].astype(np.float32)); return s
scene = None
def cast(o, d):
    h = scene.run(o.astype(np.float32), d.astype(np.float32), output=1); return h['primID'].astype(np.int64), h['tfar'], h['u'], h['v']
def blocked(o, d, far): return scene.run(o.astype(np.float32), d.astype(np.float32), dists=far.astype(np.float32), query='OCCLUDED') >= 0
def knows(tri, o, d, t, u, v):
    """The place each hit belongs to, or -1 where the ray left the room."""
    out = np.full(len(tri), -1, np.int64); hit = tri >= 0; m = np.where(hit, tri_piece[tri], -1); f = np.nonzero(m >= 0)[0]
    if len(f):
        k = m[f]; p = o[f] + d[f] * t[f, None] - A['q'][k]; s, r = np.einsum('ij,ij->i', p, A['t'][k]), np.einsum('ij,ij->i', p, A['b'][k]); w, h = A['w'][k], A['h'][k]
        i = np.clip(((s - A['s'][k, 0]) / (A['s'][k, 1] - A['s'][k, 0]) * w).astype(int), 0, w - 1); j = np.clip(((r - A['r'][k, 0]) / (A['r'][k, 1] - A['r'][k, 0]) * h).astype(int), 0, h - 1); out[f] = A['first'][k] + j * w + i
    g = np.nonzero(hit & (m < 0))[0]
    if len(g): w = np.c_[1 - u[g] - v[g], u[g], v[g]]; out[g] = of[I[tri[g], w.argmax(1)]]
    return out
def frame(n): a = np.where(np.abs(n[:, :1]) > .9, [[0., 1, 0]], [[1., 0, 0]]); t = np.cross(n, a); t /= np.linalg.norm(t, axis=1)[:, None]; return t, np.cross(n, t)
def halton(i, b):
    f, r = 1., 0.
    while i: f /= b; r += f * (i % b); i //= b
    return r
H = np.array([[halton(i + 1, 2), halton(i + 1, 3)] for i in range(4096)])
def direct(p, n, rng, both=False, by=None):
    """Light straight from the lamps, the door and the windows, for dawn and day. `both` gives it for points in the air, with the way it comes.
    Places `by` the door get their share of it with the rays of light_job instead: a few spots spread over the whole door are too far apart for them."""
    N = len(p); E = np.zeros((2, N, 3), np.float32); way = np.zeros((2, N, 3), np.float32); lum = np.array([.2126, .7152, .0722])
    def add(day, d, l, c):
        cos = np.ones(N) if both else np.maximum(0, np.einsum('ij,ij->i', n, d)); E[day] += (c * cos[:, None]).astype(np.float32); 
        if both: way[day] += d * (c @ lum)[:, None]
    def see(q, far_ok=None):
        d = q - p; l = np.linalg.norm(d, axis=1); d /= l[:, None]; live = np.ones(N, bool) if both else np.einsum('ij,ij->i', n, d) > 0; vis = np.zeros(N, bool); k = np.nonzero(live)[0]
        if len(k): vis[k] = ~blocked(p[k], d[k], np.maximum(1e-3, l[k] - .012))
        return d, l, vis
    def spread(m, k): u = (H[k] + rng) % 1; return u
    for x, y, z in info['lamps']:
        for k in range(4):
            u = spread(4, k * 7 + 3); r, a = .14 * np.sqrt(u[:, 0]), u[:, 1] * 6.2832; q = np.c_[x + r * np.cos(a), np.full(N, y - .02), z + r * np.sin(a)]; d, l, vis = see(q); down = np.maximum(0, d[:, 1]) ** .8; add(0, d, l, BULB[None] * (.0616 / 3.1416 / 4 * down * vis / np.maximum(l * l, .02))[:, None])
    f = np.array(info['flood']) + [.075, -.16, 0]
    for k in range(6):
        u = spread(6, k * 5 + 11); q = f + np.c_[np.zeros(N), (u[:, 1] - .5) * .22, (u[:, 0] - .5) * .16]; d, l, vis = see(q); c = np.maximum(0, -(d @ AIM)); lobe = c ** 2 * 1.0 + .10 * np.maximum(0, -d[:, 0]) + .012; e = (lobe * vis / 6 / 3.1416 / np.maximum(l * l, .05))[:, None] * WARM; add(0, d, l, e); add(1, d, l, e * .8)
    door = (D1 - D0) * (HIGH - .02); inside = p[:, 0] < SX - .001; far = inside if by is None else inside & ~by
    for k in range(32):
        u = spread(32, k * 3 + 1); q = np.c_[np.full(N, SX + .06), .02 + u[:, 1] * (HIGH - .02), D0 + u[:, 0] * (D1 - D0)]; d, l, vis = see(q); g = (door / 32 / 3.1416 * np.maximum(0, d[:, 0]) * (vis & far) / np.maximum(l * l, .12))[:, None]
        for day in (0, 1): add(day, d, l, outside(d, bool(day)) * g * ASHORE[bool(day)])
    for k in range(8):
        u = spread(8, k * 9 + 5); q = np.c_[np.full(N, -.03), 3.04 + u[:, 1] * .60, 3.63 + u[:, 0] * 2.64]; d, l, vis = see(q); g = (2.64 * .60 / 8 / 3.1416 * np.maximum(0, -d[:, 0]) * vis / np.maximum(l * l, .08))[:, None]
        for day in (0, 1): add(day, d, l, np.array(PANE[bool(day)]) * g * ASHORE[bool(day)])
    for day in (0, 1): E[day] += np.array(FILL[bool(day)], np.float32); E[day][~inside] += np.array([.10, .10, .13] if not day else [.55, .56, .62], np.float32)
    return E, way
def start(): global scene; scene = make()
def side_job(a):
    """Which side of each piece faces the room: the one with more air in front of it."""
    p, n = side_at[a[0]:a[1]], side_nn[a[0]:a[1]]; t, b = frame(n); far = np.zeros((2, len(p))); out = far.copy()
    for k in range(20):
        r, w = np.sqrt(H[k, 0]), H[k, 1] * 6.2832; v = t * (r * np.cos(w)) + b * (r * np.sin(w)); up = n * np.sqrt(1 - r * r)
        for s, g in ((0, 1.), (1, -1.)): tri, dist, _, _ = cast(p + n * g * .004, v + up * g); far[s] += np.where(tri < 0, .9, np.minimum(dist, 1.8)); out[s] += tri < 0
    return np.where(out > 18.5, np.where(side_flat[a[0]:a[1]], .12, .35) * 20, far) # nothing at all in front of it: a wall's outside, or something round by the open door
def scatter(q):
    """Two numbers that look like chance but are the same for the same place, so that corners that meet get the same light."""
    k = np.round(q * 500).astype(np.int64); h = (k * np.array([73856093, 19349663, 83492791, 27644437, 67867967, 32452843])).sum(1); return np.c_[np.modf(np.abs(np.sin(h % 1000003 * 12.9898) * 43758.5453))[0], np.modf(np.abs(np.sin(h % 999983 * 78.233) * 24634.6345))[0]]
def beside(p): return (p[:, 0] < SX - .001) & (p[:, 0] > SX - 1.7) & (p[:, 2] > D0 - 1.2) & (p[:, 2] < D1 + 1.)
def light_job(a):
    lo, hi = a; rng = np.random.default_rng(lo); p, n = at[lo:hi], nn[lo:hi]; o = p + n * .004; N = len(p); shift = rng.random((N, 2)); c = np.arange(lo, hi) >= NF; shift[c] = scatter(np.c_[p, n][c]); by = beside(p); E, _ = direct(o, n, shift, by=by); t, b = frame(n)
    hits = np.memmap('/dev/shm/room-hits', np.int32, 'r+', shape=(NE, RAYS))
    for k in range(RAYS):
        u = (H[k] + shift) % 1; r, w = np.sqrt(u[:, 0]), u[:, 1] * 6.2832; d = t * (r * np.cos(w))[:, None] + b * (r * np.sin(w))[:, None] + n * np.sqrt(1 - u[:, 0])[:, None]; tri, dist, x, y = cast(o, d); hits[lo:hi, k] = knows(tri, o, d, dist, x, y)
        out = np.nonzero(by & (tri < 0) & (d[:, 0] > 0))[0]; q = o[out] + d[out] * ((SX - o[out, 0]) / d[out, 0])[:, None]; out = out[(q[:, 1] < HIGH) & (q[:, 2] > D0) & (q[:, 2] < D1)]
        for day in (0, 1): E[day][out] += outside(d[out], bool(day)) * ASHORE[bool(day)] / RAYS
    return E
def gather_job(a): # one more round: what each place gets from all the places it sees
    lo, hi, day = a; hits = np.memmap('/dev/shm/room-hits', np.int32, 'r', shape=(NE, RAYS)); glow = np.memmap('/dev/shm/room-glow', np.float32, 'r', shape=(2, NE + 1, 3)); s = np.zeros((hi - lo, 3), np.float32)
    for k in range(RAYS): s += glow[day][hits[lo:hi, k]]
    return s / RAYS
def air_job(a):
    p = air[a[0]:a[1]]; rng = np.random.default_rng(a[0] + 5); N = len(p); E, way = direct(p, None, rng.random((N, 2)), both=True); glow = np.memmap('/dev/shm/room-glow', np.float32, 'r', shape=(2, NE + 1, 3)); lum = np.array([.2126, .7152, .0722]); sum_ = np.array([[c @ lum for c in e] for e in E]); M = 256
    for k in range(M):
        z = 1 - 2 * H[k, 0]; w = H[k, 1] * 6.2832; d = np.array([np.sqrt(1 - z * z) * np.cos(w), z, np.sqrt(1 - z * z) * np.sin(w)]); D = np.repeat(d[None], N, 0); tri, dist, x, y = cast(p, D); h = knows(tri, p, D, dist, x, y)
        for day in (0, 1): l = glow[day][h] @ lum * 4 / M; sum_[day] += l; way[day] += d * l[:, None]
    return sum_, way
LENS = np.array([5.5, 4.4, 3.1])
def seen_job(a): # the room from one point, for polished things: dawn and day
    lo, hi = a; day_glow = np.memmap('/dev/shm/room-glow', np.float32, 'r', shape=(2, NE + 1, 3)); W_, H_ = 512, 256; rows = np.arange(lo, hi); S = 24; out = np.zeros((2, hi - lo, W_, 3), np.float32)
    for k in range(S):
        u, v = (np.arange(W_) + H[k, 0]) / W_, (rows + H[k, 1]) / H_; az, el = np.meshgrid(u * 2 * np.pi, (.5 - v) * np.pi); d = np.stack([np.cos(el) * np.cos(az), np.sin(el), np.cos(el) * np.sin(az)], -1).reshape(-1, 3); o = np.repeat(np.array(EYE)[None], len(d), 0); tri, dist, x, y = cast(o, d); h = knows(tri, o, d, dist, x, y); q = o + d * dist[:, None]
        door = (tri < 0) | (q[:, 0] > SX + .02); kk = np.where(tri >= 0, K[I[tri, 0]], -1)
        for day in (0, 1):
            c = day_glow[day][h].copy(); c[door] = outside(d[door], bool(day)); c[kk == KIND['sky']] = PANE[bool(day)]; c[kk == KIND['lens']] = LENS if not day else [.25, .25, .25]; g = kk == KIND['glow']; c[g] = np.minimum(TONE[I[tri[g], 0]], 6); out[day] += c.reshape(hi - lo, W_, 3) / S
    return out
EYE = [5.3, 1.45, 3.75]
cuts = lambda n, m: [(int(a), int(b)) for a, b in zip(np.linspace(0, n, m + 1)[:-1], np.linspace(0, n, m + 1)[1:])]
if __name__ == '__main__':
    T = time.time(); say = lambda *a: print(f'{time.time() - T:5.0f} s', *a, flush=True); ctx = get_context('fork')
    # Sides first: a piece by five places on it, a corner by itself.
    side_at = np.concatenate([np.concatenate([a['q'][0] + a['t'] * ((a['s'][0] * (1 - x) + a['s'][1] * x)) + a['b'] * ((a['r'][0] * (1 - y) + a['r'][1] * y)) for a in RECT]).reshape(-1, 3) for x, y in ((.5, .4), (.2, .3), (.8, .3), (.3, .7), (.7, .7))] + [at[NF:]]); side_nn = np.concatenate([np.array([a['nn'] for a in RECT])] * 5 + [nn[NF:]]); side_flat = np.arange(len(side_at)) < len(RECT) * 5
    with ctx.Pool(JOBS, start) as pool: far = np.concatenate(pool.map(side_job, cuts(len(side_at), 16)), 1)
    M = len(RECT); flip = far[0, :M * 5].reshape(5, M).sum(0) < far[1, :M * 5].reshape(5, M).sum(0); nn[:NF][flip[piece]] *= -1; nn[NF:][far[0, M * 5:] < far[1, M * 5:]] *= -1; say('sides', int(flip.sum()), 'turned')
    np.memmap('/dev/shm/room-hits', np.int32, 'w+', shape=(NE, RAYS)).flush(); glow = np.memmap('/dev/shm/room-glow', np.float32, 'w+', shape=(2, NE + 1, 3))
    with ctx.Pool(JOBS, start) as pool: first = np.concatenate(pool.map(light_job, cuts(NE, 48), 1), 1)
    # A place that something is pressed against is never seen. Its edges take their light from beside it.
    scene = make(); lid, dist, _, _ = cast(at[:NF] + nn[:NF] * .002, nn[:NF]); ok_flat &= ~((lid >= 0) & (dist < .034)); scene = None
    say('rays'); E = first.copy()
    with ctx.Pool(JOBS) as pool:
        for r in range(ROUNDS):
            for day in (0, 1): glow[day, :NE] = np.minimum(E[day], 60) * gives
            glow.flush(); got = pool.map(gather_job, [(a, b, day) for day in (0, 1) for a, b in cuts(NE, 8)]); E = first + np.stack([np.concatenate(got[:8]), np.concatenate(got[8:])])
    for day in (0, 1): glow[day, :NE] = np.minimum(E[day], 60) * gives
    glow.flush(); say('settled; mean light', E[0, :NF].mean(0).round(3), E[1, :NF].mean(0).round(3))
    nx, ny, nz = 24, 10, 26; gx, gy, gz = np.meshgrid((np.arange(nx) + .5) / nx * SX, (np.arange(ny) + .5) / ny * 5.4, (np.arange(nz) + .5) / nz * BZ, indexing='ij'); air = np.stack([gx, gy, gz], -1).reshape(-1, 3)
    with ctx.Pool(JOBS, start) as pool: got = pool.map(air_job, cuts(len(air), 8)); seen = np.concatenate(pool.map(seen_job, cuts(256, 16)), 1)
    total, way = np.concatenate([g[0] for g in got], 1), np.concatenate([g[1] for g in got], 1); say('air and mirror')
    for f in ('hits', 'glow'): os.remove(f'/dev/shm/room-{f}')
    # Corners that meet share their light, and pass a little of it along to the next ones on the same bend.
    from scipy.sparse import coo_matrix
    key = np.unique(np.c_[np.round(at[NF:] * 500), np.round(nn[NF:] * 6)].astype(np.int64), axis=0, return_inverse=True)[1].ravel(); G = key.max() + 1; one = coo_matrix((np.ones(NC), (key, np.arange(NC))), (G, NC)).tocsr(); many = np.asarray(one.sum(1)); tri = of[I]; tri = tri[(tri >= NF).all(1)] - NF
    i, j = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]).T; bend = (nn[NF:][i] * nn[NF:][j]).sum(1) > .75; i, j = key[i[bend]], key[j[bend]]; link = coo_matrix((np.ones(len(i) * 2), (np.r_[i, j], np.r_[j, i])), (G, G)).tocsr(); link.data[:] = 1; near_ = np.asarray(link.sum(1))
    for d in (0, 1):
        g = one @ E[d, NF:] / many
        for _ in range(3): g = np.where(near_ > 0, g * .5 + .5 * (link @ g) / np.maximum(near_, 1), g)
        E[d, NF:] = g[key]
    E = np.stack([used_to(E[d], d) for d in (0, 1)]); seen = np.stack([used_to(seen[d], d) for d in (0, 1)])
    # Pictures of the light, with the grain taken out, and each piece's edge carried on past it so that nothing leaks in.
    import oidn
    def quiet(img, name='RTLightmap'):
        out = np.zeros_like(img); dev = oidn.NewDevice(); oidn.CommitDevice(dev); f = oidn.NewFilter(dev, name); img = np.ascontiguousarray(img); oidn.SetSharedFilterImage(f, 'color', img, oidn.FORMAT_FLOAT3, img.shape[1], img.shape[0]); oidn.SetSharedFilterImage(f, 'output', out, oidn.FORMAT_FLOAT3, img.shape[1], img.shape[0]); oidn.CommitFilter(f); oidn.ExecuteFilter(f); assert not oidn.GetDeviceError(dev); return np.maximum(out, 0)
    good = np.zeros(AW * AH, bool); good[cell_flat[ok_flat]] = True; most = []
    def carry(img): # fill what is not a real place from the nearest one of the same piece
        out = img.reshape(AH, AW, 3).copy()
        for a in RECT:
            y, x = slice(a['y'], a['y'] + a['H']), slice(a['x'], a['x'] + a['W']); g = good.reshape(AH, AW)[y, x]
            if g.any() and not g.all(): j = ndimage.distance_transform_edt(~g, return_distances=False, return_indices=True); out[y, x] = out[y, x][j[0], j[1]]
        return out
    grid = np.zeros((2, NC, 3), np.uint8)
    for day, name in ((0, 'dawn'), (1, 'day')):
        img = np.zeros((AW * AH, 3), np.float32); img[cell_flat] = E[day, :NF]; img = quiet(carry(img).astype(np.float32)); img = carry(img.reshape(-1, 3)); top = float(np.percentile(np.concatenate([E[day, :NF][ok_flat], E[day, NF:]]).max(1), 99.7)); top = min(8, max(1, top)); most.append(round(top, 3))
        Image.fromarray((np.sqrt(np.clip(img / top, 0, 1)) * 255 + .5).astype(np.uint8)).save(f'{OUT}/textures/room-{name}.webp', quality=88, method=6); grid[day] = np.sqrt(np.clip(E[day, NF:] / top, 0, 1)) * 255 + .5
        Image.fromarray((np.sqrt(np.clip(quiet(np.ascontiguousarray(seen[day]), 'RT') / 6, 0, 1)) * 255 + .5).astype(np.uint8)).save(f'{OUT}/textures/seen-{name}.webp', quality=86, method=6)
    way = np.concatenate([way / np.maximum(total, 1e-6)[..., None], total[..., None] * 0], 2); way = way.reshape(2, nx, ny, nz, 4).transpose(0, 3, 2, 1, 4) # x runs fastest
    head = json.dumps(dict(size=[AW, AH], most=most, corners=NC, pieces=len(RECT), grid=[nx, ny, nz], tall=5.4)).encode(); head += b' ' * (-(len(head) + 2) % 4)
    def planes(a): # each channel by itself, as steps from one corner to the next: it packs to half
        a = a.reshape(-1, a.shape[-1]).T.astype(np.int16); return np.diff(a, prepend=0, axis=1).astype(np.uint8).tobytes()
    body = np.array([[a['k'], a['x'], a['y'], a['w'], a['h'], a['turn']] for a in RECT], np.uint16).tobytes() + planes(grid[0]) + planes(grid[1]) + planes((way[..., :3] * 127 + 127.5).clip(0, 255).astype(np.uint8)[0].reshape(-1, 3)) + planes((way[..., :3] * 127 + 127.5).clip(0, 255).astype(np.uint8)[1].reshape(-1, 3))
    packed = zlib.compress(len(head).to_bytes(2, 'little') + head + body, 9); open(f'{OUT}/data/room.bin', 'wb').write(packed); say('saved', most, len(packed), 'bytes', [os.path.getsize(f'{OUT}/textures/{f}.webp') for f in ('room-dawn', 'room-day', 'seen-dawn', 'seen-day')])
