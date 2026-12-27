#!/usr/bin/env python3
"""V2 sprites -> public/ep01/v2 (V1 sprites are reused untouched). Groups run in parallel. Usage: python build_assets.py [group ...]"""
import sys, pathlib, json, subprocess
HERE = pathlib.Path(__file__).resolve().parent; OUT = HERE.parents[2]/"public/ep01/v2"; OUT.mkdir(parents=True, exist_ok=True)
sys.path[:0] = [str(HERE/"art"), str(HERE.parent/"art")]
GROUPS = ("joint", "heads", "shots", "text")
if len(sys.argv) < 2: sys.exit(max(p.wait() for p in [subprocess.Popen([sys.executable, __file__, g]) for g in GROUPS]))
from hero import *
def sv(o, n): o.save(OUT/f"{n}.png")
def lerp3(a, b, u): return tuple(round(p+(q-p)*u, 3) for p, q in zip(a, b))
def grp_joint():
    import tmj2 as t; P = t.path(); J = {}
    def put(n, p, tone=0, ph=0): sv(t.joint2(p, tone, ph), n); J[n] = [*map(float, t.centre(p)), float(p[1])]
    N = [t.pose("closed")]+[t.t1.lerp_pose("closed", "open", i/7) for i in range(1, 8)]+[t.t1.lerp_pose("open", "dislocated", i/5) for i in range(1, 6)]
    for i, p in enumerate(N): put(f"j_{i:02d}", p, 0 if i < 10 else 1)
    for i, p in enumerate(t.struggle()):
        for h in (0, 1): put(f"st_{i}{h}", p, 1, h)
    k = 0
    for q in ("down", "back", "home"):
        for i, p in enumerate(P[q]): put(f"r_{k:02d}", p, 1 if k < 3 else 0); k += 1
    J["_marks"] = dict(down=len(P["down"])-1, back=len(P["down"])+len(P["back"])-1, home=k-1); (OUT/"joint.json").write_text(json.dumps(J))
def poses():
    import profile2 as p; D, B, H_ = (17, 17, -8), (14, 3, -7), (9, 0, 0); L = [p.OPEN]
    for a, b, n in ((p.OPEN, D, 4), (D, B, 5), (B, H_, 3), (H_, p.CLOSED, 3)): L += [lerp3(a, b, i/n) for i in range(1, n+1)]
    return L          # 0 locked, 4 down, 9 back, 12 home, 15 closed
def grp_heads():
    import profile2 as p
    for i, J in enumerate(poses()):
        o = Spr(330, 480); p.hand(o, J, far=True); b = Spr(330, 480); b.over(p.anatomy(J, 1 if i < 2 else .5 if i < 4 else 0)); o.over(b); p.hand(o, J); sv(o, f"h_{i:02d}")
    for i, (J, tn) in enumerate(((p.OPEN, .5), (p.OPEN, 1), ((19.6, 17.8, -1.6), 1))): sv(p.anatomy(J, tn), f"sp_{i}")
    T = lambda q: q; T.sx = 1
    o = Spr(330, 480); p.head(o, lid=1.45, gaze=.9, sweat=3); o.outline(); p.hand(o, p.OPEN, T, skin=True); b = Spr(330, 480); p.hand(b, p.OPEN, far=True); b.over(o); sv(b, "skin")
