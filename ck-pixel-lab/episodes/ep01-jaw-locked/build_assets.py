#!/usr/bin/env python3
"""Draw every layered sprite of EP.01 into public/ep01 (native 1x pixels). Usage: python build_assets.py [group ...]"""
import sys, pathlib, json
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE/"art")); OUT = HERE.parents[1]/"public/ep01"; OUT.mkdir(parents=True, exist_ok=True)
from hero import *
def grp_room():
    import room as r
    for n, s in dict(room_bg=r.background(), room_couch=r.couch(), room_arm=r.front_arm(), room_fg=r.foreground(), cat_sleep=r.cat("sleep"), cat_awake=r.cat("awake")).items(): s.save(OUT/f"{n}.png")
    for i, a in enumerate((30, 24, 17, 10, 4, 0, -2)): r.body(a).save(OUT/f"body_{i}.png")
    for i in range(9):
        j = i/8; o = Spr(130, 170); face(o, 65, 82, .46, jaw=j, lid=max(0, .85-j*1.6), blush=1, tears=1 if j > .8 else 0); o.outline(); o.save(OUT/f"headS_{i}.png")
def grp_close():
    H_, W_ = 480, 270
    # expression strip: name -> rig parameters
    ex = dict(yawn0=dict(jaw=.9, lid=0, blush=1, tears=1), yawn1=dict(jaw=1, lid=0, blush=1, tears=2), yawn2=dict(jaw=1.04, lid=0, blush=1, tears=3),
              strain=dict(jaw=.94, lid=0, blush=1, tears=3, worry=.6), half=dict(jaw=1, lid=.55, blush=1, raise_=.2, worry=.4),
              wide=dict(jaw=1, lid=1.45, raise_=1, worry=.8, sweat=2), left=dict(jaw=1, lid=1.35, raise_=1, worry=.9, gaze=(-1, .1), sweat=3), right=dict(jaw=1, lid=1.35, raise_=1, worry=.9, gaze=(1, .1), sweat=4), down=dict(jaw=.97, lid=1.3, raise_=.8, worry=1, gaze=(0, 1), sweat=4))
    for n, k in ex.items(): o = Spr(250, 350); face(o, 125, 162, 1.06, neck=True, **k); o.outline(); o.save(OUT/f"close_{n}.png")
    yy, xx = np.mgrid[:H_, :W_]; CO = R["couch"]; LA = R["lamp"]
    # out-of-focus room: bokeh in dithered discs
    o = Spr(W_, H_); o.grad(o.rect(0, 0, W_, H_), [NT[1], NT[2], NT[3], CO[2], CO[3]], np.clip(1-np.hypot(xx-20, (yy-120)*.7)/260, 0, 1)**1.3, .9)
    d = np.hypot(xx-14, yy-96); o.grad(d < 62, [CO[3], LA[1], LA[2], LA[3], LA[4]], 1-d/62, .9)
    for x, y, r_, c in ((228, 80, 15, NT[4]), (250, 128, 10, NT[5]), (206, 122, 8, LA[1]), (236, 170, 12, NT[4]), (196, 60, 7, NT[5]), (258, 60, 8, LA[2])): m = o.ell(x, y, r_, r_); o.fill(m & ((xx+yy) % 2 == 0), c); o.fill(m & ~o.ell(x, y, r_-1.4, r_-1.4), c)
    b = o.poly([(-10, 330, 1), (60, 316), (135, 322), (210, 316), (285, 330, 1), (285, 500, 1), (-10, 500, 1)]); o.shade(b, CO, r=26, lo=0, hi=3, folds=[([(135, 318), (135, 480)], 6, 9)]); 
    B = Spr(W_, H_); o_, o = o, B
    s = o.poly([(20, 516, 1), (34, 440), (84, 412), (190, 412), (238, 440), (252, 516, 1)]); o.shade(s, TL, r=30, lo=0, hi=4, folds=[([(90, 400), (70, 480)], 5, 7), ([(186, 400), (204, 480)], 5, 7)]); o.outline(s); 
    h = o.poly([(66, 436), (84, 406), (136, 398), (188, 406), (206, 436), (180, 462), (136, 470), (92, 462)]); o.shade(h, TL, r=18, lo=0, hi=4, folds=[([(80, 428), (104, 450), (136, 456), (168, 450), (194, 428)], 6, 9)]); o.outline(h); o_.over(B); o_.save(OUT/"close_bg.png")
    # freeze-frame burst
    o = Spr(W_, H_); a = np.arctan2(yy-271, xx-135); rad = np.hypot(xx-135, (yy-271)*.8); g = np.random.default_rng(2).uniform(0, 1, 90); k = ((a+np.pi)/(2*np.pi)*90).astype(int) % 90; f = np.abs(((a+np.pi)/(2*np.pi)*90) % 1-.5)*2
    o.fill(o.rect(0, 0, W_, H_), RD[1]); o.grad(o.rect(0, 0, W_, H_), [INK, RD[0], RD[0], RD[1], RD[2]], np.clip(1.2-rad/215, 0, 1), .8); o.fill((rad > 96+g[k]*70) & (f < .25+(rad/300)*g[k]), INK); o.fill((rad > 150+g[(k+7) % 90]*60) & (f > .9), RD[3]); o.over(B); o.save(OUT/"burst.png")
    font.title("JAW", "red", 8, key=GR[5]).save(OUT/"t_jaw.png"); font.title("LOCKED!", "red", 6, key=GR[5]).save(OUT/"t_locked.png")
