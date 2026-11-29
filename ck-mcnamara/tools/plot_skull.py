# Skull-only lateral projection (full or midline slab), coloured per bone, for landmark work.
# usage: python3 tools/plot_skull.py out.png z0 z1 y0 y1 k slab "Bone A,Bone B|..." [name,z,y ...]
import json, sys, numpy as np
from PIL import Image, ImageDraw
H = json.load(open("assets/skull.json")); raw = open("assets/skull.bin", "rb").read()
ch = lambda n: (lambda c: np.frombuffer(raw[c["offset"]:c["offset"] + c["bytes"]], dtype=c["dtype"]).reshape(c["shape"]))(next(c for c in H["chunks"] if c["name"] == n))
P = ch("position"); idx = ch("index").reshape(-1, 3)
out, z0, z1, y0, y1, k, hw = sys.argv[1], *map(float, sys.argv[2:8]); groups = sys.argv[8].split("|")
W, Hh = int((z1 - z0) * k), int((y1 - y0) * k)
img = Image.new("RGB", (W, Hh), (10, 14, 24)); d = ImageDraw.Draw(img, "RGBA")
X = lambda z: (z - z0) * k; Y = lambda y: (y1 - y) * k
pal = [(200,200,200,140),(255,120,120,140),(90,200,255,140),(255,210,60,140),(120,255,120,140),(255,120,255,140)]
ob = {o[0]: o for o in H["objects"]}
for gi, g in enumerate(groups):
    for n in g.split(","):
        for nm in [n] if n in ob else [m for m in ob if m.startswith(n)]:
            _, _, b, nv = ob[nm]
            tri = idx[(idx[:, 0] >= b) & (idx[:, 0] < b + nv)]
            if hw > 0: tri = tri[np.abs(P[tri].mean(1)[:, 0]) < hw]
            for a, bb, c in tri: d.polygon([(X(P[a, 2]), Y(P[a, 1])), (X(P[bb, 2]), Y(P[bb, 1])), (X(P[c, 2]), Y(P[c, 1]))], fill=pal[gi % len(pal)])
st = 5 if (z1 - z0) < 60 else 10
for z in range(int(z0 // st * st), int(z1) + 1, st):
    d.line([(X(z), 0), (X(z), Hh)], fill=(0, 255, 255, 70 if z % 10 else 160)); d.text((X(z) + 2, 2), str(z), fill=(0, 255, 255))
for y in range(int(y0 // st * st), int(y1) + 1, st):
    d.line([(0, Y(y)), (W, Y(y))], fill=(255, 255, 0, 70 if y % 10 else 160)); d.text((2, Y(y) - 12), str(y), fill=(255, 255, 0))
for s in sys.argv[9:]:
    nm, z, y = s.split(","); z, y = float(z), float(y)
    d.ellipse([X(z) - 4, Y(y) - 4, X(z) + 4, Y(y) + 4], fill=(255, 0, 255)); d.text((X(z) + 6, Y(y) - 14), nm, fill=(255, 0, 255))
img.save(out)
