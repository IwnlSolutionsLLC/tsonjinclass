#!/usr/bin/env python3
"""Music bed + sound effects for "Анар-Эрдэнийн түүх", ducked under the voice.

    python3 audio.py <engine>/stories/anar/timeline.json <engine>/public/captions out/bed.wav

The voice itself is rendered by Remotion; this only writes the bed. Mix afterwards (README).
"""
import json
import pathlib
import sys
import wave

import numpy as np

SR = 48000
TL = json.load(open(sys.argv[1]))
CAP = pathlib.Path(sys.argv[2])
OUT = sys.argv[3]
FPS = TL["fps"]
LEN = TL["len"]
START = [TL["lead"]]
for l, g in LEN:
    START.append(START[-1] + l + g)
TOTAL = START[len(LEN)] + TL["tail"]
D = TOTAL / FPS
N = int(D * SR)
t = np.arange(N) / SR
L = np.zeros(N)
R = np.zeros(N)
WORDS = [json.load(open(CAP / f"anar-{i + 1:02d}.json")) for i in range(len(LEN))]


def st(n):
    return START[n - 1] / FPS


def en(n):
    return (START[n - 1] + LEN[n - 1][0]) / FPS


def wf(n, i):
    w = WORDS[n - 1]
    return st(n) + w[min(i, len(w) - 1)]["startMs"] / 1000


def keys(pts, tt=t):
    xs, ys = zip(*pts)
    return np.interp(tt, xs, ys)


def band(n, lo, hi, seed, order=2):
    x = np.random.default_rng(seed).standard_normal(n)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    H = np.ones_like(f)
    if lo > 0:
        H *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** (2 * order))
    if hi:
        H *= 1 / np.sqrt(1 + (f / hi) ** (2 * order))
    y = np.fft.irfft(X * H, n)
    return y / (np.std(y) + 1e-12)


def tone(freq, dur, decay=None, attack=0.002, fend=None):
    n = max(1, int(dur * SR))
    tt = np.arange(n) / SR
    ph = 2 * np.pi * (np.cumsum(freq * (fend / freq) ** (tt / dur)) / SR if fend else freq * tt)
    env = np.minimum(1.0, tt / max(attack, 1e-4))
    if decay:
        env = env * np.exp(-tt / decay)
    return np.sin(ph) * env


def place(sig, t0, gain=1.0, pan=0.0):
    i0 = int(round(t0 * SR))
    if i0 >= N or len(sig) == 0:
        return
    if i0 < 0:
        sig, i0 = sig[-i0:], 0
    s = sig[: N - i0]
    L[i0 : i0 + len(s)] += s * np.cos((pan + 1) * np.pi / 4) * gain
    R[i0 : i0 + len(s)] += s * np.sin((pan + 1) * np.pi / 4) * gain


# ---------- music: 100 bpm, chord per bar; mood follows the story ----------
BPM = 100
beat = 60 / BPM
bar = 4 * beat
# I–V–vi–IV in C (hopeful) / vi–IV–I–V darker voicing in the failure part
HOPE = [[261.63, 329.63, 392.0], [196.0, 246.94, 293.66], [220.0, 261.63, 329.63], [174.61, 220.0, 261.63]]
SAD = [[220.0, 261.63, 329.63], [174.61, 220.0, 261.63], [196.0, 246.94, 293.66], [164.81, 196.0, 246.94]]
sad_span = (st(8), en(11))
mus = np.zeros(N)
bass = np.zeros(N)
nb = int(bar * SR)
k = np.arange(nb) / SR
benv = np.minimum(1, k / 0.08) * np.exp(-k / (bar * 0.9))
for b in range(int(D / bar) + 1):
    t0 = b * bar
    chords = SAD if sad_span[0] <= t0 < sad_span[1] else HOPE
    ch = chords[b % 4]
    y = sum(sum(np.sin(2 * np.pi * f * h * k) / h**1.7 for h in range(1, 5)) for f in ch)
    seg = y / 6 * np.minimum(1, k / 0.25) * np.minimum(1, (bar - k) / 0.25)
    i0 = int(t0 * SR)
    mus[i0 : i0 + nb] += seg[: max(0, N - i0)]
    bl = (np.sin(2 * np.pi * ch[0] / 2 * k) + 0.4 * np.sin(2 * np.pi * ch[0] * k)) * benv
    bass[i0 : i0 + nb] += bl[: max(0, N - i0)]
# pulse: kick on beats + offbeat hat, enters after the hook, drops out in the failure, big at the end
drums = np.zeros(N)
kick = tone(110, 0.35, decay=0.09, fend=45)
hat = band(int(0.05 * SR), 6000, 0, 3) * np.exp(-np.arange(int(0.05 * SR)) / SR / 0.012)
bt = 0.0
while bt < D:
    i0 = int(bt * SR)
    s = kick[: N - i0]
    drums[i0 : i0 + len(s)] += s
    i1 = int((bt + beat / 2) * SR)
    if i1 < N:
        h = hat[: N - i1]
        drums[i1 : i1 + len(h)] += h * 0.25
    bt += beat
