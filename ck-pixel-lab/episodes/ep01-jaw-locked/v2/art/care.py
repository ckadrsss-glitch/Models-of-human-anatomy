"""V2 clinic two-shot, aftercare cards, stifled-yawn fist."""
from profile2 import *
import clinic as c1
W, H = 270, 480; LA, MT, GN, WD, CO = (R[k] for k in "lamp mint green wood couch".split())
def twoshot(which, **k):
    """layers of the reduction scene. s=.5; patient left, clinician right"""
    o = Spr(W, H); s = .52
    P = dict(X=70, Y=196, s=s); D = dict(X=206, Y=150, s=s, look=DOC, sx=-1)
    if which == 'pat':
        Tp = lambda q: xf([(p[0]-150, p[1]-200)+tuple(p[2:]) for p in q], s, 70, 196); 
        ch = o.poly([(-10, 230, 1), (14, 224), (24, 262), (20, 330), (26, 500, 1), (-10, 500, 1)]); o.shade(ch, GR[1:], r=12); o.outline(ch)
        body = Spr(W, H); torso(body, Tp, MAX, s); hd = Spr(W, H); head(hd, **P, **k); hd.outline(); o.over(hd); o.over(body); hd2 = Spr(W, H); head(hd2, neck=False, **P, **k); hd2.outline(); o.over(hd2)
    if which == 'doc':
        Td = lambda q: xf([(p[0]-150, p[1]-200)+tuple(p[2:]) for p in q], s, 206, 150, 0, -1)
        body = Spr(W, H); torso(body, Td, DOC, s, True); hd = Spr(W, H); head(hd, **{'J': CLOSED, **D, **k}); hd.outline(); o.over(hd); o.over(body); hd2 = Spr(W, H); head(hd2, neck=False, **{'J': CLOSED, **D, **k}); hd2.outline(); o.over(hd2)
    return o
def arms(J=OPEN, far=False):
    """sleeve from the clinician's shoulder to the gloved hand on the patient's jaw"""
    o = Spr(W, H); s = .52; CT = [NT[4], GR[3], GR[4], GR[5]]; T = lambda q: xf([(p[0]-150, p[1]-200)+tuple(p[2:]) for p in q], s, 70, 196); T.sx = 1
    w = T([mv((350, 446), J)])[0]; d = -8 if far else 0
    a = o.poly([(212+d, 288), (238+d, 300), (240+d, 344), (222+d, 366), (w[0]+16, w[1]+18), (w[0]-3, w[1]+14), (w[0]+6, w[1]-13), (204+d, 326)]); hand(o, J, T, s, far, skin=True); o.shade(a, CT, r=13, lo=0, hi=2 if far else 3, folds=[([(214, 344), (206, 334), (212, 320)], 3, 5), ([(190, 344), (196, 330)], 3, 4)]); o.outline(a); cf = o.stroke([(w[0]+7, w[1]-12), (w[0]-2, w[1]+15)], 5); o.fill(cf, GR[4]); o.outline(cf); return o
def fist():
    """back of the fist under the chin, sleeve below"""
    o = Spr(130, 150); a = o.poly([(34, 74), (96, 74), (108, 110), (116, 160, 1), (14, 160, 1), (22, 110)]); o.shade(a, TL, r=22, lo=0, hi=4, folds=[([(26, 104), (62, 112), (102, 102)], 5, 7), ([(24, 128), (64, 136), (106, 126)], 4, 6)]); o.outline(a)
    p = o.poly([(26, 26), (40, 12), (90, 12), (104, 28), (104, 60), (92, 80), (38, 80), (26, 62)]); o.shade(p, SK, r=18, lo=1, hi=5); o.outline(p, SK[0])
    for i, x in enumerate((36, 54, 72, 90)): k = o.poly([(x-10, 20), (x-6, 8), (x+6, 8), (x+10, 20), (x+9, 44), (x, 50), (x-9, 44)]); o.shade(k, SK, r=8, lo=1, hi=5, folds=[([(x-7, 27), (x+7, 27)], 2, 4)]); o.outline(k, SK[0])
    th = o.stroke([(30, 58), (54, 60), (76, 54)], 16, 13); o.shade(th, SK, r=7, lo=1, hi=5); o.outline(th, SK[0]); n = o.ell(74, 53, 5, 4); o.fill(n, SK[5]); o.outline(n, SK[2]); return o
