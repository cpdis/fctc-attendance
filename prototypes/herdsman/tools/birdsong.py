"""Cuts the birds' songs out of the recordings, for data/world/b_*.json. data/recordings.json says which seconds of which recording.

  python3 tools/birdsong.py FOLDER [kind ...] [--look=picture.png]

FOLDER holds the recordings under the names they have at https://static.inaturalist.org/sounds/ (in any format that ffmpeg reads). Every song loses the
rumble below the bird's own voice and most of the hiss that was there when it was silent, fades in and out, and is brought to the same loudness as
all the others: a thin whistle and a harsh caw with the same peaks are far apart to an ear. How far each bird carries comes on top of that, in src/birds.js.
"""
import base64, json, subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, istft, sosfiltfilt, stft
from scipy.ndimage import uniform_filter

HERTZ, GAP, SLACK = 32000, .16, .05  # seconds of silence between two songs; and how much longer each is played, because some browsers leave an mp3 .035 s late
EVEN, PEAK = .1, .9  # how loud every song is at its loudest, to an ear, and what no sample goes beyond
LOW = dict(magpie=350, wagtail=1100, warbler=900, grassbird=1500, coot=400, swamphen=400, wattlebird=400, ringneck=800, lorikeet=900, corella=500, peewee=500, raven=350, dove=400, swan=280, duck=280, kookaburra=280)
HIGH = dict(dove=1500, grassbird=4500, swan=6000)
FADE = dict(kookaburra=.6)  # one that is laughing already when the recording begins comes in more slowly
here = Path(__file__).resolve().parent.parent


def heard(file):
    """The whole recording as mono samples."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(file), '-ac', '1', '-ar', str(HERTZ), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)


def clean(x, kind):
    """Takes off what is not the bird: everything below its voice, and in every band what is there all the time."""
    x = sosfiltfilt(butter(4, LOW[kind], 'high', fs=HERTZ, output='sos'), x)
    if kind in HIGH: x = sosfiltfilt(butter(4, HIGH[kind], 'low', fs=HERTZ, output='sos'), x)
    _, _, Z = stft(x, HERTZ, nperseg=1024, noverlap=768)
    a = np.abs(Z); rest = np.percentile(a, 25, axis=1, keepdims=True) * 2.2
    keep = np.clip(1 - (rest / np.maximum(uniform_filter(a, (5, 7)), 1e-9)) ** 2, .2, 1)  # never all of it, and never in small spots: that is what makes a cleaned recording tinkle
    return istft(Z * uniform_filter(keep, (7, 5)), HERTZ, nperseg=1024, noverlap=768)[1][:len(x)]


def loudness(x):
    """The loudest .4 seconds, weighed the way broadcasters do it (BS.1770): the high part of a sound counts for more."""
    f = np.fft.rfft(x); hz = np.fft.rfftfreq(len(x), 1 / HERTZ); y = np.fft.irfft(f * 10 ** (.2 / (1 + (1500 / np.maximum(hz, 1)) ** 4)), len(x)); n = min(int(HERTZ * .4), len(x))
    s = np.concatenate([[0], np.cumsum(y * y)]); return np.sqrt((s[n:] - s[:-n]).max() / (HERTZ * .4))


def level(x):
    return x * min(EVEN / loudness(x), PEAK / np.abs(x).max())


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]; look = next((a[7:] for a in sys.argv if a.startswith('--look=')), None)
    folder, only = Path(args[0]), args[1:]; pictures = []
    for kind, bird in json.loads((here / 'data/recordings.json').read_text()).items():
        if only and kind not in only: continue
        parts, cuts, at = [np.zeros(int(HERTZ * GAP))], [], GAP
        for r in bird['from']:
            file = next(folder.glob(r['file'].split('.')[0] + '.*')); whole = heard(file); done = clean(whole, kind)
            for a, b in r['cuts']:
                i, j = int(a * HERTZ), min(int(b * HERTZ), len(done)); x = done[i:j].copy(); f, g = int(HERTZ * FADE.get(kind, .02)), int(HERTZ * FADE.get(kind, min(.3, .1 * (b - a))))
                x[:f] *= np.linspace(0, 1, f) ** 2; x[-g:] *= np.linspace(1, 0, g) ** 2; x = level(x); n = len(x) / HERTZ
                parts += [x, np.zeros(int(HERTZ * GAP))]; cuts.append([round(at, 3), round(n + SLACK, 3)]); at += n + GAP
                hush = 20 * np.log10(max(1e-6, np.percentile(np.sqrt(np.convolve(x * x, np.ones(800) / 800, 'same')), 10)) / loudness(x)); pictures.append((f'{kind} {r["file"]} {a}', whole[i:j], x)); print(f'{kind:11}{r["file"]:14}{a:5.1f} to {b:4.1f}  loud {20 * np.log10(loudness(x)):6.1f} dB  peak {np.abs(x).max():.2f}  quietest {hush:5.0f} dB below')
        pcm = (np.concatenate(parts) * 32767).astype('<i2').tobytes()
        mp3 = subprocess.run(['ffmpeg', '-v', 'error', '-f', 's16le', '-ar', str(HERTZ), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', '-map_metadata', '-1', '-f', 'mp3', '-'], input=pcm, capture_output=True, check=True).stdout
        text = json.dumps({'cuts': cuts, 'mp3': base64.b64encode(mp3).decode()}, separators=(',', ':')); (here / f'data/world/b_{kind}.json').write_text(text); print(f'{kind:11}{len(cuts)} songs, {at:.0f} s, {len(mp3) / 1e3:.0f} KB')
    if look:  # each song as a sonogram, before and after, 0 to 12 kHz
        from PIL import Image, ImageDraw
        def drawn(x):
            a = np.abs(stft(x / (np.sqrt((x * x).max()) or 1), HERTZ, nperseg=512, noverlap=384)[2])[:192][::-1]; return Image.fromarray(np.uint8(np.clip(255 + 4.2 * 20 * np.log10(a + 1e-7) + 60, 0, 255))).resize((300, 120))
        out = Image.new('L', (4 * 620, -(-len(pictures) // 4) * 140)); pen = ImageDraw.Draw(out)
        for k, (name, was, now) in enumerate(pictures): x, y = k % 4 * 620, k // 4 * 140; out.paste(drawn(was), (x, y + 14)); out.paste(drawn(now), (x + 304, y + 14)); pen.text((x + 2, y), name, 255)
        out.save(look)


if __name__ == '__main__': main()
