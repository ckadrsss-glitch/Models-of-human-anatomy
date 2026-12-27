"""Hero character rig ("Max"): parametric front face, usable at any scale. Units: 1 = 1px at close-up size."""
import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3]/"engine/py"))
import numpy as np
from ckpx import *
SK, HR, TL, NT, MU, BN, GR, RD, CY = (R[k] for k in "skin hair teal night muscle bone grey red cyan".split())

MAX = dict(skin=SK, hair=HR, style='messy')
DOC = dict(skin=[HR[0], SK[0], SK[1], SK[2], SK[3], SK[4], SK[5]], hair=[NT[0], NT[1], NT[2], NT[3], NT[4]], style='bun')
def face(o, X, Y, s=1., jaw=0., lid=1., gaze=(0, 0), raise_=0., worry=0., squint=0., tears=0, sweat=0, blush=0, rot=0, rim=NT[5], neck=True, ears=True, look=MAX, smile=0.):
    """draw head with origin (between the eyes) at X,Y"""
    SK, HR, style = look['skin'], look['hair'], look['style']; big = s > .6; J = jaw
    T = lambda pts, sx=1: xf(pts, s, X, Y, rot, sx)
    pt = lambda x, y: T([(x, y)])[0][:2]
    lw = lambda w: max(1, w*s)
    # --- back hair
    bh = o.poly(T([(-74, 26), (-88, -18), (-86, -66), (-52, -108), (0, -118), (54, -108), (86, -66), (88, -18), (74, 26), (50, 40), (-50, 40)]))
    o.shade(bh, HR[:3], r=20*s, amb=-.25)
    # --- neck
    if neck:
        nk = o.poly(T([(-40, 60, 1), (40, 60, 1), (42, 120), (58, 168, 1), (-58, 168, 1), (-42, 120)]))
        o.shade(nk, SK, r=30*s, lo=0, hi=3, amb=-.12)
    # --- ears
    if ears:
        for k in (-1, 1):
            e = o.poly(T([(68, -8), (80, -16), (89, -6), (86, 14), (78, 30), (68, 28)], k))
            o.shade(e, SK, r=8*s, lo=1, hi=4 if k < 0 else 3); o.outline(e, SK[0])
            o.fill(o.poly(T([(73, -2), (81, -6), (82, 6), (76, 18), (74, 8)], k)), SK[1] if k < 0 else SK[0])
            if big: o.fill(o.stroke(T([(76, -9), (84, -8), (84, 6), (79, 20)], k), 2), SK[4] if k < 0 else SK[2], e)
    # --- face
    cy = 100+J*50; cw = 30-J*4
    F = o.poly(T([(-72, -46), (-73, 0), (-70, 34+J*8), (-65, 62+J*22), (-49, 84+J*38), (-cw, cy-3), (0, cy), (cw, cy-3), (49, 84+J*38), (65, 62+J*22), (70, 34+J*8), (73, 0), (72, -46), (52, -88), (0, -98), (-52, -88)]))
    P = lambda x, y, rx, ry, A: (*pt(x, y), rx*s, ry*s, A*s)
    o.shade(F, SK, r=46*s, lo=1, hi=5, gain=1.06, amb=-.02, blur=2.2*s+.4, bumps=[
        P(-40, 34+J*6, 22, 18, 9), P(40, 34+J*6, 22, 18, 9), P(0, -58, 60, 26, 6), P(0, cy-14, 24, 14, 12), P(-32, 0, 20, 14, -9), P(32, 0, 20, 14, -9),
        P(-54, 62+J*20, 14, 26, -5*J), P(54, 62+J*20, 14, 26, -5*J)])
    o.outline(F, SK[0])
    # hair cast shadow on forehead
    if style == 'messy': fs = o.poly(T([(-76, -44, 1), (-64, -36), (-48, -46), (-34, -34), (-14, -50), (6, -38), (26, -52), (44, -38), (60, -46), (76, -36, 1), (76, -110, 1), (-76, -110, 1)]))
    else: fs = o.poly(T([(-80, -20, 1), (-66, -40), (-40, -66), (0, -74), (40, -66), (66, -40), (80, -20, 1), (80, -120, 1), (-80, -120, 1)]))
    o.darker(fs & F, 1)
    if blush:
        for k in (-1, 1):
            b = o.ell(*pt(k*47, 34+J*4), 15*s, 8*s) & F; yy, xx = np.indices(b.shape); o.fill(b & ((xx+yy) % 2 == 0), SK[3] if k < 0 else SK[2])
    # --- nose
    ny = 32-J*3
    o.fill(o.poly(T([(4, -10), (11, 4), (19, ny-3), (15, ny+6), (2, ny+8), (8, ny-6), (5, 6)])), SK[3])
    if big:
        o.fill(o.poly(T([(-5, 0), (0, -4), (3, 10), (3, ny-6), (-4, ny-2), (-6, ny-10)])), SK[6]); o.fill(o.ell(*pt(-3, ny-5), 4*s, 3.4*s), SK[6])
        o.fill(o.stroke(T([(-16, ny-4), (-19, ny+3), (-12, ny+8)]), 2), SK[2])
        o.fill(o.stroke(T([(18, ny-5), (21, ny+3), (13, ny+8)]), 2), SK[1])
    for k in (-1, 1): o.fill(o.ell(*pt(k*9, ny+7), max(1.1, 5*s), max(.9, 2.6*s)), SK[0])
    if big: o.fill(o.stroke(T([(-4, ny+8), (0, ny+10), (4, ny+8)]), 1), SK[1])
    # --- eyes
    for k in (-1, 1):
        ex, ey = k*33, 2; sq = squint
        if lid <= .12:   # squeezed shut
            o.fill(o.poly(T([(-19, -5), (0, -12), (19, -4), (18, 6), (0, 9), (-18, 6)], 1) if False else T([(ex-19, ey-7), (ex, ey-13), (ex+19, ey-7), (ex+18, ey+5), (ex, ey+9), (ex-18, ey+5)])), SK[3 if k < 0 else 2])
            q = [(ex-k*20, ey-1), (ex-k*9, ey+5), (ex+k*6, ey+4), (ex+k*21, ey-5)]
            o.fill(o.stroke(T(q), lw(4.6), lw(3)), HR[0])
            if big:
                o.fill(o.stroke(T([(ex+k*17, ey-1), (ex+k*25, ey+3)]), 2), HR[0]); o.fill(o.stroke(T([(ex+k*20, ey-6), (ex+k*28, ey-7)]), 2), HR[0])
                o.fill(o.stroke(T([(ex-k*16, ey-9), (ex, ey-7), (ex+k*16, ey-13)]), 1), SK[1]); o.fill(o.stroke(T([(ex-k*12, ey+13), (ex, ey+14), (ex+k*13, ey+9)]), 1), SK[1])
                o.fill(o.stroke(T([(ex-k*15, ey-12), (ex, ey-14), (ex+k*8, ey-15)]), 2), SK[4 if k < 0 else 3])
            continue
        L = lid; up, dn = 14*L, 10.5*min(L, 1.25)*(1-.35*sq); wx = 20+max(0, L-1)*5
        o.fill(o.poly(T([(ex-wx-4, ey), (ex-8, ey-up-6), (ex+8, ey-up-6), (ex+wx+4, ey), (ex+10, ey+dn+5), (ex-10, ey+dn+5)])), SK[3 if k < 0 else 2])
        E = o.poly(T([(ex-k*wx, ey+3), (ex-k*13, ey-up*.72), (ex+k*1, ey-up), (ex+k*14, ey-up*.78), (ex+k*wx, ey-1), (ex+k*13, ey+dn*.86), (ex-k*2, ey+dn), (ex-k*13, ey+dn*.72)]))
        o.fill(E, GR[5]); o.fill(E & o.poly(T([(ex-30, ey-30, 1), (ex+30, ey-30, 1), (ex+30, ey-up+7), (ex, ey-up+6), (ex-30, ey-up+7)])), GR[4])
        if big: o.fill(E & o.poly(T([(ex-k*wx-2, ey-2, 1), (ex-k*(wx-5), ey+1), (ex-k*(wx-2), ey+8, 1)])), SK[4])
        shrink = 1-max(0, L-1)*.75; ir = 10.4*shrink; gx, gy = ex+gaze[0]*7, ey-1.5+gaze[1]*5
        o.fill(E & o.ell(*pt(gx, gy), max(1.7, (ir+1.4)*s), max(1.9, (ir+1.8)*s)), TL[0])
        o.fill(E & o.ell(*pt(gx, gy), ir*s, (ir+.4)*s), TL[2])
        if big:
            o.fill(E & o.ell(*pt(gx, gy+3), ir*.8*s, ir*.62*s), TL[3]); o.fill(E & o.ell(*pt(gx+1, gy+6*shrink), ir*.5*s, ir*.28*s), TL[4])
        o.fill(E & o.ell(*pt(gx, gy), max(1, ir*.5*s), max(1, ir*.54*s)), NT[0])
        o.fill(E & o.ell(*pt(gx-3.6*shrink, gy-4*shrink), max(.7, 3.1*s*shrink**.5), max(.7, 3.1*s*shrink**.5)), GR[5])
        if big: o.fill(E & o.ell(*pt(gx+4*shrink, gy+4*shrink), 1.4, 1.4), CY[4])
        o.fill(o.stroke(T([(ex-k*(wx+1), ey+3), (ex-k*13, ey-up*.72-1), (ex+k*1, ey-up-1), (ex+k*14, ey-up*.78-1), (ex+k*(wx+4), ey-3)]), lw(3.6), lw(4)), HR[0])
        if big:
            o.fill(o.stroke(T([(ex+k*(wx-1), ey-4), (ex+k*(wx+4), ey-5)]), 3, 1), HR[0])
            o.fill(o.stroke(T([(ex-k*13, ey+dn*.72+1), (ex-k*2, ey+dn+1), (ex+k*13, ey+dn*.86+1)]), 1), SK[1])
            o.fill(o.stroke(T([(ex-k*14, ey-up-4), (ex+k*2, ey-up-7), (ex+k*17, ey-up*.8-5)]), 1), SK[1])
            o.fill(o.stroke(T([(ex-k*12, ey+dn+6), (ex, ey+dn+8), (ex+k*12, ey+dn+5)]), 1), SK[3 if k < 0 else 2])
    # --- brows
    for k in (-1, 1):
        by = -25-raise_*13-J*2+(5 if lid <= .12 else 0); inn = -worry*11+(3 if lid <= .12 else 0); out = worry*5
        B = [(k*12, by+3+inn), (k*26, by-5+inn*.3), (k*42, by-5+out*.4), (k*57, by+5+out)]
        o.fill(o.stroke(T(B), lw(11), lw(5)), HR[1]); 
        if big: o.fill(o.stroke(T([(x, y-2) for x, y in B[:3]]), 3, 2), HR[2 if k > 0 else 3])
    if worry > .4 and big:
        for y in (-52, -45): o.fill(o.stroke(T([(-13, y), (-4, y-3), (5, y-3), (14, y)]), 1) & F & ~bh | False & F, SK[2])
    # --- mouth
    if J < .08:
        o.fill(o.stroke(T([(-19-4*smile, 62-7*smile), (-9, 64+smile*2), (0, 62.5+smile*4), (9, 64+smile*2), (20+4*smile, 60-6*smile)]), lw(2.6)), SK[0])
        if big: o.fill(o.stroke(T([(-9, 71), (0, 73), (9, 71)]), 2), SK[2]); o.fill(o.stroke(T([(-8, 67+smile*3), (0, 68+smile*4), (7, 67+smile*3)]), 2), SK[5])
        if big and smile:
            for k in (-1, 1): o.fill(o.stroke(T([(k*26, 46), (k*30, 54), (k*27, 61)]), 2), SK[2 if k < 0 else 1])
    else:
        t, b = 57-J*6, 66+J*66; w = 22+J*10; m = (t+b)/2
        LP = o.poly(T([(-w-4, m-4), (-w+3, t+3-J*2), (-9, t-4), (0, t-2), (9, t-4), (w-3, t+3-J*2), (w+4, m-4), (w+1, b-10*J), (w*.55, b+5), (0, b+7), (-w*.55, b+5), (-w-1, b-10*J)]))
        o.shade(LP, [SK[1], SK[1], SK[2], SK[2], SK[3]], r=7*s, lo=1, hi=4, blur=.8); o.outline(LP, SK[1])
        M = o.poly(T([(-w, m-4), (-w+6, t+7), (-8, t+2), (0, t+4), (8, t+2), (w-6, t+7), (w, m-4), (w-3, b-12*J), (w*.5, b-1), (0, b+1), (-w*.5, b-1), (-w+3, b-12*J)]))
        o.fill(M, MU[0])
        if J > .3:
            pal = o.ell(*pt(0, t+16*J+4), (w-6)*s, (15*J+4)*s) & M; o.fill(pal, MU[1])
            if big:
                th = o.ell(*pt(0, m-2), (w-13)*s, 13*J*s) & M; o.fill(th, NT[0]); o.fill(o.stroke(T([(-w+9, m+2), (-w+12, m-12), (0, m-19), (w-12, m-12), (w-9, m+2)]), 3) & M, MU[2])
                o.fill(o.poly(T([(-3, m-19), (3, m-19), (5, m-9), (0, m-4), (-4, m-9)])) & M, MU[3]); o.fill(o.ell(*pt(-1, m-9), 1.6, 1.8), MU[5])
        # tongue
        ty = b-(b-m)*.72
        TG = o.poly(T([(-w+5, b+4), (-w+8, ty+8), (-10, ty), (0, ty+3), (10, ty), (w-8, ty+8), (w-5, b+4)])) & M
        o.shade(TG, MU, r=16*s, lo=2, hi=5, blur=1.5*s, folds=[(T([(0, ty+4), (0, b-4)]), max(2, 3*s), 3*s)])
        # teeth
        UT = o.poly(T([(-w+3, t+2, 1), (-w+5, t+13), (-12, t+14), (0, t+15), (12, t+14), (w-5, t+13), (w-3, t+2, 1), (0, t-8, 1)])) & M
        o.fill(UT, BN[5]); o.fill(UT & o.edge_in(UT, 0, 1), BN[3])
        if big:
            o.fill(UT & (np.mgrid[:o.h, :o.w][0] < pt(0, t+6)[1]), BN[4])
            for x in (-20, -12, 0, 12, 20): o.fill(o.stroke(T([(x, t), (x*1.02, t+15)], 1), 1) & UT, BN[2])
            o.fill(UT & o.poly(T([(15, t-9, 1), (w, t-9, 1), (w, t+20, 1), (17, t+20, 1)])), BN[3]); 
        lt = b-11*J-1
        DT = o.poly(T([(-w+6, b-16*J, 1), (-w+9, lt-2), (0, lt+2), (w-9, lt-2), (w-6, b-16*J, 1), (w*.5, b+2), (0, b+5), (-w*.5, b+2)])) & M
        o.fill(DT, BN[4]); o.fill(DT & o.edge_in(DT, 0, -1), BN[5])
        if big:
            for x in (-14, -7, 0, 7, 14): o.fill(o.stroke(T([(x, lt-1), (x*.96, b+3)]), 1) & DT, BN[2])
        o.outline(M, MU[0] if big else SK[0])
        if big:
            o.fill(o.stroke(T([(-w*.45, b+5), (-3, b+6)]), 2), SK[4]); 
            for k in (-1, 1): o.fill(o.stroke(T([(k*21, 38), (k*(w+7), 48), (k*(w+14), m-4)]), 1), SK[2 if k < 0 else 1])
            o.fill(o.stroke(T([(-12, b+14), (0, b+16), (12, b+14)]), 2), SK[2])
    # --- rim light
    e = o.edge_in(F, 1, 0)|o.edge_in(F, 2, 0) if big else o.edge_in(F, 1, 0); yy = np.mgrid[:o.h, :o.w][0]
    o.fill(e & (yy > pt(0, 28)[1]) & (yy < pt(0, cy-8)[1]), rim)
    if style == 'bun':
        bn = o.ell(*pt(4, -142), 34*s, 28*s); o.shade(bn, HR, r=18*s, lo=1, hi=4, folds=[(T([(-20, -150), (4, -128), (30, -146)]), max(1.5, 4*s), 5*s)]); o.outline(bn, HR[0])
        o.fill(o.poly(T([(-20, -122, 1), (28, -122, 1), (26, -114, 1), (-18, -114, 1)])), R['green'][2])
        cap = o.poly(T([(-76, 24, 1), (-84, -20), (-84, -66), (-58, -106), (0, -122), (58, -106), (84, -66), (84, -20), (76, 24, 1), (70, -14), (58, -46), (30, -72), (-14, -88, 1), (-46, -58), (-66, -24)]))
        o.shade(cap, HR, r=20*s, lo=1, hi=4, folds=[(T(q), max(1.5, 4*s), 5*s) for q in ([(-14, -118), (-50, -80), (-74, -20)], [(-10, -110), (-44, -66), (-68, -26)], [(0, -118), (46, -84), (74, -20)], [(-4, -104), (36, -74), (66, -30)])]); o.outline(cap, HR[0])
        for k in (-1, 1):   # glasses
            g = o.ell(*pt(k*33, 3), 24*s, 19*s) & ~o.ell(*pt(k*33, 3), 24*s-1.3, 19*s-1.3); o.fill(g, R['lamp'][3]); o.fill(o.stroke(T([(k*56, -2), (k*74, -6)]), 1), R['lamp'][2])
        o.fill(o.stroke(T([(-9, 0), (9, 0)]), 1), R['lamp'][3]); return F
    # --- front hair: overlapping locks, back to front
    cap = o.poly(T([(-77, 6, 1), (-86, -30), (-88, -72), (-62, -112), (-20, -130), (30, -130), (70, -108), (89, -70), (86, -28), (77, 6, 1), (70, -34), (56, -56), (20, -62), (-20, -60), (-54, -54), (-70, -32)]))
    strands = [(T(q), max(1.6, 5*s), 6*s) for q in ([(-30, -122), (-62, -92), (-78, -40)], [(-6, -126), (-34, -96), (-44, -62)], [(22, -126), (10, -96), (2, -64)], [(46, -118), (44, -92), (36, -64)], [(66, -102), (72, -76), (68, -46)])]
    o.shade(cap, HR, r=26*s, lo=1, hi=4, folds=strands, amb=-.12, gain=1.05); o.outline(cap, HR[0])
    locks = [[(-78, -52), (-60, -86), (-34, -76), (-40, -52), (-60, -28, 1), (-62, -44)], [(54, -92), (80, -74), (82, -44), (70, -20, 1), (68, -46), (50, -66)],
             [(-44, -94), (-14, -92), (0, -70), (-16, -46), (-34, -30, 1), (-28, -52), (-42, -66)], [(16, -98), (50, -88), (58, -62), (46, -34, 1), (42, -54), (18, -72)],
             [(-20, -100), (18, -100), (34, -74), (24, -50), (2, -32, 1), (8, -54), (-8, -74)]]
    for q in locks:
        m = o.poly(T(q)); o.shade(m, HR, r=11*s, lo=1, hi=4, amb=-.02); o.outline(m, HR[0])
    tuft = o.poly(T([(-34, -118), (-40, -136), (-58, -146, 1), (-28, -148), (-4, -140), (22, -156, 1), (18, -138), (44, -140, 1), (34, -116), (0, -108)])); o.shade(tuft, HR, r=9*s, lo=1, hi=4); o.outline(tuft, HR[0])
    if big:
        for q in ([(-66, -78), (-50, -98), (-26, -108)], [(-30, -84), (-16, -84), (-8, -74)], [(-4, -92), (12, -90), (20, -76)], [(28, -88), (40, -82), (46, -70)]): o.fill(o.stroke(T(q), 3.5, 1.5) & o.poly(T([(-90, -130), (90, -130), (90, -20), (-90, -20)]), False), HR[4])
    # --- fluids
    def drop(x, y, k=1.):
        d = o.poly(T([(x, y-11*k, 1), (x+5.5*k, y+1*k), (x, y+6*k), (x-5.5*k, y+1*k)])); o.fill(d, CY[2]); o.outline(d, CY[0]); o.fill(o.ell(*pt(x-1.5*k, y), max(.8, 1.7*k*s), max(.8, 2.2*k*s)), CY[4])
    if tears:
        for k in (-1, 1): drop(k*55, 14+tears*9, .8+.2*tears)
    if sweat:
        for x, y, k in ((-62, -30, 1.2), (64, -14, 1.3), (-68, 16, .9), (57, -58, .9))[:sweat]: drop(x, y, k)
    return F
if __name__ == "__main__":
    from PIL import Image
    im = Image.new("RGBA", (1000, 700), R["night"][2]+(255,))
    for i, kw in enumerate((dict(), dict(jaw=1, lid=0, tears=1, blush=1), dict(jaw=1, lid=1.4, raise_=1, worry=.8, sweat=3), dict(jaw=.5, lid=.4, raise_=.3))):
        o = Spr(230, 340); face(o, 115, 160, 1, **kw); im.alpha_composite(o.img(), (i*240+10, 0))
        o = Spr(110, 160); face(o, 55, 75, .42, **kw); im.alpha_composite(o.img().resize((330, 480), 0).crop((40, 0, 290, 350)), (i*240+10, 345))
    im.save(sys.argv[1])
