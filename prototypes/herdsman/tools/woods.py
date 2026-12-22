"""Bake the woods: the way through them, the timber bridge and the hide, then everything else as for any other stretch.

The recorded Cup track wanders by a few metres here, and the deck is straight, so the way through is worked out separately.
Origin is the timber bridge on the eastern trail (-31.914825, 115.811812). +x is east, +z is south.
Usage: python3 tools/woods.py <references dir> <cup gpx>, then tools/seen.mjs, because the trees have moved.
"""
import json, sys
from pathlib import Path
import numpy as np
from scipy.interpolate import splev, splprep
import stretches
from bake import bake
from lake import DATA, cup, features
from stretches.woods import PLACE

refs, gpx = Path(sys.argv[1]), Path(sys.argv[2])
track, S = cup(gpx)
near = np.where((np.abs(track) < 300).all(1))[0]
run = track[near[0]:near[-1] + 1].copy()
# The deck is straight. The recorded track holds 270 degrees across it.
BRIDGE = dict(x0=16.5, x1=-6.5, z=3.9, width=2.7)
on = (run[:, 0] < 19) & (run[:, 0] > -7.5) & (np.abs(run[:, 1] - 3.9) < 6)
run[on, 1] = BRIDGE['z']
# Past the deck the trail swings right around a leaning trunk, as in the photographs.
last_on = np.where(on)[0][-1]
after = np.where((run[:, 0] < -4) & (run[:, 1] > -8) & (run[:, 1] < 3.9) & (np.arange(len(run)) > last_on))[0]
run = np.vstack([run[:last_on + 1], [[-9.2, 3.5], [-11.4, 1.4], [-12.8, -2], [-14, -5.6]], run[after[-1] + 1:]])
tck, _ = splprep(run.T, s=len(run) * .18)
fine = np.array(splev(np.linspace(0, 1, 6000), tck)).T
deck = (fine[:, 0] < 17.5) & (fine[:, 0] > -7) & (np.abs(fine[:, 1] - 3.9) < 6)
fine[deck, 1] += (BRIDGE['z'] - fine[deck, 1]) * .97
seg = np.r_[0, np.hypot(*np.diff(fine, axis=0).T).cumsum()]
at = lambda s: np.c_[np.interp(s, seg, fine[:, 0]), np.interp(s, seg, fine[:, 1])]
first, last = (seg[np.hypot(*(fine - q).T).argmin()] for q in ([118, 166], [-92, -204]))
path = at(np.arange(first - 70, last + 70, 1.0))
bridge_s = float(seg[np.hypot(*(fine - [5, 3.9]).T).argmin()] - first)

hide = next(e for p, e in features(refs / 'maps', 'roads.geojson')
            if p.get('class') == 'footway' and np.hypot(*(e - [-132, -107]).T).min() < 3)
hide = hide if np.hypot(*(hide[-1] - [-132, -107])) < 4 else hide[::-1]
hide = np.vstack([path[np.hypot(*(path - hide[0]).T).argmin()], hide[1:]])
htck, _ = splprep(hide.T, s=1, k=min(3, len(hide) - 1))
hide = np.array(splev(np.linspace(0, 1, int(np.hypot(*np.diff(hide, axis=0).T).sum()) + 1), htck)).T

lap = [float(S[np.hypot(*(track - q).T).argmin()]) for q in ([118, 166], [-92, -204])]
walk = hide[24:]  # the last part of the way to the hide is boards
stretches.STRETCHES['woods'] = {
    **PLACE, 'run': lap, 'path': path, 'ends': (70, round(float(last - first) + 70, 1)), 'side': hide, 'at_side': dict(kind='hide'),
    'decks': [dict(points=[[BRIDGE['x0'], BRIDGE['z']], [BRIDGE['x1'], BRIDGE['z']]], width=BRIDGE['width']), dict(points=walk.tolist(), width=1.7)]}
bake('woods', refs, gpx)
f = DATA / 'woods.json'
out = json.loads(f.read_text())
# The bridge has a builder of its own, so it is not in the list of plain decks. The boards to the hide are.
out.update(bridge=BRIDGE, bridgeAt=round(bridge_s + 70, 1), decks=[
    dict(points=[[round(float(v), 2) for v in p] for p in walk[::3].tolist() + [walk[-1].tolist()]], width=1.7, y=.70, bank='start', kind='hide')])
f.write_text(json.dumps(out, separators=(',', ':')))
print(f'woods: bridge at {out["bridgeAt"]}, {len(out["path"])} m of path, {len(hide)} m to the hide, {f.stat().st_size // 1024} KB')
