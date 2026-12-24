# Сжатие геометрии: разности соседних значений, байты по плоскостям, gzip, base64.
# python3 tools/pack-model.py <старый model.js> <новый model.js>
import re, sys, base64, json, gzip, numpy as np
s = open(sys.argv[1]).read(); geo, _ = json.JSONDecoder().raw_decode(s[s.index('window.MANTIS_GEO=') + 18:])
b = base64.b64decode(re.search(r'MANTIS_BIN\s*=\s*"([^"]+)"', s).group(1)); out, meta = [], []
def delta(a, comps):
    a = a.astype(np.int64).reshape(-1, comps); d = np.diff(a, axis=0, prepend=np.zeros((1, comps), np.int64))
    d = ((d + 32768) % 65536 - 32768); z = np.where(d >= 0, d * 2, -d * 2 - 1).astype(np.uint16).T.reshape(-1)
    out.append((z & 255).astype(np.uint8).tobytes()); out.append((z >> 8).astype(np.uint8).tobytes())
for part, m, (p, n, a, x) in geo:
    P = np.frombuffer(b, np.int16, p[1], p[0]).reshape(-1, 3); N = np.frombuffer(b, np.int16, n[1], n[0]).reshape(-1, 3); A = np.frombuffer(b, np.uint8, a[1], a[0]); X = np.frombuffer(b, np.uint16, x[1], x[0])
    order = np.zeros(len(P), bool); new = np.full(len(P), -1); seq = []
    for v in X:
        if new[v] < 0: new[v] = len(seq); seq.append(v)
    seq = np.array(seq); delta(P[seq], 3); delta(np.round(N[seq] / 16), 3); out.append(A[seq].tobytes()); delta(new[X], 1); meta.append([part, m, len(seq), len(X)])
z = gzip.compress(b''.join(out), 9)
open(sys.argv[2], 'w').write('/* геометрия шаветки, упакована tools/pack-model.py */\nwindow.MANTIS_GEO=' + json.dumps(meta, ensure_ascii=False) + ';\nwindow.MANTIS_BIN="' + base64.b64encode(z).decode() + '";\n')
print(len(z), 'байт в архиве')
