"""Builds the runners from MakeHuman's CC0 body, clothes and hair.

  python3 -I tools/people.py <ara3d-data>/assets <ara3d>/dist/index.js data/

Bodies are shaped, dressed in a tee and shorts, given a relaxed fist, thinned out and packed with
skin weights for 22 bones. The stride is one motion-captured cycle (CMU, subject to its credit line).
"""
import base64, gzip, json, os, re, struct, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter

SRC, LIB, OUT = sys.argv[1:4]
HERE = os.path.dirname(os.path.abspath(__file__)); DATA = os.path.join(HERE, '..', 'data')
TYPES = {'Uint32Array': '<u4', 'Float32Array': '<f4', 'Uint8Array': 'u1', 'Uint16Array': '<u2'}
def pack(name):
    b = gzip.open(os.path.join(SRC, name)).read(); n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n]); o = 8 + n
    return h['meta'], {a['name']: np.frombuffer(b, TYPES[a['type']], a['length'], o + a['offset']) for a in h['arrays']}
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def about(axis, a):
    x, y, z = unit(np.asarray(axis, float)); c, s = np.cos(a), np.sin(a); t = 1 - c
    return np.array([[t*x*x+c, t*x*y-s*z, t*x*z+s*y], [t*x*y+s*z, t*y*y+c, t*y*z-s*x], [t*x*z-s*y, t*y*z+s*x, t*z*z+c]])

base, B = pack('base.pack'); tmeta, T = pack('targets.pack')
BONES = ['Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftToe', 'RightToe']
def mapped(n):
    s = 'Left' if n.endswith('.L') else 'Right'
    for k, v in (('upperleg', 'UpLeg'), ('lowerleg', 'Leg'), ('foot', 'Foot'), ('toe', 'Toe'), ('clavicle', 'Shoulder'), ('shoulder', 'Shoulder'), ('upperarm', 'Arm'), ('lowerarm', 'ForeArm'), ('wrist', 'Hand'), ('finger', 'Hand'), ('metacarpal', 'Hand')):
        if n.startswith(k): return s + v
    for k, v in (('root', 'Hips'), ('pelvis', 'Hips'), ('spine05', 'Hips'), ('spine04', 'Spine'), ('spine03', 'Spine1'), ('spine0', 'Spine2'), ('breast', 'Spine2'), ('neck', 'Neck')):
        if n.startswith(k): return v
    return 'Head'
names = [b['name'] for b in base['bones']]; TO = np.array([BONES.index(mapped(n)) for n in names])
faces = B['faceVerts'].reshape(-1, 4); fuv = B['faceUVs'].reshape(-1, 4); uvs = B['uvs'].reshape(-1, 2); N = base['vertexCount']
owner = np.repeat(np.arange(N), np.diff(B['wOff']).astype(int))
W = np.zeros((N, len(BONES)), np.float32); np.add.at(W, (owner, TO[B['wBone']]), B['wVal']); W /= np.maximum(W.sum(1, keepdims=True), 1e-6)
F = {n: np.bincount(owner[B['wBone'] == i], B['wVal'][B['wBone'] == i], N) for i, n in enumerate(names) if n.startswith('finger')}

def morph(mix):
    P = B['positions'].reshape(-1, 3).astype(np.float64).copy()
    for n, w in mix.items():
        s, c, k = tmeta['targets'][n]; s = slice(s, s + c); i = np.cumsum(T['idx'][s].astype(np.int64))
        d = np.stack([(T[a + 'lo'][s].astype(np.uint16) | (T[a + 'hi'][s].astype(np.uint16) << 8)).cumsum(dtype=np.uint16).astype(np.int16) * k for a in 'xyz'], 1); np.add.at(P, i, d * w)
    return P