def grp_profile():
    import profile_ as p
    for n, s in p.layers().items(): s.save(OUT/f"prof_{n}.png")
def grp_tmj():
    import tmj as t
    t.backdrop().save(OUT/"tmj_bg.png"); seq = [t.pose("closed")]
    for a, b, n in (("closed", "open", 7), ("open", "dislocated", 5)): seq += [t.lerp_pose(a, b, i/n) for i in range(1, n+1)]
    for i, p in enumerate(seq): t.joint(p).save(OUT/f"tmj_{i:02d}.png")
    (OUT/"tmj.json").write_text(json.dumps([[*map(float, t.centre(p)), p[1]] for p in seq]))
    o = Spr(t.W, t.H); Y, G, Rr, C, B = R["lamp"][3], R["green"][2], R["red"][3], CY[3], BN[4]
    t.label(o, "FOSSA", 8, 112, (96, 205), Y); t.label(o, "DISC", 122, 128, (116, 215), C); t.label(o, "TEMPORAL BONE", 266, 140, (214, 178), B, True)
    t.label(o, "ARTICULAR EMINENCE", 266, 262, (178, 236), G, True); t.label(o, "CONDYLE", 8, 366, (100, 250), Y); t.label(o, "LATERAL PTERYGOID", 266, 404, (206, 334), R["muscle"][5], True)
    o.over(font.body("POST", GR[3]), 6, 448); o.over(font.body("ANT", GR[3]), 244, 448); o.save(OUT/"tmj_labels.png")
    font.title("TMJ", "cyan", 6).save(OUT/"t_tmj.png"); font.body("SAGITTAL SECTION", CY[3]).save(OUT/"t_sag.png"); font.body("REPLAY", RD[3]).save(OUT/"t_replay.png")
    # brackets around the trapped condyle
    b = Spr(84, 76); 
    for sx in (0, 1):
        for sy in (0, 1): x, y = (2, 80)[sx], (2, 72)[sy]; b.fill(b.rect(x-(16 if sx else 0), y-(1 if sy else 0), 18, 2) | b.rect(x if not sx else x, y-(14 if sy else 0), 2, 16), RD[2])
    b.outline(); b.save(OUT/"bracket.png")
def grp_clinic():
    import clinic as c
    for n, s in dict(cl_bg=c.background(), cl_doc=c.doctor(), cl_chair=c.chair(), cl_pat=c.patient(), cl_arm=c.exam_arm()).items(): s.save(OUT/f"{n}.png")
    font.title("DON'T FORCE IT", "red", 3).save(OUT/"t_dont.png"); font.title("SEEK URGENT CARE", "green", 2).save(OUT/"t_seek.png")
def tag(t, col, fg=INK):
    b0 = font.body(t, fg, None); b = Spr(b0.w*2-4, 18); b.a = np.kron(b0.a, np.ones((2, 2, 1), np.uint8))[2:-4, 2:-2][:, :b.w]; b.h, b.w = b.a.shape[:2]; o = Spr(b.w+8, b.h+8); m = o.rect(1, 1, b.w+6, b.h+6); o.fill(m, col); o.outline(); o.over(b, 4, 4); return o
