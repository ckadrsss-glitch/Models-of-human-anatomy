"""V2 profile rig: the same head as V1's 'peel' scene, now posable (jaw follows one rigid mandible transform), at any scale, for
the hero and the clinician; plus skull/muscle layers of every reduction pose and gloved hands. Coordinates = V1 profile space."""
import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2]/"art"))
from hero import *
import skull
from PIL import Image
C0 = np.array([107.7, 230.])                     # condylar axis on screen at rest
OPEN = (21, 18, -2); CLOSED = (0, 0, 0)          # mandible pose: rotation deg, forward mm, up mm (V1 dislocated pose / rest)
def M(p, J, inv=False):
    a = np.radians(J[0]); R_ = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]]); t = np.array([1.5*J[1], -1.5*J[2]]); p = np.array(p[:2], float)
    return R_.T@(p-t-C0)+C0 if inv else R_@(p-C0)+C0+t
def mv(p, J, w=1.):
    """point drawn on the open/dislocated mandible -> same point on the mandible in pose J (w = how much the tissue follows)"""
    q = M(M(p, OPEN, True), J); return (p[0]+(q[0]-p[0])*w, p[1]+(q[1]-p[1])*w)+tuple(p[2:])
def lerp(a, b, t): return tuple(np.asarray(a, float)*(1-t)+np.asarray(b, float)*t)

