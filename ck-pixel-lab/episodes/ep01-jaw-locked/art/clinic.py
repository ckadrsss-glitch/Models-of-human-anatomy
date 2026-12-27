"""Scene 05 set: consultation. The clinician only assesses (pre-auricular palpation, records); no reduction is shown."""
from room import *
import skull
MT = R["mint"]
def background():
    o = Spr(W, H); yy, xx = yx()
    o.grad(o.rect(0, 0, W, H), [MT[1], MT[2], MT[3], MT[4]], np.clip(1.05-np.hypot((xx-60)/300, (yy-150)/330), 0, 1), .8)
    for y in range(6, H, 26): o.lighter(o.rect(0, y, W, 1), 1); o.darker(o.rect(0, y-1, W, 1), 1)
    for r_, y in enumerate(range(6, H, 26)):
        for x in range((r_ % 2)*19, W, 38): o.darker(o.rect(x, y, 1, 25), 1); o.lighter(o.rect(x+1, y+1, 1, 24), 1)
    # light-box with lateral radiograph
    o.fill(o.rect(9, 99, 122, 108), INK); b = o.rect(10, 100, 120, 106); o.shade(b, GR[1:], r=4, lo=0, hi=3); s = o.rect(16, 106, 108, 94); o.grad(s, [TL[0], CY[0], TL[1]], 1-np.hypot((xx-70)/80, (yy-150)/70), .8); o.outline(s)
    keep = skull.S, skull.CX, skull.CY_; skull.S, skull.CX, skull.CY_ = .42, 66, 141      # native low-res render, not a resize
    up, lo = skull.build(W, H, rot=21, dz=18, dy=-2); skull.S, skull.CX, skull.CY_ = keep; ly = Spr(W, H); ly.over(lo); ly.over(up); a = ly.a.copy()
    for c, d in zip(BN, (TL[0], CY[1], TL[2], CY[2], CY[3], CY[4])): ly.a[(a[..., :3] == c).all(-1), :3] = d
    ly.a[(a[..., :3] == INK).all(-1), 3] = 0; o.over(ly, clip=s)
    mk = o.ell(66, 143, 9, 9) & ~o.ell(66, 143, 7.7, 7.7); o.fill(mk, RD[2]); o.fill(o.rect(110, 109, 3, 3), GN[2]); o.over(font.body("R", CY[4], None), 108, 118)
    # cabinet, bottles
    o.fill(o.rect(226, 214, 60, 200), INK); c = o.rect(227, 215, 60, 200); o.shade(c, [MT[2], MT[3], MT[4], MT[5]], r=4); 
    for y in (240, 290, 340): o.fill(o.rect(227, y, 44, 1), MT[1]); o.fill(o.rect(240, y+10, 14, 2), GR[2])
    for x, h, r_ in ((232, 18, RD), (243, 24, R["lamp"]), (255, 15, CY)): m = o.rect(x, 214-h, 8, h); o.shade(m, r_, r=4); o.outline(m); o.fill(o.rect(x+2, 210-h, 4, 3), GR[5]); o.fill(o.rect(x+1, 220-h+2, 6, 4), GR[5])
    # wall clock + green cross
    k = o.ell(240, 128, 17, 17); o.fill(k, GR[5]); o.outline(k); o.fill(k & ~o.ell(240, 128, 14.5, 14.5), GR[3]); o.fill(o.stroke([(240, 128), (240, 118)], 2) | o.stroke([(240, 128), (247, 131)], 2), INK); o.fill(o.rect(239, 127, 2, 2), RD[2])
    return o
def chair():
    o = Spr(W, H); yy, xx = yx(); C = [GN[0], TL[1], GN[1], TL[4], GN[3]]; C = [TL[0], CY[0], CY[1], CY[2], CY[3]]
    h = o.poly([(52, 214), (60, 200), (92, 196), (124, 200), (132, 214), (130, 262), (54, 262)]); o.shade(h, GR[1:], r=14); o.outline(h)
    b = o.poly([(14, 356), (24, 312), (50, 296), (134, 296), (160, 312), (168, 356), (174, 500, 1), (8, 500, 1)]); o.shade(b, GR[1:], r=18, lo=0, hi=4, folds=[([(30, 320), (22, 490)], 4, 5), ([(152, 320), (160, 490)], 4, 5)]); o.outline(b); return o