def grp_film():
    """extra poses, mirror set, comparison panels, HUD and lettering of the full film"""
    import room as r, clinic as c, tmj as t
    W_, H_ = 270, 480; yy, xx = np.mgrid[:H_, :W_]; LA, MT, GN, WD, CO = (R[k] for k in "lamp mint green wood couch".split())
    ex = dict(try_=dict(jaw=.86, lid=1.15, raise_=.5, worry=1, gaze=(0, 1), sweat=4), cry=dict(jaw=1, lid=1.2, raise_=.8, worry=1.2, gaze=(0, -.6), sweat=4, tears=2),
        ease2=dict(jaw=.66, lid=1, raise_=.5), ease1=dict(jaw=.33, lid=.9, raise_=.4), closed=dict(jaw=0, lid=.95, raise_=.3, smile=.4), smile=dict(jaw=0, lid=0, blush=1, smile=1, raise_=.4), happy=dict(jaw=0, lid=.9, blush=1, smile=1, raise_=.5))
    for n, k in ex.items(): o = Spr(250, 350); face(o, 125, 162, 1.06, **k); o.outline(); o.save(OUT/f"close_{n}.png")
    for n, k in dict(side=dict(lid=1.2, gaze=(1, .3), raise_=.8, worry=.8), blink=dict(lid=.05), smile=dict(lid=.85, smile=1)).items(): o = Spr(130, 170); face(o, 65, 82, .46, **k); o.outline(); o.save(OUT/f"headS_{n}.png")
    r.cat("yawn").save(OUT/"cat_yawn.png")
    c.patient(gaze=(-.2, .9)).save(OUT/"cl_pat2.png"); c.patient(lid=0).save(OUT/"cl_pat3.png"); c.doctor(lid=0).save(OUT/"cl_doc2.png")
    ex.update(wide=dict(jaw=1, lid=1.45, raise_=1, worry=.8, sweat=2), left=dict(jaw=1, lid=1.35, raise_=1, worry=.9, gaze=(-1, .1), sweat=3), right=dict(jaw=1, lid=1.35, raise_=1, worry=.9, gaze=(1, .1), sweat=4), down=dict(jaw=.97, lid=1.3, raise_=.8, worry=1, gaze=(0, 1), sweat=4))
    for n in ("wide", "left", "right", "down", "try_", "cry"): o = Spr(200, 290); face(o, 100, 134, .84, **ex[n]); o.outline(); o.save(OUT/f"mirr_{n}.png")
    # ---- mirror: hallway wall, frame, glass; foreground = back of the hero's head
    o = Spr(W_, H_); o.grad(o.rect(0, 0, W_, H_), [TL[0], CY[0], TL[1], TL[2]], np.clip(1-np.hypot(xx-135, (yy-30)*.8)/330, 0, 1), .9)
    for x in range(9, W_, 18): o.darker(o.rect(x, 0, 2, H_), 1); o.lighter(o.rect(x+2, 0, 1, H_), 1)
    f1 = o.poly([(20, 60, 1), (250, 60, 1), (250, 408, 1), (20, 408, 1)], False); o.shade(f1, [WD[0], WD[2], WD[3], WD[4], LA[3]], r=7); o.outline(f1); gl = o.rect(31, 71, 208, 326)
    for x in range(26, 250, 16): o.fill(o.rect(x, 64, 3, 2) | o.rect(x, 402, 3, 2), LA[3])
    o.fill(gl, INK)
    for x in (70, 135, 200): b = o.ell(x, 46, 8, 8); o.grad(o.ell(x, 46, 19, 19) & ((xx+yy) % 2 == 0), [LA[1], LA[2], LA[3]], np.full_like(xx, .3, float)); o.shade(b, LA[2:], r=7); o.outline(b); o.fill(o.rect(x-4, 53, 8, 5), GR[2])
    o.a[gl, 3] = 0; o.save(OUT/"mir_frame.png")
    g = Spr(W_, H_); g.grad(g.rect(0, 0, W_, H_), [NT[1], NT[2], NT[3], CO[2]], np.clip(1.1-np.hypot(xx-190, yy-130)/300, 0, 1), .9); dr = g.rect(176, 110, 60, 300); g.fill(dr, WD[1]); g.outline(dr); g.fill(g.rect(182, 118, 48, 80) | g.rect(182, 206, 48, 120), WD[2]); g.fill(g.ell(182, 240, 3, 3), LA[3]); g.save(OUT/"mir_glass.png")
    sh = Spr(W_, H_)
    for a_, w in ((60, 12), (84, 4), (176, 7)): sh.fill(sh.poly([(a_+120, 71, 1), (a_+120+w, 71, 1), (a_+w-40, 397, 1), (a_-40, 397, 1)], False) & gl & (yy < 170) & ((xx+yy*1) % 4 == 0) & (yy % 2 == 0), CY[4])
    sh.save(OUT/"mir_shine.png")
    b = Spr(W_, H_); s_ = b.poly([(-20, 500, 1), (-20, 440), (20, 424), (70, 432), (112, 462), (122, 500, 1)]); b.shade(s_, TL, r=22, lo=0, hi=3, folds=[([(30, 428), (60, 480)], 5, 7)]); b.outline(s_)
    n = b.poly([(6, 400, 1), (56, 400, 1), (60, 440), (30, 448), (0, 440)]); b.shade(n, SK, r=16, lo=0, hi=3); b.outline(n)
    e = b.poly([(74, 372), (84, 362), (90, 374), (84, 392), (74, 396)]); b.shade(e, SK, r=6, lo=1, hi=4); b.outline(e, SK[0])
    h = b.poly([(-30, 340), (-10, 308), (26, 296), (62, 308), (80, 340), (80, 386), (66, 420), (44, 408), (30, 424), (14, 408), (-6, 420), (-30, 400)]); b.shade(h, HR, r=26, lo=0, hi=3, folds=[([(26, 300), (x, 350), (x*1.2-4, 412)], 4, 6) for x in (-10, 10, 32, 54, 72)]); b.outline(h)
    k = b.rect(150, 446, 130, 6); b.fill(k, WD[3]); b.outline(k); b.fill(b.rect(150, 446, 130, 1), WD[4]); cu = b.poly([(160, 418, 1), (182, 418, 1), (180, 446, 1), (162, 446, 1)]); 
    for q, col in (([(168, 420), (162, 392)], RD[2]), ([(174, 420), (182, 390)], GN[2])): m = b.stroke(q, 3); b.fill(m, col); b.outline(m); hh = b.stroke([q[1], (q[1][0]+(6 if q[1][0] > 170 else -6), q[1][1]+1)], 5); b.fill(hh, GR[5]); b.outline(hh)
    b.shade(cu, CY, r=6, lo=1, hi=4); b.outline(cu); b.save(OUT/"mir_fg.png")
    # ---- PIP heads for the comparison panels
    def pip(n, big=False, **k):
        if big:      # native larger drawing for the full-screen phase
            o = Spr(104, 122); o.grad(o.rect(1, 1, 102, 120), [NT[1], NT[3]], np.mgrid[:122, :104][0]/122, .8); f = Spr(104, 122); face(f, 52, 53, .45, **k); f.outline(); m = o.rect(1, 1, 102, 120); o.over(f, 0, 0, m); o.fill(m & ~o.rect(3, 3, 98, 116), GR[5]); o.outline(m); o.save(OUT/f"pipL_{n}.png"); return
        o = Spr(62, 72); o.grad(o.rect(1, 1, 60, 70), [NT[1], NT[3]], np.mgrid[:72, :62][0]/72, .8); f = Spr(62, 72); face(f, 31, 31, .27, **k); f.outline(); o.over(f, 0, 0, o.rect(1, 1, 60, 70)); m = o.rect(1, 1, 60, 70); o.fill(m & ~o.rect(2, 2, 58, 68), k.pop("_", None) or GR[5]); o.outline(m); o.save(OUT/f"pip_{n}.png")
    for i in range(9): pip(i, True, jaw=i/8, lid=1-.8*i/8 if i < 7 else 0)
    for i in range(5): pip(i, jaw=i/4, lid=1-.8*i/4 if i < 4 else 0)
    pip("lock", jaw=1, lid=1.35, raise_=1, worry=1, sweat=2)
    # ---- arrows, panels
    def arrow(n, pts, ramp):
        o = Spr(t.W, t.H); q = spline(pts, False); m = o.stroke(pts, 5); d = q[-1]-q[-4]; d /= np.hypot(*d); e = q[-1]; p = np.array([-d[1], d[0]]); m = m | o.poly([tuple(e+d*11)+(1,), tuple(e+p*8)+(1,), tuple(e-p*8)+(1,)], False); o.fill(m, ramp[2]); o.fill(o.edge_in(m, 0, -1), ramp[3]); o.fill(o.edge_in(m, 0, 1), ramp[1]); o.outline(m); o.save(OUT/f"arr_{n}.png")
    arrow("norm", [(104, 292), (128, 304), (160, 300)], GN); arrow("back", [(166, 300), (138, 304), (112, 292)], GN); arrow("disl", [(150, 290), (184, 304), (216, 290)], RD); arrow("home", [(222, 292), (168, 312), (116, 294)], GN)
    cr = Spr(t.W, t.H); m = cr.stroke([(150, 230), (164, 239), (178, 243), (192, 238), (204, 227)], 3); cr.fill(m, GN[2]); cr.outline(m); cr.save(OUT/"crest_g.png"); cr.fill(m, RD[2]); cr.save(OUT/"crest_r.png")
    for n, col in (("g", GN[2]), ("r", RD[2])): o = Spr(270, 172); m = o.rect(1, 1, 268, 170); o.fill(m & ~o.rect(3, 3, 264, 166), col); o.outline(); o.a[o.rect(4, 4, 262, 164), 3] = 0; o.outline(m & ~o.rect(3, 3, 264, 166)); o.save(OUT/f"panel_{n}.png")
    g = Spr(84, 76); a = np.array(__import__("PIL.Image").Image.open(OUT/"bracket.png")); g.a = a.copy(); g.recolor(np.ones((76, 84), bool), {RD[2]: GN[2]}); g.save(OUT/"bracket_g.png")
    # ---- labels one by one, tags, lettering
    Y, G, C, B = LA[3], GN[2], CY[3], BN[4]; M5 = R["muscle"][5]
    for n, a_ in dict(fossa=("FOSSA", 8, 112, (96, 205), Y), temporal=("TEMPORAL BONE", 266, 140, (214, 178), B, True), eminence=("ARTICULAR EMINENCE", 266, 262, (178, 236), G, True), condyle=("CONDYLE", 8, 366, (100, 250), Y), disc=("DISC", 122, 128, (116, 215), C), pteryg=("LATERAL PTERYGOID", 266, 404, (206, 334), M5, True)).items(): o = Spr(t.W, t.H); t.label(o, *a_); o.save(OUT/f"lb_{n}.png")
    for n, a_ in dict(tempo=("TEMPORALIS", 8, 74, (120, 150), M5), mass=("MASSETER", 8, 372, (142, 292), M5)).items(): o = Spr(270, 480); t.label(o, *a_); o.save(OUT/f"lb_{n}.png")
    for n, a_ in dict(rewind=("REWIND", RD[2], GR[5]), normal=("NORMAL", GN[2]), disl=("DISLOCATED", RD[2], GR[5]), ok=("OK", GN[2]), lock=("LOCKED", RD[2], GR[5]), after=("AFTER MEDICAL CARE", GN[2]), home=("BACK IN THE FOSSA", GN[2]), stuck=("STUCK", RD[2], GR[5]), glides=("RETURNS", GN[2])).items(): tag(*a_).save(OUT/f"tg_{n}.png")
    for n, (tx, rp, z) in dict(cant=("CAN'T", "red", 7), close=("CLOSE?", "red", 7), ant=("ANTERIOR TMJ", "red", 3), dislo=("DISLOCATION", "red", 4), jaw_g=("JAW", "green", 8), unlocked=("UNLOCKED", "green", 5)).items(): font.title(tx, rp, z, key=GR[5]).save(OUT/f"t_{n}.png")
    a_, b_ = font.body("SKULL: Z-ANATOMY / BODYPARTS3D", GR[3]), font.body("CC BY-SA 4.0", GR[3]); o = Spr(a_.w, 20); o.over(a_); o.over(b_, 0, 10); o.save(OUT/"credit.png")
for g in sys.argv[1:] or ("room", "close", "profile", "tmj", "clinic", "film"): globals()["grp_"+g]()
