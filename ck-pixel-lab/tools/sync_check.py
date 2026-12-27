#!/usr/bin/env python3
"""Measure sync in the FINISHED mp4: every cue against transients of its own audio track. usage: sync_check.py film.mp4 beatmap.json"""
import sys, json, subprocess, numpy as np, librosa
y = np.frombuffer(subprocess.check_output(["ffmpeg", "-v", "error", "-i", sys.argv[1], "-vn", "-ac", "1", "-ar", "22050", "-f", "f32le", "-"]), np.float32)
B = json.load(open(sys.argv[2])); on = librosa.onset.onset_detect(y=y, sr=22050, hop_length=256, units="time", delta=.04, wait=3); worst = 0
for n, t in B["cues"].items():
    f = round(t*B["fps"])/B["fps"]; d = (f-on[np.abs(on-f).argmin()])*1000; worst = max(worst, abs(d)); print(f"{n:18s} frame {round(t*30):4d}  {d:+6.0f} ms")
print("worst", round(worst), "ms")
