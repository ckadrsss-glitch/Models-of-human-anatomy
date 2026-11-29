# Painter's-algorithm lateral depth view (from +x, left side) of the skull, shaded by depth and facing → PNG.
# usage: python3 tools/plot_depth.py out.png z0 z1 y0 y1 k xmin [name,z,y ...]
import json, sys, numpy as np
from PIL import Image, ImageDraw
H = json.load(open("assets/skull.json")); raw = open("assets/skull.bin", "rb").read()
ch = lambda n: (lambda c: np.frombuffer(raw[c["offset"]:c["offset"] + c["bytes"]], dtype=c["dtype"]).reshape(c["shape"]))(next(c for c in H["chunks"] if c["name"] == n))
P = ch("position").astype(float); idx = ch("index").reshape(-1, 3)
out, z0, z1, y0, y1, k, xmin = sys.argv[1], *map(float, sys.argv[2:8])
W, Hh = int((z1 - z0) * k), int((y1 - y0) * k)
img = Image.new("RGB", (W, Hh), (10, 14, 24)); d = ImageDraw.Draw(img)
X = lambda z: (z - z0) * k; Y = lambda y: (y1 - y) * k
T = P[idx]; c = T.mean(1)
keep = (c[:, 0] > xmin) & (c[:, 2] > z0 - 5) & (c[:, 2] < z1 + 5) & (c[:, 1] > y0 - 5) & (c[:, 1] < y1 + 5)
T = T[keep]; c = c[keep]
n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
light = np.abs(n @ np.array([0.8, 0.45, 0.4]))
xs = c[:, 0]; xn = (xs - xs.min()) / (np.ptp(xs) + 1e-9)
for i in np.argsort(xs):
    v = int(40 + 200 * (0.35 * xn[i] + 0.65 * light[i]) * (0.4 + 0.6 * xn[i]))
    t = T[i]; d.polygon([(X(t[j, 2]), Y(t[j, 1])) for j in range(3)], fill=(v, v, int(v * 0.95)))
st = 5 if (z1 - z0) < 80 else 10
dd = ImageDraw.Draw(img, "RGBA")
for z in range(int(z0 // st * st), int(z1) + 1, st):
    dd.line([(X(z), 0), (X(z), Hh)], fill=(0, 255, 255, 60 if z % 10 else 130)); dd.text((X(z) + 2, 2), str(z), fill=(0, 255, 255))
for y in range(int(y0 // st * st), int(y1) + 1, st):
    dd.line([(0, Y(y)), (W, Y(y))], fill=(255, 255, 0, 60 if y % 10 else 130)); dd.text((2, Y(y) - 12), str(y), fill=(255, 255, 0))
for s in sys.argv[8:]:
    nm, z, y = s.split(","); z, y = float(z), float(y)
    dd.ellipse([X(z) - 4, Y(y) - 4, X(z) + 4, Y(y) + 4], fill=(255, 0, 255)); dd.text((X(z) + 6, Y(y) - 14), nm, fill=(255, 0, 255))
img.save(out)
