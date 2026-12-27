#!/usr/bin/env python3
"""V2 checks. usage: qa_v2.py art | film   (independent: run both at once)"""
import sys, json, pathlib, subprocess, numpy as np; R_ = pathlib.Path(__file__).resolve().parents[1]; ok = True
def rep(n, c, d=""): global ok; ok &= bool(c); print(("PASS " if c else "FAIL ")+n, d)
if sys.argv[1] == "art":
    sys.path[:0] = [str(R_/"episodes/ep01-jaw-locked"/p) for p in ("v2/art", "art")]; from PIL import Image; import tmj2 as t; from ckpx import PAL
    key = lambda a: a[..., 0].astype(int) << 16 | a[..., 1].astype(int) << 8 | a[..., 2]; pal = [c[0] << 16 | c[1] << 8 | c[2] for c in PAL]; bad = []
    for p in (R_/"public/ep01/v2").glob("*.png"): a = np.array(Image.open(p).convert("RGBA")); bad += [p.name] if not np.isin(key(a)[a[..., 3] > 0], pal).all() or not np.isin(a[..., 3], (0, 255)).all() else []
    rep("V2 sprites: master palette, no partial alpha", not bad, bad)
    P = t.path(); seq = P["down"]+P["back"]+P["home"]; T = t.temporal2().a[..., 3] > 0
    ov = [int((T & (t.mandible(p).a[..., 3] > 0)).sum()) for p in seq+t.struggle()]; rep("mandible never enters the temporal bone (reduction + spasm)", max(ov) == 0, max(ov))
    fr = [np.array(Image.open(q)) for q in sorted((R_/"public/ep01/v2").glob("[jr]_*.png"))+sorted((R_/"public/ep01/v2").glob("st_*.png"))]; rep("temporal bone identical in all sections", all((f[T] == fr[0][T]).all() for f in fr), len(fr))
    c = np.array([t.centre(p) for p in seq]); d = len(P["down"])-1; b = d+len(P["back"])
    rep("step 1 is DOWN", c[d, 1]-c[0, 1] > 25 and abs(c[d, 0]-c[0, 0]) < 5, f"dy {c[d,1]-c[0,1]:.0f}px, dx {c[d,0]-c[0,0]:.0f}px"); rep("step 2 is BACK", c[d, 0]-c[b, 0] > 60 and abs(c[b, 1]-c[d, 1]) < 5, f"dx {c[b,0]-c[d,0]:.0f}px")
    x = np.abs(c[:, 0]-t.CREST_X) < 30; rep("condyle clears the crest while passing under it", (c[x, 1]-25 > t.CREST_Y).all(), f"min gap {(c[x,1]-25-t.CREST_Y).min():.0f}px"); rep("ends exactly in the physiological closed pose", seq[-1] == t.pose("closed")); rep("chin rocks up during distraction", seq[d][1] < seq[0][1])
else:
    v = R_/"out/EP01_film_V2.mp4"; j = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", v])); s = next(x for x in j["streams"] if x["codec_type"] == "video"); n = int(s["nb_frames"]); mb = int(j["format"]["size"])/1e6
    rep("film spec", (s["width"], s["height"], s["r_frame_rate"], s["pix_fmt"]) == (1080, 1920, "30/1", "yuv420p") and 750 <= n <= 1050 and mb < 25 and len(j["streams"]) == 2, f"{n/30:.1f} s, {mb:.1f} MB, with audio")
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", v, "-vf", "scale=270:480:flags=neighbor", "-f", "rawvideo", "-pix_fmt", "gray", "-"]); F = np.frombuffer(raw, np.uint8).reshape(-1, 480, 270).astype(np.int16)
    df = np.abs(F[0]-F[-1]); rep("seamless loop", (df > 40).mean() < .002, f"mean diff {df.mean():.2f}/255")
    m = np.abs(np.diff(F, axis=0)).mean((1, 2)); still = (m < .25).astype(int); run = best = at = 0
    for i, q in enumerate(still): run = run+1 if q else 0; best, at = (run, i) if run > best else (best, at)
    rep("no dead hold longer than 1 s", best <= 30, f"longest {best} frames, ends at {at/30:.2f} s"); rep("no black frames", F.mean((1, 2)).min() > 8, f"darkest {F.mean((1,2)).min():.0f}")
sys.exit(not ok)