def patient(**kw):
    o = Spr(W, H); yy, xx = yx(); fld = -.2*(xx-80)/80
    T_ = o.poly([(54, 340), (76, 328), (110, 328), (132, 340), (146, 366), (146, 500, 1), (40, 500, 1), (38, 366)]); o.shade(T_, TL, r=28, lo=0, hi=4, field=fld, folds=[([(58, 384), (80, 396), (100, 396)], 4, 6), ([(130, 392), (112, 402)], 4, 5), ([(60, 430), (90, 440), (126, 432)], 4, 6)]); o.outline(T_)
    tt = o.poly(xf([(129, 312), (131, 307), (135, 309), (139, 307), (142, 312), (140, 318), (140, 325, 1), (136, 319), (134, 319), (131, 325, 1), (131, 318)], 1, -42, 80)); o.fill(tt, TL[5])
    hd = o.poly([(56, 344), (62, 322), (93, 318), (124, 322), (130, 344), (118, 358), (93, 362), (68, 358)]); o.shade(hd, TL, r=11, lo=0, hi=4, field=fld, folds=[([(64, 336), (76, 350), (93, 354), (110, 350), (122, 336)], 4, 6)]); o.outline(hd); o.fill(o.poly([(70, 332), (93, 346), (116, 332), (108, 322), (78, 322)]), TL[0])
    for x, l in ((82, 24), (104, 20)): o.fill(o.rect(x, 356, 2, l), TL[5]); o.fill(o.rect(x-1, 356+l, 4, 3), LA[3])
    for k, cx in ((-1, 34), (1, 150)):
        a = o.poly([(cx-k*2, 354), (cx+k*10, 372), (cx+k*14, 410), (cx+k*10, 450), (cx+k*2, 500, 1), (cx-k*22, 500, 1), (cx-k*16, 440), (cx-k*14, 380)]); o.shade(a, TL, r=13, lo=0, hi=4, field=fld, folds=[([(cx-14, 412), (cx, 420), (cx+12, 412)], 3, 5), ([(cx-12, 446), (cx+10, 452)], 3, 5)]); o.outline(a)
    f = Spr(W, H); face(f, 92, 262, .46, **{**dict(jaw=1, lid=1.25, gaze=(.9, -.5), raise_=.7, worry=1, sweat=2), **kw}); f.outline(); o.over(f); return o