def joint(P, n, end='head'): return P[base['joints'][f'{n}____{end}']].mean(0)
def macro(sex, old, muscle, weight, tall=0):
    m = {}
    for age, a in (('young', 1 - old), ('old', old)):
        if a <= 0: continue
        m[f'macrodetails/caucasian-{sex}-{age}'] = a
        for mu, b in (('averagemuscle', 1 - abs(muscle)), ('maxmuscle' if muscle > 0 else 'minmuscle', abs(muscle))):
            for we, c in (('averageweight', 1 - abs(weight)), ('maxweight' if weight > 0 else 'minweight', abs(weight))):
                if b * c <= 0: continue
                m[f'macrodetails/universal-{sex}-{age}-{mu}-{we}'] = a * b * c
                if tall: m[f"macrodetails/height/{sex}-{age}-{mu}-{we}-{'max' if tall > 0 else 'min'}height"] = a * b * c * abs(tall)
                m[f'macrodetails/proportions/{sex}-{age}-{mu}-{we}-idealproportions'] = a * b * c * .5
    return m
def fist(P):  # fingers curl, as they do on a relaxed run
    for side in 'LR':
        across = joint(P, f'finger5-1.{side}') - joint(P, f'finger2-1.{side}'); along = joint(P, f'finger3-1.{side}') - joint(P, f'wrist.{side}')
        palm = unit(np.cross(across, along)) * (1 if side == 'L' else -1)
        for f in range(1, 6):
            M = np.eye(4); bones = [f'finger{f}-{k}.{side}' for k in (1, 2, 3)]; heads = [joint(P, b) for b in bones]; tips = [joint(P, b, 'tail') for b in bones]; D = np.zeros_like(P); S = np.zeros(N)
            for b, h, t, a in zip(bones, heads, tips, (.25, .3, .3) if f == 1 else (.75, 1.0, .6)):
                axis = np.cross(t - h, palm); R = np.eye(4); R[:3, :3] = about(axis, a); R[:3, 3] = h - R[:3, :3] @ h; M = M @ R
                D += F[b][:, None] * (P @ M[:3, :3].T + M[:3, 3]); S += F[b]
            P = P * (1 - S)[:, None] + D
    return P

class Part:
    def __init__(s, p, w, uv, tri, mat): s.p, s.w, s.uv, s.tri, s.mat = p, w, uv, tri, mat
def corners(verts, polys, puv, P, WW, UV, mat):  # one vertex for each pair of point and texture position
    key, inv = np.unique(np.stack([polys.ravel(), puv.ravel()], 1), axis=0, return_inverse=True); q = inv.reshape(polys.shape)
    return Part(P[key[:, 0]], WW[key[:, 0]], UV[key[:, 1]].copy(), np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]), mat)
def fit(name, P):
    m, a = pack('proxies/' + name + '.pack'); r = a['refs'].reshape(-1, 3); w = a['weights'].reshape(-1, 3); s = np.array([abs(P[u, i] - P[v, i]) / d for i, (u, v, d) in enumerate(m['scale'])])
    p = (P[r] * w[..., None]).sum(1) + a['offsets'].reshape(-1, 3) * s; ww = (W[r] * w[..., None]).sum(1); ww = np.clip(ww, 0, None); ww /= np.maximum(ww.sum(1, keepdims=True), 1e-6)
    keep = a['faceSizes'] == 4; q = a['faceVerts'].reshape(-1, 4) if len(a['faceVerts']) == 4 * len(a['faceSizes']) else None
    if q is None:
        o = np.concatenate([[0], np.cumsum(a['faceSizes'])[:-1]]).astype(int); pick = np.stack([o + np.minimum(k, a['faceSizes'] - 1) for k in range(4)], 1); q, u = a['faceVerts'][pick], a['faceUVs'][pick]
    else: u = a['faceUVs'].reshape(-1, 4)
    return p, ww, q, u, a['uvs'].reshape(-1, 2), a['deleteVerts']
def thigh(P, X):  # how far down the thigh, 0 at the hip and 1 at the knee
    out = np.full(len(X), -1.); side = np.where(X[:, 0] > 0, 0, 1); O = np.zeros_like(X)
    for i, s in enumerate('LR'):
        a, b = joint(P, f'upperleg01.{s}'), joint(P, f'lowerleg01.{s}'); d = b - a; t = (X - a) @ d / (d @ d); k = side == i; out[k] = t[k]; O[k] = (a + t[:, None] * d)[k]
    return out, O
