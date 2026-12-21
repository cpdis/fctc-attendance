"""Build the two offline previews and the field inspector in an ignored directory."""
import argparse
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]


def bridge_copy(year):
    """Use recorded facts for the bridge if the club's editorial copy is absent."""
    first, second, third = list(year)[6:9]
    a, b = year[first], year[second]
    answer = f"{second} was on the sheet for {a['shared']} of {first}’s {a['wed']} Wednesdays."
    return {
        'opening': f"Who shared {a['shared']} of {first}’s {a['wed']} Filament Wednesdays?",
        'firstYear': a['year'], 'firstLake': a['lake'],
        'answer': answer, 'secondYear': b['year'], 'secondLake': b['lake'],
        'revealFirst': answer, 'revealApart': answer,
        'firstClue': f"{first} started at Filament on {a['date']}.",
        'distanceClue': f"The sheet shows {a['distance']:.2f} km that morning.",
        'sharedClue': f"Look for another name from {a['date']}.",
        'gapClue': 'Look at the Wednesday sheet for 30 September.',
        'missedClue': 'One familiar name was missing that morning.',
        'returnClue': 'Both names were back on the sheet in October.',
        'nextClue': f"{third} made all {b['wed']} of {second}’s Wednesdays and one more.",
    }


def prepare(inputs):
    # Keep the original local review, this build and the portable build separate.
    work = REPO/'review'/('wrapped-2026-club' if inputs else 'wrapped-2026-build')
    for name in ('field', 'filament'):
        shutil.copytree(HERE/name, work/name, dirs_exist_ok=True,
                        ignore=shutil.ignore_patterns('__pycache__', '*.sqlite3*'))
    field = work/'field'
    src = field/'source'
    edition = json.loads((inputs/'edition.json').read_text()) if inputs else {}
    (field/'stories.json').write_text(json.dumps(edition.get('stories', {})))
    logo = inputs/'fctc-logo.jpg' if inputs else REPO/'public/fctc_logo.jpeg'
    shutil.copyfile(logo, src/'fctc-logo.jpg')
    subprocess.run([sys.executable, field/'qa/season.py'], check=True)
    year = json.loads((src/'year.js').read_text().split('export const year=')[1])
    first, second = list(year)[6:8]
    # The 2026 bridge script uses two names as object keys and hash shortcuts.
    if not all(re.fullmatch('[A-Za-z]+', name) for name in (first, second)):
        raise ValueError('Review the bridge marker bindings for this season.')
    lines = edition['lines'] if inputs else bridge_copy(year)
    lines.update(firstHash=first.lower(), secondHash=second.lower())
    for name in ('main.js', 'stories.js'):
        path = src/name
        text = path.read_text().replace('Runner7', first).replace('Runner8', second)
        # Replace whole JS literals so apostrophes and line breaks remain valid.
        text = re.sub(r"'{{(\w+)}}'", lambda m: json.dumps(lines[m[1]], ensure_ascii=False), text)
        text = re.sub(r"'#{{(\w+)}}'", lambda m: json.dumps('#' + lines[m[1]]), text)
        if '{{' in text:
            raise ValueError(f'Unresolved story placeholder in {name}')
        path.write_text(text)
    return work


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--club-inputs', type=Path, help='Local folder with edition.json and fctc-logo.jpg')
    work = prepare(parser.parse_args().club_inputs)
    for target in ('field/rebuild.py', 'filament/build.py', 'field/qa/build-review.py', 'field/qa/compare.py'):
        subprocess.run([sys.executable, work/target], cwd=work, check=True)
    print('Local output:', work)
