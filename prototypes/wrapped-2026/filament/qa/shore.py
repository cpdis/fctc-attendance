"""Compare the shared triangle sampler with the original shoreline at the same 3,200 rays."""
import csv
import json
from pathlib import Path
import subprocess

qa = Path(__file__).resolve().parent
field = qa.parents[1] / 'field/qa'
with (field/'offsets.csv').open() as file:
    rays = [[float(row[k]) for k in ('east_m', 'south_m', 'ray_east', 'ray_south')]
            for row in csv.DictReader(file)]
before = json.loads((qa/'shore-before.json').read_text())
after = json.loads(subprocess.check_output(
    ['node', field/'waterline.mjs'], input=json.dumps(rays), text=True))
assert len(before) == len(after) == 3200
changes = [i for i, pair in enumerate(zip(before, after)) if pair[0] != pair[1]]
assert not changes, changes[:10]
print('PASS 3,200 shoreline rays at the saved coordinates and bearings. Zero changed distances.')