drum_lvl = keys([(0, 0), (st(1), 0.55), (st(5) - 0.2, 0.55), (st(5), 0), (st(6), 0), (st(6) + 0.5, 0.4), (st(8), 0.4), (st(8) + 0.3, 0), (en(11), 0), (st(12), 0.45), (st(13), 0.6), (st(17), 0.6), (st(17) + 0.4, 0.15), (en(17), 0.15), (st(18), 0.6), (st(21), 0.7), (D - 1.5, 0.7), (D, 0)])
mus_lvl = keys([(0, 0.6), (st(5), 0.9), (en(5) + 0.4, 0.6), (st(8), 0.55), (en(11), 0.55), (st(13), 0.75), (st(21), 0.9), (D - 1.2, 0.9), (D, 0)])
bed = (mus * 0.16 + bass * 0.10) * mus_lvl + drums * 0.22 * drum_lvl
L += bed
R += bed

# ---------- SFX ----------
def whoosh(t0, g=0.10, dur=0.45, seed=0):
    n = int(dur * SR)
    e = np.sin(np.pi * np.arange(n) / n) ** 2
    place(band(n, 400, 5000, seed) * e, t0 - dur * 0.6, g)


def hit(t0, g=0.35):
    place(tone(70, 0.8, decay=0.22, fend=38), t0, g)
    place(band(int(0.15 * SR), 1500, 9000, 9) * np.exp(-np.arange(int(0.15 * SR)) / SR / 0.04), t0, g * 0.3)


def ding(t0, g=0.08):
    for j, f in enumerate((1046.5, 1318.5, 1568.0)):
        place(tone(f, 1.0, decay=0.35), t0 + j * 0.06, g, pan=0.2)


def typing(t0, t1, seed):
    rr = np.random.default_rng(seed)
    x = t0
    while x < t1:
        n = int(0.025 * SR)
        place(band(n, 1500, 7000, int(rr.integers(1e6))) * np.exp(-np.arange(n) / SR / 0.006), x, 0.05, pan=rr.uniform(-0.3, 0.3))
        x += rr.uniform(0.07, 0.16)


# big text / stamps / milestones (match AnarStory.tsx)
for at in (2 / FPS, wf(2, 3), wf(3, 1), wf(10, 1), wf(13, 3), wf(18, 13), wf(20, 2), wf(21, 12)):
    whoosh(at, seed=int(at * 10))
    hit(at, 0.28)
hit(wf(8, 9), 0.18)
hit(wf(4, 3), 0.4)  # hook: ХААСАН stamp on the first project
hit(wf(10, 14), 0.45)  # ХААСАН stamp
place(tone(220, 1.2, decay=0.5, fend=110), wf(10, 14) + 0.05, 0.08)
for at in (wf(8, 1), wf(13, 13), st(15), wf(18, 13), wf(20, 5)):
    ding(at)
# typing under laptop shots
typing(wf(3, 5), wf(3, 8), 1)
typing(wf(3, 8), wf(3, 8) + 1.2, 2)
typing(st(10), wf(10, 11), 3)
typing(st(18), wf(18, 12), 4)
# paper stamps
for at in (st(2) + 0.25, wf(2, 2) + 0.6, wf(20, 5) + 0.6):
    hit(at, 0.2)
# crowd cheer on stage launch
c0 = st(16) + (en(16) - st(16)) * 0.45
nc = int(3.0 * SR)
cheer = sum(band(nc, 400 + 300 * j, 2500 + 400 * j, 40 + j) for j in range(4)) * keys([(0, 0), (0.3, 1), (2.0, 0.8), (3.0, 0)], np.arange(nc) / SR)
place(cheer / 4, c0, 0.10, pan=-0.2)
place(cheer / 4, c0 + 0.02, 0.10, pan=0.2)
# cash pings when paying classmates / funding
for j in range(3):
    place(tone(2093, 0.3, decay=0.08) + 0.5 * tone(2637, 0.3, decay=0.08), st(9) + (en(9) - st(9)) * (0.28 + j * 0.22), 0.05)
place(tone(2093, 0.3, decay=0.08), wf(14, 4) + 1.0, 0.05)

# ---------- duck under voice (~10 dB) ----------
spans = [(st(n) - 0.05, en(n) + 0.05) for n in range(1, len(LEN) + 1)]
duck = np.ones(N)
for a, b in spans:
    duck = np.minimum(duck, 1 - 0.68 * keys([(0, 0), (max(0, a - 0.15), 0), (a, 1), (b, 1), (b + 0.35, 0), (D + 1, 0)]))
L *= duck
R *= duck
peak = max(np.max(np.abs(L)), np.max(np.abs(R)))
if peak > 0.95:
    L *= 0.95 / peak
    R *= 0.95 / peak
pcm = (np.stack([L, R], 1) * 32767).astype("<i2")
with wave.open(OUT, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print(f"bed {D:.2f}s -> {OUT}")
