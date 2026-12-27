"""Sagittal section of the TMJ. Anterior = right. SCALE px/mm; proportions measured on a parasagittal slice of the
Z-Anatomy skull (docs/SCIENCE.md): eminence crest ~12 mm anterior to the fossa roof, condylar head ~9 mm A-P.
The temporal bone is static; condyle + ramus + disc are posed by `pose`."""
from hero import *
W, H = 340, 480; SCALE = 6.2
def yx(): return np.mgrid[:H, :W]
# inferior contour of the temporal bone, posterior -> anterior (glenoid fossa -> eminence -> preglenoid plane)
ROOF = [(66, 262), (67, 238), (74, 215), (88, 204), (104, 202), (122, 208), (142, 221), (160, 233), (178, 240), (194, 234), (208, 219), (226, 206), (250, 199), (290, 192), (352, 186)]
_R = spline(ROOF, False, 24)
def roof_y(x): i = np.argmax(_R[:, 0] > 86); q = _R[i:]; return float(np.interp(x, q[:, 0], q[:, 1]))
HEAD = [(-28, -3), (-27, -13), (-16, -22), (0, -25), (16, -22), (28, -13), (31, -1), (25, 12)]    # condylar head, local
NECK = [(15, 27), (12, 48), (17, 82), (32, 128), (48, 200), (54, 420, 1), (-58, 420, 1), (-46, 200), (-36, 120), (-25, 70), (-19, 36), (-23, 13)]
def pose(name="closed"):
    """x of condyle centre, clockwise jaw rotation (deg), joint gap, disc angle (deg; 90 = 12 o'clock)"""
    return dict(closed=(100, 0, 17, 0), mid=(138, 12, 12, 16), open=(170, 22, 11, 30), dislocated=(229, 25, 10, 38))[name]
def lerp_pose(a, b, t): a, b = (pose(v) if isinstance(v, str) else v for v in (a, b)); return tuple(p+(q-p)*t for p, q in zip(a, b))
def centre(p):
    x, rot, gap, _ = p
    # rest the head against the bone: largest y offset over the head's width
    return x, max(roof_y(x+dx)+gap+np.sqrt(max(0, 1-(dx/30)**2))*24 for dx in range(-24, 25, 3))

def backdrop():
    o = Spr(W, H); yy, xx = yx(); o.grad(o.rect(0, 0, W, H), [NT[0], NT[1], NT[2]], np.clip(1-np.hypot((xx-135)/190, (yy-240)/250), 0, 1), .9)
    for x in range(7, W, 16): o.lighter(o.rect(x, 0, 1, H) & (yy % 4 == 0), 1)
    for y in range(8, H, 16): o.lighter(o.rect(0, y, W, 1) & (xx % 4 == 3), 1)
    return o

def soft_back():
    """deep soft tissue bed behind the joint"""
    o = Spr(W, H); yy, xx = yx()
    m = o.poly([(-10, 200, 1), (60, 215), (120, 212), (180, 236), (240, 212), (352, 190, 1), (352, 420), (200, 446), (120, 430), (40, 440), (-10, 420, 1)])
    n = nd_noise(5, 3.2); o.grad(m, [NT[0], MU[0], MU[1]], np.clip(.42+n*.16-np.abs(yy-300)/420, 0, 1), .5); return o
def nd_noise(seed, s):
    from scipy import ndimage as nd
    n = nd.gaussian_filter(np.random.default_rng(seed).standard_normal((H, W)), s); return n/n.std()