def cut(part, t, at):  # trousers become shorts
    keep, extra = [], []; P, WW, UV = [part.p], [part.w], [part.uv]; n = len(part.p)
    for f in part.tri:
        inside = t[f] <= at
        if inside.all(): keep.append(f); continue
        if not inside.any(): continue
        poly = []
        for i in range(3):
            a, b = f[i], f[(i + 1) % 3]
            if inside[i]: poly.append(a)
            if inside[i] != inside[(i + 1) % 3]:
                k = (at - t[a]) / (t[b] - t[a]); P.append((part.p[a] + (part.p[b] - part.p[a]) * k)[None]); WW.append((part.w[a] + (part.w[b] - part.w[a]) * k)[None]); UV.append((part.uv[a] + (part.uv[b] - part.uv[a]) * k)[None]); poly.append(n); n += 1
        for i in range(1, len(poly) - 1): extra.append([poly[0], poly[i], poly[i + 1]])
    return Part(np.concatenate(P), np.concatenate(WW), np.concatenate(UV), np.array(keep + extra), part.mat)

# Where each picture sits in the shared sheet: x, y, width, height.
SHEET = (1024, 1280)
RECT = {'him': (0, 0, 512, 512), 'her': (512, 0, 512, 512), 'kit': (0, 512, 512, 512), 'shoes': (512, 512, 256, 256), 'crop': (768, 512, 256, 256), 'tail': (512, 768, 256, 256), 'mop': (768, 768, 256, 256), 'eyes': (8, 952, 64, 64), 'brow': (80, 888, 128, 128), 'browf': (216, 888, 128, 128), 'bob': (768, 1024, 256, 256), 'mark': (0, 1024, 512, 256)}
def place(uv, k):
    x, y, w, h = RECT[k]; e = 1.5; u = np.clip(uv, 0, 1); return np.stack([(x + e + u[:, 0] * (w - 2 * e)) / SHEET[0], (y + e + (1 - u[:, 1]) * (h - 2 * e)) / SHEET[1]], 1)

MAT = {'skin': 0, 'top': 1, 'trim': 2, 'shorts': 3, 'shoes': 4, 'hair': 5, 'socks': 6}
def armhole(p, S):  # a singlet stops at a curve round the shoulder: 0 out along the arm, 1 on the curve, more towards the neck
    x = np.abs(p[:, 0]); u = np.clip(S[0] + .55 - x, 0, None) / 1.48; return np.hypot(u, (p[:, 1] - S[1] + .05) / 1.72)
def cap(P, hidden):  # a running cap, shaped to the head that wears it. The band sits level with the top of the forehead and dips at the back.
    h = joint(P, 'head'); q = P[~hidden & (P[:, 1] > h[1] + .35)]; top = q[:, 1].max(); q = q[q[:, 1] > top - 1.15]; c = np.array([0, top - .95, (q[:, 2].min() + q[:, 2].max()) / 2]); R = np.array([np.abs(q[:, 0]).max(), .95, np.ptp(q[:, 2]) / 2]) + [.10, .13, .10]
    n, m = 40, 9; a = np.linspace(0, 2 * np.pi, n + 1); band = lambda a: -.16 + .20 * np.cos(a)  # the angle 0 faces forward
    rows = []
    for j in range(m + 1): e = band(a) + (np.pi / 2 - band(a)) * j / m; rows.append(np.stack([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)], 1) * R + c)
    p = np.concatenate(rows); k = n + 1; quad = [[j * k + i, j * k + i + 1, (j + 1) * k + i + 1, (j + 1) * k + i] for j in range(m) for i in range(n)]
    # The peak runs forward from the band, bends down at the sides and is as thick as card.
    b = np.linspace(-1.02, 1.02, 17); root = np.stack([np.sin(b) * np.cos(band(b)), np.sin(band(b)), np.cos(b) * np.cos(band(b))], 1) * R * [1, 1, 1] + c; out = root + np.stack([np.sin(b) * .10, -.17 - .16 * np.abs(b / 1.02) ** 2.2, .74 * np.cos(b * 1.28) ** .8 + .02], 1)
    for lift in (.012, -.022):
        o = len(p); p = np.concatenate([p] + [root + (out - root) * t + [0, lift + .05 * t * (1 - t) * 4 * .5, 0] for t in (0, .5, 1)]); quad += [[o + j * 17 + i, o + (j + 1) * 17 + i, o + (j + 1) * 17 + i + 1, o + j * 17 + i + 1][:: 1 if lift > 0 else -1] for j in (0, 1) for i in range(16)]
    f = np.array(quad); w = np.zeros((len(p), len(BONES))); w[:, BONES.index('Head')] = 1
    inside = lambda x: (((x - c) / (R + .02)) ** 2).sum(1) < 1.6
    return Part(p, w, np.tile(place(np.array([[.5, .5]]), 'kit'), (len(p), 1)), np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]), 'trim'), lambda x: x[:, 1] > c[1] + R[1] * np.sin(band(np.arctan2(x[:, 0], x[:, 2] - c[2]))) - .02
