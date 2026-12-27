"""Aliased spline rasteriser + height-field shading quantised to palette ramps."""
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from .palette import INK, R
BAYER = (np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])+.5)/16
SS = 4

def xf(pts, s=1, dx=0, dy=0, rot=0, sx=1):
    """scale / rotate(deg, clockwise on screen) / translate points, keeping corner flags"""
    c, n = np.cos(np.radians(rot)), np.sin(np.radians(rot)); out = []
    for p in pts:
        x, y = p[0]*s*sx, p[1]*s
        out.append((x*c-y*n+dx, x*n+y*c+dy)+tuple(p[2:]))
    return out

def spline(pts, closed=True, n=12):
    """Cardinal spline. A third tuple element (truthy) marks a hard corner."""
    N = len(pts); P = np.array([p[:2] for p in pts], float); T = np.zeros_like(P)
    for i, p in enumerate(pts):
        if len(p) > 2 and p[2]: continue
        a, b = P[(i-1) % N] if closed or i else P[i], P[(i+1) % N] if closed or i < N-1 else P[i]
        T[i] = (b-a)*.5
    out = []
    t = np.linspace(0, 1, n, endpoint=False)[:, None]
    for i in range(N if closed else N-1):
        j = (i+1) % N
        out.append((2*t**3-3*t**2+1)*P[i]+(t**3-2*t**2+t)*T[i]+(-2*t**3+3*t**2)*P[j]+(t**3-t**2)*T[j])
    if not closed: out.append(P[-1:])
    return np.concatenate(out)

