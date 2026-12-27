#!/usr/bin/env python3
"""Music -> beatmap.json (Librosa). Finds real onsets, bass accents and section changes, then snaps every scripted cue
to an actual accent. No fixed BPM is assumed: tempo is reported only as information.
usage: analyze_audio.py AUDIO EPISODE_DIR [--start s] [--duration s]   needs EPISODE_DIR/cues.script.json"""
import argparse, json, pathlib, shutil, sys
import numpy as np, librosa
ap = argparse.ArgumentParser(); ap.add_argument("audio"); ap.add_argument("episode"); ap.add_argument("--start", type=float, default=0); ap.add_argument("--duration", type=float); ap.add_argument("--cues", default="cues.script.json"); a = ap.parse_args()
FPS, HOP = 30, 256; ep = pathlib.Path(a.episode)
y, sr = librosa.load(a.audio, sr=22050, mono=True, offset=a.start, duration=a.duration); dur = len(y)/sr
if dur < 25: print(f"warning: clip is {dur:.1f}s, the episode needs 25-35s", file=sys.stderr)
mel = librosa.power_to_db(librosa.feature.melspectrogram(y=y, sr=sr, hop_length=HOP, n_mels=96, fmax=8000)); f = librosa.mel_frequencies(n_mels=96, fmax=8000)
def peaks(env, delta):
    env = env/(env.max()+1e-9); i = librosa.util.peak_pick(env, pre_max=6, post_max=6, pre_avg=30, post_avg=30, delta=delta, wait=9)
    return [(float(librosa.frames_to_time(k, sr=sr, hop_length=HOP)), float(env[k])) for k in i]
# bass uses linear low-band energy rise, so hiss or hats leaking below 150 Hz do not count as kicks
low = np.sqrt(librosa.db_to_power(mel[f < 150]).sum(0)); low_env = np.maximum(0, np.diff(low, prepend=low[:1])); low_env += np.maximum(0, np.roll(low_env, -1))
full = peaks(librosa.onset.onset_strength(S=mel, sr=sr), .06); bass = [p for p in peaks(low_env, .12) if p[1] > .2]
ev = [dict(t=round(t, 3), strength=round(s, 3), band="bass") for t, s in bass]+[dict(t=round(t, 3), strength=round(s*.8, 3), band="full") for t, s in full if all(abs(t-b) > .05 for b, _ in bass)]
ev.sort(key=lambda e: e["t"])
if not ev: sys.exit("no musical accents found in this clip")
# sections: chroma + timbre agglomerative boundaries
C = np.vstack([librosa.util.normalize(librosa.feature.chroma_cqt(y=y, sr=sr, hop_length=1024), axis=0), librosa.util.normalize(librosa.feature.mfcc(y=y, sr=sr, hop_length=1024), axis=0)])
k = max(2, min(8, int(dur//4))); tr = librosa.frames_to_time(librosa.segment.agglomerative(C, k), sr=sr, hop_length=1024).tolist()[1:]
script = json.loads((ep/a.cues).read_text())["cues"]      # [{name, at (0..1 of the edit), weight, band?}] in order
# order-preserving assignment (dynamic programming): strong cues -> strong accents, minimal drift, one accent per cue
n, m = len(script), len(ev)
if m < n: sys.exit(f"only {m} accents for {n} cues: use a longer or more rhythmic fragment")
INF = 1e9; D = np.full((n, m), INF); B = np.zeros((n, m), int)
def cost(c, e):
    if "t" in c: return abs(e["t"]-c["t"])*20          # directed cue: nearest real transient
    return abs(e["t"]-c["at"]*dur)*1.0+c["weight"]*(1-e["strength"])*2.2+(.6 if c.get("band") and c["band"] != e["band"] else 0)
for i, c in enumerate(script):
    best, arg = INF, -1
    for j, e in enumerate(ev):
        if i and j and D[i-1, j-1] < best: best, arg = D[i-1, j-1], j-1
        if i == 0: D[i, j] = cost(c, e)
        elif arg >= 0: D[i, j] = best+cost(c, e); B[i, j] = arg
j = int(D[-1].argmin()); pick = [0]*n
for i in range(n-1, -1, -1): pick[i] = j; j = B[i, j]
tempo = float(np.atleast_1d(librosa.feature.tempo(y=y, sr=sr))[0])
pub = pathlib.Path(__file__).resolve().parents[1]/"public/audio"; pub.mkdir(parents=True, exist_ok=True); src = pathlib.Path(a.audio).resolve()
if src.parent != pub: shutil.copy(src, pub/src.name)          # git-ignored: music is never committed
out = dict(source=src.name, start=a.start, fps=FPS, duration=round(dur, 3), tempo_estimate=round(tempo, 1), cues={c["name"]: ev[p]["t"] for c, p in zip(script, pick)}, onsets=ev, transitions=[round(t, 3) for t in tr])
(ep/"beatmap.json").write_text(json.dumps(out, indent=1)); print(f"{len(bass)} bass / {len(full)} full-band accents, {len(tr)} transitions, {n} cues snapped -> {ep/'beatmap.json'}")