def head(o, X=150, Y=200, s=1., J=OPEN, look=MAX, sx=1, lid=1.35, gaze=.6, gy=0., raise_=1., worry=.8, sweat=2, neck=True):
    """right-facing (sx=-1: left-facing) profile. returns transform T"""
    SK, HR = look['skin'], look['hair']; doc = look['style'] == 'bun'; T = lambda P: xf([(p[0]-150, p[1]-200)+tuple(p[2:]) for p in P], s, X, Y, 0, sx); lw = lambda w: max(1.05, w*s)
    n = min(1, max(0, J[0]/21)); j = lambda x, y, w=1., *k: mv((x, y)+k, J, w)
    if neck:
        nk = o.poly(T([(-20, 250, 1), (60, 260), (120, 312), j(172, 378, .5), (150, 402), (140, 430), (146, 520, 1), (-20, 520, 1)] if not doc else [(50, 230, 1), (90, 260), (130, 312), j(172, 378, .5), (150, 402), (142, 430), (150, 520, 1), (36, 520, 1)]))
        o.shade(nk, SK, r=40*s, lo=0, hi=3, folds=[(T([(98, 262), (116, 330), (134, 430)]), lw(10), 9*s)]); o.outline(nk, SK[0])
    com = lerp((222, 295), (200, 316), n); lip = [(250, 292, 1), lerp((232, 294), (232, 298), n), com+(1,), lerp((230, 297), (218, 334), n), j(239, 344, 1, 1)]
    F = o.poly(T([(60, 60), (150, 34), (206, 58), (234, 104), (238, 140), (241, 160), (234, 180), (238, 194), (254, 216), (265, 232), (260, 242), (247, 248), (247, 262), (254, 280)]+lip+[j(240, 354), j(230, 362), j(229, 376), j(218, 396), j(196, 402), j(160, 372, .85), j(124, 330, .6), (104, 290), (60, 260), (20, 200)]))
    b = lambda x, y, rx, ry, A: (*T([(x, y)])[0], rx*s, ry*s, A*s)
    o.shade(F, SK, r=30*s, lo=1, hi=5, blur=2.2*s+.3, bumps=[b(206, 236, 24, 18, 9), b(228, 160, 10, 8, 6), b(214, 186, 12, 11, -9), b(*j(215, 384), 14, 11, 8), b(170, 290, 12, 34, -7*n), b(*j(150, 350, .7), 16, 14, 4)], amb=-.01); o.outline(F, SK[0])
    if n > .12:
        IN = o.poly(T([(247, 290, 1), (228, 296), com+(1,), lerp((228, 300), (216, 337), n), j(236, 348, 1, 1), lerp((232, 298), (228, 326), n), lerp((238, 296), (236, 306), n)])); o.fill(IN, MU[0])
        q = o.poly(T([(249, 288, 1), (214, 296), (212, 303, 1), (226, 304), (247, 303, 1)])) & IN; o.fill(q, BN[5])
        q = o.poly(T([j(238, 347, 1, 1), j(216, 336), j(212, 326, 1, 1), j(226, 330), j(238, 336, 1, 1)])) & IN; o.fill(q, BN[4])
        tg = o.poly(T([j(206, 320), j(218, 316), j(232, 330), j(230, 336), j(214, 332)])) & IN; o.fill(tg, MU[4]); o.outline(IN, SK[0])
        o.fill(o.stroke(T([(249, 290), (230, 296), com]), lw(4), lw(2)), SK[2]); o.fill(o.stroke(T([com, lerp((230, 297), (217, 337), n), j(238, 349)]), lw(3), lw(5)), SK[2])
        o.fill(o.stroke(T([(194, 300), (188, 316), (192, 330)]), lw(2)), SK[2])
    else:
        o.fill(o.stroke(T([(253, 292), (236, 293), (222, 295 if not doc else 294)]), lw(3)), SK[0]); o.fill(o.stroke(T([j(241, 350), j(232, 352)]), lw(4)), SK[2])
    o.fill(o.stroke(T([(243, 247), (232, 256), (212+6*(1-n), 280)]), lw(1.6)), SK[2]); o.fill(o.ell(*T([(249, 243)])[0], lw(4), lw(2.4)), SK[0]); o.fill(o.stroke(T([(238, 232), (237, 242), (243, 247)]), lw(2)), SK[1])
    # eye
    if lid <= .12: o.fill(o.stroke(T([(206, 189), (216, 195), (231, 190)]), lw(4.5), lw(3)), HR[0]); o.fill(o.stroke(T([(204, 184), (196, 180)]), lw(2)), HR[0])
    else:
        k = lid; E = o.poly(T([(207, 190), (212, 190-9*k), (222, 190-13*k), (231, 190-10*k), (232, 188), (229, 200), (218, 203)])); o.fill(E, GR[5]); r = 1-max(0, k-1)*.6; gx, gY = 220+gaze*8, 190+gy*5
        o.fill(E & o.ell(*T([(gx, gY)])[0], max(1.6, 5.6*r*s), max(2, 7.4*r*s)), TL[2]); o.fill(E & o.ell(*T([(gx+1, gY)])[0], max(1, 2.8*r*s), max(1.2, 4*r*s)), INK); o.fill(o.ell(*T([(gx-1.5, gY-3)])[0], max(.7, 1.6*s), max(.7, 1.6*s)), GR[5])
        o.fill(o.stroke(T([(205, 191), (211, 190-10*k), (222, 190-14*k), (233, 190-11*k)]), lw(3.6)), HR[0])
        if s > .6: o.fill(o.stroke(T([(210, 196), (218, 204), (229, 201)]), 1), SK[1])
    by = 160-raise_*8; o.fill(o.stroke(T([(203, by+4+worry*5), (218, by-6+worry*2), (238, by-2-worry*7)]), lw(9), lw(5)), HR[1])
    if s > .6: o.fill(o.stroke(T([(204, by+worry*5), (218, by-9+worry*2), (232, by-6-worry*6)]), 2), HR[3])
    e = o.poly(T([(84, 240), (80, 214), (90, 200), (106, 202), (112, 216), (106, 232), (100, 248), (90, 250)])); o.shade(e, SK, r=8*s, lo=1, hi=5); o.outline(e, SK[0]); o.fill(o.poly(T([(90, 212), (100, 208), (105, 216), (99, 228), (96, 238), (92, 226)])), SK[1])
    if doc:
        hr = o.poly(T([(214, 96, 1), (196, 112), (164, 128), (136, 156), (122, 190), (112, 208, 1), (100, 194), (84, 198), (74, 236), (66, 262, 1), (44, 236), (28, 180), (36, 110), (76, 52), (130, 26), (184, 36), (214, 66)])); fl = [(T(q), lw(6), 7*s) for q in ([(206, 70), (150, 78), (80, 130), (44, 170)], [(180, 44), (120, 56), (60, 110)], [(190, 104), (130, 120), (78, 170)], [(120, 160), (90, 184), (60, 216)])]
        bn = o.ell(*T([(20, 118)])[0], 36*s, 33*s); o.shade(bn, HR, r=18*s, lo=1, hi=4, folds=[(T([(-4, 100), (24, 118), (40, 140)]), lw(5), 6*s)]); o.outline(bn, HR[0]); o.shade(hr, HR, r=26*s, lo=1, hi=4, folds=fl, amb=-.02); o.outline(hr, HR[0]); o.fill(o.stroke(T([(44, 92), (56, 128)]), lw(8)), R['green'][2])
        g = o.ell(*T([(222, 190)])[0], 15*s, 21*s); g = g & ~o.ell(*T([(222, 190)])[0], 15*s-1.3, 21*s-1.3); o.fill(g | o.stroke(T([(207, 186), (108, 206)]), 1), R['lamp'][3])
    else:
        hr = o.poly(T([(236, 112, 1), (222, 128), (206, 150, 1), (200, 130), (184, 152, 1), (168, 148), (150, 186, 1), (134, 178), (126, 222, 1), (118, 206), (104, 192), (84, 196), (74, 236), (62, 270), (36, 276), (14, 236, 1), (2, 170), (10, 90), (54, 26), (130, -2), (196, 10), (232, 44), (244, 84)]))
        fl = [(T([(120+d, 0), (90+d, 60), (40+d*1.1, 160), (10+d*1.1, 240)]), lw(7), 8*s) for d in range(-90, 60, 26)]+[(T([(200, 14), (196, 70), (170, 140)]), lw(6), 7*s), (T([(226, 50), (216, 90), (200, 128)]), lw(5), 6*s)]
        o.shade(hr, HR, r=34*s, lo=0, hi=4, folds=fl, amb=-.06); o.outline(hr, HR[0])
        for q in ([(150, 120), (190, 96), (232, 86), (242, 110), (226, 124), (208, 152, 1), (196, 134), (170, 146)], [(110, 134), (142, 110), (176, 118), (166, 146), (150, 188, 1), (140, 164)], [(86, 158), (112, 136), (138, 150), (132, 180), (125, 224, 1), (112, 190)]): m = o.poly(T(q)); o.shade(m, HR, r=14*s, lo=1, hi=4); o.outline(m, HR[0])
        tu = o.poly(T([(84, 20), (64, -12, 1), (100, -4), (116, -26, 1), (132, -4), (160, -14, 1), (156, 12)])); o.shade(tu, HR, r=9*s, lo=1, hi=4); o.outline(tu, HR[0])
    for x, y in ((196, 206), (178, 172), (244, 128), (188, 250))[:sweat]:
        d = o.poly(T([(x, y-12, 1), (x+6.5, y+1), (x, y+8), (x-6.5, y+1)])); o.fill(d, CY[2]); o.outline(d, CY[0]); o.fill(o.ell(*T([(x-1.5, y)])[0], max(.7, 1.7*s), max(.8, 2.3*s)), CY[4])
    return T