def doctor(**kw):
    o = Spr(W, H); yy, xx = yx(); CT = [NT[4], GR[3], GR[4], GR[5]]; SC = NT[1:6]
    b = o.poly([(158, 252), (180, 238), (212, 238), (238, 252), (252, 290), (256, 380), (262, 500, 1), (150, 500, 1), (148, 380), (146, 290)]); o.shade(b, CT, r=24, folds=[([(166, 330), (176, 420), (172, 480)], 5, 6), ([(240, 330), (232, 420)], 5, 6)], field=-.12*(xx-190)/60); o.outline(b)
    v = o.poly([(178, 240, 1), (214, 240, 1), (208, 320, 1), (206, 500, 1), (184, 500, 1), (184, 320, 1)]); o.shade(v, SC, r=16, folds=[([(196, 270), (190, 330)], 3, 4)]); o.outline(v)
    n = o.poly([(178, 205, 1), (212, 205, 1), (212, 246), (196, 264, 1), (178, 246)]); o.shade(n, DOC['skin'], r=10, lo=0, hi=3); o.outline(n)
    for q in ([(176, 238, 1), (184, 236, 1), (190, 290, 1), (178, 300, 1), (166, 262, 1)], [(216, 238, 1), (208, 236, 1), (204, 290, 1), (216, 300, 1), (228, 262, 1)]): m = o.poly(q, False); o.shade(m, CT, r=6, lo=1, hi=3); o.outline(m)
    o.fill(o.stroke([(182, 242), (178, 280), (190, 316)], 2) | o.stroke([(212, 242), (218, 276), (210, 306)], 2), INK); d = o.ell(191, 319, 5, 5); o.shade(d, GR[1:], r=4); o.outline(d)
    bd = o.rect(222, 306, 18, 24); o.fill(bd, GR[5]); o.outline(bd); o.fill(o.rect(222, 306, 18, 6), GN[1]); o.fill(o.rect(225, 315, 6, 7), DOC['skin'][3]); o.fill(o.rect(233, 316, 5, 1) | o.rect(233, 319, 5, 1) | o.rect(225, 325, 12, 1), GR[2]); 
    f = Spr(W, H); face(f, 194, 180, .44, look=DOC, neck=False, **{**dict(jaw=0, lid=.82, gaze=(-1, .7), raise_=.15, worry=.35), **kw}); f.outline(); o.over(f)
    # arm with tablet
    a = o.poly([(236, 262), (252, 282), (262, 330), (264, 372), (250, 384), (236, 376), (232, 330), (226, 290)]); o.shade(a, CT, r=13, folds=[([(236, 340), (250, 350), (262, 344)], 3, 5)], field=-.12); o.outline(a)
    t = o.poly([(196, 366, 1), (246, 352, 1), (258, 408, 1), (206, 424, 1)], False); o.fill(t, GR[1]); o.outline(t); s = o.poly([(200, 370, 1), (243, 358, 1), (253, 405, 1), (208, 419, 1)], False); o.fill(s, TL[0]); o.fill(o.stroke([(208, 398), (216, 395), (220, 384), (225, 402), (229, 390), (246, 385)], 1, None, False), GN[2]); o.fill(o.stroke([(206, 378), (226, 372)], 2), CY[3]); o.fill(o.stroke([(208, 384), (220, 381)], 1), CY[1]); o.fill(o.stroke([(214, 411), (246, 401)], 1), CY[1])
    f2 = o.poly([(236, 384), (250, 376), (262, 382), (264, 398), (254, 410), (242, 406)]); o.shade(f2, CY, r=8, lo=1, hi=4, folds=[([(238, 392), (252, 390)], 2, 3), ([(240, 400), (254, 398)], 2, 3)]); o.outline(f2, CY[0]); return o
def exam_arm():
    """two-finger palpation in front of the ear: assessment only"""
    o = Spr(W, H); CT = [NT[4], GR[3], GR[4], GR[5]]
    u = o.poly([(156, 254), (170, 262), (178, 296), (180, 326), (170, 342), (156, 338), (148, 318), (146, 280)]); o.shade(u, CT, r=13, folds=[([(150, 306), (164, 314), (178, 308)], 3, 5)]); o.outline(u)
    l = o.poly([(178, 330), (166, 344), (152, 336), (140, 312), (134, 298), (148, 288), (158, 302)]); o.shade(l, CT, r=11, folds=[([(150, 318), (162, 312)], 3, 5)]); o.outline(l)
    h = o.poly([(134, 300), (128, 290), (127, 280), (134, 274), (144, 278), (149, 290), (146, 298)]); o.shade(h, CY, r=8, lo=1, hi=4); o.outline(h, CY[0])
    for q in ([(130, 284), (126, 274), (124, 263)], [(135, 280), (133, 270), (131, 260)]): m = o.stroke(q, 6, 5); o.shade(m, CY, r=3, lo=1, hi=4); o.outline(m, CY[0])
    for q in ([(141, 282), (142, 274), (138, 272)], [(145, 288), (149, 282), (145, 278)]): m = o.stroke(q, 6, 5); o.shade(m, CY, r=3, lo=1, hi=3); o.outline(m, CY[0])
    return o
def compose():
    o = background(); o.over(doctor()); o.over(chair()); o.over(patient()); o.over(exam_arm()); return o
if __name__ == "__main__": compose().img().resize((W*3, H*3), 0).save(sys.argv[1])