class Spr:
    def __init__(s, w, h): s.w, s.h = w, h; s.a = np.zeros((h, w, 4), np.uint8)
    # ---------- masks
    def _ras(s, fn, q, pad=2):
        """supersample inside the shape's bounding box only, then threshold: crisp aliased edges"""
        out = np.zeros((s.h, s.w), bool); lo = np.floor(q.min(0)-pad).astype(int); hi = np.ceil(q.max(0)+pad).astype(int)+1
        x0, y0, x1, y1 = max(0, lo[0]), max(0, lo[1]), min(s.w, hi[0]), min(s.h, hi[1])
        if x1 <= x0 or y1 <= y0: return out
        w, h = x1-x0, y1-y0; im = Image.new("L", (w*SS, h*SS), 0); fn(ImageDraw.Draw(im), np.array([x0, y0]))
        out[y0:y1, x0:x1] = np.asarray(im, np.uint16).reshape(h, SS, w, SS).sum((1, 3)) >= 127*SS*SS; return out
    def poly(s, pts, smooth=True):
        q = spline(pts) if smooth else np.array([p[:2] for p in pts], float)
        return s._ras(lambda d, o: d.polygon([tuple((v-o)*SS) for v in q], fill=255), q)
    def ell(s, cx, cy, rx, ry, rot=0):
        t = np.linspace(0, 2*np.pi, 48, endpoint=False); c, n = np.cos(np.radians(rot)), np.sin(np.radians(rot))
        x, y = rx*np.cos(t), ry*np.sin(t)
        return s.poly(list(zip(cx+x*c-y*n, cy+x*n+y*c)), False)
    def rect(s, x, y, w, h):
        m = np.zeros((s.h, s.w), bool); m[max(0,int(y)):max(0,int(y+h)), max(0,int(x)):max(0,int(x+w))] = True; return m
    def stroke(s, pts, w=1, w2=None, smooth=True):
        """tapering stroke w -> w2; w<=1 uses thin single-pixel line"""
        q = spline(pts, False) if smooth and len(pts) > 2 else np.array([p[:2] for p in pts], float)
        if w <= 1 and w2 is None:
            im = Image.new("1", (s.w, s.h)); ImageDraw.Draw(im).line([tuple(np.floor(v)) for v in q], fill=1); return np.array(im)
        w2 = w if w2 is None else w2; L = np.linspace(0, 1, len(q))
        def f(d, o):
            for i in range(len(q)-1):
                k = max(int(np.hypot(*(q[i+1]-q[i]))*2), 1)
                for u in np.linspace(0, 1, k+1):
                    p = (q[i]+(q[i+1]-q[i])*u-o)*SS; r = (w+(w2-w)*(L[i]+(L[i+1]-L[i])*u))/2*SS
                    d.ellipse([p[0]-r, p[1]-r, p[0]+r, p[1]+r], fill=255)
        return s._ras(f, q, max(w, w2))
    # ---------- paint
    def fill(s, m, c, clip=None):
        if clip is not None: m = m & clip
        s.a[m, :3] = c; s.a[m, 3] = 255; return m
    def grad(s, m, ramp, t, dither=1.):
        """paint ramp by scalar field t in 0..1 with ordered dither"""
        n = len(ramp); b = np.tile(BAYER, (s.h//4+1, s.w//4+1))[:s.h, :s.w]
        i = np.clip(np.floor(np.clip(t, 0, .9999)*(n-1)+.5+(b-.5)*dither), 0, n-1).astype(int)
        s.a[m, :3] = np.array(ramp, np.uint8)[i][m]; s.a[m, 3] = 255; return m
    def shade(s, m, ramp, r=12, light=(-.55, -.65, .55), lo=0, hi=None, amb=0., dither=.0, folds=(), bumps=(), clip=None, gain=1., blur=1.2, clean=True, field=None):
        """inflate mask -> normals -> lambert -> palette ramp. folds: (pts,width,depth) creases/ridges; bumps: (cx,cy,rx,ry,height)"""
        if clip is not None: m = m & clip
        if not m.any(): return m
        # work on the bounding box only: keeps large scenes fast
        ys, xs = np.where(m); p = int(3*blur+6); y0, y1, x0, x1 = max(0, ys.min()-p), min(s.h, ys.max()+p+1), max(0, xs.min()-p), min(s.w, xs.max()+p+1)
        B_ = np.s_[y0:y1, x0:x1]; M = m[B_]
        d = nd.distance_transform_edt(np.pad(M, 1, mode='edge'))[1:-1, 1:-1]; k = np.clip(d/r, 0, 1); h = r*np.sqrt(1-(1-k)**2)
        yy, xx = np.mgrid[y0:y1, x0:x1]
        for cx, cy, rx, ry, A in bumps: h = h+A*np.exp(-((xx-cx)/rx)**2-((yy-cy)/ry)**2)
        for pts, w, A in folds: h = h-A*nd.gaussian_filter(s.stroke(pts, w, max(w*.4, 1))[B_].astype(float), max(w*.5, .8))
        h = nd.gaussian_filter(h, blur); gy, gx = np.gradient(h); L = np.array(light)/np.linalg.norm(light)
        v = (-gx*L[0]-gy*L[1]+L[2])/np.sqrt(gx*gx+gy*gy+1); v = np.clip(v*gain+amb, 0, 1)
        if field is not None: v = np.clip(v+(field[B_] if np.ndim(field) else field), 0, 1)
        hi = len(ramp)-1 if hi is None else hi; b = np.tile(BAYER, (s.h//4+1, s.w//4+1))[:s.h, :s.w][B_]
        i = np.clip(np.floor(lo+v*(hi-lo+.999)+(b-.5)*dither), lo, hi).astype(int)
        if clean and not dither: i = nd.median_filter(i, 3)
        s.a[B_][M, :3] = np.array(ramp, np.uint8)[i][M]; s.a[m, 3] = 255; return m
    # ---------- anatomical textures
    def trabecular(s, m, rot=80, seed=1, ramp=None, marrow=None):
        """cancellous bone: anisotropic pores following load direction"""
        ramp = ramp or R["bone"]; marrow = marrow or [R["muscle"][1], R["bone"][1]]
        n = np.random.default_rng(seed).standard_normal((s.h+80, s.w+80)); n = nd.gaussian_filter(n, (1.0, 3.0))
        n = nd.rotate(n, -rot, reshape=False, mode="wrap", order=1); n = n[40:40+s.h, 40:40+s.w]; n = n/n.std()
        s.fill(m, ramp[3]); s.fill(m & (n > .75), ramp[4]); s.fill(m & (n < -.6), ramp[2]); s.fill(m & (n < -1.25), marrow[1])
    def section(s, m, cortex=3, rot=80, seed=1, field=None):
        """cut bone: bright cortical shell around trabecular core"""
        s.fill(m, R["bone"][4]); d = nd.distance_transform_edt(np.pad(m, 1, mode='edge'))[1:-1, 1:-1]
        s.trabecular(m & (d > cortex), rot, seed); s.fill(m & (d > cortex) & (d <= cortex+1), R["bone"][2]); s.fill(m & (d <= cortex-1), R["bone"][5]); s.outline(m)
    def fibres(s, A, B, ramp=None, n=14, seed=1, w=None, tendon=0.):
        """muscle belly between two edge splines A and B (same direction), drawn fibre by fibre"""
        ramp = ramp or R["muscle"]; g = np.random.default_rng(seed); a, b = spline(A, False), spline(B, False); m = s.poly([tuple(p) for p in a]+[tuple(p) for p in b[::-1]], False)
        s.fill(m, ramp[1]); 
        for i, u in enumerate(np.linspace(.02, .98, n)):
            q = a+(b-a)*u; bell = 1-abs(u-.38)*1.5; k = int(np.clip(round(1.2+bell*2.6+g.normal(0, .55)), 1, 4))
            t0, t1 = sorted(g.uniform(0, 1, 2)); L = len(q); wd = w or max(1.5, np.hypot(*(b[L//2]-a[L//2]))/n*.9)
            s.fill(s.stroke([tuple(p) for p in q], wd, wd, False), ramp[k], m)
            if k > 1:
                c = q[int(t0*L*.6):int(t0*L*.6)+max(3, int((t1-t0)*L))]
                if len(c) > 2: s.fill(s.stroke([tuple(p) for p in c], 1, None, False), ramp[min(5, k+1)], m)
        if tendon:
            for i, u in enumerate(np.linspace(.05, .95, n)):
                q = a+(b-a)*u; k = int(len(q)*tendon*g.uniform(.5, 1.1)); 
                if k > 2: s.fill(s.stroke([tuple(p) for p in q[:k]], 1.6, 1, False), R["bone"][3+i % 3], m)
        s.outline(m); return m
    # ---------- edges
    def edge_in(s, m, dx, dy):
        """pixels of m whose neighbour at (dx,dy) is outside m: rim light / contact shade"""
        q = np.zeros_like(m); H, W = m.shape
        y0, y1, x0, x1 = max(0, -dy), min(H, H-dy), max(0, -dx), min(W, W-dx)
        q[y0:y1, x0:x1] = m[y0+dy:y1+dy, x0+dx:x1+dx]; return m & ~q
    def outline(s, m=None, c=INK, diag=False):
        """1px outline; m given: inner line around that mask, else outside of whole sprite"""
        st = np.ones((3, 3)) if diag else None
        if m is None: a = s.a[..., 3] > 0; s.fill(nd.binary_dilation(a, st) & ~a, c)
        else: s.fill(nd.binary_dilation(m, st) & ~m, c)
    def over(s, o, x=0, y=0, clip=None):
        x, y = int(round(x)), int(round(y)); X0, Y0, X1, Y1 = max(0, x), max(0, y), min(s.w, x+o.w), min(s.h, y+o.h)
        if X1 <= X0 or Y1 <= Y0: return
        src = o.a[Y0-y:Y1-y, X0-x:X1-x]; m = src[..., 3] > 0
        if clip is not None: m = m & clip[Y0:Y1, X0:X1]
        s.a[Y0:Y1, X0:X1][m] = src[m]
    def recolor(s, m, mp):
        """swap colours inside mask by dict, e.g. shadow overlay one ramp step down"""
        ys, xs = np.where(m & (s.a[..., 3] > 0))
        if not len(ys): return
        v = s.a[ys, xs, :3].astype(int); key = v[:, 0] << 16 | v[:, 1] << 8 | v[:, 2]; ks = np.array(sorted(c[0] << 16 | c[1] << 8 | c[2] for c in mp))
        tb = {c[0] << 16 | c[1] << 8 | c[2]: t for c, t in mp.items()}; to = np.array([tb[k] for k in ks], np.uint8)
        i = np.clip(np.searchsorted(ks, key), 0, len(ks)-1); hit = ks[i] == key; s.a[ys[hit], xs[hit], :3] = to[i[hit]]
    def darker(s, m, n=1):
        s.recolor(m, {r[i]: r[max(0, i-n)] for r in R.values() for i in range(len(r)-1, 0, -1)})
    def lighter(s, m, n=1):
        s.recolor(m, {r[i]: r[min(len(r)-1, i+n)] for r in R.values() for i in range(len(r)-1)})
    def img(s): return Image.fromarray(s.a, "RGBA")
    def save(s, p): s.img().save(p, optimize=True)
    @staticmethod
    def of(im):
        im = im.convert("RGBA"); o = Spr(*im.size); o.a = np.array(im); return o
