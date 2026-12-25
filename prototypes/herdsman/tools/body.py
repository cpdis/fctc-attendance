"""The body that every runner starts from: MakeHuman's CC0 mesh, its shapes, its skeleton and whatever is made to fit it."""
import gzip, json, os, struct, sys
import numpy as np

SRC = sys.argv[1]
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