def card(kind, f=0):
    o = Spr(96, 88); yy, xx = np.mgrid[:88, :96]; m = o.rect(1, 1, 94, 86); o.grad(m, [NT[1], NT[2], NT[3], NT[4]], np.clip(1-np.hypot(xx-48, yy-40)/62, 0, 1), .8); q = Spr(96, 88)
    if kind == 'soft':
        t = q.poly([(12, 74, 1), (84, 74, 1), (88, 80, 1), (8, 80, 1)], False); q.fill(t, WD[3]); q.outline(t)
        s = q.ell(48, 46, 32, 9); q.shade(s, LA, r=8, lo=1, hi=4); b = q.poly([(15, 46, 1), (81, 46, 1), (74, 64), (60, 73), (36, 73), (22, 64)]); q.shade(b, CY, r=14, lo=1, hi=4); q.outline(b); q.outline(s); q.fill(q.stroke([(20, 53), (48, 57), (76, 53)], 2), GR[5])
        for x, y, r_ in ((28, 38, GN), (41, 41, LA), (54, 38, RD), (36, 32, LA), (48, 31, GN)): m_ = q.rect(x, y, 9, 8); q.fill(m_, r_[2]); q.fill(q.rect(x, y, 9, 3), r_[3]); q.outline(m_)      # food cut small
        sp = q.stroke([(66, 44-3*f), (84, 18-3*f)], 4); q.fill(sp, GR[4]); q.outline(sp)
    if kind == 'yawn':
        face(q, 48, 38, .36, jaw=.12 if f else .2, lid=.05 if f else .9, blush=1, neck=False, raise_=.6); q.outline(); k = Spr(96, 88)
        a = k.poly([(36, 84), (62, 84), (68, 100, 1), (28, 100, 1)]); k.shade(a, TL, r=8); k.outline(a); p = k.poly([(33, 72), (40, 67), (58, 67), (65, 73), (63, 86), (35, 86)]); k.shade(p, SK, r=8, lo=1, hi=5); k.outline(p, SK[0])
        for x in (41, 49, 57): k.fill(k.stroke([(x, 69), (x, 77)], 1), SK[1])
        q.over(k, 0, -3 if f else 0)
    if kind == 'check':
        b = q.rect(20, 14, 56, 62); q.fill(b, GR[5]); q.outline(b); q.fill(q.rect(20, 14, 56, 14), RD[2]); q.outline(q.rect(20, 14, 56, 14))
        for x in (32, 48, 64): h = q.rect(x-2, 9, 4, 10); q.fill(h, GR[3]); q.outline(h)
        d6 = font.body('6', RD[2], None); k6 = np.kron(d6.a[1:8, 1:-2], np.ones((4, 4, 1), np.uint8)); t6 = Spr(k6.shape[1], 28); t6.a = k6; q.over(t6, 48-k6.shape[1]//2, 31); q.over(font.body('WEEKS', INK, None), 33, 63)
        if 0: tt = q.poly(xf([(-9, -8), (-4, -13), (0, -10), (4, -13), (9, -8), (7, 3), (6, 14, 1), (2, 5), (-2, 5), (-6, 14, 1), (-7, 3)], 1.15, 48, 50))
        if f: k = q.stroke([(66, 34), (72, 41), (86, 24)], 6, None, False); q.fill(k, GN[2]); q.outline(k)
    o.over(q, 0, 0, m); o.fill(m & ~o.rect(3, 3, 90, 82), GN[2]); o.outline(m); return o
if __name__ == "__main__":
    im = Image.new("RGBA", (1080, 960), NT[2]+(255,))
    o = c1.background(); o.over(arms(far=True)); o.over(twoshot('pat')); o.over(twoshot('doc', lid=1, gaze=.6, gy=.3, raise_=.1, worry=.2, sweat=0)); o.over(arms()); im.alpha_composite(o.img().resize((540, 960), 0), (0, 0))
    for i, k in enumerate(('soft', 'yawn', 'check')): im.alpha_composite(card(k, 1).img().resize((192, 176), 0), (560, 10+i*190))
    im.alpha_composite(fist().img().resize((260, 300), 0), (780, 20)); im.save(sys.argv[1])