def temporal():
    o = Spr(W, H); yy, xx = yx()
    # middle cranial fossa content (dura + temporal lobe hint)
    br = o.poly([(-10, 96, 1), (30, 100), (80, 92), (140, 96), (200, 90), (280, 86), (352, 84, 1), (352, 114, 1), (240, 144), (190, 164), (110, 191), (68, 164), (28, 118), (-10, 108, 1)])
    g = np.random.default_rng(4); fl = [([(x+g.integers(-5, 6), 84), (x+g.integers(-9, 12), 110), (x+g.integers(-9, 10), 136), (x+g.integers(-6, 9), 190)], 3, 7) for x in range(14, 350, 27)]+[([(x, y), (x+10, y+g.integers(-5, 6)), (x+20, y+g.integers(-4, 5))], 3, 5) for x, y in zip(range(4, 340, 24), g.integers(102, 140, 20))]
    o.shade(br, [NT[1], R['couch'][0], R['couch'][1], R['couch'][2], R['couch'][3]], r=10, lo=0, hi=4, folds=fl, amb=-.05); o.outline(br)
    up = [(352, 118, 1), (290, 130), (240, 147), (190, 168), (140, 189), (106, 195), (80, 180), (52, 142), (26, 116), (-12, 104, 1)]
    m = o.poly([(p[0], p[1], 0) if 0 else p for p in ROOF[1:]]+up+[(-12, 330, 1), (14, 346), (34, 330), (44, 300), (56, 284), (64, 266)])
    o.section(m, 4, 20, 3); o.fill(o.stroke([p[:2] for p in up], 4) & m, BN[4]); o.fill(o.stroke([p[:2] for p in up], 1) & m, CY[1])
    # external auditory canal + mastoid air cells
    for x, y, a, b in ((8, 170, 7, 5), (22, 186, 6, 5), (6, 192, 5, 6), (30, 160, 5, 4), (4, 214, 5, 4), (12, 306, 7, 6), (26, 316, 5, 4), (4, 322, 5, 4), (24, 300, 4, 3)):
        c = o.ell(x, y, a, b); o.fill(c, MU[0]); o.outline(c, BN[4]); o.fill(o.edge_in(c, 0, -1), INK)
    e = o.ell(36, 244, 21, 25); o.fill(o.ell(36, 244, 24, 28), BN[5]); o.shade(e, [NT[0], MU[0], MU[1], SK[1], SK[2]], r=9, light=(.5, .7, .5), hi=4, amb=-.2); o.fill(o.ell(37, 245, 12, 15), NT[0]); o.outline(e, BN[1])
    # articular cartilage along fossa/eminence
    q = [p for p in map(tuple, _R) if 82 < p[0] < 214]; o.fill(o.stroke([(x, y-1) for x, y in q], 4, None, False) & (xx > 82), CY[3]); o.fill(o.stroke([(x, y+1) for x, y in q], 1, None, False), CY[4])
    o.outline(m); return o
CO3 = R["couch"][3]

def mandible(p, hl=None):
    o = Spr(W, H); x, rot, *_ = p; X, Y = centre(p); m = o.poly(xf(HEAD+NECK, 1, X, Y, rot))
    o.section(m, 4, 80+rot, 9); 
    hd = o.stroke(xf([(-25, -6), (-22, -16), (-12, -22), (0, -24), (14, -22), (24, -14), (27, -3)], 1, X, Y+1.5, rot), 4); o.fill(hd & m, CY[3]); o.fill(o.edge_in(m, 0, -1) & hd, CY[4])
    if hl: o.outline(None, hl); 
    return o

def disc(p, hl=None):
    """biconcave disc: thick posterior band, thin intermediate zone, anterior band"""
    o = Spr(W, H); X, Y = centre(p); a = np.linspace(-62, 34, 40)          # degrees from posterior band, + = posterior
    u = np.linspace(0, 1, 40)                                              # 0 anterior edge .. 1 posterior edge
    th = 3.6+6.2*np.exp(-((u-.13)/.12)**2)+10*np.exp(-((u-.76)/.16)**2); th *= np.clip(np.minimum(u, 1-u)*12, .15, 1)*min(1, p[2]/15+.12)
    g = np.radians(90+a+p[3]); rx, ry = 30, 27; I = np.stack([X+rx*np.cos(g), Y-ry*np.sin(g)], 1); n = np.stack([np.cos(g), -np.sin(g)], 1); O = I+n*th[:, None]
    m = o.poly([tuple(v) for v in I]+[tuple(v) for v in O[::-1]], False); o.shade(m, CY, r=5, lo=1, hi=4, blur=.7)
    for k in (.35, .65): o.fill(o.stroke([tuple(v) for v in (I+(O-I)*k)[5:-5]], 1, None, False) & m & (np.mgrid[:H, :W][1] % 5 < 3), CY[2])
    o.outline(m, hl or CY[0]); o.ends = (tuple(O[0]), tuple(I[0]), tuple(I[-1]), tuple(O[-1])); return o

