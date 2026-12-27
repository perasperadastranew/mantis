"""Собирает media/sound.mp3: чистые куски звуков подряд, начала и длины печатает для app.js.
python3 tools/sounds.py папка_с_wav"""
import sys, wave, subprocess, os, json
import numpy as np
src, R = sys.argv[1], 48000
CUT = dict(slash=(1.30, 2.0, .9), paper=(1.48, 1.98, .8), paper2=(.12, .46, .8), click=(.135, .40, .9), open=(1.2, 1.5, .85), tick=(.088, .136, .8), part=(.93, 1.85, .9), zap=(.0, .62, .6), foam=(.3, 3.7, .6))
def load(n):
    w = wave.open(f'{src}/{n}.wav'); d = np.frombuffer(w.readframes(w.getnframes()), {2: '<i2', 4: '<i4'}.get(w.getsampwidth(), 'u1'))
    if w.getsampwidth() == 3: b = d.reshape(-1, 3).astype(np.int32); d = (b[:, 0] | b[:, 1] << 8 | b[:, 2] << 16); d = np.where(d >= 1 << 23, d - (1 << 24), d)
    return d.astype(float) / 2 ** (w.getsampwidth() * 8 - 1)
out, at, t = [np.zeros(int(.1 * R))], {}, .1
for n, (a, b, peak) in CUT.items():
    x = load('paper' if n == 'paper2' else n)[int(a * R):int(b * R)].copy()
    if n == 'foam': f = int(.4 * R); k = np.linspace(0, 1, f); x[:f] = x[:f] * np.sqrt(k) + x[-f:] * np.sqrt(1 - k); x = x[:-f]; x = np.tanh(x / np.std(x) * .22)  # петля без шва
    else: i, o = int(.003 * R), int(min(.09, (b - a) * .35) * R); x[:i] *= np.linspace(0, 1, i); x[-o:] *= np.linspace(1, 0, o) ** 2
    x *= peak / abs(x).max(); at[n] = [round(t, 3), round(len(x) / R, 3)]
    gap = np.zeros(int(.12 * R)); out += [x, gap]; t += (len(x) + len(gap)) / R
d = (np.concatenate(out) * 32767).astype('<i2')
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'media', 'sound.mp3')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(R), '-ac', '1', '-i', '-', '-b:a', '96k', root], input=d.tobytes(), check=True)
print(json.dumps(at), os.path.getsize(root))