def dress(tall, mix, skin, hair, hairpic, outfit, target, wears=''):
    P = morph(mix); b = B['regions'] != 255; P = P * tall * 10 / np.ptp(P[b, 1]); P = fist(P); p, w, q, u, uv, gone = fit(outfit, P); parts = []
    # The outfit is a tee and long trousers, on separate patches of its picture.
    kit = corners(None, q, u, p, w, uv, 'top'); t, O = thigh(P, kit.p); legs = kit.uv[kit.tri][:, :, 1].mean(1) < .57
    top = Part(kit.p, kit.w, kit.uv, kit.tri[~legs], 'top'); low = cut(Part(kit.p, kit.w, kit.uv, kit.tri[legs], 'shorts'), t, .50); t2, O2 = thigh(P, low.p); r = low.p - O2; flare = np.clip((t2 - .02) / .48, 0, 1) ** 1.2
    low.p = low.p + unit(r) * (flare * .20)[:, None]  # hem stands clear of the leg
    y = top.p[:, 1]; lift = np.clip((y - y.min()) / (np.ptp(y) + 1e-9), 0, 1); c = np.array([0, 0, top.p[:, 2].mean()]); d = (top.p - c) * [1, 0, 1]; body = np.abs(top.p[:, 0]) < np.abs(joint(P, 'upperarm01.L')[0]); top.p = top.p + unit(d) * ((.13 * (1 - lift) ** 1.5) * body)[:, None]
    S = np.abs(joint(P, 'upperarm01.L')); bare = np.zeros(N, bool)
    if wears == 'singlet':  # cut away at the shoulder with a little to spare, since runners.js trims it to the curve, and lying close to the skin along the edge
        top = cut(top, -armhole(top.p, S), -.86); q = armhole(top.p, S); near = np.where(q < 1.4)[0]; own = np.where(B['regions'] != 255)[0]; own = own[np.abs(P[own, 1] - S[1]) < 3]
        for i in near: d = P[own] - top.p[i]; j = (d ** 2).sum(1).argmin(); top.p[i] += d[j] * .72 * np.clip((1.4 - q[i]) / .3, 0, 1)
        bare = (armhole(P, S) < 1.25) & (P[:, 1] > S[1] - 2.4) & (np.abs(P[:, 0]) > S[0] - 1.35)
    sp, sw, sq, su, suv, sgone = fit('shoes_shoes05', P); shoes = corners(None, sq, su, sp, sw, suv, 'shoes')
    tb, _ = thigh(P, P); hidden = np.zeros(N, bool); hidden[gone] = True; leg = (W[:, [1, 2, 4, 5, 3, 6, 20, 21]].sum(1) > .5) & (tb > .36); hidden[leg | bare] = False; hidden[sgone] = True; hidden[B['regions'] == 255] = True
    f = ~hidden[faces].any(1); f &= ~np.isin(faces, np.where(B['regions'] == 255)[0]).any(1)
    # Skip the inside of the mouth and the backs of the eyes.
    inner = (uvs[fuv][:, :, 0].mean(1) > .25) & (uvs[fuv][:, :, 0].mean(1) < .45) & (uvs[fuv][:, :, 1].mean(1) > .18) & (uvs[fuv][:, :, 1].mean(1) < .37) & (P[faces][:, :, 1].min(1) > joint(P, 'neck01')[1]); f &= ~inner
    body = corners(None, faces[f], fuv[f], P, W, uvs, 'skin')
    if wears == 'singlet': normals(body); body.p = body.p - body.n * (.14 * np.clip((armhole(body.p, S) - 1.03) / .08, 0, 1) * (np.abs(body.p[:, 0]) < S[0] + .6) * (np.abs(body.p[:, 1] - S[1]) < 2.6) * (body.p[:, 1] < joint(P, 'neck01')[1] + .1))[:, None]  # tucked in under the cloth
    hp, hw, hq, hu, huv, _ = fit(hair, P); hw[:] = 0; ear = joint(P, 'head')[1] + .75; hp[:, 1] = np.where((hp[:, 1] < ear) & (hairpic == 'bob'), ear + (hp[:, 1] - ear) * .62, hp[:, 1])  # cut to the jaw
    hw[:, BONES.index('Head')] = 1; mane = corners(None, hq, hu, hp, hw, huv, 'hair'); hats = []
    if wears == 'cap': hat, over = cap(P, hidden); hats = [(hat, np.full(len(hat.p), MAT['trim']), None)]; mane.tri = mane.tri[~over(mane.p)[mane.tri].any(1)]
    ep, ew, eq, eu, euv, _ = fit('eyes_low-poly', P); eyes = corners(None, eq, eu, ep, ew, euv, 'skin'); 
    heads = {'Hips': 'root', 'Spine': 'spine04', 'Spine1': 'spine03', 'Spine2': 'spine02', 'Neck': 'neck01', 'Head': 'head'}
    for s, k in (('Left', 'L'), ('Right', 'R')): heads |= {s + 'UpLeg': f'upperleg01.{k}', s + 'Leg': f'lowerleg01.{k}', s + 'Foot': f'foot.{k}', s + 'Shoulder': f'clavicle.{k}', s + 'Arm': f'upperarm01.{k}', s + 'ForeArm': f'lowerarm01.{k}', s + 'Hand': f'wrist.{k}', s + 'Toe': f'toe2-1.{k}'}
    J = np.array([joint(P, heads[b]) for b in BONES]); tip = {b: joint(P, n, 'tail') for b, n in (('LeftHand', 'finger3-1.L'), ('RightHand', 'finger3-1.R'), ('LeftToe', 'toe2-3.L'), ('RightToe', 'toe2-3.R'))}
    ankle = J[BONES.index('LeftFoot')][1]; sock = np.abs(body.p[:, 1] - ankle) < 1.05
    body.uv = place(body.uv, skin); top.uv = place(top.uv, 'kit'); low.uv = place(low.uv, 'kit'); shoes.uv = place(shoes.uv, 'shoes'); mane.uv = place(mane.uv, hairpic)
    eyes.uv = place(eyes.uv, 'eyes'); bp, bw, bq, bu, buv, _ = fit('eyebrows_eyebrow006' if skin == 'her' else 'eyebrows_eyebrow001', P); brow = corners(None, bq, bu, bp + [0, 0, .025], bw, place(buv, 'browf' if skin == 'her' else 'brow'), 'hair')
    low_y = min(shoes.p[:, 1].min(), body.p[:, 1].min())
    out = []
    for q_, k in ((body, target[0]), (top, target[1]), (low, target[2]), (shoes, target[3]), (mane, target[4]), (eyes, None), (brow, None)):
        m = np.full(len(q_.p), MAT[q_.mat]);
        if q_ is body: m[sock & (W is not None)] = MAT['socks']
        out.append((q_, m, k))
    return out + hats, J, tip, low_y