def ligaments(p, d):
    """bilaminar (retrodiscal) tissue and capsule; stretches as the condyle translates"""
    o = Spr(W, H); X, Y = centre(p); post_i, post_o = d.ends[2], d.ends[3]
    n = 9; xs = np.linspace(71, post_o[0], n); k = np.linspace(0, 1, n); sag = np.sin(np.pi*k)
    top = [(x, max(roof_y(max(88, x))+5, 226+(post_o[1]-226)*t)) for x, t in zip(xs, k)]; top[0] = (70, 226); top[-1] = post_o
    bot = [(x, y+ (30*(1-t)+9*t)) for (x, y), t in zip(top, k)]; bot[-1] = (post_i[0]+2, post_i[1]+4)
    o.fibres(top, bot, [MU[1], MU[2], R["couch"][3], R["couch"][4], R["couch"][5], SK[5]], 9, 4)
    q = xf([(-26, 22)], 1, X, Y, p[1])[0]; c = [(67, 256), ((67+q[0])/2-6, (256+q[1])/2+14), q]; o.fill(o.stroke(c, 4), INK); o.fill(o.stroke(c, 2), BN[3]); return o

def pterygoid(p, d):
    """lateral pterygoid: superior head -> disc/capsule, inferior head -> pterygoid fovea of the neck"""
    o = Spr(W, H); X, Y = centre(p); a0, a1 = d.ends[0], d.ends[1]; f = xf([(20, 14), (15, 36)], 1, X, Y, p[1])
    o.fibres([f[0], (max(f[0][0]+30, 200), f[0][1]+18), (350, 312)], [f[1], (max(f[1][0]+34, 200), f[1][1]+52), (350, 404)], MU, 15, 2, tendon=.22)
    o.fibres([a0, (max(a0[0]+24, 212), max(a0[1]+6, 246)), (350, 232)], [(a1[0]+1, a1[1]+7), (max(a1[0]+22, 212), a1[1]+22), (350, 290)], MU, 10, 5, tendon=.2)
    return o

def label(o, text, x, y, to, col, right=False):
    t = font.body(text, INK, None); w = t.w+4; bx = x-w if right else x; b = o.rect(bx, y, w, 11); o.fill(b, col); o.outline(b); o.over(t, bx+2, y+1)
    side = to[0] > bx+w+6 or to[0] < bx-6           # leave from the nearest edge, never across the lettering
    sx = (bx+w if to[0] > bx else bx-1) if side else min(max(to[0], bx+4), bx+w-4); sy = y+5 if side else (y+12 if to[1] > y else y-2)
    ex = (sx+(to[0]-sx)*.45, sy) if side else (sx, sy+(to[1]-sy)*.5)
    for c, k in ((INK, 3), (col, 1)): o.fill(o.stroke([(sx, sy), ex, to], k, None, False), c)
    d = o.ell(*to, 3, 3); o.fill(d, col); o.outline(d); o.fill(o.rect(to[0]-1, to[1]-1, 2, 2), GR[5])

def joint(p, soft=True, hl=None):
    if isinstance(p, str): p = pose(p)
    d = disc(p); o = Spr(W, H)
    if soft: o.over(soft_back()); o.over(pterygoid(p, d))
    o.over(ligaments(p, d)); o.over(mandible(p, hl)); o.over(d); o.over(temporal()); return o    # static bone last: tissue abuts, never enters it
if __name__ == "__main__":
    from PIL import Image
    im = Image.new("RGBA", (W*6, H*2))
    for i, n in enumerate(("closed", "open", "dislocated")):
        o = backdrop(); o.over(joint(n)); im.alpha_composite(o.img().resize((W*2, H*2), 0), (i*W*2, 0))
    im.save(sys.argv[1])