def grp_shots():
    import care as c, clinic as c1, profile2 as p
    for n, k in dict(a=dict(lid=1.35, gaze=.7), b=dict(lid=1.55, gaze=1, sweat=4), c=dict(lid=.05, sweat=4, worry=1.2), d=dict(lid=1.5, gaze=.9, gy=.8, sweat=3)).items(): sv(c.twoshot("pat", **k), f"pat_{n}")
    for n, k in dict(a=dict(lid=.95, gaze=.6, gy=.2, raise_=.2, worry=.2), b=dict(lid=.7, gaze=.7, gy=.6, raise_=-.5, worry=-.7), c=dict(lid=.05, raise_=0, worry=0), d=dict(lid=1.5, gaze=.9, raise_=1.2, worry=.6, sweat=2)).items(): sv(c.twoshot("doc", **{**dict(sweat=0), **k}), f"doc_{n}")
    sv(c.arms(), "arm_n"); sv(c.arms(far=True), "arm_f"); sv(c.fist(), "fist")
    for n in ("soft", "yawn", "check"):
        for f in (0, 1): sv(c.card(n, f), f"card_{n}{f}")
    for n, k in dict(hold0=dict(jaw=.3, lid=0, blush=1, tears=1, raise_=.6), hold1=dict(jaw=.12, lid=0, blush=1, tears=1, worry=.4), wink=dict(jaw=0, lid=.75, blush=1, smile=1, raise_=1, gaze=(.6, .2)), relief=dict(jaw=.12, lid=1.35, raise_=1, tears=1)).items(): o = Spr(250, 350); face(o, 125, 162, 1.06, **k); o.outline(); sv(o, f"close_{n}")
def grp_text():
    G, Rr = R["green"][2], R["red"][2]; import tmj as t; W5 = GR[5]
    def tag(tx, col, fg=INK, z=2): b = font.body(tx, fg, None); b.a = np.kron(b.a[1:-2, 1:-2], np.ones((z, z, 1), np.uint8)); b.h, b.w = b.a.shape[:2]; o = Spr(b.w+8, b.h+8); o.fill(o.rect(1, 1, b.w+6, b.h+6), col); o.outline(); o.over(b, 4, 4); return o
    for n, a in dict(why=("WHY IS IT STUCK?", W5), bone=("BONE IN THE WAY", Rr, W5), clin=("TRAINED CLINICIAN ONLY", G, INK, 1), relax=("MUSCLES RELAX", G), place=("BACK IN THE FOSSA", G), pull=("PULLS THE JAW UP", Rr, W5), follow=("+ FOLLOW-UP VISIT", G), step1=("1", G), step2=("2", G)).items(): sv(tag(*a), f"tg_{n}")
    for n, (tx, rp, z) in dict(muscle=("MUSCLE", "red", 6), spasm=("SPASM!", "red", 7), pro=("PROFESSIONAL", "green", 3), red=("REDUCTION", "green", 4), down=("DOWN", "green", 7), back=("BACK", "green", 7), after=("AFTERCARE", "green", 4)).items(): sv(font.title(tx, rp, z, key=W5 if rp != "cyan" else None), f"t_{n}")
    for n, (a, b) in dict(soft=("SMALL", "BITES"), yawn=("YAWN?", "FIST UP!"), check=("NO WIDE", "OPENING")).items(): a, b = (font.title(x, "cyan", 3) for x in (a, b)); o = Spr(max(a.w, b.w), a.h+b.h-8); o.over(b, 0, a.h-8); o.over(a); sv(o, f"t_{n}")
    def arrow(n, pts, ramp, w=9):
        o = Spr(t.W, t.H); q = spline(pts, False); m = o.stroke(pts, w); d = q[-1]-q[-3]; d /= np.hypot(*d); e = q[-1]; p = np.array([-d[1], d[0]]); m |= o.poly([tuple(e+d*17)+(1,), tuple(e+p*14)+(1,), tuple(e-p*14)+(1,)], False); o.fill(m, ramp[2]); o.fill(o.edge_in(m, 0, -1) | o.edge_in(m, -1, 0), ramp[3]); o.fill(o.edge_in(m, 0, 1), ramp[1]); o.outline(m); o.outline(c=W5); sv(o, f"ar_{n}")
    GN = R["green"]; arrow("down", [(286, 214), (286, 240), (286, 268)], GN); arrow("back", [(212, 344), (160, 350), (116, 344)], GN); arrow("up", [(138, 330), (137, 300), (134, 272)], R["lamp"], 7); arrow("up2", [(214, 268), (206, 230), (190, 200)], R["lamp"], 7)
globals()["grp_"+sys.argv[1]]()
