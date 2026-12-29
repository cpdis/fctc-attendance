"""The shoulders of the club's singlet, without baking all the runners again: people.py let the light be shut out by cloth that runners.js then cuts away at the
armhole, which left black hollows in the skin beside the straps. This works the light out once more for the skin round the armholes, with the cloth cut where it is seen
to be cut, and puts it back in its place in data/people.bin. It can be run any number of times.   python3 -I tools/bare.py"""
import json, os, struct, zlib
import numpy as np
FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'people.bin'); TYPES = ['i1', 'u1', '<i2', '<u2']
raw = open(FILE, 'rb').read(); size = struct.unpack('<I', raw[:4])[0]; meta = json.loads(raw[4:4 + size]); body = bytearray(zlib.decompress(raw[4 + size:]))
unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
place, i = {}, 0  # in the file the arrays stand close together
for b in meta['blobs']: place[b[0]] = i; i += b[2] * b[3] * b[4] * np.dtype(TYPES[b[1]]).itemsize
def read(o):  # the same as src/people.js does
    _, t, n, k, c, q, mode = next(b for b in meta['blobs'] if b[0] == o); at = place[o]; T = np.dtype(TYPES[t]); m = n * k * c * T.itemsize
    a = np.frombuffer(bytes(body[at:at + m]), 'u1').reshape(c, T.itemsize, n * k).transpose(0, 2, 1).tobytes(); a = np.frombuffer(a, T).reshape(c, k, n).transpose(2, 1, 0).astype(int)
    if mode == 1: a = np.cumsum(a, 1 if k > 1 else 0)
    if mode == 2:
        f = a.ravel().copy(); new = 0
        for i, back in enumerate(f): f[i] = new - back; new += back == 0
        a = f.reshape(a.shape)
    wrap = {'i1': (128, 256), 'u1': (0, 256), '<i2': (32768, 65536), '<u2': (0, 65536)}[TYPES[t]]; return ((a + wrap[0]) % wrap[1] - wrap[0]).reshape(n, k * c) * q
def write(o, a):
    _, t, n, k, c, q, mode = next(b for b in meta['blobs'] if b[0] == o); at = place[o]; assert k == 1 and q == 1 and mode == 1; T = np.dtype(TYPES[t]); d = np.asarray(a, int).reshape(n, c).copy(); d[1:] -= np.asarray(a, int).reshape(n, c)[:-1]
    b = np.ascontiguousarray(d.astype(T).T).view('u1').reshape(c, n, -1).transpose(0, 2, 1).tobytes(); body[at:at + len(b)] = b
def clear(o, dirs, tri, far=.9):  # which of these looks from one point get away
    a, e1, e2 = tri[:, 0], tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]; h = np.cross(dirs[:, None], e2[None]); det = (h * e1).sum(2); f = 1 / np.where(np.abs(det) < 1e-12, np.inf, det); s = o - a; u = (h * s).sum(2) * f; q = np.cross(s, e1); v = dirs @ q.T * f; t = (e2 * q).sum(1) * f
    return ~((u >= 0) & (v >= 0) & (u + v <= 1) & (t > 1e-6) & (t < far) & (np.abs(det) > 1e-12)).any(1)

who = meta['people']['singlet']; P = read(who['position']) / 1e4; N = unit(read(who['normal'])[:, :3] / 127.); tone = read(who['tone']); look = read(who['open']); I = read(who['indices']).reshape(-1, 3); S = np.abs(np.array(who['joints'][meta['bones'].index('LeftArm')]))
hole = np.hypot(np.clip(S[0] + .055 - np.abs(P[:, 0]), 0, None) / .148, (P[:, 1] - S[1] + .005) / .172); skin = tone[:, 0] == 0; top = tone[:, 0] == 1; CUT = 1.12
seen = I[~(top[I].all(1) & (hole[I] < CUT).any(1))]; head = meta['heads']['beard']; tri = np.concatenate([P[seen], (read(head['position']) / 1e4)[read(head['indices']).reshape(-1, 3)]])
do = np.where(skin & (hole < CUT) & (np.abs(P[:, 1] - S[1]) < .30) & (np.abs(P[:, 0]) > S[0] - .16) & (np.abs(P[:, 0]) < S[0] + .16))[0]; tri = tri[np.linalg.norm(tri.mean(1) - [0, S[1], 0], axis=1) < .75]; print(len(do), 'corners,', len(tri), 'triangles in the way')
k = np.arange(96) + .5; z = 1 - k / 96; ph = np.pi * (1 + 5 ** .5) * k; D = np.stack([np.sqrt(1 - z * z) * np.cos(ph), np.sqrt(1 - z * z) * np.sin(ph), z], 1); was = tone[do, 1].copy()
for i in do:
    n = N[i]; t = unit(np.cross(n, [0, 1, 0] if abs(n[1]) < .9 else [1, 0, 0])); w = D @ np.stack([t, np.cross(n, t), n]); ok = clear(P[i] + n * .002 + n * .014 * np.clip((hole[i] - 1.03) / .08, 0, 1), w, tri); part = ok.mean(); bent = unit(w[ok].sum(0)) if part > .01 else n
    # Cloth lies on it past the curve, so it stays a little darker there, and that is all the shade the strap throws.
    ao = (ok * D[:, 2]).sum() / D[:, 2].sum() * (1 - .30 * np.clip((hole[i] - .97) / .10, 0, 1)); look[i] = np.clip(np.round(np.append(bent, 1 - part) * 127), -127, 127); tone[i, 1] = round(np.clip(ao, 0, 1) * 255)
write(who['tone'], tone); write(who['open'], look); print('how open they are, before', np.percentile(was, [10, 50, 90]), 'and now', np.percentile(tone[do, 1], [10, 50, 90]))
h = json.dumps(meta, separators=(',', ':')).encode(); assert len(h) == size; open(FILE, 'wb').write(raw[:4 + size] + zlib.compress(bytes(body), 9)); print('people.bin', os.path.getsize(FILE) // 1024, 'KB')
