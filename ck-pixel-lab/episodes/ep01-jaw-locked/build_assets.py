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
for g in sys.argv[1:] or ("room", "close", "profile", "tmj", "clinic"): globals()["grp_"+g]()
