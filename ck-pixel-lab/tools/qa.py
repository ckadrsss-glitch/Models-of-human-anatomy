#!/usr/bin/env python3
"""Checks: exact 4x4 pixel blocks, master palette only, static temporal bone, rigid condyle, no bone overlap, delivery spec."""
import sys, pathlib, json, subprocess; R_ = pathlib.Path(__file__).resolve().parents[1]
sys.path[:0] = [str(R_/"engine/py"), str(R_/"episodes/ep01-jaw-locked/art")]
import numpy as np; from PIL import Image; from ckpx import PAL; import tmj as t
ok = True
def rep(n, c, d=""): global ok; ok &= bool(c); print(("PASS " if c else "FAIL ")+n, d)
key = lambda a: a[..., 0].astype(int) << 16 | a[..., 1].astype(int) << 8 | a[..., 2]
pal = np.array([c[0] << 16 | c[1] << 8 | c[2] for c in PAL])
bad = [p.name for p in (R_/"public/ep01").glob("*.png") if (lambda a: not np.isin(key(a)[a[..., 3] > 0], pal).all() or not np.isin(a[..., 3], (0, 255)).all())(np.array(Image.open(p).convert("RGBA")))]
rep("sprites use only the master palette, no partial alpha", not bad, bad or f"{len(PAL)} colours")
for p in sorted((R_/"out").glob("*KF*.png")):
    a = np.array(Image.open(p).convert("RGB")); n = a[::4, ::4]; rep(p.name, a.shape == (1920, 1080, 3) and (np.kron(n, np.ones((4, 4, 1), np.uint8)) == a).all() and np.isin(key(n), pal).all(), "1080x1920, 4x4 blocks, palette")
P = [t.pose("closed")]+[t.lerp_pose("closed", "open", i/7) for i in range(1, 8)]+[t.lerp_pose("open", "dislocated", i/5) for i in range(1, 6)]
T = t.temporal().a[..., 3] > 0; ov = [int((T & (t.mandible(p).a[..., 3] > 0)).sum()) for p in P]; rep("mandible never overlaps temporal bone", max(ov) == 0, ov)
fr = [np.array(Image.open(R_/f"public/ep01/tmj_{i:02d}.png")) for i in range(len(P))]; up = T
rep("temporal bone identical in every pose", all((f[up] == fr[0][up]).all() for f in fr))
crest = 178; c = [t.centre(p)[0] for p in P]; rep("closed: head in fossa, behind crest", c[0]+31 < crest, c[0]); rep("dislocated: whole head anterior to crest", c[-1]-28 > crest, f"centre {c[-1]} vs crest {crest}"); rep("dislocated: head rises in front of the eminence", t.centre(P[-1])[1] < t.centre(P[7])[1])
v = R_/"out/EP01_animatic_5s.mp4"
if v.exists():
    j = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", v])); s = j["streams"][0]; rep("animatic spec", (s["width"], s["height"], s["r_frame_rate"], s["nb_frames"], s["pix_fmt"], len(j["streams"])) == (1080, 1920, "30/1", "150", "yuv420p", 1), f"{int(j['format']['size'])/1e6:.1f} MB, silent")
v = R_/"out/EP01_film.mp4"
if v.exists():
    j = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", v])); s = next(x for x in j["streams"] if x["codec_type"] == "video"); n = int(s["nb_frames"]); mb = int(j["format"]["size"])/1e6
    rep("film spec", (s["width"], s["height"], s["r_frame_rate"], s["pix_fmt"]) == (1080, 1920, "30/1", "yuv420p") and 750 <= n <= 1050 and mb < 25, f"{n/30:.1f} s, {mb:.1f} MB, audio: {any(x['codec_type'] == 'audio' for x in j['streams'])}")
    g = lambda k: np.frombuffer(subprocess.check_output(["ffmpeg", "-v", "error", "-i", v, "-vf", f"select=eq(n\\,{k}),scale=270:480:flags=neighbor", "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]), np.uint8).astype(int)
    df = np.abs(g(0)-g(n-1)); rep("seamless loop: last frame = first frame", (df > 40).mean() < .002, f"mean diff {df.mean():.2f}/255")
sys.exit(not ok)
