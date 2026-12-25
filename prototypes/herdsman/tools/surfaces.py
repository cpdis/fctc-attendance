"""Draws two surfaces for the inside of the warehouse: the marks on its concrete floor, and crinkled foil.

    python3 tools/surfaces.py .

textures/room-floor.webp   how much light the slab gives back, in greys, squared. One picture for the whole floor, about a centimetre to the
                           dot, laid out like the room: x from the west wall to the door, down from the north wall.
textures/foil_n.webp       which way foil faces (red, green) and how open it is (blue). It repeats.
Needs numpy, scipy and Pillow.
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage
OUT = sys.argv[1]; R = np.random.default_rng(41)

def cloud(h, w, size, seed, wrap=False, stretch=(1, 1)):
    """Soft noise from 0 to 1 with lumps of about `size` dots."""
    g = np.random.default_rng(seed).standard_normal((h, w)); g = ndimage.gaussian_filter(g, (size * stretch[0], size * stretch[1]), mode='wrap' if wrap else 'reflect'); g = (g - g.mean()) / g.std(); return .5 + .5 * np.tanh(g * .8)

# ---------------------------------------------------------------- the floor
W, H = 1024, 1110; PER = W / 10.9 # dots to the metre
y, x = np.mgrid[0:H, 0:W] / PER
slab = 1 - .17 * cloud(H, W, 55, 1) - .10 * cloud(H, W, 14, 2) - .07 * cloud(H, W, 3, 3) - .035 * cloud(H, W, .8, 4)
def mark(cx, cy, a, b, turn, depth, seed, hollow=False):
    r = int(max(a, b) * 1.9 * PER) + 4; i, j = int(cy * PER), int(cx * PER); y0, y1, x0, x1 = max(0, i - r), min(H, i + r), max(0, j - r), min(W, j + r)
    if y1 - y0 < 3 or x1 - x0 < 3: return
    q = np.random.default_rng(seed); n = ndimage.gaussian_filter(q.standard_normal((2 * r, 2 * r)), 2.6)[:y1 - y0, :x1 - x0]; n /= n.std() + 1e-6; m = ndimage.gaussian_filter(q.standard_normal((2 * r, 2 * r)), .7)[:y1 - y0, :x1 - x0]; m /= m.std() + 1e-6
    dx, dy = x[y0:y1, x0:x1] - cx, y[y0:y1, x0:x1] - cy; u, v = dx * np.cos(turn) + dy * np.sin(turn), -dx * np.sin(turn) + dy * np.cos(turn); d = np.hypot(u / a, v / b) + n * .24
    s = np.clip((1.12 - d) / .42, 0, 1) if not hollow else np.clip(1 - np.abs(d - 1) / .16, 0, 1) * np.clip(.55 + n * .5, 0, 1)
    slab[y0:y1, x0:x1] *= 1 - depth * s * np.clip(.72 + .30 * m + .12 * n, .15, 1.15)
# Smudges the size of a hand or a shoe, thickest where the work is: along the tanks and down the middle.
k = 0
while k < 520:
    cx, cy = R.uniform(0, 10.9), R.uniform(0, 11.8); keep = .35 + .65 * np.exp(-((cy - 3.4) / 2.0) ** 2) - .30 * np.exp(-((cx - 10) / 1.3) ** 2)
    if R.random() > keep: continue
    a = R.uniform(.040, .115) * (1.5 if R.random() < .14 else 1); mark(cx, cy, a, a * R.uniform(.38, .8), R.normal(.5, .7), R.uniform(.16, .52), 100 + k); k += 1
for k in range(34): mark(R.uniform(.3, 10.4), R.uniform(.5, 8.4), *([R.uniform(.105, .15)] * 2), 0, R.uniform(.12, .30), 900 + k, hollow=True) # where a keg or a pail has stood wet
for k in range(620): a = R.uniform(.006, .017); mark(R.uniform(0, 10.9), R.uniform(0, 9.4), a, a * R.uniform(.7, 1), 0, R.uniform(.2, .55), 2000 + k)
for k in range(16): a = R.uniform(.25, .60); mark(R.uniform(.5, 10.2), R.uniform(.6, 8.2), a, a * R.uniform(.35, .7), R.uniform(0, 3), R.uniform(.07, .16), 4000 + k) # old spills
# Scuffs from the wheels of trolleys, a few hair cracks, and the saw cuts between the pours.
def line(points, wide, depth):
    from PIL import ImageDraw
    m = Image.new('L', (W * 3, H * 3)); ImageDraw.Draw(m).line([(a * PER * 3, b * PER * 3) for a, b in points], fill=255, width=max(1, round(wide * PER * 3)), joint='curve'); return depth * np.asarray(m.resize((W, H), Image.BOX), np.float32) / 255
for k in range(26):
    cx, cy, w = R.uniform(1, 9.8), R.uniform(1.6, 8.2), R.normal(.1, .5); p = [(cx + t * np.cos(w + t * .25), cy + t * np.sin(w + t * .25)) for t in np.linspace(0, R.uniform(.3, 1.5), 12)]; slab *= 1 - line(p, .010, R.uniform(.10, .26)) * np.clip(cloud(H, W, 5, 6000 + k) * 1.6 - .35, 0, 1)
for k, (cx, cy, w) in enumerate([(3.2, 4.0, .9), (8.6, 5.6, 2.2), (6.1, 1.2, 1.4)]):
    p = [(cx, cy)]
    for i in range(60): w += R.normal(0, .22); p.append((p[-1][0] + .035 * np.cos(w), p[-1][1] + .035 * np.sin(w)))
    slab *= 1 - line(p, .0035, .55)
for a, b in (((5.4, 0), (5.4, 11.8)), ((0, 4.32), (10.9, 4.32)), ((0, 8.58), (10.9, 8.58))): slab *= 1 - line([a, b], .006, .62) - line([a, b], .03, .10)
slab *= 1 - .20 * np.exp(-y / .22) - .16 * np.exp(-x / .22) # dirt in the corners along the walls
Image.fromarray((np.sqrt(np.clip(slab, 0, 1)) * 255 + .5).astype(np.uint8)).convert('RGB').save(f'{OUT}/textures/room-floor.webp', quality=78, method=6)

# ---------------------------------------------------------------- foil: long creases one way, short sharp ones across, and flat facets between them
n = 512
def ridges(size, stretch, seed): g = cloud(n, n, size, seed, True, stretch); return 1 - np.abs(g * 2 - 1)
from scipy.spatial import cKDTree
def facets(count, seed, tilt):
    q = np.random.default_rng(seed); c = q.random((count, 2)) * n; g = q.standard_normal((count, 2)) * tilt; near = [cKDTree(np.concatenate([c + [a * n, b * n] for a in (-1, 0, 1) for b in (-1, 0, 1)]))][0]; yy, xx = np.mgrid[0:n, 0:n]; warp = [(cloud(n, n, 9, seed + s, True) - .5) * 26 for s in (1, 2)]; p = np.stack([yy + warp[0], xx + warp[1]], -1).reshape(-1, 2); _, j = near.query(p); return g[j % count].reshape(n, n, 2)
high = 5.2 * ridges(5, (.55, 3.4), 11) ** 3 + 2.6 * ridges(2.4, (.6, 2.6), 12) ** 3 + 5 * ridges(13, (.8, 1.9), 13) ** 2 + 1.2 * ridges(1.3, (1, 1.5), 14) ** 2
gy, gx = (np.roll(high, -1, 0) - np.roll(high, 1, 0)) / 2, (np.roll(high, -1, 1) - np.roll(high, 1, 1)) / 2; f = facets(300, 21, .11) + facets(70, 25, .09); gy, gx = gy * .55 + f[..., 0], gx * .55 + f[..., 1]
l = np.sqrt(1 + gx ** 2 + gy ** 2); low = high - ndimage.gaussian_filter(high, 9, mode='wrap'); shade = np.clip(.62 + low / (low.std() * 7), 0, 1)
Image.fromarray((np.stack([-gx / l * .5 + .5, -gy / l * .5 + .5, shade], -1) * 255 + .5).clip(0, 255).astype(np.uint8)).save(f'{OUT}/textures/foil_n.webp', quality=82, method=6)