def simplify(parts):  # thinned by meshoptimizer, which keeps texture seams together
    job = [{'p': np.round(q.p, 5).ravel().tolist(), 'a': np.round(np.concatenate([q.uv, q.n], 1), 5).ravel().tolist(), 'i': q.tri.ravel().tolist(), 'n': k} for q, m, k in parts]
    r = json.loads(subprocess.run(['node', os.path.join(HERE, 'simplify.mjs')], input=json.dumps(job), capture_output=True, text=True, check=True).stdout)
    return [np.array(x).reshape(-1, 3) for x in r]
def normals(q):
    # Shared across texture seams, so no seam shows in the light.
    key, inv = np.unique(np.round(q.p, 4), axis=0, return_inverse=True); inv = inv.ravel(); a, b, c = (key[inv[q.tri[:, i]]] for i in range(3)); fn = np.cross(b - a, c - a); n = np.zeros_like(key)
    for i in range(3): np.add.at(n, inv[q.tri[:, i]], fn)
    q.n = unit(n)[inv]
def shade(parts):  # soft shade in creases, under hems and between the legs: how much of the sky each point sees
    p = np.concatenate([q.p for q, m, k in parts]); g = .28; lo = p.min(0) - 2; dim = np.ceil((p.max(0) + 2 - lo) / g).astype(int); vox = np.zeros(dim, bool)
    for q, m, k in parts:
        a, b, c = (q.p[q.tri[:, i]] for i in range(3))
        for u in np.linspace(0, 1, 7):
            for v in np.linspace(0, 1 - u, 5): i = ((a + (b - a) * u + (c - a) * v - lo) / g).astype(int); vox[tuple(i.T)] = True
    k = np.arange(96) + .5; ph = np.arccos(1 - 2 * k / 96); th = np.pi * (1 + 5 ** .5) * k; D = np.stack([np.sin(ph) * np.cos(th), np.cos(ph), np.sin(ph) * np.sin(th)], 1)
    for q, m, kk in parts:
        see = np.zeros(len(q.p)); tot = np.zeros(len(q.p))
        for d in D:
            w = np.clip(q.n @ d, 0, 1) * (.65 + .35 * d[1]); hit = np.zeros(len(q.p), bool)
            for r in np.arange(.65, 5, .3): i = ((q.p + q.n * .22 + d * r - lo) / g).astype(int); i = np.clip(i, 0, dim - 1); hit |= vox[tuple(i.T)]
            see += w * ~hit; tot += w
        q.ao = np.clip(see / np.maximum(tot, 1e-6), 0, 1) ** .8

