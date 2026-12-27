"""Scene 01 set: night living room, couch, seated body, cat. All layers 270x480 unless noted."""
from hero import *
W, H = 270, 480
CO, LA, WD, GN = R["couch"], R["lamp"], R["wood"], R["green"]
rng = np.random.default_rng(7)
def yx(): return np.mgrid[:H, :W]

def background():
    o = Spr(W, H); yy, xx = yx()
    # wall lit by lamp (dithered pools of light)
    d = np.hypot((xx-38)*1., (yy-168)*.8); t = np.clip(1-d/210, 0, 1)**1.5
    o.grad(o.rect(0, 0, W, 332), [NT[1], NT[2], NT[3], R["couch"][2], R["couch"][3]], t*.95+.08*(1-yy/332.), .9)
    # wallpaper: tiny crosses
    for y in range(12, 330, 22):
        for x in range((y//22 % 2)*12+4, W, 24):
            m = o.rect(x-1, y, 3, 1) | o.rect(x, y-1, 1, 3); o.lighter(m, 1)
    # ---- window
    wx, wy, ww, wh = 158, 62, 88, 138
    o.fill(o.rect(wx-7, wy-7, ww+14, wh+14), WD[0]); o.fill(o.rect(wx-6, wy-6, ww+12, wh+12), WD[2]); o.fill(o.rect(wx-6, wy-6, ww+12, 2), WD[4]); o.fill(o.rect(wx-6, wy-6, 2, wh+12), WD[3])
    G = o.rect(wx, wy, ww, wh); o.grad(G, [NT[0], NT[1], NT[2], NT[3], NT[4], CO[3]], (yy-wy)/wh, .8)
    for _ in range(26):
        x, y = rng.integers(wx+2, wx+ww-2), rng.integers(wy+2, wy+70); o.fill(o.rect(x, y, 1, 1), NT[6] if rng.random() < .6 else GR[5])
    moon = o.ell(wx+64, wy+27, 13, 13); o.shade(moon, [LA[3], LA[4], R["bone"][5]], r=10, light=(-.6, -.5, .7)); 
    for cx, cy, rr in ((60, 22, 3), (69, 31, 2.4), (63, 34, 1.6)): o.fill(o.ell(wx+cx, wy+cy, rr, rr) & moon, LA[3])
    o.fill(o.ell(wx+64, wy+27, 13, 13) & o.ell(wx+58, wy+23, 14, 14) & False | False & moon, LA[3])
    for layer, (c, base, hmin, hmax) in enumerate(((NT[3], 138, 34, 66), (NT[1], 138, 14, 44))):
        x = wx
        while x < wx+ww:
            w = int(rng.integers(9, 18)); h = int(rng.integers(hmin, hmax)); b = o.rect(x, wy+base-h, w, h) & G; o.fill(b, c)
            if layer: o.fill(o.rect(x, wy+base-h, 1, h) & G, NT[2])
            if rng.random() < .4: o.fill(o.rect(x+w//2, wy+base-h-6, 1, 6) & G, c); o.fill(o.rect(x+w//2, wy+base-h-7, 1, 1) & G, RD[2])
            for yy_ in range(wy+base-h+3, wy+base-2, 4):
                for xx_ in range(x+2, x+w-2, 3):
                    if rng.random() < (.45 if layer else .25): o.fill(o.rect(xx_, yy_, 1, 2) & G, LA[3] if rng.random() < .7 and layer else (LA[1] if layer else NT[5]))
            x += w
    o.fill(o.rect(wx+ww//2-1, wy, 3, wh), WD[2]); o.fill(o.rect(wx+ww//2-1, wy, 1, wh), WD[3]); o.fill(o.rect(wx, wy+66, ww, 3), WD[2]); o.fill(o.rect(wx, wy+66, ww, 1), WD[4])
    for k in range(20): o.lighter(o.rect(wx+4+k, wy+6+k*2 if False else wy+30-k, 2, 1) & G, 1); 
    o.fill(o.rect(wx-10, wy+wh+5, ww+20, 5), WD[2]); o.fill(o.rect(wx-10, wy+wh+5, ww+20, 1), WD[4]); o.fill(o.rect(wx-10, wy+wh+10, ww+20, 1), WD[0])
    # curtains
    for x0, x1, fl in ((144, 170, 1), (236, 268, -1)):
        c = o.poly([(x0, 48, 1), (x1, 48, 1), (x1-3*fl, 120), (x1-1, 214, 1), (x0-2, 214, 1), (x0+1, 120)])
        o.shade(c, [NT[1], CO[1], CO[2], CO[3]], r=5, folds=[([(x, 48), (x+fl*2, 120), (x, 214)], 4, 5) for x in range(x0+4, x1, 7)], light=(-.8, -.2, .5)); o.outline(c)
    o.fill(o.rect(136, 45, 134, 3), WD[3]); o.fill(o.rect(136, 48, 134, 1), WD[0]); o.fill(o.ell(136, 46, 3.5, 3.5), LA[2])
    # ---- shelf with props
    o.fill(o.rect(8, 92, 116, 5), WD[3]); o.fill(o.rect(8, 92, 116, 1), WD[4]); o.fill(o.rect(8, 97, 116, 1), WD[0]); o.darker(o.rect(10, 98, 112, 5), 1)
    x = 12
    for w, h, c, c2 in ((6, 25, TL[2], TL[3]), (5, 21, RD[1], RD[2]), (7, 27, LA[1], LA[2]), (5, 23, GN[1], GN[2]), (6, 19, NT[4], NT[5])):
        o.fill(o.rect(x-1, 91-h, w+2, h+1), INK); o.fill(o.rect(x, 92-h, w, h), c); o.fill(o.rect(x, 92-h, 2, h), c2); o.fill(o.rect(x+1, 96-h, w-2, 2), LA[4]); o.fill(o.rect(x+2, 88, w-3, 1), LA[3]); x += w+1
    # molar trophy
    t = o.poly([(54, 72), (56, 62), (63, 64), (68, 61), (75, 64), (76, 73), (72, 80), (72, 91, 1), (68, 90), (65, 81), (62, 90), (58, 91, 1), (58, 80)]); o.shade(t, BN[1:], r=7, amb=.08); o.outline(t)
    # retro CRT
    b = o.poly([(82, 60, 1), (118, 60, 1), (120, 91, 1), (80, 91, 1)], False); o.shade(b, GR[1:5], r=5); o.outline(b)
    sc = o.rect(85, 64, 23, 21); o.fill(sc, TL[0]); o.outline(sc); o.fill(o.rect(86, 80, 21, 1), GN[2]); o.fill(o.rect(90, 76, 3, 4), LA[3]); o.fill(o.rect(90, 73, 3, 2), RD[2]); o.fill(o.rect(99, 72, 6, 2), GN[2]); o.fill(o.rect(102, 68, 2, 2), LA[3]); o.fill(o.rect(86, 65, 8, 1), TL[3])
    o.fill(o.ell(113.5, 68, 2, 2), LA[2]); o.fill(o.ell(113.5, 75, 2, 2), RD[2]); o.fill(o.rect(111, 81, 5, 1), INK); o.fill(o.rect(111, 83, 5, 1), INK); o.fill(o.stroke([(98, 60), (91, 49)], 1) | o.stroke([(102, 60), (110, 50)], 1), GR[3])
    # poster (PX = left edge)
    PX = 70
    o.fill(o.rect(PX, 112, 44, 58), INK); o.fill(o.rect(PX+1, 113, 42, 56), LA[2]); o.fill(o.rect(PX+3, 115, 38, 52), TL[0]); o.grad(o.rect(PX+3, 115, 38, 52), [TL[0], TL[1], TL[2]], (yy-115)/60, .8)
    s = o.ell(PX+22, 136, 12, 11) | o.rect(PX+16, 142, 12, 9); o.shade(s, BN[2:], r=8, amb=.1); o.outline(s); o.fill(o.ell(PX+17.5, 137, 3, 3.4) | o.ell(PX+26.5, 137, 3, 3.4) | o.rect(PX+21, 142, 2, 3), INK); o.fill(sum((o.rect(PX+x-86, 147, 1, 4) for x in (104, 107, 110)), np.zeros_like(s)) > 0, INK)
    f = font.body("CK", LA[3], None); o.over(f, PX+16, 154)
    # ---- floor
    o.grad(o.rect(0, 332, W, 148), [NT[0], WD[0], WD[1], WD[2]], np.clip(.75-np.hypot((xx-60)/230, (yy-400)/120)*.6, 0, 1), .7)
    for y in (344, 360, 380, 404, 434, 470): o.fill(o.rect(0, y, W, 1), WD[0]); o.lighter(o.rect(0, y+1, W, 1), 1)
    for i, y in enumerate((332, 344, 360, 380, 404, 434)):
        for x in range((i*37) % 60, W, 74): o.fill(o.rect(x, y, 1, (12, 16, 20, 24, 30, 36)[i]), WD[0])
    o.fill(o.rect(0, 322, W, 10), WD[2]); o.fill(o.rect(0, 322, W, 1), WD[4]); o.fill(o.rect(0, 331, W, 1), INK)
    # rug
    rg = o.ell(135, 438, 128, 33); o.fill(rg, TL[1]); o.fill(o.ell(135, 438, 122, 30), TL[0]); o.fill(o.ell(135, 438, 118, 28), TL[1]); 
    a = np.arctan2((yy-438)*3.9, xx-135); rr = np.hypot((xx-135)/118, (yy-438)/28.); o.fill((rr < .86) & (rr > .62) & ((a*18/np.pi).astype(int) % 2 == 0), LA[1]); o.fill((rr < .56) & (rr > .5), CO[3]); o.outline(rg)
    o.darker((xx > 175) & (yy > 332) & rg, 1)
    # ---- lamp
    o.fill(o.rect(34, 176, 3, 190), WD[0]); o.fill(o.rect(34, 176, 1, 190), LA[2])
    L = o.poly([(22, 128, 1), (50, 128, 1), (66, 176, 1), (6, 176, 1)], False); o.grad(L, [LA[2], LA[3], LA[4]], 1-np.abs(xx-34)/34, .5); o.fill(L & (yy > 172), LA[1]); o.fill(L & (yy < 131), LA[1]); o.outline(L)
    return o

def couch():
    o = Spr(W, H); yy, xx = yx()
    B = o.poly([(20, 262), (30, 246), (80, 242), (133, 246, 1), (137, 246, 1), (190, 242), (242, 246), (252, 262), (252, 372, 1), (20, 372, 1)])
    fl = [([(135, 244), (134, 300), (135, 360)], 4, 9)]
    for bx in (62, 104, 168, 210): fl += [([(bx, 292), (bx-14, 275)], 3, 3), ([(bx, 292), (bx+14, 275)], 3, 3), ([(bx, 292), (bx-12, 312)], 3, 3), ([(bx, 292), (bx+12, 312)], 3, 3)]
    o.shade(B, CO, r=20, lo=1, hi=4, folds=fl, amb=-.1, field=-.25*(xx-60)/200); o.outline(B)
    for bx in (62, 104, 168, 210): m = o.ell(bx, 292, 3, 3); o.fill(m, CO[4]); o.outline(m, CO[0]); 
    S = o.poly([(28, 344), (40, 338), (230, 338), (242, 344), (244, 376), (236, 384), (34, 384), (26, 376)]); o.shade(S, CO, r=14, lo=1, hi=5, folds=[([(135, 336), (135, 384)], 3, 8)], field=-.25*(xx-60)/200); o.outline(S)
    A = o.poly([(18, 384, 1), (252, 384, 1), (250, 410, 1), (20, 410, 1)]); o.shade(A, CO, r=8, lo=0, hi=3, field=-.25*(xx-60)/200); o.outline(A)
    for x0 in (4, 222):
        a = o.poly([(x0, 330), (x0+4, 306), (x0+22, 298), (x0+40, 306), (x0+44, 330), (x0+42, 412, 1), (x0+2, 412, 1)]); o.shade(a, CO, r=17, lo=1, hi=5, field=-.25*(xx-60)/200, folds=[([(x0+8, 334), (x0+36, 334)], 2, 3)]); o.outline(a)
        f = o.ell(x0+22, 318, 15, 13); o.shade(f, CO, r=12, lo=1, hi=5, field=-.25*(xx-60)/200, folds=[([(x0+22, 318), (x0+12, 310)], 2, 2), ([(x0+22, 318), (x0+33, 326)], 2, 2)]); o.outline(f, CO[0]); o.fill(o.ell(x0+22, 318, 2, 2), CO[5])
        lg = o.rect(x0+6, 413, 8, 8); o.fill(lg, WD[3]); o.fill(o.rect(x0+11, 413, 3, 8), WD[1]); o.outline(lg)
    # blanket thrown over the left arm
    b = o.poly([(2, 312), (20, 300), (42, 304), (46, 330), (40, 372), (30, 366), (22, 374), (12, 366), (4, 370)]); o.shade(b, LA[:4], r=10, folds=[([(14, 306), (12, 366)], 3, 4), ([(26, 304), (28, 366)], 3, 4), ([(37, 306), (38, 366)], 3, 4)]); 
    for y in (322, 340, 356): o.recolor(b & (np.abs(yy-y-((xx-22)/14)**2) < 2), {LA[0]: RD[0], LA[1]: RD[1], LA[2]: RD[2], LA[3]: RD[3]})
    o.outline(b); return o

def hand(o, q, r=5, lo=1, folds=()):
    m = o.poly(q); o.shade(m, SK, r=r, lo=lo, hi=5, folds=folds, blur=.8); o.outline(m, SK[0]); return m

def body(swing=0.):
    """hoodie, sweatpants, socks. swing: far arm rotation about the shoulder (deg, 0 = full stretch). Returned without head; front arm separate so the pad overlaps."""
    o = Spr(W, H); yy, xx = yx(); fld = -.22*(xx-120)/80
    PN = [NT[0], GR[1], GR[2], NT[4], GR[3], GR[4]]
    # legs: thighs come toward camera, knees apart
    for k, x in ((-1, 104), (1, 166)):
        sh = o.poly([(x-17, 372), (x+17, 372), (x+15+k*3, 410), (x+12+k*5, 440), (x-12+k*5, 440), (x-15+k*3, 410)]); o.shade(sh, PN, r=14, lo=0, hi=4, field=fld-.05, folds=[([(x-14, 398), (x, 404), (x+13, 399)], 3, 4), ([(x-12, 428), (x+4, 432)], 3, 4)]); o.outline(sh)
        sk = o.poly([(x-11+k*5, 436), (x+11+k*5, 436), (x+13+k*8, 450), (x+12+k*12, 462), (x-6+k*11, 464), (x-15+k*8, 456)]); o.shade(sk, BN, r=9, lo=1, hi=5, field=fld); 
        for y in (440, 444): o.recolor(sk & (yy >= y) & (yy < y+2), {BN[i]: RD[min(3, max(0, i-1))] for i in range(6)})
        o.outline(sk)
        kn = o.poly([(x-20-k*2, 356), (x-10, 344), (x+10, 344), (x+20-k*2, 356), (x+20, 376), (x+8, 388), (x-8, 388), (x-20, 376)]); o.shade(kn, PN, r=19, lo=1, hi=5, field=fld, folds=[([(x-12, 352), (x-2, 358), (x+12, 352)], 3, 4), ([(x-17, 376), (x-4, 382)], 2, 3)]); o.outline(kn)
    # torso
    T_ = o.poly([(100, 286), (118, 276), (152, 276), (170, 286), (182, 304), (178, 334), (180, 358), (166, 366), (104, 366), (90, 358), (92, 334), (88, 304)])
    o.shade(T_, TL, r=26, lo=0, hi=4, field=fld, folds=[([(98, 312), (112, 322), (128, 324)], 4, 5), ([(172, 314), (158, 326), (146, 328)], 4, 5), ([(96, 340), (116, 346), (140, 342)], 4, 5), ([(172, 344), (156, 350)], 4, 5), ([(120, 296), (128, 314)], 3, 3)]); o.outline(T_)
    pk = o.poly([(112, 336, 1), (158, 336, 1), (168, 356), (160, 362), (110, 362), (102, 356)]); o.fill(o.edge_in(pk, 0, -1) | o.edge_in(pk, -1, 0) | o.edge_in(pk, 1, 0), TL[0]); hm = o.rect(92, 358, 88, 8) & T_; o.darker(hm, 1); o.fill(o.rect(92, 358, 88, 1) & T_, TL[0])
    for x in range(94, 178, 3): o.fill(o.rect(x, 359, 1, 7) & T_, TL[0])
    # chest print: little pixel tooth
    tt = o.poly([(129, 312), (131, 307), (135, 309), (139, 307), (142, 312), (140, 318), (140, 325, 1), (136, 319), (134, 319), (131, 325, 1), (131, 318)]); o.fill(tt, TL[5]); o.fill(tt & (xx > 138), TL[4])
    # raised far arm
    Z = lambda q: xf(xf(q, 1, -172, -296), 1, 172, 296, swing)
    ua = o.poly(Z([(158, 296), (170, 284), (186, 268), (200, 246), (214, 240), (222, 250), (216, 268), (200, 296), (182, 316), (168, 316)])); o.shade(ua, TL, r=14, lo=0, hi=4, field=-.12, folds=[(Z([(196, 256), (206, 266), (214, 266)]), 3, 5), (Z([(178, 288), (190, 296)]), 3, 5)]); o.outline(ua)
    fa = o.poly(Z([(200, 258), (196, 236), (194, 206), (198, 196), (212, 196), (217, 206), (222, 236), (224, 254), (214, 264)])); o.shade(fa, TL, r=12, lo=0, hi=4, field=-.1, folds=[(Z([(200, 246), (210, 240), (220, 246)]), 3, 5), (Z([(198, 224), (212, 228)]), 3, 4)]); o.outline(fa)
    cf = o.poly(Z([(194, 200), (195, 192), (214, 192), (216, 200), (214, 205), (196, 205)])); o.shade(cf, TL, r=5, lo=1, hi=4); o.outline(cf)
    hand(o, Z([(197, 192), (194, 180), (196, 168), (204, 164), (213, 166), (217, 176), (215, 186), (212, 193)]), 7)
    for x, y in ((197, 167), (202, 163), (208, 163), (213, 167)): hand(o, Z([(x-3, y+5), (x-3, y-3), (x, y-6), (x+3, y-3), (x+3, y+5)]), 3)
    hand(o, Z([(195, 184), (194, 177), (200, 174), (207, 177), (205, 182), (199, 183)]), 3)
    # hood + collar around the neck
    hd = o.poly([(98, 288), (104, 272), (135, 268), (166, 272), (172, 288), (160, 300), (135, 304), (110, 300)]); o.shade(hd, TL, r=11, lo=0, hi=4, field=fld, folds=[([(106, 284), (118, 294), (135, 297), (152, 294), (164, 284)], 4, 6)]); o.outline(hd)
    o.fill(o.poly([(112, 280), (135, 290), (158, 280), (150, 270), (120, 270)]), TL[0])
    for x, l in ((124, 24), (146, 20)): o.fill(o.rect(x, 298, 2, l), TL[5]); o.fill(o.rect(x+2, 298, 1, l), TL[0]); o.fill(o.rect(x-1, 298+l, 4, 3), LA[3])
    return o

def front_arm():
    o = Spr(W, H); yy, xx = yx()
    ua = o.poly([(98, 288), (110, 294), (110, 318), (98, 344), (86, 358), (72, 354), (70, 340), (80, 312), (88, 294)]); o.shade(ua, TL, r=14, lo=1, hi=4, folds=[([(76, 338), (88, 340), (98, 334)], 3, 5), ([(88, 310), (100, 316)], 3, 4)]); o.outline(ua)
    fa = o.poly([(72, 342), (84, 338), (104, 346), (118, 352), (116, 366), (100, 366), (80, 362), (71, 354)]); o.shade(fa, TL, r=11, lo=1, hi=4, folds=[([(82, 342), (84, 352), (80, 360)], 3, 5), ([(98, 348), (98, 362)], 3, 4)]); o.outline(fa)
    cf = o.poly([(114, 350), (121, 351), (121, 367), (113, 366)]); o.shade(cf, TL, r=4, lo=1, hi=4); o.outline(cf)
    # gamepad
    g = o.poly([(122, 360), (128, 352), (142, 353), (154, 352), (162, 360), (165, 374), (158, 378), (151, 368), (134, 368), (127, 378), (119, 374)]); o.shade(g, GR[1:], r=8, lo=0, hi=3); o.outline(g)
    o.fill(o.rect(130, 356, 2, 6) | o.rect(128, 358, 6, 2), INK); o.fill(o.ell(152, 357, 1.4, 1.4), RD[2]); o.fill(o.ell(156, 360, 1.4, 1.4), GN[2]); o.fill(o.ell(149, 361, 1.4, 1.4), LA[3]); o.fill(o.rect(140, 357, 4, 1), CY[2])
    hand(o, [(120, 353), (128, 350), (133, 354), (132, 358), (127, 358), (130, 364), (128, 369), (120, 368)], 5, folds=[([(122, 361), (129, 361)], 1.5, 2), ([(122, 365), (128, 365)], 1.5, 2)])
    return o

def cat(state="sleep"):
    """90x60 sprite: loaf cat; humour beat reacts to the locked jaw"""
    o = Spr(64, 60); FU = [NT[0], GR[1], GR[2], GR[3], GR[4]]; y0 = 0 if state == "sleep" else -3
    b = o.poly([(8, 46), (12, 32), (28, 26), (46, 28), (56, 40), (56, 52), (46, 56), (14, 56)]); o.shade(b, FU, r=15, lo=0, hi=3, folds=[([(40, 32), (46, 42), (44, 54)], 3, 4)]); 
    for q in ([(34, 27), (36, 34)], [(41, 28), (44, 35)], [(48, 31), (51, 38)]): o.fill(o.stroke(q, 3, 1) & b, FU[0])
    o.outline(b)
    t = o.stroke([(54, 50), (60, 44), (59, 34), (54, 30)] if state == "sleep" else [(54, 50), (60, 40), (58, 24), (62, 12)], 6 if state == "sleep" else 8, 3); o.shade(t, FU, r=3, lo=0, hi=3); o.outline(t)
    h = o.poly([(4, 40+y0), (4, 26+y0), (6, 12+y0, 1), (14, 19+y0), (24, 19+y0), (32, 12+y0, 1), (34, 26+y0), (34, 40+y0), (26, 48+y0), (12, 48+y0)]); o.shade(h, FU, r=14, lo=1, hi=4); o.outline(h)
    o.fill(o.poly([(8, 16+y0, 1), (13, 21+y0, 1), (8, 24+y0, 1)]) | o.poly([(30, 16+y0, 1), (25, 21+y0, 1), (30, 24+y0, 1)]), CO[4])
    for x in (15, 19, 23): o.fill(o.rect(x-1, 20+y0, 2, 5), FU[0])
    mz = o.ell(19, 40+y0, 8, 5.5); o.fill(mz, GR[5]); o.fill(mz & (np.mgrid[:60, :64][0] > 42+y0), GR[4]); o.fill(o.rect(17, 36+y0, 4, 2), CO[4]); o.fill(o.rect(18, 38+y0, 1, 2), INK)
    if state == "sleep":
        for x in (11, 26): o.fill(o.stroke([(x-4, 32), (x, 34), (x+4, 32)], 1), INK)
        o.fill(o.stroke([(15, 41), (18, 42), (21, 41)], 1), INK)
    elif state == "yawn":
        for x in (11, 26): o.fill(o.stroke([(x-4, 28), (x, 26), (x+4, 29)], 2), INK)
        m = o.ell(19, 40, 7, 8); o.fill(m, MU[0]); o.outline(m); o.fill(o.ell(19, 45, 4, 3), CO[4]); o.fill(o.rect(14, 33, 2, 4) | o.rect(22, 33, 2, 4), GR[5]); o.fill(o.rect(17, 29, 4, 2), CO[4])
    else:
        for x in (11, 26): e = o.ell(x+.5, 29, 5, 5.6); o.fill(e, LA[3]); o.outline(e); o.fill(o.ell(x+.5, 29, 1.7, 2.4), INK); o.fill(o.rect(x-2, 26, 2, 2), GR[5])
        o.fill(o.ell(18.5, 39, 2.4, 2.4), MU[0])
    for y in (39, 42): o.fill(o.stroke([(-1, y+y0), (8, y+y0-1)], 1) | o.stroke([(30, y+y0-1), (38, y+y0)], 1), GR[5])
    p = o.ell(16, 55, 6, 4) | o.ell(28, 55, 6, 4); o.shade(p, FU, r=4, lo=2, hi=4); o.outline(p); return o

def foreground():
    o = Spr(W, H)
    tb = o.poly([(-10, 468, 1), (280, 468, 1), (280, 490, 1), (-10, 490, 1)]); o.fill(tb, WD[1]); o.fill(o.rect(0, 468, W, 2), WD[3]); o.fill(o.rect(0, 467, W, 1), INK)
    m = o.poly([(28, 446, 1), (48, 446, 1), (47, 471, 1), (30, 471, 1)]); o.shade(m, RD, r=7, lo=0, hi=3); o.outline(m); hdl = o.stroke([(48, 451), (56, 453), (55, 463), (47, 465)], 3); o.fill(hdl, RD[1]); o.outline(hdl); o.over(m_ := Spr(1, 1)); o.fill(o.rect(29, 446, 18, 2), WD[0])
    pz = o.poly([(196, 458, 1), (262, 458, 1), (268, 474, 1), (190, 474, 1)]); o.fill(pz, WD[4]); o.fill(o.rect(196, 459, 66, 2) & pz, LA[3]); o.outline(pz); o.over(font.body("PIZZA", RD[1], None), 214, 462); return o

def compose(jaw=1, lid=0, cat_state="sleep", **kw):
    o = background(); o.over(couch()); c = cat(cat_state); o.over(c, 176, 290)
    o.over(body()); hd = Spr(W, H); face(hd, 135, 222, .46, jaw=jaw, lid=lid, **kw); hd.outline(); o.over(hd); o.over(front_arm()); o.over(foreground()); return o
if __name__ == "__main__":
    a = compose(1, 0, blush=1, tears=1).img(); a.resize((W*3, H*3), 0).save(sys.argv[1])
