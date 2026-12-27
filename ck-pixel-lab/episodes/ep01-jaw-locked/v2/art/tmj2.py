"""V2 joint section: V1 geometry and static temporal bone, finer histology, muscle tone, and the reduction path.
Path = condyle first DOWN (clears the crest), then BACK beneath it, then UP into the fossa. Points are (x, y, rotation) of the condyle."""
import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2]/"art"))
from tmj import *
import tmj as t1
from PIL import Image
CREST_X, CREST_Y = 178, 240
def at_y(x, y, rot, disc):
    """pose tuple whose condylar centre sits at height y"""
    return (x, rot, y-t1.centre((x, rot, 0, disc))[1], disc)
REST = t1.pose("dislocated"); Y0 = float(t1.centre(REST)[1]); HOME = t1.pose("closed"); YH = float(t1.centre(HOME)[1]); YD = 290.
s_ = lambda u: u*u*(3-2*u)
def path():
    down = [at_y(229-3*s_(i/7), Y0+(YD-Y0)*s_(i/7), 25-5*s_(i/7), 38-4*i/7) for i in range(8)]
    back = [at_y(226-78*s_(i/9), YD-(2*i/9), 20-4*s_(i/9), 34-18*i/9) for i in range(1, 10)]
    home = [at_y(148-48*u, (YD-2)*(1-s_(u))+YH*s_(u), 16*(1-u), 16*(1-u)) for u in (i/5 for i in range(1, 5))]+[HOME]
    return dict(down=down, back=back, home=home)
def struggle(): return [REST, (226, 23, 10, 37), (223, 21.5, 10, 36)]          # tries to close: slides up against the front slope
from scipy import ndimage as nd
def bone_detail(o, m, frame, seed, n):
    """pores live in the bone's own coordinates `frame(u,v)->(x,y)`, so they travel with it"""
    core = nd.binary_erosion(m, iterations=8); g = np.random.default_rng(seed); placed = []
    for _ in range(n*6):
        u, v = g.uniform(-60, 400), g.uniform(-60, 420); a, b, r = g.uniform(2, 4.2), g.uniform(1.3, 2.4), g.uniform(0, 180)
        if any((u-p)**2+(v-q)**2 < 150 for p, q in placed): continue
        placed.append((u, v)); (x, y), rot = frame(u, v)
        xi, yi = int(round(x)), int(round(y))
        if not (0 <= xi < W and 0 <= yi < H and core[yi, xi]): continue
        k = o.ell(x, y, a, b, r+rot); o.fill(o.ell(x, y, a+1.2, b+1.2, r+rot) & core, BN[5]); o.fill(k & core, MU[2]); o.fill(o.edge_in(k, 0, -1) & core, MU[0])
_T = None
def temporal2():
    global _T
    if _T is None:
        o = t1.temporal(); q = t1.temporal(); bone = (q.a[..., 3] > 0) & (np.mgrid[:H, :W][0] > 100)
        cols = {c for c in BN[1:5]}; k = (q.a[..., :3].astype(int) @ np.array([65536, 256, 1])); bm = np.isin(k, [c[0] << 16 | c[1] << 8 | c[2] for c in BN]) & bone
        bm = nd.binary_closing(bm, iterations=2) & ~o.ell(36, 244, 26, 30); bone_detail(o, bm, lambda u, v: ((u, v), 0), 11, 420); _T = o
    return _T
def mandible2(p):
    o = t1.mandible(p); x, rot, *_ = p; X, Y = centre(p); m = o.poly(xf(HEAD+NECK, 1, X, Y, rot)); bone_detail(o, m, lambda u, v: (xf([(u-170, v-60)], 1, X, Y, rot)[0], rot), 7, 420)
    c = xf([(4, 96), (-2, 150), (2, 230), (0, 330)], 1, X, Y, rot); o.fill(o.stroke(c, 7) & m, BN[5]); o.fill(o.stroke(c, 5) & m, INK); o.fill(o.stroke(c, 3) & m, R['lamp'][3]); return o      # inferior alveolar canal
def tissue2(p, d, tone=0., phase=0):
    """lateral pterygoid with tone: relaxed dull red -> spasm hot red, thicker, with contraction bands"""
    hot = [MU[0], MU[1], RD[1], RD[2], RD[3], MU[5]]; ramp = hot if tone > .6 else MU
    o = Spr(W, H); X, Y = centre(p); a0, a1 = d.ends[0], d.ends[1]; f = xf([(20, 14), (15, 36)], 1, X, Y, p[1])
    o.fibres([f[0], (max(f[0][0]+30, 200), f[0][1]+18), (350, 312)], [f[1], (max(f[1][0]+34, 200), f[1][1]+52), (350, 404)], ramp, 15, 2, tendon=.22)
    # superior head: one continuous belly from disc/capsule to the origin, also when the disc has travelled far forward
    k = min(1, max(0, (a0[0]-190)/50)); my = max(a0[1]+6, 246)*(1-k)+(a0[1]+12)*k
    o.fibres([a0, (max(a0[0]+24+10*k, 212), my), (350, 232)], [(a1[0]+1-6*k, a1[1]+7+7*k), (max(a1[0]+22+10*k, 212), max(a1[1]+22, my+22*k)), (350, 290)], ramp, 10, 5, tendon=.2)
    if tone > .6:
        m = o.a[..., 3] > 0; yy, xx = yx(); b = m & ((xx+yy//3+phase*6) % 18 < 3) & (xx > 215); o.lighter(b, 1)
    return o
def joint2(p, tone=0., phase=0):
    d = disc(p); o = Spr(W, H); b = soft_back(); g = np.random.default_rng(8)
    for q, c in (([(-10, 330), (60, 352), (130, 338), (210, 372), (350, 356)], RD[1]), ([(-10, 342), (70, 366), (140, 354), (220, 388), (350, 372)], CY[1]), ([(130, 338), (150, 300), (140, 268)], RD[1])): b.fill(b.stroke(q, 5), INK); b.fill(b.stroke(q, 3), c); b.fill(b.stroke([(x, y-1) for x, y in q], 1), RD[3] if c == RD[1] else CY[2])
    o.over(b); o.over(tissue2(p, d, tone, phase)); o.over(ligaments(p, d)); o.over(mandible2(p)); o.over(d); o.over(temporal2()); return o
if __name__ == "__main__":
    P = path(); L = [(HOME, 0), (t1.pose("open"), 0), (REST, 1), (P['down'][-1], .3), (P['back'][5], 0), (P['back'][-1], 0)]; im = Image.new("RGBA", (W*3, H*2))
    for i, (p, k) in enumerate(L): o = backdrop(); o.over(joint2(p, k)); im.alpha_composite(o.img(), (i % 3*W, i//3*H))
    im.save(sys.argv[1])