GL = CY
def hand(o, J=OPEN, T=lambda p: p, s=1., far=False, skin=False):
    """gloved clinician hand supporting the mandible; moves rigidly with it"""
    j = lambda *P: T([mv((x+(9 if far else 0), y-(7 if far else 0)), J) for x, y in P]); hi = 3 if far else 4; lw = lambda w: max(1.5, w*s)
    fa = o.poly(j((262, 346), (292, 352), (380, 420), (352, 486), (296, 424), (262, 404))); o.shade(fa, GL, r=16*s, lo=0 if far else 1, hi=hi, folds=[(j((300, 372), (322, 398), (318, 430)), lw(4), 5*s)]); o.outline(fa, GL[0])
    pm = o.poly(j((300, 356), (270, 352), (252, 372), (246, 402), (262, 424), (300, 424))); o.shade(pm, GL, r=15*s, lo=0 if far else 1, hi=hi, folds=[(j((262, 372), (268, 398), (284, 414)), lw(3), 4*s)]); o.outline(pm, GL[0])
    for a, b, c, d in (((268, 416), (240, 427), (214, 420), (196, 404)), ((264, 403), (232, 417), (200, 408), (180, 388)), ((262, 389), (236, 403), (210, 398), (190, 380))):
        m = o.stroke(j(a, b, c, d), lw(17), lw(14)); o.shade(m, GL, r=7*s, lo=0 if far else 1, hi=hi, folds=[(j((x-1, y-9), (x+3, y+9)), lw(2), 3.5*s) for x, y in (b, c)]); o.outline(m, GL[0])
    th = o.stroke(j((284, 364), (258, 346), (232, 332), (198, 322)), lw(19), lw(14))
    if skin: th = th & (np.mgrid[:o.h, :o.w][1]*T.sx >= T([(207, 316)])[0][0]*T.sx)
    o.shade(th, GL, r=8*s, lo=0 if far else 1, hi=hi, folds=[(j((236, 326), (232, 338)), lw(2), 3*s)]); o.outline(th, GL[0])

