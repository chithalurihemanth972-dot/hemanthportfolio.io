"""Cuts the CC0 effect recordings into two strips: public/sound/fx.mp3 (one-shots) and loops.mp3 (sounds that go on).
   python -I scripts/bake-fx.py <folder with one sub-folder per OpenGameArt download>   (needs ffmpeg, scipy)"""
import subprocess, sys, json
import numpy as np
from scipy.signal import butter, sosfiltfilt
src, out, R = sys.argv[1], 'public/sound', 44100
def load(f, a=0, b=None):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{src}/{f}', '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)
    return x[int(a * R):int(b * R) if b else None]
def cut(x, kind, hz): return sosfiltfilt(butter(2, hz, kind, fs=R, output='sos'), x)
def loud(x, win=.05): n = max(1, int(R * win)); return np.sqrt(np.convolve(x ** 2, np.ones(n) / n, 'same')).max()
def level(x, to): return x * min(to / max(loud(x), 1e-6), .92 / max(abs(x).max(), 1e-6))
def shot(x, to=.22, tail=.04, lead=True):  # starts on the hit, ends in silence
    x = cut(x, 'high', 35)
    if lead: i = np.argmax(abs(x) > abs(x).max() * .06); x = x[max(0, i - int(R * .004)):]
    keep = np.nonzero(abs(x) > abs(x).max() * .004)[0][-1]; x = x[:keep + 1].copy(); k = int(R * .002); x[:k] *= np.linspace(0, 1, k); t = min(len(x) // 2, int(R * tail)); x[-t:] *= np.linspace(1, 0, t) ** 2
    return level(x, to)
MW, S2, BR, DR = '100-cc0-metal-and-wood-sfx/', '100-cc0-sfx-2/sfx100v2_', '75-cc0-breaking-falling-hit-sfx/bfh1_', 'door-open-door-close-set/qubodup-DoorSet/ogg/qubodup-Door'
CK, FT, ME, MI, TY = '10-clicks-and-switches/10 Clicks and Switches/click.', 'fantozzis-footsteps-grasssand-stone/Fantozzi-footsteps/ogg/Fantozzi-', 'mechanical-sounds/', 'metal-interactions/metal_interactions/metal_', 'typewriter-sounds/typewriter'
feet = [f'{s}{i}' for i in (1, 2, 3) for s in 'LR']
FX = {
    'click': [CK + f'{i}.ogg' for i in (4, 5, 6, 8)],
    'torch': ['light-switch-turn-on-and-off-sfx-0/light_switch_turn_on.mp3', 'light-switch-turn-on-and-off-sfx-0/light_switch_turn_off.mp3'],
    'bang': [MW + 'metal_slam_01.ogg', S2 + 'metal_hit_01.ogg', S2 + 'door_03.ogg', BR + 'metal_hit_02.ogg'],
    'boom': [BR + 'hit_02.ogg', DR + 'Close07.ogg', DR + 'Close04.ogg'],
    'bump': [S2 + 'hit_01.ogg', S2 + 'hit_02.ogg', BR + 'hit_06.ogg'],
    'scrap': [BR + 'metal_falling_01.ogg', MW + 'metal_falling_01.ogg', BR + 'metal_falling_02.ogg'],
    'sheet': [MW + 'metal_sheet_03.ogg', MW + 'metal_sheet_06.ogg', MW + 'metal_hit_03.ogg'],
    'latch': [ME + 'lightclunk1.wav', S2 + 'switch_01.ogg', S2 + 'switch_02.ogg', MI + 'button_press1.wav'],
    'lock': [MW + 'lock_open_01.ogg', S2 + 'lock_open_01.ogg', MW + 'metal_close_01.ogg'],
    'breaker': ['sfx-circuit-breaker/switch on.wav', 'sfx-circuit-breaker/switch off.wav'],
    'spark': ['electricity-sound-effects-0/spark.wav'],
    'stone': [f'{FT}Stone{f}.ogg' for f in feet], 'grit': [f'{FT}Sand{f}.ogg' for f in feet],
    'key': [TY + f'{i}.wav' for i in (6, 7, 1, 3)],
    'paper': ['10-book-page-flips/book_flip.4.ogg', '10-book-page-flips/book_flip.8.ogg', '10-book-page-flips/book_flip.6.ogg'],
    'medal': [MW + 'keys_04.ogg', S2 + 'metal_01.ogg', MW + 'keys_01.ogg'],
    'crow': ['crow-caw/crow_caw.wav'], 'thunder': [S2 + 'thunder_01.ogg'],
}
strip, marks, at = [np.zeros(int(R * .1))], {}, int(R * .1)
def add(name, x):
    global at
    marks.setdefault(name, []).append([round(at / R, 4), round(len(x) / R, 4)]); gap = np.zeros(int(R * .09)); strip.extend([x, gap]); at += len(x) + len(gap)
for name, files in FX.items():
    for f in files: add(name, shot(load(f), {'crow': .14, 'stone': .2, 'grit': .16}.get(name, .22)))
beat = load('heartbeat-sounds/heartbeat_slow_0.wav'); add('beat', shot(beat[int(.86 * R):int(1.5 * R)], .3))
add('ratchet', shot(load('chain-winch-sounds/winch - Marker #2.wav', .3, .42), .2, .02)); add('ratchet', shot(load('chain-winch-sounds/winch - Marker #2.wav', .48, .6), .2, .02))
add('slide', shot(load('elevatordoor/elevator_door.wav', 0, 2), .16, .5, False)); shut = shot(load('old-elevator-door/old_elevator_door.mp3', .6), .26, .4, False); add('shut', shut); hit = int(np.argmax(abs(shut))) / R
# Sounds that go on: the end is folded into the start, then the strip carries a little of the loop on both sides, so the join is silent.
def ring(x, to, fade=.6): x = x - x.mean(); n = int(R * fade); w = np.sqrt(np.linspace(0, 1, n)); y = x[:-n].copy(); y[:n] = y[:n] * w + x[-n:] * w[::-1]; return y * min(to / np.sqrt((y ** 2).mean()), .9 / abs(y).max())
hum, air = ring(load(S2 + 'loop_machine_01.ogg'), .08), ring(load(S2 + 'loop_ambient_04.ogg'), .05)
crackle = cut(load('fireplace-sound-loop/fire.wav', 2, 16), 'high', 250); near = load('fire-crackling/fire-1.wav'); fire = crackle / np.sqrt((crackle ** 2).mean()) * .05
for i in range(4): j = int((.4 + i * 3.4) * R); fire[j:j + len(near)] += (near * np.hanning(len(near)) ** .3)[:len(fire) - j] * .9 * (1 - i * .12)
soft = 4.5 * np.sqrt((fire ** 2).mean()); fire = np.tanh(fire / soft) * soft  # no pop louder than a voice
LOOPS = {'hum': hum, 'air': air, 'fire': ring(fire, .08), 'static': ring(load('radio-noise-1/radio_noise_loop.wav', 4, 11), .1), 'motor': ring(cut(load(S2 + 'loop_machine_04.ogg'), 'low', 2600), .14), 'generator': ring(load('generator-loop/loop_generator_1.mp3', .1, 5.2), .16), 'engine': ring(load('engine-sounds2/engine_sound.mp3', 3, 9), .14), 'surf': ring(load(S2 + 'loop_water_02.ogg'), .1)}
belt, rings, p, pad = [], {}, 0, int(R * .12)
for n, x in LOOPS.items(): rings[n] = [round((p + pad) / R, 5), round(len(x) / R, 5)]; belt += [x[-pad:], x, x[:pad]]; p += len(x) + 2 * pad
def save(name, a, rate): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-b:a', rate, f'{out}/{name}.mp3'], input=np.clip(a, -.98, .98).astype('<f4').tobytes(), check=True)
save('fx', np.concatenate(strip), '96k'); save('loops', np.concatenate(belt), '72k')
open('src/world/game/fx.js', 'w', newline='\n').write('// Written by scripts/bake-fx.py: [start, length] in seconds inside public/sound/fx.mp3 and loops.mp3\nexport const FX = ' + json.dumps(marks) + '\nexport const LOOPS = ' + json.dumps(rings) + f'\nexport const SHUT_HIT = {hit:.2f} // seconds into "shut" when the doors meet\n')
print(round(at / R, 1), 's fx;', round(p / R, 1), 's loops; shut hits at', round(hit, 2))
for n, l in marks.items(): print(n, [(m[1], round(float(loud(np.concatenate(strip)[int(m[0] * R):int((m[0] + m[1]) * R)])), 2)) for m in l])