SMILE = {'expression/units/caucasian/mouth-corner-puller': .45, 'expression/units/caucasian/eyebrows-left-up': .3, 'expression/units/caucasian/eyebrows-right-up': .3}
CAST = [  # height, shape, skin, hair, hair picture, outfit, triangles for skin, tee, shorts, shoes, hair
    ('lead', 1.80, macro('male', .2, .1, -.5) | SMILE, 'him', 'hair_short04', 'crop', 'outfit_male_casualsuit04', (4600, 1500, 900, 900, 900)),
    ('one', 1.77, macro('male', .1, 0, -.6) | SMILE, 'him', 'hair_short02', 'mop', 'outfit_male_casualsuit04', (2100, 800, 500, 420, 1100)),
    ('two', 1.67, macro('female', .12, .2, -.4) | SMILE, 'her', 'hair_ponytail01', 'tail', 'outfit_male_casualsuit04', (2100, 800, 500, 420, 1500)),
    ('three', 1.75, macro('male', .32, .1, -.05) | SMILE, 'him', 'hair_short04', 'crop', 'outfit_male_casualsuit04', (2100, 800, 500, 420, 700)),
    # The same shapes for those who dress in their own way: a singlet, a cap, and somebody tall with a bob.
    ('singlet', 1.80, macro('male', .2, .1, -.5) | SMILE, 'him', 'hair_short04', 'crop', 'outfit_male_casualsuit04', (4900, 1500, 900, 900, 900), 'singlet'),
    ('cap', 1.77, macro('male', .32, .1, -.05) | SMILE, 'him', 'hair_short04', 'crop', 'outfit_male_casualsuit04', (2100, 800, 500, 420, 500), 'cap'),
    ('tall', 1.88, macro('male', .2, .1, -.15) | SMILE, 'him', 'hair_toigo_blunt_bob', 'bob', 'outfit_male_casualsuit04', (4600, 1500, 900, 900, 1500)),
]
def bake():
    blobs, meta, at = [], {'bones': BONES, 'people': {}}, 0
    def put(a):
        nonlocal at
        b = a.tobytes(); b += b'\0' * (-len(b) % 4); blobs.append(b); o = at; at += len(b); return o
    for name, *spec in CAST:
        parts, J, tip, ground = dress(*spec)
        for q, m, k in parts: normals(q)
        shade(parts); tris = simplify(parts) if not os.environ.get('RAW') else [q.tri for q, m, k in parts]; P, Nn, UV, Wt, M, A, I, n = [], [], [], [], [], [], [], 0
        for (q, m, k), t in zip(parts, tris):
            used, inv = np.unique(t, return_inverse=True); I.append(inv.reshape(-1, 3) + n); n += len(used); P.append(q.p[used]); Nn.append(q.n[used]); UV.append(q.uv[used]); Wt.append(q.w[used]); M.append(m[used]); A.append(q.ao[used])
        P, Nn, UV, Wt, M, A, I = (np.concatenate(x) for x in (P, Nn, UV, Wt, M, A, I))
        P[:, 1] -= ground; J = J.copy(); J[:, 1] -= ground; tip = {k: ((v - [0, ground, 0]) * .1).round(4).tolist() for k, v in tip.items()}
        top4 = np.argsort(-Wt, 1)[:, :4]; w4 = np.take_along_axis(Wt, top4, 1); w4 = w4 / w4.sum(1, keepdims=True); b4 = np.round(w4 * 255).astype(int); b4[:, 0] += 255 - b4.sum(1)
        meta['people'][name] = {'verts': len(P), 'index': I.size, 'height': round(float(P[:, 1].max()) * .1, 3), 'joints': (J * .1).round(4).tolist(), 'tips': tip,
            'position': put(np.round(P * .1 * 10000).astype('<i2')), 'normal': put(np.concatenate([np.round(Nn * 127), M[:, None] * 0], 1).astype('i1')), 'uv': put(np.round(UV * 65535).astype('<u2')), 'bone': put(top4.astype('u1')), 'weight': put(b4.astype('u1')), 'tone': put(np.stack([M, np.round(A * 255)], 1).astype('u1')), 'indices': put(I.astype('<u2'))}
        print(name, 'verts', len(P), 'tris', len(I), 'height', meta['people'][name]['height'])
    clips(meta, put); body = b''.join(blobs); h = json.dumps(meta, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
    open(os.path.join(OUT, 'people.bin'), 'wb').write(struct.pack('<I', len(h)) + h + body); print('people.bin', (4 + len(h) + len(body)) // 1024, 'KB')

def clips(meta, put):
    s = open(LIB, encoding='utf8').read(); at = s.index('wm={walk:{duration'); meta['clips'] = {}
    for k in ('walk', 'run'):
        i = s.index(k + ':{duration:', at); t = s[i:i + 20000]; g = lambda p: re.search(p, t).group(1)
        bones = re.findall(r'`(\w+)`', g(r'bones:\[([^\]]*)\]')); fr = int(g(r'frames:(\d+)')); rot = np.frombuffer(base64.b64decode(g(r'rot:`([^`]*)`')), '<i2').reshape(fr, len(bones), 4); hips = np.frombuffer(base64.b64decode(g(r'hips:`([^`]*)`')), '<i2').reshape(fr, 3)
        table = lambda p: {a: [float(x) for x in b.split(',')] for a, b in re.findall(r'(\w+):\[([^\]]*)\]', g(p))}
        assert bones == BONES[:20]; meta['clips'][k] = {'duration': float(g(r'duration:([\d.]+)')), 'travel': [float(x) for x in g(r'travel:\[([^\]]*)\]').split(',')], 'frames': fr, 'dir': table(r'dir:\{([^}]*)\}'), 'bias': table(r'bias:\{([^}]*)\}'), 'rot': put(rot), 'hips': put(hips)}

def skin(im, who):
    # Paint runs out a little inside the seams, so the plain backing is replaced by the nearest skin.
    a = np.asarray(im.convert('RGB').resize((1024, 1024), Image.LANCZOS)).astype(np.float32); back = (np.abs(a - a[int(.03 * 1024), int(.03 * 1024)]).max(2) < 7)
    lv = [(a * ~back[..., None], (~back).astype(np.float32)[..., None])]
    while lv[-1][0].shape[0] > 1: lv.append(tuple(sum(q[i::2, j::2] for i in (0, 1) for j in (0, 1)) for q in lv[-1]))
    fill = lv[-1][0] / np.maximum(lv[-1][1], 1e-6)
    for c, w in reversed(lv[:-1]): up = np.asarray(fill).repeat(2, 0).repeat(2, 1); k = np.clip(w, 0, 1); fill = c / np.maximum(w, 1e-6) * k + up * (1 - k)
    if who == 'her': fill = fill * [.96, .92, .88]; fill += (fill.mean((0, 1)) - fill) * .25
    return Image.fromarray(np.clip(fill, 0, 255).astype('u1'))
def sheet():
    im = Image.new('RGBA', SHEET); pic = lambda n: Image.open(os.path.join(SRC, 'textures', n)); paste = lambda a, k: im.paste(a.convert('RGBA').resize(RECT[k][2:], Image.LANCZOS), RECT[k][:2])
    for k, n in (('him', 'skin_middleage_caucasian_male.jpg'), ('her', 'skin_young_caucasian_female.jpg')): paste(skin(pic(n), k), k)
    
    # Cloth is stored as folds and wear only, so each runner's colours are laid over it. The see-through parts are the trim.
    for k, n in (('kit', 'outfit_male_casualsuit04.jpg'),):
        a = np.asarray(pic(n).convert('RGB').resize((1024, 1024), Image.LANCZOS)).astype(float); v = np.arange(1024)[:, None] / 1024; u = np.arange(1024)[None] / 1024; lum = a @ [.3, .5, .2]; r, g, b = a[..., 0], a[..., 1], a[..., 2]
        trim = (r > 1.35 * b) & (r > 110); logo = (u > .42) & (u < .68) & (v > .08) & (v < .27) if k == 'kit' else np.zeros_like(trim); legs = (v > .41) & (u < .78); fold = np.where(legs, 1., lum / np.median(lum[(b > 1.6 * r) & ~legs]))
        fold = np.where(trim | logo, 1., fold); fold = np.clip(fold, .7, 1.25)
        trim &= ~logo & ~legs; m = np.asarray(Image.fromarray((trim * 255).astype('u1')).filter(ImageFilter.GaussianBlur(1.2))); grey = np.clip(fold * 200, 0, 255).astype('u1'); paste(Image.fromarray(np.stack([grey] * 3 + [255 - m], 2), 'RGBA'), k)
    a, b = (Image.alpha_composite(Image.new('RGBA', (1024, 1024), (216, 210, 204, 255)), pic(n).convert('RGBA')) for n in ('eyes_brown.png', 'eyes_grey.png')); paste(Image.blend(a, b, .35), 'eyes')
    for k, n in (('brow', 'eyebrows_eyebrow001.png'), ('browf', 'eyebrows_eyebrow006.png')): a = np.asarray(pic(n).convert('RGBA')).copy(); a[..., :3] = 120; a[..., 3] = a[..., 3] * .8; paste(Image.fromarray(a), k)
    paste(pic('outfit_shoes05.jpg'), 'shoes')
    for k, n in (('crop', 'hair_short04_dye.png'), ('mop', 'hair_short02_dye.png'), ('tail', 'hair_ponytail01_dye.png'), ('bob', 'hair_toigo_blunt_bob_dye.png')): paste(pic(n), k)
    # The lettering on the back of the club's singlet, traced from the photo on the club's own site.
    a = Image.open(os.path.join(DATA, 'club-mark.png')).convert('L'); m = Image.new('L', RECT['mark'][2:]); m.paste(a, ((m.width - a.width) // 2, (m.height - a.height) // 2)); im.paste(Image.merge('RGBA', [m] * 3 + [Image.new('L', m.size, 255)]), RECT['mark'][:2])
    im.save(os.path.join(OUT, '..', 'textures', 'people.webp'), quality=82, alpha_quality=80, method=6, exact=True); print('people.webp', os.path.getsize(os.path.join(OUT, '..', 'textures', 'people.webp')) // 1024, 'KB')
sheet(); bake()
