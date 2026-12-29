"""Cuts the CC0 recordings into one strip of zombie voices plus two background beds.
   python -I scripts/bake-sound.py <folder with the downloads>   (needs ffmpeg)"""
import subprocess, sys, json, os, wave, glob
import numpy as np
src, out, RATE = sys.argv[1], 'public/sound', 44100
os.makedirs(out, exist_ok=True)
def load(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(RATE), '-f', 's16le', '-'], capture_output=True, check=True).stdout, '<i2').astype(float) / 32768
def parts(a, floor=.02, gap=.16):
    n = int(RATE * .02); e = np.sqrt((a[:len(a) // n * n].reshape(-1, n) ** 2).mean(1)) > floor; res, start, quiet = [], None, 0
    for i, on in enumerate(np.r_[e, np.zeros(int(gap / .02) + 1, bool)]):
        if on: start = i if start is None else start; quiet = 0
        elif start is not None:
            quiet += 1
            if quiet * .02 > gap: res.append(a[max(0, start - 2) * n:(i - quiet + 4) * n]); start = None
    return [p for p in res if len(p) > RATE * .3]
def tidy(a):
    a = a * min(.9 / max(abs(a).max(), 1e-6), .16 / np.sqrt((a ** 2).mean())); k = int(RATE * .02); a[:k] *= np.linspace(0, 1, k); t = min(len(a), int(RATE * .12)); a[-t:] *= np.linspace(1, 0, t); return a
strip, marks, at = [np.zeros(int(RATE * .1))], {'groan': [], 'hiss': []}, .1
groans = parts(load(f'{src}/amb/darsycho__zombie-moans.ogg'))[:6] + [p for p in parts(load(f'{src}/amb/hungry-ghoul.ogg')) if len(p) > RATE * 1.5] + [load(f'{src}/amb/undead-{i}.ogg') for i in (1, 2)]
hisses = [load(f'{src}/zpack/zombies/zombie-{i}.wav') for i in (1, 4, 8, 16, 17, 18, 21)]
for kind, group in (('groan', groans), ('hiss', hisses)):
    for a in group:
        a = tidy(a.copy()); marks[kind].append([round(at, 3), round(len(a) / RATE, 3)]); strip += [a, np.zeros(int(RATE * .15))]; at += len(a) / RATE + int(RATE * .15) / RATE
def save(name, a, rate='72k', *extra):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-', *extra, '-b:a', rate, f'{out}/{name}.mp3'], input=(np.clip(a, -1, 1) * 32767).astype('<i2').tobytes(), check=True)
save('voices', np.concatenate(strip)); save('wind', load(f'{src}/amb/windy_ambiance.ogg'), '56k'); save('dread', load(f'{src}/amb/ambient_horror.ogg'), '64k')
open('src/world/game/voices.js', 'w', newline='\n').write('// Written by scripts/bake-sound.py: [start, length] in seconds of each voice in public/sound/voices.mp3\nexport const VOICES = ' + json.dumps(marks) + '\n')
print({k: len(v) for k, v in marks.items()}, round(at, 1), 's')
