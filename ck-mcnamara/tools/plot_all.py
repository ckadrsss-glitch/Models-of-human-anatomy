# Lateral projection (or midsagittal slab) of skull + soft tissues with a mm grid → PNG, for landmark work.
# usage: python3 tools/plot_all.py out.png z0 z1 y0 y1 k [slab_halfwidth|0] [name,z,y ...]
import json, sys, numpy as np
from PIL import Image, ImageDraw
def load(stem):
    H = json.load(open(f"assets/{stem}.json")); raw = open(f"assets/{stem}.bin", "rb").read()
    ch = lambda n: (lambda c: np.frombuffer(raw[c["offset"]:c["offset"] + c["bytes"]], dtype=c["dtype"]).reshape(c["shape"]))(next(c for c in H["chunks"] if c["name"] == n))
    return ch("position"), ch("part"), ch("index").reshape(-1, 3)
out, z0, z1, y0, y1, k = sys.argv[1], *map(float, sys.argv[2:7]); hw = float(sys.argv[7]) if len(sys.argv) > 7 else 0
W, Hh = int((z1 - z0) * k), int((y1 - y0) * k)
img = Image.new("RGB", (W, Hh), (10, 14, 24)); d = ImageDraw.Draw(img, "RGBA")
X = lambda z: (z - z0) * k; Y = lambda y: (y1 - y) * k
SK = {0: (150, 150, 150, 255), 1: (220, 150, 170, 255), 2: (90, 200, 255, 255), 3: (255, 200, 60, 255)}
SO = {1: (255, 90, 90, 110), 2: (255, 150, 60, 140), 3: (80, 255, 120, 70), 4: (200, 80, 255, 50), 5: (255, 255, 0, 120), 6: (255, 255, 255, 150), 7: (0, 255, 255, 140), 8: (255, 80, 200, 90), 9: (255, 120, 120, 40), 10: (255, 60, 60, 60)}
for stem, cols in (("skull", SK), ("soft", SO)):
    P, part, idx = load(stem)
    for pk, col in cols.items():
        tri = idx[part[idx[:, 0]] == pk]
        if hw > 0: tri = tri[np.abs(P[tri].mean(1)[:, 0]) < hw]
        for a, b, c in tri:
            d.polygon([(X(P[a, 2]), Y(P[a, 1])), (X(P[b, 2]), Y(P[b, 1])), (X(P[c, 2]), Y(P[c, 1]))], fill=col)
for z in range(int(z0 // 10 * 10), int(z1) + 1, 10):
    d.line([(X(z), 0), (X(z), Hh)], fill=(0, 255, 255, 90 if z % 50 else 200)); d.text((X(z) + 2, 2), str(z), fill=(0, 255, 255))
for y in range(int(y0 // 10 * 10), int(y1) + 1, 10):
    d.line([(0, Y(y)), (W, Y(y))], fill=(255, 255, 0, 90 if y % 50 else 200)); d.text((2, Y(y) - 12), str(y), fill=(255, 255, 0))
for s in sys.argv[8:]:
    nm, z, y = s.split(","); z, y = float(z), float(y)
    d.ellipse([X(z) - 4, Y(y) - 4, X(z) + 4, Y(y) + 4], fill=(255, 0, 255)); d.text((X(z) + 6, Y(y) - 14), nm, fill=(255, 0, 255))
img.save(out)
