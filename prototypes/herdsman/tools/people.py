"""Builds the runners from MakeHuman's CC0 body and clothes. heads.py makes the heads and hair.py what grows on them.

  python3 -I tools/people.py <ara3d-data>/assets <ara3d>/dist/index.js data/

Bodies are shaped, dressed in a tee and shorts, given a relaxed fist, thinned out and packed with
skin weights for 22 bones. The stride is one motion-captured cycle (CMU, subject to its credit line).
Needs numpy, scipy, Pillow, opencv-python-headless and embreex.
"""
import base64, json, os, re, struct, subprocess, sys, zlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageFilter
import hair, heads
from body import *

LIB, OUT = sys.argv[2:4]
HERE = os.path.dirname(os.path.abspath(__file__)); DATA = os.path.join(HERE, '..', 'data')

# Where each picture sits in the shared sheet: x, y, width, height.
SHEET = (2048, 2132)
FACES = list(heads.HEADS); SKINS, BROWS = heads.SKINS, heads.BROWS
RECT = {f'face {k}': (i % 4 * 512, i // 4 * 512, 512, 512) for i, k in enumerate(FACES)} | {'kit': (1536, 1024, 512, 512)}
RECT |= {f'skin {k}': (i * 341, 1536, 340, 340) for i, k in enumerate(SKINS)} | {'strands': (0, 1876, 512, 256), 'mark': (512, 1876, 512, 256), 'shoes': (1024, 1876, 256, 256), 'lash him': (1280, 1876, 128, 128), 'lash her': (1280, 2004, 128, 128), 'teeth': (1408, 1876, 128, 128)}
RECT |= {f'brow {k}': (1536 + i % 2 * 256, 1876 + i // 2 * 80, 256, 80) for i, k in enumerate(BROWS)}
assert len(FACES) <= 11 and len(SKINS) <= 6 and len(BROWS) <= 6

MAT = {'skin': 0, 'top': 1, 'trim': 2, 'shorts': 3, 'shoes': 4, 'hair': 5, 'socks': 6}
def armhole(p, S):  # a singlet stops at a curve round the shoulder: 0 out along the arm, 1 on the curve, more towards the neck
    x = np.abs(p[:, 0]); u = np.clip(S[0] + .55 - x, 0, None) / 1.48; return np.hypot(u, (p[:, 1] - S[1] + .05) / 1.72)
def dress(tall, mix, outfit, target, wears=''):
    P = morph(mix); b = B['regions'] != 255; size = tall * 10 / np.ptp(P[b, 1]); P = fist(P * size); every = np.concatenate([faces[:, [0, 1, 2]], faces[:, [0, 2, 3]]]); every = every[b[every].all(1)]; way = np.zeros((N, 3)); g = np.cross(P[every[:, 1]] - P[every[:, 0]], P[every[:, 2]] - P[every[:, 0]]); [np.add.at(way, every[:, i], g) for i in range(3)]; way = unit(way); p, w, q, u, uv, gone = fit(outfit, P); parts = []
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
    f &= ~heads.SKULL[faces].all(1)  # the head is made apart, and shares its rim with the neck
    body = corners(None, faces[f], fuv[f], P, W, heads.PIX / 1024, 'skin'); body.n = way[np.unique(np.stack([faces[f].ravel(), fuv[f].ravel()], 1), axis=0)[:, 0]]; tucked = np.zeros(N, bool); tucked[gone] = True; tucked &= heads.SKULL
    if wears == 'singlet': body.p = body.p - body.n * (.14 * np.clip((armhole(body.p, S) - 1.03) / .08, 0, 1) * (np.abs(body.p[:, 0]) < S[0] + .6) * (np.abs(body.p[:, 1] - S[1]) < 2.6) * (body.p[:, 1] < joint(P, 'neck01')[1] + .1))[:, None]  # tucked in under the cloth
    from_ = {'Hips': 'root', 'Spine': 'spine04', 'Spine1': 'spine03', 'Spine2': 'spine02', 'Neck': 'neck01', 'Head': 'head'}
    for s, k in (('Left', 'L'), ('Right', 'R')): from_ |= {s + 'UpLeg': f'upperleg01.{k}', s + 'Leg': f'lowerleg01.{k}', s + 'Foot': f'foot.{k}', s + 'Shoulder': f'clavicle.{k}', s + 'Arm': f'upperarm01.{k}', s + 'ForeArm': f'lowerarm01.{k}', s + 'Hand': f'wrist.{k}', s + 'Toe': f'toe2-1.{k}'}
    J = np.array([joint(P, from_[b]) for b in BONES]); tip = {b: joint(P, n, 'tail') for b, n in (('LeftHand', 'finger3-1.L'), ('RightHand', 'finger3-1.R'), ('LeftToe', 'toe2-3.L'), ('RightToe', 'toe2-3.R'))}
    ankle = J[BONES.index('LeftFoot')][1]; sock = np.abs(body.p[:, 1] - ankle) < 1.05
    top.uv, low.uv, shoes.uv = (np.stack([np.clip(q.uv[:, 0], 0, 1), 1 - np.clip(q.uv[:, 1], 0, 1)], 1) for q in (top, low, shoes))
    low_y = min(shoes.p[:, 1].min(), body.p[:, 1].min())
    out = []
    for q_, k in ((body, target[0]), (top, target[1]), (low, target[2]), (shoes, target[3])):
        m = np.full(len(q_.p), MAT[q_.mat]);
        if q_ is body: m[sock & (W is not None)] = MAT['socks']
        out.append((q_, m, k))
    return out, J, tip, low_y, P - way * (tucked * .09)[:, None], size

def simplify(parts, lock=False):  # thinned by meshoptimizer, which keeps texture seams together
    job = [{'lock': k and lock, 'p': np.round(q.p, 5).ravel().tolist(), 'a': np.round(np.concatenate([q.uv, q.n], 1), 5).ravel().tolist(), 'i': q.tri.ravel().tolist(), 'n': k} for q, m, k in parts]
    r = json.loads(subprocess.run(['node', os.path.join(HERE, 'simplify.mjs')], input=json.dumps(job), capture_output=True, text=True, check=True).stdout)
    return [np.array(x).reshape(-1, 3) for x in r]
def normals(q):
    if hasattr(q, 'n'): return
    # Shared across texture seams, so no seam shows in the light.
    key, inv = np.unique(np.round(q.p, 4), axis=0, return_inverse=True); inv = inv.ravel(); a, b, c = (key[inv[q.tri[:, i]]] for i in range(3)); fn = np.cross(b - a, c - a); n = np.zeros_like(key)
    for i in range(3): np.add.at(n, inv[q.tri[:, i]], fn)
    q.n = unit(n)[inv]
def shade(parts, rays):
    for q, m, k in parts: q.open, q.cone, q.ao = rays.open(q.p, q.n, count=96)

CAST = {  # height, shape, outfit, triangles for skin, tee, shorts and shoes, and which head it is shaded with
    'lead': (1.80, macro('male', .2, .1, -.5), 'outfit_male_casualsuit04', (3600, 1500, 900, 900)),
    'one': (1.77, macro('male', .1, 0, -.6), 'outfit_male_casualsuit04', (1500, 800, 500, 420)),
    'two': (1.67, macro('female', .12, .2, -.4), 'outfit_male_casualsuit04', (1500, 800, 500, 420)),
    'three': (1.75, macro('male', .32, .1, -.05), 'outfit_male_casualsuit04', (1500, 800, 500, 420)),
    # The same shapes for those who dress in their own way: a singlet, and somebody tall.
    'singlet': (1.80, macro('male', .2, .1, -.5), 'outfit_male_casualsuit04', (3900, 1500, 900, 900), 'singlet'),
    'tall': (1.88, macro('male', .2, .1, -.15), 'outfit_male_casualsuit04', (3000, 1500, 900, 900))}
FINE = {'beard': (None, None, 260, 420)}  # triangles for the face, the neck, the inside of the mouth and the teeth
def bake():
    blobs, table, meta, at = [], [], {'bones': BONES, 'people': {}, 'heads': {}, 'sheet': {k: [v[0] / SHEET[0], v[1] / SHEET[1], v[2] / SHEET[0], v[3] / SHEET[1]] for k, v in RECT.items()}}, 0; bodies = {}
    def put(a, q=1, mode=1):
        """Keeps an array of (n, parts) or (n, rows, parts), in steps of `q`, the way src/people.js reads it back: each part on its own, as the change
        from the one before (mode 1), as it is (0), or for triangles as how far back the corner is from the newest one (2)."""
        nonlocal at
        t = ['i1', 'u1', '<i2', '<u2'].index(a.dtype.str.replace('|', '')); a = a if a.ndim == 3 else a.reshape(len(a), 1, -1); n, k, c = a.shape; top = np.iinfo(a.dtype).max // q; v = np.clip(np.round(a / q), -top, top).astype(int) if q > 1 else a.astype(int); d = v.copy()
        if mode == 1 and k > 1: d[:, 1:] -= v[:, :-1]
        elif mode == 1: d[1:] -= v[:-1]
        elif mode == 2: f = v.ravel(); high = np.maximum.accumulate(np.concatenate([[-1], f[:-1]])) + 1; assert (f <= high).all(); d = (high - f).reshape(v.shape)
        raw = np.ascontiguousarray(d.astype(a.dtype).transpose(2, 1, 0).reshape(c, n * k)); b = raw.view('u1').reshape(c, n * k, -1).transpose(0, 2, 1).tobytes(); o = at; blobs.append(b); table.append([o, t, n, k, c, q, mode]); at += len(b) + -len(b) % 4; return o
    def i8(a): return np.clip(np.round(a * 127), -127, 127).astype('i1')
    def skinned(P, Nn, UV, Wt, M, A, O, C, I):
        top4 = np.argsort(-Wt, 1)[:, :4]; w4 = np.take_along_axis(Wt, top4, 1); w4 = w4 / w4.sum(1, keepdims=True); b4 = np.round(w4 * 255).astype(int); b4[:, 0] += 255 - b4.sum(1)
        return {'verts': len(P), 'index': I.size, 'position': put(np.round(P * .1 * 10000).astype('<i2')), 'normal': put(np.concatenate([i8(Nn), i8(Nn[:, :1] * 0)], 1)), 'uv': put(np.round(np.clip(UV, 0, 1) * 65535).astype('<u2')), 'bone': put(top4.astype('u1'), mode=0), 'weight': put(b4.astype('u1'), mode=0), 'tone': put(np.stack([M, np.round(A * 255)], 1).astype('u1')), 'open': put(np.concatenate([i8(O), i8(C[:, None])], 1)), 'indices': put(I.astype('<u2'), mode=2)}
    for name, spec in CAST.items():
        parts, J, tip, ground, P0, k = dress(*spec)
        for q, m, n in parts: normals(q)
        bodies[name] = (P0, k, ground, np.concatenate([q.p[q.tri] for q, m, n in parts])); mate = next((h for h, v in heads.HEADS.items() if v['body'] == name), 'beard'); skull = P0[np.concatenate([heads.CELLS[:, [0, 1, 2]], heads.CELLS[:, [0, 2, 3]]])]
        shade(parts, heads.Rays(np.concatenate([bodies[name][3], skull]))); tris = simplify(parts, True); P, Nn, UV, Wt, M, A, O, C, I, n = [], [], [], [], [], [], [], [], [], 0
        for (q, m, _), t in zip(parts, tris):
            used, inv = first(t); I.append(inv.reshape(-1, 3) + n); n += len(used)
            for x, y in ((P, q.p), (Nn, q.n), (UV, q.uv), (Wt, q.w), (M, m), (A, q.ao), (O, q.open), (C, q.cone)): x.append(y[used])
        P, Nn, UV, Wt, M, A, O, C, I = (np.concatenate(x) for x in (P, Nn, UV, Wt, M, A, O, C, I)); P[:, 1] -= ground; J = J.copy(); J[:, 1] -= ground; tip = {k: ((v - [0, ground, 0]) * .1).round(4).tolist() for k, v in tip.items()}
        meta['people'][name] = {'height': round(float(skull[:, :, 1].max() - ground) * .1 + .015, 3), 'joints': (J * .1).round(4).tolist(), 'tips': tip} | skinned(P, Nn, UV, Wt, M, A, O, C, I); print(name, 'verts', len(P), 'tris', len(I))
    only = os.environ.get('HEADS', '').split()
    for name, spec in heads.HEADS.items():
        if only and name not in only: continue
        P0, k, ground, clothes = bodies[spec['body']]; near = np.linalg.norm(clothes.mean(1) - joint(P0, 'neck01'), axis=1) < 4.5; P1, nrm, parts, strips, tie = heads.build(name, P0, k, clothes[near], FINE.get(name, (3400, 260, 140, 260))); tris = simplify([(Bag(q), q['mat'], q['target']) for q in parts], True); own = {x: [] for x in 'p n uv w mat ao open cone blink grin jaw'.split()}; I = []; n = 0; head = np.eye(len(BONES))[BONES.index('Head')]
        for q, t in zip(parts, tris):
            used, inv = first(t); I.append(inv.reshape(-1, 3) + n); n += len(used); q['w'] = q['w'] if q['w'] is not None else np.tile(head, (len(q['p']), 1))
            for x in own: own[x].append((q['looks'].get(x, np.zeros((len(q['p']), 3))) if x in heads.LOOKS else q[x])[used])
        own = {x: np.concatenate(v) for x, v in own.items()}; I = np.concatenate(I); own['p'][:, 1] -= ground; m = {'body': spec['body'], 'skin': spec['skin'], 'brow': spec['brow'], 'her': 'female' in spec['skin'], 'tie': None if tie is None else ((tie - [0, ground, 0]) * .1).round(4).tolist()} | skinned(own['p'], own['n'], own['uv'], own['w'], own['mat'], own['ao'], own['open'], own['cone'], I)
        for x in heads.LOOKS: step = float(np.abs(own[x]).max()) or 1.; m[x] = [put(np.concatenate([i8(own[x] / step), i8(own[x][:, :1] * 0)], 1), mode=0), step * .1]
        m['strips'] = []
        for g in strips: c, r = g['p'].shape[:2]; m['strips'].append({'count': c, 'rows': r, 'mat': int(g['mat']), 'position': put(np.round((g['p'] - [0, ground, 0]) * 1000).astype('<i2'), 4), 'normal': put(np.concatenate([i8(g['n']), i8(g['n'][..., :1] * 0)], 2), 4), 'open': put(np.concatenate([i8(g['open']), i8(g['cone'][..., None])], 2), 8), 'ao': put(np.round(g['ao'] * 255).astype('u1')[..., None], 8), 'card': put(np.stack([np.clip(g['width'] * 1000 / 2, 0, 255), g['kind'], np.clip(g['roll'] * 60 + 128, 0, 255), g['tone'] * 255, g['tail'] * 1], 1).astype('u1'), mode=0)})
        meta['heads'][name] = m; print(name, 'verts', n, 'tris', len(I), 'strips', [(g['count'], g['rows']) for g in m['strips']])
    clips(meta, put); meta['size'] = at; meta['blobs'] = table; body = zlib.compress(b''.join(blobs), 9); h = json.dumps(meta, separators=(',', ':')).encode()
    open(os.path.join(OUT, 'people.bin'), 'wb').write(struct.pack('<I', len(h)) + h + body); print('people.bin', (4 + len(h) + len(body)) // 1024, 'KB, opens to', at // 1024); return bodies
def first(t):  # corners numbered in the order the triangles call for them
    u, i, inv = np.unique(t, return_index=True, return_inverse=True); o = np.argsort(i); back = np.empty(len(o), int); back[o] = np.arange(len(o)); return u[o], back[inv.ravel()]
class Bag:
    def __init__(s, q): s.p, s.n, s.uv, s.tri = q['p'], q['n'], q['uv'], q['tri']

def clips(meta, put):
    s = open(LIB, encoding='utf8').read(); at = s.index('wm={walk:{duration'); meta['clips'] = {}
    for k in ('walk', 'run'):
        i = s.index(k + ':{duration:', at); t = s[i:i + 20000]; g = lambda p: re.search(p, t).group(1)
        bones = re.findall(r'`(\w+)`', g(r'bones:\[([^\]]*)\]')); fr = int(g(r'frames:(\d+)')); rot = np.frombuffer(base64.b64decode(g(r'rot:`([^`]*)`')), '<i2').reshape(fr, len(bones), 4); hips = np.frombuffer(base64.b64decode(g(r'hips:`([^`]*)`')), '<i2').reshape(fr, 3)
        table = lambda p: {a: [float(x) for x in b.split(',')] for a, b in re.findall(r'(\w+):\[([^\]]*)\]', g(p))}
        assert bones == BONES[:20]; meta['clips'][k] = {'duration': float(g(r'duration:([\d.]+)')), 'travel': [float(x) for x in g(r'travel:\[([^\]]*)\]').split(',')], 'frames': fr, 'dir': table(r'dir:\{([^}]*)\}'), 'bias': table(r'bias:\{([^}]*)\}'), 'rot': put(rot.reshape(fr, -1)), 'hips': put(hips)}

def sheet(bodies):
    im = Image.new('RGBA', SHEET); pic = lambda n: Image.open(os.path.join(SRC, 'textures', n)); paste = lambda a, k: im.paste(a.convert('RGBA').resize(RECT[k][2:], Image.LANCZOS) if a.size != RECT[k][2:] else a.convert('RGBA'), RECT[k][:2]); own = {}
    for k in SKINS:
        a = heads.grade(heads.source(k), k); own[k] = a; b = a[::2, ::2]; back = np.abs(b - b[30, 30]).max(2) < .027; paste(Image.fromarray((np.clip(heads.spill(b, ~back), 0, 1) * 255).astype('u1')), f'skin {k}')  # paint runs out a little inside the seams, so the plain backing is replaced by the nearest skin
    for k, spec in heads.HEADS.items(): P0, scale, ground, _ = bodies[spec['body']]; P = P0 + (morph(spec['shape']) - morph({})) * scale; paste(heads.paint(k, spec, P, None, own[spec['skin']]), f'face {k}')
    # Cloth is stored as folds and wear only, so each runner's colours are laid over it. The see-through parts are the trim.
    for k, n in (('kit', 'outfit_male_casualsuit04.jpg'),):
        a = np.asarray(pic(n).convert('RGB').resize((1024, 1024), Image.LANCZOS)).astype(float); v = np.arange(1024)[:, None] / 1024; u = np.arange(1024)[None] / 1024; lum = a @ [.3, .5, .2]; r, g, b = a[..., 0], a[..., 1], a[..., 2]
        trim = (r > 1.35 * b) & (r > 110); logo = (u > .42) & (u < .68) & (v > .08) & (v < .27) if k == 'kit' else np.zeros_like(trim); legs = (v > .41) & (u < .78); fold = np.where(legs, 1., lum / np.median(lum[(b > 1.6 * r) & ~legs]))
        fold = np.where(trim | logo, 1., fold); fold = np.clip(fold, .7, 1.25)
        trim &= ~logo & ~legs; m = np.asarray(Image.fromarray((trim * 255).astype('u1')).filter(ImageFilter.GaussianBlur(1.2))); grey = np.clip(fold * 200, 0, 255).astype('u1'); paste(Image.fromarray(np.stack([grey] * 3 + [255 - m], 2), 'RGBA'), k)
    for k in BROWS: a = np.asarray(pic(f'eyebrows_{k}.png').convert('RGBA')).copy(); a[..., :3] = 128; paste(Image.fromarray(a), f'brow {k}')
    for k, n in (('lash him', 'eyelashes_eyelashes03.png'), ('lash her', 'eyelashes_eyelashes01.png')): a = np.asarray(pic(n).convert('RGBA')).copy(); a[..., :3] = 20; paste(Image.fromarray(a), k)
    paste(pic('teeth_teeth_base.png'), 'teeth'); paste(pic('outfit_shoes05.jpg'), 'shoes'); paste(hair.strands(*RECT['strands'][2:]), 'strands')
    # The lettering on the back of the club's singlet, traced from the photo on the club's own site.
    a = Image.open(os.path.join(DATA, 'club-mark.png')).convert('L'); m = Image.new('L', RECT['mark'][2:]); m.paste(a, ((m.width - a.width) // 2, (m.height - a.height) // 2)); im.paste(Image.merge('RGBA', [m] * 3 + [Image.new('L', m.size, 255)]), RECT['mark'][:2])
    to = os.path.join(OUT, '..', 'textures', 'people.webp'); im.save(to, quality=84, alpha_quality=85, method=6, exact=True); print('people.webp', os.path.getsize(to) // 1024, 'KB'); return im
if __name__ == '__main__': sheet(bake())
