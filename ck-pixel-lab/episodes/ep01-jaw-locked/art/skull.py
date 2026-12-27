"""Lateral skull + mandible as separate pixel sprites, from the Z-Anatomy mesh already exported in this repository
(CC BY-SA 4.0). Orthographic, facing right; mandible is posed about the condyle."""
from hero import *
import json
from scipy import ndimage as nd
ROOT = pathlib.Path(__file__).resolve().parents[4]/"ck-skeletal-patterns/assets"
S = 1.5; Z0, Y0 = 26, -30; CX, CY_ = 135, 236          # mm -> px; view centre
CON = (7.8, -26.0)                                       # condylar axis (z, y) mm
def px(z, y): return CX+(z-Z0)*S, CY_-(y-Y0)*S
def load():
    H = json.load(open(ROOT/"skull.json")); raw = open(ROOT/"skull.bin", "rb").read()
    C = {c["name"]: np.frombuffer(raw[c["offset"]:c["offset"]+c["bytes"]], dtype=c["dtype"]).reshape(c["shape"]) for c in H["chunks"]}
    P = C["position"]; low = np.zeros(len(P), bool)
    for n, part, st, cnt in H["objects"]:
        z = P[st:st+cnt]; low[st:st+cnt] = "andib" in n or "ower" in n or "inferior" in n.lower() and "concha" not in n.lower()
    # teeth: assign by position below/above the occlusal plane if names do not tell
    return H, C, P, low
def render(w, h, sel, rot=0, dz=0, dy=0, C=None, P=None):
    T = C["index"].reshape(-1, 3); T = T[sel[T[:, 0]]]; Q = P.copy(); a = np.radians(rot)
    z, y = Q[:, 2]-CON[0], Q[:, 1]-CON[1]; Q[:, 2] = CON[0]+z*np.cos(a)+y*np.sin(a)+dz; Q[:, 1] = CON[1]-z*np.sin(a)+y*np.cos(a)+dy
    V = Q[T]; N = np.cross(V[:, 1]-V[:, 0], V[:, 2]-V[:, 0]); N /= np.linalg.norm(N, axis=1, keepdims=True)+1e-9
    ao = C["ao"].ravel()[T].mean(1)/255.; en = C["enamel"].ravel()[T[:, 0]] > 0; k = 2; W_, H_ = w*k, h*k; zb = np.full(W_*H_, -1e9); idx = np.full(W_*H_, -1)
    A2 = np.stack(px(V[..., 2], V[..., 1]), -1)*k; ext = np.max([np.hypot(*(A2[:, i]-A2[:, j]).T) for i, j in ((0, 1), (1, 2), (2, 0))], 0)
    nn = 2**np.ceil(np.log2(np.clip(ext*1.5, 2, 256))).astype(int)          # sample grid finer than the pixel pitch
    for g in np.unique(nn):
        F = np.where(nn == g)[0]; u, v = np.meshgrid(np.arange(g+1)/g, np.arange(g+1)/g); q = u+v <= 1.0001; u, v = u[q], v[q]
        for c in np.array_split(F, max(1, len(F)*len(u)//4_000_000)):
            p = V[c, 0][:, None]*(1-u-v)[None, :, None]+V[c, 1][:, None]*u[None, :, None]+V[c, 2][:, None]*v[None, :, None]; f = np.repeat(c, len(u)); p = p.reshape(-1, 3)
            X, Y = px(p[:, 2], p[:, 1]); xi, yi = np.floor(X*k).astype(int), np.floor(Y*k).astype(int); ok = (xi >= 0) & (xi < W_) & (yi >= 0) & (yi < H_)
            f, d, q_ = f[ok], -p[ok, 0], yi[ok]*W_+xi[ok]; o = np.argsort(d); q_, d, f = q_[o], d[o], f[o]; b = d > zb[q_]; zb[q_[b]] = d[b]; idx[q_[b]] = f[b]
    zb, idx = zb.reshape(H_, W_), idx.reshape(H_, W_); hole = (idx < 0) & nd.binary_closing(idx >= 0, iterations=2)
    if hole.any(): ii = nd.distance_transform_edt(idx < 0, return_distances=False, return_indices=True); idx[hole] = idx[ii[0][hole], ii[1][hole]]; zb[hole] = zb[ii[0][hole], ii[1][hole]]
    n = N[idx]; n[n[..., 0] > 0] *= -1; ok = (idx >= 0)[..., None]; n = np.where(ok, n, 0)
    wt = nd.gaussian_filter(ok.astype(float)[..., 0], 3)+1e-6; ns = np.stack([nd.gaussian_filter(n[..., i], 3)/wt for i in range(3)], -1); n = .4*n+.6*ns; n /= np.linalg.norm(n, axis=-1, keepdims=True)+1e-6
    L = np.array([-.42, .72, -.45]); L /= np.linalg.norm(L); xx = np.mgrid[:H_, :W_][1]/W_      # key light upper-left, falls off to the right
    li = np.clip(n@L, 0, 1)**1.25*.74+.25; li = li*(.3+.75*ao[idx]); li = nd.gaussian_filter(np.where(idx >= 0, li, .4), 1.0)
    return zb[::k, ::k], idx[::k, ::k] >= 0, li[::k, ::k], en[idx][::k, ::k] & (idx[::k, ::k] >= 0)
def sprite(w, h, sel, C, P, **kw):
    z, m, l, en = render(w, h, sel, C=C, P=P, **kw); o = Spr(w, h); n = 6; i = np.clip((l*n*1.02).astype(int), 0, n-1); i = nd.median_filter(i, 3)
    o.a[m, :3] = np.array(BN, np.uint8)[i][m]; o.a[m, 3] = 255; e = nd.binary_opening(en, np.ones((2, 2))); o.fill(e, BN[5]); o.fill(e & (l < .62), BN[4]); o.fill(e & (l < .42), BN[3])
    zz = np.where(m, z, -200); st = np.maximum(nd.maximum_filter(zz, 3)-zz, 0) > 7; o.fill(st & m, BN[0]); o.outline(); return o
def build(w=270, h=480, rot=0, dz=0, dy=0):
    H, C, P, low = load(); names = [(n, s, c) for n, p, s, c in H["objects"]]
    return sprite(w, h, ~low, C, P), sprite(w, h, low, C, P, rot=rot, dz=dz, dy=dy)
if __name__ == "__main__":
    H, C, P, low = load(); print([o[0] for o in H["objects"]][-30:], low.sum())
    u, l = sprite(270, 480, ~low, C, P), sprite(270, 480, low, C, P, rot=21, dz=18, dy=-2); o = Spr(270, 480); o.a[:] = NT[1]+(255,); o.over(l); o.over(u); 
    from PIL import Image
    im = Image.new("RGBA", (1080, 960)); im.paste(o.img().resize((540, 960), 0)); o.a[:] = NT[1]+(255,); o.over(sprite(270, 480, low, C, P)); o.over(u); im.paste(o.img().resize((540, 960), 0), (540, 0)); im.save(sys.argv[1])
