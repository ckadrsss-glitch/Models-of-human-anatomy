"""Right-facing profile of the hero registered to the skull: skin / muscle / bone layers for the 'peel' transition."""
import skull
from hero import *
W, H = 270, 480
def yx(): return np.mgrid[:H, :W]
JAW = dict(rot=21, dz=18, dy=-2)
def layers():
    up, lo = skull.build(W, H, **JAW)
    bone = Spr(W, H); bone.over(lo); bone.over(up)
    mus = Spr(W, H); mus.over(bone); yy, xx = yx()
    # temporalis: fan from the temporal line to the coronoid process, deep to the zygomatic arch
    mus.fibres([(48, 196), (92, 214), (136, 252)], [(196, 148), (178, 196), (154, 252)], MU, 6, 8) if False else None
    arc = spline([(44, 200), (52, 152), (86, 118), (136, 112), (178, 134), (194, 168)], False, 16); ins = np.array([(140., 254.), (156., 254.)]); g = np.random.default_rng(3)
    fan = mus.poly([tuple(p) for p in arc]+[(170, 214), (158, 256), (138, 256), (112, 222)], True); mus.fill(fan, MU[1])
    for i, p in enumerate(arc[::2]):
        u = i/(len(arc[::2])-1); e = ins[0]*(1-u)+ins[1]*u; q = [tuple(p), tuple((p*.5+e*.5)+np.array([0, -6*(1-abs(2*u-1))])), tuple(e)]; k = int(np.clip(round(3.6-2.2*u+g.normal(0, .7)), 1, 4))
        mus.fill(mus.stroke(q, 5.4, 2), MU[k], fan); mus.fill(mus.stroke([(x-1, y-1) for x, y in q], 1), MU[min(5, k+1)], fan)
        mus.fill(mus.stroke([tuple(np.array(q[1])*.45+np.array(q[2])*.55), q[2]], 1.6, 1), BN[3+i % 3], fan)
    mus.outline(fan)
    arch = mus.poly([(100, 214), (112, 208), (140, 220), (172, 218), (190, 196), (214, 214), (208, 250), (184, 262), (160, 240), (130, 229), (104, 228)]); mus.over(up, 0, 0, arch & (up.a[..., 3] > 0))
    # masseter: zygomatic arch -> angle and ramus of the (displaced) mandible
    mus.fibres([(134, 230), (124, 262), (119, 306)], [(190, 256), (170, 292), (148, 336)], MU, 15, 12, tendon=.2)
    # ----- skin
    sk = Spr(W, H)
    nk = sk.poly([(-20, 250, 1), (60, 260), (120, 312), (176, 378), (150, 398), (140, 430), (146, 500, 1), (-20, 500, 1)]); sk.shade(nk, SK, r=40, lo=0, hi=3, folds=[([(98, 262), (116, 330), (134, 430)], 10, 9)]); sk.outline(nk, SK[0])
    F = sk.poly([(60, 60), (150, 34), (206, 58), (234, 104), (238, 140), (241, 160), (234, 180), (238, 194), (254, 216), (265, 232), (260, 242), (247, 248), (247, 262), (254, 280), (250, 292, 1), (232, 298), (200, 316, 1), (218, 334), (239, 344, 1), (240, 354), (230, 362), (229, 376), (218, 396), (196, 402), (160, 372), (124, 330), (104, 290), (60, 260), (20, 200)])
    sk.shade(F, SK, r=30, lo=1, hi=5, blur=2.2, bumps=[(206, 236, 24, 18, 9), (228, 160, 10, 8, 6), (214, 186, 12, 11, -9), (215, 384, 14, 11, 8), (170, 290, 12, 34, -7), (150, 350, 16, 14, 4)], amb=-.01); sk.outline(F, SK[0])
    # mouth wedge seen from the side
    M = sk.poly([(251, 291, 1), (232, 298), (199, 316, 1), (218, 335), (240, 346, 1), (246, 318)]) ; IN = sk.poly([(247, 290, 1), (228, 296), (198, 316, 1), (216, 337), (236, 348, 1), (228, 326), (236, 306)]); sk.fill(IN, MU[0])
    sk.over(bone, 0, 0, IN & (bone.a[..., 3] > 0)); sk.outline(IN, SK[0])
    sk.fill(sk.stroke([(249, 290), (230, 296), (201, 314)], 4, 2), SK[2]); sk.fill(sk.stroke([(202, 318), (217, 337), (238, 349)], 3, 5), SK[2]); sk.fill(sk.stroke([(238, 346), (230, 344)], 2), SK[4])
    sk.fill(sk.stroke([(194, 300), (188, 316), (192, 330)], 2), SK[2]); sk.fill(sk.stroke([(243, 247), (232, 256), (212, 280)], 1.6), SK[2])
    nz = sk.ell(249, 243, 4, 2.4); sk.fill(nz, SK[0]); sk.fill(sk.stroke([(238, 232), (237, 242), (243, 247)], 2), SK[1])
    # eye: wide, frightened
    E = sk.poly([(207, 190), (212, 180), (222, 174), (231, 178), (232, 188), (229, 200), (218, 203)]); sk.fill(E, GR[5]); sk.fill(E & (yy < 181), GR[4]); sk.fill(E & sk.ell(227, 189, 4.6, 6.4), TL[2]); sk.fill(E & sk.ell(228, 189, 2.4, 3.4), INK); sk.fill(sk.rect(225, 185, 2, 2), GR[5])
    sk.fill(sk.stroke([(205, 191), (211, 179), (222, 172), (233, 177)], 3.4), HR[0]); sk.fill(sk.stroke([(210, 196), (218, 204), (229, 201)], 1), SK[1]); sk.fill(sk.stroke([(207, 176), (216, 168), (229, 167)], 1), SK[1])
    sk.fill(sk.stroke([(203, 158), (218, 143), (238, 146)], 9, 5), HR[1]); sk.fill(sk.stroke([(204, 155), (218, 141), (232, 142)], 2), HR[3])
    # ear
    e = sk.poly([(84, 240), (80, 214), (90, 200), (106, 202), (112, 216), (106, 232), (100, 248), (90, 250)]); sk.shade(e, SK, r=8, lo=1, hi=5); sk.outline(e, SK[0]); sk.fill(sk.poly([(90, 212), (100, 208), (105, 216), (99, 228), (96, 238), (92, 226)]), SK[1]); sk.fill(sk.ell(101, 228, 3, 4), SK[0]); sk.fill(sk.stroke([(87, 216), (93, 207), (103, 206)], 2), SK[5])
    # hair
    hr = sk.poly([(236, 112, 1), (222, 128), (206, 150, 1), (200, 130), (184, 152, 1), (168, 148), (150, 186, 1), (134, 178), (126, 222, 1), (118, 206), (104, 192), (84, 196), (74, 236), (58, 276), (30, 290), (-20, 280, 1), (-20, 20, 1), (60, 6), (130, -2), (196, 10), (232, 44), (244, 84)])
    fl = [([(120+dx, 0), (90+dx, 60), (40+dx*1.1, 160), (10+dx*1.1, 240)], 7, 8) for dx in range(-90, 60, 26)]+[([(200, 14), (196, 70), (170, 140)], 6, 7), ([(226, 50), (216, 90), (200, 128)], 5, 6)]
    sk.shade(hr, HR, r=34, lo=0, hi=4, folds=fl, amb=-.08); sk.outline(hr, HR[0])
    for q in ([(150, 120), (190, 96), (232, 86), (242, 110), (226, 124), (208, 152, 1), (196, 134), (170, 146)], [(110, 134), (142, 110), (176, 118), (166, 146), (150, 188, 1), (140, 164)], [(86, 158), (112, 136), (138, 150), (132, 180), (125, 224, 1), (112, 190)]): m = sk.poly(q); sk.shade(m, HR, r=14, lo=1, hi=4); sk.outline(m, HR[0])
    hd = sk.poly([(-20, 372, 1), (40, 378), (100, 412), (150, 452), (158, 500, 1), (-20, 500, 1)]); sk.shade(hd, TL, r=18, lo=0, hi=4, folds=[([(0, 400), (60, 412), (120, 460)], 6, 7)]); sk.outline(hd)
    for x, y in ((196, 206), (178, 176)):
        d = sk.poly([(x, y-11, 1), (x+6, y+1), (x, y+7), (x-6, y+1)]); sk.fill(d, CY[2]); sk.outline(d, CY[0]); sk.fill(sk.ell(x-1.5, y, 1.7, 2.3), CY[4])
    sk.outline(); return dict(skin=sk, muscle=mus, bone=bone)
if __name__ == "__main__":
    from PIL import Image
    im = Image.new("RGBA", (W*6, H*2), NT[2]+(255,))
    for i, o in enumerate(layers().values()): im.alpha_composite(o.img().resize((W*2, H*2), 0), (i*W*2, 0))
    im.save(sys.argv[1])
