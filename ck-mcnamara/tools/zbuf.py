# Z-buffered lateral view of the skull from +x (left side) or a given x-range → depth-coloured PNG + depth npy.
# usage: python3 tools/zbuf.py out.png z0 z1 y0 y1 k xmin xmax [name,z,y ...]
import json, sys, numpy as np
from PIL import Image, ImageDraw
H = json.load(open("assets/skull.json")); raw = open("assets/skull.bin", "rb").read()
ch = lambda n: (lambda c: np.frombuffer(raw[c["offset"]:c["offset"] + c["bytes"]], dtype=c["dtype"]).reshape(c["shape"]))(next(c for c in H["chunks"] if c["name"] == n))
P = ch("position").astype(float); idx = ch("index").reshape(-1, 3)
out, z0, z1, y0, y1, k, xmin, xmax = sys.argv[1], *map(float, sys.argv[2:9])
W, Hh = int((z1 - z0) * k), int((y1 - y0) * k)
D = np.full((Hh, W), -1e9); Nn = np.zeros((Hh, W))
T = P[idx]; c = T.mean(1)
keep = (c[:, 0] > xmin) & (c[:, 0] < xmax) & (c[:, 2] > z0 - 3) & (c[:, 2] < z1 + 3) & (c[:, 1] > y0 - 3) & (c[:, 1] < y1 + 3)
T = T[keep]
nrm = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-9
for t, nv in zip(T, nrm):
    u = (t[:, 2] - z0) * k; v = (y1 - t[:, 1]) * k
    a0, a1 = int(max(0, np.floor(u.min()))), int(min(W - 1, np.ceil(u.max())))
    b0, b1 = int(max(0, np.floor(v.min()))), int(min(Hh - 1, np.ceil(v.max())))
    if a1 < a0 or b1 < b0: continue
    gx, gy = np.meshgrid(np.arange(a0, a1 + 1) + 0.5, np.arange(b0, b1 + 1) + 0.5)
    den = (v[1] - v[2]) * (u[0] - u[2]) + (u[2] - u[1]) * (v[0] - v[2])
    if abs(den) < 1e-12: continue
    l0 = ((v[1] - v[2]) * (gx - u[2]) + (u[2] - u[1]) * (gy - v[2])) / den
    l1 = ((v[2] - v[0]) * (gx - u[2]) + (u[0] - u[2]) * (gy - v[2])) / den
    l2 = 1 - l0 - l1
    m = (l0 >= -1e-6) & (l1 >= -1e-6) & (l2 >= -1e-6)
    if not m.any(): continue
    x = l0 * t[0, 0] + l1 * t[1, 0] + l2 * t[2, 0]
    sub = D[b0:b1 + 1, a0:a1 + 1]; sn = Nn[b0:b1 + 1, a0:a1 + 1]
    upd = m & (x > sub)
    sub[upd] = x[upd]; sn[upd] = abs(nv @ np.array([0.75, 0.5, 0.43]))
valid = D > -1e8
dn = np.zeros_like(D); lo, hi = np.percentile(D[valid], [2, 98]); dn[valid] = np.clip((D[valid] - lo) / (hi - lo), 0, 1)
r = np.where(valid, 30 + 160 * dn + 60 * Nn * dn, 10); g = np.where(valid, 25 + 150 * dn + 60 * Nn * dn, 14); b = np.where(valid, 60 + 120 * (1 - dn) * 0.6 + 50 * Nn * dn, 24)
img = Image.fromarray(np.dstack([r, g, b]).clip(0, 255).astype(np.uint8)); dd = ImageDraw.Draw(img, "RGBA")
X = lambda z: (z - z0) * k; Y = lambda y: (y1 - y) * k
st = 5 if (z1 - z0) < 80 else 10
for z in range(int(z0 // st * st), int(z1) + 1, st):
    dd.line([(X(z), 0), (X(z), Hh)], fill=(0, 255, 255, 50 if z % 10 else 110)); dd.text((X(z) + 2, 2), str(z), fill=(0, 255, 255))
for y in range(int(y0 // st * st), int(y1) + 1, st):
    dd.line([(0, Y(y)), (W, Y(y))], fill=(255, 255, 0, 50 if y % 10 else 110)); dd.text((2, Y(y) - 12), str(y), fill=(255, 255, 0))
for s in sys.argv[9:]:
    nm, z, y = s.split(","); z, y = float(z), float(y)
    dd.ellipse([X(z) - 4, Y(y) - 4, X(z) + 4, Y(y) + 4], fill=(255, 0, 255)); dd.text((X(z) + 6, Y(y) - 14), nm, fill=(255, 0, 255))
img.save(out); np.save(out.replace(".png", ".npy"), D)