_c = {}
def anatomy(J=OPEN, tone=0., W=270, H=480):
    """skull + mandible in pose J, then temporalis and masseter stretched between their true attachments. tone 0 relaxed .. 1 spasm"""
    if not _c: _c['L'] = skull.load(); _c['up'] = skull.sprite(W, H, ~_c['L'][3], _c['L'][1], _c['L'][2])
    if J not in _c: _c[J] = skull.sprite(W, H, _c['L'][3], _c['L'][1], _c['L'][2], rot=J[0], dz=J[1], dy=J[2])
    up, lo = _c['up'], _c[J]; mus = Spr(W, H); mus.over(lo); mus.over(up)
    ramp = MU if tone < .3 else [MU[0], MU[1], RD[1], RD[2], RD[3], MU[5]] if tone > .7 else [MU[0], MU[1], MU[2], RD[2], MU[4], MU[5]]
    arc = spline([(44, 200), (52, 152), (86, 118), (136, 112), (178, 134), (194, 168)], False, 16); ins = np.array([mv((140., 254.), J), mv((156., 254.), J)]); g = np.random.default_rng(3); bul = 1+tone*.5
    fan = mus.poly([tuple(p) for p in arc]+[(170+4*tone, 214), tuple(ins[1]+(2, 2)), tuple(ins[0]+(-2, 2)), (112-4*tone, 222)], True); mus.fill(fan, ramp[1])
    for i, p in enumerate(arc[::2]):
        u = i/(len(arc[::2])-1); e = ins[0]*(1-u)+ins[1]*u; q = [tuple(p), tuple((p*.5+e*.5)+np.array([0, -6*(1-abs(2*u-1))])), tuple(e)]; k = int(np.clip(round(3.6-2.2*u+g.normal(0, .7)), 1, 4))
        mus.fill(mus.stroke(q, 5.4*bul, 2), ramp[k], fan); mus.fill(mus.stroke([(x-1, y-1) for x, y in q], 1), ramp[min(5, k+1)], fan); mus.fill(mus.stroke([tuple(np.array(q[1])*.45+np.array(q[2])*.55), q[2]], 1.6, 1), BN[3+i % 3], fan)
    mus.outline(fan)
    arch = mus.poly([(100, 214), (112, 208), (140, 220), (172, 218), (190, 196), (214, 214), (208, 250), (184, 262), (160, 240), (130, 229), (104, 228)]); mus.over(up, 0, 0, arch & (up.a[..., 3] > 0)); B = 7*tone
    mus.fibres([(134, 230), mv((124-B, 262), J, .5), mv((119, 306), J)], [(190, 256), mv((170+B, 292), J, .5), mv((148, 336), J)], ramp, 15, 12, tendon=.2)
    return mus

def torso(o, T, look, s, doc=False):
    """seated / standing upper body in profile"""
    TL_ = TL if not doc else [NT[4], GR[3], GR[4], GR[5]]; A = lambda *P: T(list(P))
    b = o.poly(A((-40, 470), (20, 430), (90, 424), (150, 446), (200, 500), (222, 580), (226, 900, 1), (-90, 900, 1), (-80, 560))); o.shade(b, TL_, r=46*s, lo=0, hi=len(TL_)-1 if doc else 4, folds=[(A((60, 520), (90, 600), (70, 720)), 9*s, 10*s), (A((170, 560), (140, 620), (160, 700)), 8*s, 9*s)]); o.outline(b)
    if doc: v = o.poly(A((132, 436, 1), (178, 470), (196, 520, 1), (176, 640, 1), (150, 520))); o.shade(v, NT[1:6], r=10*s); o.outline(v); c = o.poly(A((100, 420, 1), (134, 432), (170, 540, 1), (120, 500), (84, 440, 1))); o.shade(c, TL_, r=8*s, lo=1, hi=3); o.outline(c)
    else:
        c = o.poly(A((-20, 400), (60, 396), (130, 424), (166, 462), (150, 486), (90, 470), (10, 452), (-34, 440))); o.shade(c, TL, r=16*s, lo=0, hi=4, folds=[(A((0, 424), (70, 430), (140, 466)), 8*s, 8*s)]); o.outline(c); o.fill(o.stroke(A((150, 480), (156, 560)), max(1.6, 4*s)), TL[5])
if __name__ == "__main__":
    im = Image.new("RGBA", (1080, 960), NT[2]+(255,))
    for i, J in enumerate((OPEN, (24, 17, -11), (12, 1, -6), CLOSED)):
        o = Spr(270, 480); head(o, J=J); 
        if i < 3: Tt = lambda p: p; Tt.sx = 1; hand(o, J, Tt, skin=True)
        im.alpha_composite(o.img(), (i*270, 0)); o = Spr(270, 480); hand(o, J, far=True); o.over(anatomy(J, (1, .5, 0, 0)[i])); hand(o, J); im.alpha_composite(o.img(), (i*270, 480))
    im.save(sys.argv[1])
