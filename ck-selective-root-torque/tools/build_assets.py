# Build the 3D assets of «Selective Root Torque» from the Z-Anatomy / BodyParts3D skull export that already exists in
# the repository (../ck-skeletal-patterns/assets/skull.bin, made from Z-Anatomy.zip).
#
#   python3 -I tools/build_assets.py            (numpy, scipy, scikit-image, trimesh)
#
# Output: assets/dentition.bin + assets/dentition.json + assets/section/*.png
#   * upper permanent dentition 11–17, 21–27 (separate meshes, Loop-subdivided), LEVELLED and ALIGNED (treatment stage):
#     bracket slots on one smooth symmetric arch form, contacts closed;
#   * 11 and 21 RETROCLINED (START pose): rotated about their mesio-distal axis through a point on the labial crown
#     surface — crowns tipped palatally, roots against a THIN labial cortical plate;
#   * the two continuous wires of the construction (one geometry for the whole film):
#       SS .017 × .025: 16 main tube → 15 14 13 12 slots → step incisally → bypass under the bases of the 11 / 21 brackets,
#                       resting on their labial enamel (mechanical stop, NOT in their slots) → 22 23 24 25 → 26 main tube,
#                       cinch-back bends distal to both tubes;
#       TMA .019 × .025: 16 auxiliary tube → free arm gingival to the buccal brackets → anterior segment
#                       (passive: apical to the 11 / 21 slots, with a third-order bend; active: in the 11 / 21 slots)
#                       → 26 auxiliary tube;
#   * the stop contact on 11 / 21, the estimated CR, the poses (START / straight-wire tipping / torque end pose);
#   * alveolar bone volume (maxilla ∪ sockets, thin labial plate over the retroclined incisor roots);
#   * the sagittal section through 11 (tooth: enamel, dentin, pulp, PDL; bone: cortical plates, cancellous bone)
#     as textures for the cut-away views;
#   * QA: wire/enamel/bracket clearances, contact of the stop, roots inside bone in every pose.
# Final frame (mm): origin = mid-point of the CRs of 11 and 21 (START), +x = patient's LEFT, +y = SUPERIOR (apical for
# the upper teeth), +z = ANTERIOR.  Licence of the anatomy: CC BY-SA 4.0 (Z-Anatomy; BodyParts3D © DBCLS).
import json, os, math
import numpy as np
from scipy import ndimage
from scipy.spatial import cKDTree
from skimage import measure
import trimesh
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, '..', 'ck-skeletal-patterns', 'assets', 'skull')
OUT = os.path.join(ROOT, 'assets', 'dentition')
SECDIR = os.path.join(ROOT, 'assets', 'section')
os.makedirs(SECDIR, exist_ok=True)
IN = 25.4
SS = dict(w=0.025 * IN, h=0.017 * IN)            # labio-lingual 0.635 mm, occluso-gingival 0.432 mm
TMA = dict(w=0.025 * IN, h=0.019 * IN)           # 0.635 × 0.483 mm
SLOT = dict(h=0.022 * IN, d=0.028 * IN)          # .022 × .028 slot: 0.559 × 0.711 mm

h = json.load(open(SRC + '.json'))
raw = open(SRC + '.bin', 'rb').read()
def chunk(n):
    c = next(c for c in h['chunks'] if c['name'] == n)
    return np.frombuffer(raw, dtype=c['dtype'], count=int(np.prod(c['shape'])), offset=c['offset']).reshape(c['shape'])
P = chunk('position').astype(np.float64)
AO = chunk('ao').astype(np.float64) / 255.0
ENA = chunk('enamel').astype(np.float64)
IDX = chunk('index').reshape(-1, 3)
objs = {o[0]: o for o in h['objects']}
FLIP = np.array([1.0, -1.0, 1.0])                 # levelling is done in a y-mirrored frame (occlusal = +y, as for a lower arch)

def submesh(nm, flip=True):
    _, _, base, nv = objs[nm]
    sel = (IDX >= base).all(1) & (IDX < base + nv).all(1)
    v, t = P[base:base + nv].copy(), IDX[sel] - base
    if flip: v = v * FLIP; t = t[:, [0, 2, 1]]
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    if np.mean(np.sign(np.sum(fn * (v[t[:, 0]] - v.mean(0)), 1))) < 0: t = t[:, [0, 2, 1]]
    return v, t.astype(np.int64), AO[base:base + nv].copy(), ENA[base:base + nv].copy()

NAMES = {1: 'medial incisor', 2: 'lateral incisor', 3: 'canine', 4: 'first premolar', 5: 'second premolar', 6: 'first molar tooth', 7: 'second molar tooth'}
TEETH = {}
for q, side in {2: 'l', 1: 'r'}.items():
    for k, nm in NAMES.items(): TEETH[f'{q}{k}'] = f'Upper {nm}.{side}'
ARCH = list(TEETH)
INC = ['11', '21']                 # retroclined, torqued
LEVEL4 = ['11', '12', '21', '22']  # slots levelled at one height

def axis_of(v, en):
    X = v - v.mean(0); _, _, vt = np.linalg.svd(X, full_matrices=False); ax = vt[0]
    if np.dot(v[en > 0.5].mean(0) - v.mean(0), ax) < 0: ax = -ax       # apex → crown
    return ax
T = {}
for fdi, nm in TEETH.items():
    v, t, ao, en = submesh(nm)
    T[fdi] = dict(v=v, t=t, ao=ao, en=en, ax=axis_of(v, en))

# ---------------------------------------------------------------- arch frame (mirrored: occlusal = +y)
def tipmax(fdi):
    v, ax = T[fdi]['v'], T[fdi]['ax']; tp = (v - v.mean(0)) @ ax; return v[tp > tp.max() - 1.0].mean(0)
front = 0.5 * (tipmax('11') + tipmax('21')); back = 0.5 * (tipmax('16') + tipmax('26'))
d = front - back; d[0] = 0; ez = d / np.linalg.norm(d)
ex = np.array([1.0, 0, 0]); ey = np.cross(ez, ex); ey /= np.linalg.norm(ey)
R = np.stack([ex, ey, ez])

def landmarks(fdi, v=None, ax=None):
    TT = T[fdi]; v = TT['v'] if v is None else v; ax = TT['ax'] if ax is None else ax; en = TT['en']
    m = v.mean(0); tp = (v - m) @ ax
    t_tip, t_apex = tp.max(), tp.min(); t_cej = ((v[en > 0.5] - m) @ ax).min(); root = t_cej - t_apex
    # single-rooted tooth: CR ≈ 0.4 of the root length (from the alveolar crest, 1.5 mm apical to the CEJ) — estimate
    t_cr = (t_cej - 1.5) - 0.40 * (root - 1.5)
    return dict(cr=m + ax * t_cr, apex=m + ax * t_apex, tip=m + ax * t_tip, cej=m + ax * t_cej, rootLen=float(root))

O = np.mean([landmarks(f)['cr'] for f in INC], 0); O[0] = 0.0
toA = lambda p: (np.asarray(p) - O) @ R.T
for TT in T.values(): TT['v'] = toA(TT['v']); TT['ax'] = TT['ax'] @ R.T

def subdivide(TT, it):
    v, t = TT['v'], TT['t']
    mesh = trimesh.Trimesh(v, t, process=True, validate=True); tree = cKDTree(v)
    vol0 = abs(trimesh.Trimesh(v, t).volume)
    mesh = mesh.subdivide_loop(iterations=it)
    nv = np.asarray(mesh.vertices); nt = np.asarray(mesh.faces)
    dd, ii = tree.query(nv, k=4); w = 1 / np.maximum(dd, 0.05) ** 2; w /= w.sum(1, keepdims=True)
    ao = (TT['ao'][ii] * w).sum(1); en = (TT['en'][ii] * w).sum(1)
    s = (vol0 / max(abs(mesh.volume), 1e-6)) ** (1 / 3); c = nv.mean(0); nv = c + (nv - c) * s
    TT.update(v=nv, t=nt, ao=ao, en=en)
for fdi, TT in T.items(): subdivide(TT, 2 if fdi[1] in '123' else 1)

def smooth_normals(v, t):
    n = np.zeros_like(v); fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    for k in range(3): np.add.at(n, t[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)

# ---------------------------------------------------------------- LEVELLING & ALIGNMENT (as in the series, mirrored frame)
GAP = 0.06
H_BR = {'1': 5.0, '2': 4.6, '3': 5.2, '4': 4.8, '5': 4.6, '6': 4.2, '7': 4.2}   # slot height from the incisal edge / buccal cusp tip
BR_OFF0, TUBE_OFF0 = 1.62, 1.75
def rodrigues(k, a):
    k = k / np.linalg.norm(k); K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K
LEVEL = {}
C0 = np.array([0.0, 0.0, 0.5 * (landmarks('16')['tip'][2] + landmarks('26')['tip'][2]) - 6.0])
ang = lambda p: math.atan2(p[0] - C0[0], p[2] - C0[2])
off = lambda f: TUBE_OFF0 if f[1] in '67' else BR_OFF0
V0 = {f: T[f]['v'].copy() for f in ARCH}
def crown_of(v, f): return v[T[f]['en'] > 0.5]
def tip_and_fa(v, f, N):
    cv = crown_of(v, f); cc = cv.mean(0); tg = np.cross([0, 1, 0], N)
    buc = cv[((cv - cc) @ N) > 0]; ytip = float(buc[:, 1].max()); yfa = ytip - H_BR[f[1]]
    band = cv[(np.abs(cv[:, 1] - yfa) < 0.35) & (np.abs((cv - cc) @ tg) < 1.2)]
    fa = band[np.argmax(band @ N)].copy()
    up = cv[(np.abs(cv[:, 1] - (yfa + 1.2)) < 0.3) & (np.abs((cv - cc) @ tg) < 1.2)]; dn = cv[(np.abs(cv[:, 1] - (yfa - 1.2)) < 0.3) & (np.abs((cv - cc) @ tg) < 1.2)]
    s = ((up @ N).max() - (dn @ N).max()) / 2.4
    fn = N + np.array([0, -s, 0]); fn = fn / np.linalg.norm(fn)
    return ytip, fa, fn
def md_axis(v, f, ax):
    tp = (v - v.mean(0)) @ ax; top = v[tp > tp.max() - (1.2 if f[1] in '123' else 3.0)]
    X = top[:, [0, 2]] - top[:, [0, 2]].mean(0); _, _, vt = np.linalg.svd(X, full_matrices=False)
    return np.array([vt[0][0], 0, vt[0][1]])
P0 = {}
for f in ARCH:
    cc = crown_of(V0[f], f).mean(0); Nr = cc - C0; Nr[1] = 0; Nr /= np.linalg.norm(Nr)
    ytip, fa, fn = tip_and_fa(V0[f], f, Nr); P0[f] = dict(ytip=ytip, slot=fa + fn * off(f), cr=landmarks(f)['cr'])
th0 = np.array([ang(P0[f]['slot']) for f in ARCH]); r0 = np.array([math.hypot(P0[f]['slot'][0] - C0[0], P0[f]['slot'][2] - C0[2]) for f in ARCH])
A_ = np.stack([np.ones_like(th0), th0 ** 2, th0 ** 4], 1); rc = np.linalg.lstsq(A_, r0, rcond=None)[0]
rfit = lambda th: rc[0] + rc[1] * th ** 2 + rc[2] * th ** 4
drfit = lambda th: 2 * rc[1] * th + 4 * rc[2] * th ** 3
def curve(th):
    r, dr = rfit(th), drfit(th); er = np.array([math.sin(th), 0, math.cos(th)]); et = np.array([math.cos(th), 0, -math.sin(th)])
    nrm = r * er - dr * et; return C0 + r * er, nrm / np.linalg.norm(nrm)
yI = float(np.mean([P0[f]['ytip'] - H_BR[f[1]] for f in LEVEL4]))           # one slot height for 12 11 21 22
bu = [f for f in ARCH if f not in LEVEL4]
lc = np.polyfit([abs(ang(P0[f]['slot'])) for f in bu], [P0[f]['ytip'] - H_BR[f[1]] for f in bu], 1)
tb = np.array([abs(ang(P0[f]['slot'])) for f in bu]); lc = np.array([0.35 * lc[0], np.polyval(lc, tb.mean()) - 0.35 * lc[0] * tb.mean()])
yslotT = lambda f, th: yI if f in LEVEL4 else min(yI, float(np.polyval(lc, abs(th))))
heading = lambda th: math.atan2(*curve(th)[1][[0, 2]])
ROT0 = {}
for f in ARCH:
    th = ang(P0[f]['slot']); N = curve(th)[1]; tg = np.cross([0, 1, 0], N)
    if f[1] in '45': a0 = 0.0
    else:
        md = md_axis(V0[f], f, T[f]['ax']); a = math.degrees(math.atan2(np.cross(md, tg)[1], md @ tg)); a0 = math.radians((a + 90) % 180 - 90)
    ROT0[f] = (a0, th)
def place(f, th):
    a0, thA = ROT0[f]; ax = T[f]['ax']; c = P0[f]['cr']
    rot = a0 + (heading(th) - heading(thA)) * (1 if ax[1] > 0 else -1)
    Rm = rodrigues(ax, rot); v = (V0[f] - c) @ Rm.T + c
    pt, N = curve(th); ytip, fa, fn = tip_and_fa(v, f, N)
    d = pt - (fa + fn * off(f)); d[1] = yslotT(f, th) - (fa + fn * off(f))[1]
    return Rm, c, d, rot, fa + d, fn
def apply_place(f, th):
    Rm, c, d, rot, fa, fn = place(f, th)
    T[f]['v'] = (V0[f] - c) @ Rm.T + c + d
    LEVEL[f] = dict(fa=fa, faN=fn, th=th, rot=math.degrees(rot), shift=d, Rm=Rm, c=c)
for f in ARCH: apply_place(f, ang(P0[f]['slot']))
def crown_samples(f, step=0.12):
    v, t, en = T[f]['v'], T[f]['t'], T[f]['en']; tt = t[(en[t] > 0.5).all(1)]
    a, b, c = v[tt[:, 0]], v[tt[:, 1]], v[tt[:, 2]]
    area = 0.5 * np.linalg.norm(np.cross(b - a, c - a), axis=1); cnt = np.maximum(1, (area / (step * step)).astype(int))
    rep = np.repeat(np.arange(len(tt)), cnt); r1, r2 = np.random.default_rng(5).random((2, len(rep))); sq = np.sqrt(r1)
    return (1 - sq)[:, None] * a[rep] + (sq * (1 - r2))[:, None] * b[rep] + (sq * r2)[:, None] * c[rep]
for q, sg in (('2', 1), ('1', -1)):
    prev = None
    for k in '1234567':
        f = q + k
        if prev is None: dist = lambda: 2 * float(crown_samples(f)[:, 0].min() if sg > 0 else -crown_samples(f)[:, 0].max())
        else:
            tree = cKDTree(crown_samples(prev)); dist = lambda: float(tree.query(crown_samples(f, 0.2))[0].min())
        th = LEVEL[f]['th'] + sg * 0.10; apply_place(f, th)
        while dist() < GAP + 0.6: th += sg * 0.02; apply_place(f, th)
        stp = 0.004
        while True:
            apply_place(f, th - sg * stp)
            if dist() < GAP: break
            th -= sg * stp
        for _ in range(10):
            stp /= 2; apply_place(f, th - sg * stp)
            if dist() >= GAP: th -= sg * stp
        apply_place(f, th); LEVEL[f]['gap'] = round(dist(), 3); prev = f
print('contact gaps:', {f: LEVEL[f]['gap'] for f in ARCH})

# ---------------------------------------------------------------- back to the FINAL frame (unmirror: +y superior)
for f, TT in T.items():
    TT['v'] = TT['v'] * FLIP; TT['t'] = TT['t'][:, [0, 2, 1]]; TT['ax'] = TT['ax'] * FLIP
    LEVEL[f]['fa'] = LEVEL[f]['fa'] * FLIP; LEVEL[f]['faN'] = LEVEL[f]['faN'] * FLIP
C0 = C0 * FLIP
def arch_pt(th, y):
    p_, n_ = curve(th); p_ = p_ * FLIP; p_[1] = y; return p_, n_ * FLIP
arch_th = lambda p: math.atan2(p[0] - C0[0], p[2] - C0[2])

# re-centre: origin = mid-point of the CRs of 11 / 21 (x = 0)
O2 = np.mean([landmarks(f)['cr'] for f in INC], 0); O2[0] = 0.0
for TT in T.values(): TT['v'] = TT['v'] - O2
for f in LEVEL: LEVEL[f]['fa'] = LEVEL[f]['fa'] - O2
C0 = C0 - O2
_arch_pt = arch_pt
def arch_pt(th, y):
    p_, n_ = curve(th); p_ = p_ * FLIP - O2; p_[1] = y; return p_, n_ * FLIP
print('re-centred by', np.round(O2, 2).tolist())

def slot_of(f):
    return LEVEL[f]['fa'] + LEVEL[f]['faN'] * (TUBE_OFF0 if f[1] in '67' else BR_OFF0)
print('slot heights (y, mm):', {f: round(float(slot_of(f)[1]), 2) for f in ARCH})

# ---------------------------------------------------------------- 11 / 21: retroclination (START) about the labial crown point
def mdir(f):
    """mesio-distal axis of a levelled tooth (unit, horizontal), pointing MESIALLY (towards the midline)"""
    th = LEVEL[f]['th']; p0 = curve(th)[0]; p1 = curve(th - 0.01 * (1 if f[0] == '2' else -1))[0]
    d = (p1 - p0) * FLIP; d[1] = 0; return d / np.linalg.norm(d)
def rot_about(v, axis, a_deg, c):
    Rm = rodrigues(axis, math.radians(a_deg)); return (np.asarray(v) - c) @ Rm.T + c
BR_PAD_HALF = 1.35          # occluso-gingival half height of the incisor bracket pad (geometry in src/geom.js)
BR_W_HALF = 1.45            # mesio-distal half width of the incisor bracket pad
STOP_GAP = 0.12             # SS wire edge → bracket pad edge (vertical)
RETRO = 10.0                # START retroclination of 11 / 21 (deg, illustrative)
def labial_point(f, y, half=1.0):
    """most labial enamel point of the crown at height y (band ±0.25 mm), within ±half mm of the FA mesio-distally"""
    v = T[f]['v'][T[f]['en'] > 0.5]; N = LEVEL[f]['faN'].copy(); N[1] = 0; N /= np.linalg.norm(N)
    md = mdir(f); fa = LEVEL[f]['fa']
    sel = (np.abs(v[:, 1] - y) < 0.25) & (np.abs((v - fa) @ md) < half)
    return v[sel][np.argmax(v[sel] @ N)]
# axis convention of the incisor rotation: axis = mdir(11) for 11 (pointing mesially = +x side), mirrored for 21.
# A POSITIVE angle about axis_11 moves the root (superior part) labially (+z) → retroclination; NEGATIVE = palatal root torque.
# the axis is made perpendicular to the plane through the bracket point and the apex of 11, so that the sagittal section
# through 11 contains the whole long axis and every rotation of the tooth stays rigid inside the section plane
_d = landmarks('11')['apex'] - LEVEL['11']['fa']; _d /= np.linalg.norm(_d)
_a = mdir('11'); _a = _a - _d * (_a @ _d); AX11 = _a / np.linalg.norm(_a)
def inc_axis(f):
    return AX11 if f == '11' else AX11 * np.array([-1, 1, 1]) * -1       # mirror of a rotation: axis' = −S·a
y_slot11 = float(slot_of('11')[1])
y_stop0 = y_slot11 - BR_PAD_HALF - SS['h'] / 2 - STOP_GAP
piv0 = {f: labial_point(f, y_stop0) for f in INC}
sgn_ok = rodrigues(inc_axis('11'), math.radians(RETRO)) @ np.array([0, 1.0, 0])
assert sgn_ok[2] > 0, 'retroclination sense: the superior part must move labially'
for f in INC:
    ax = inc_axis(f); c = piv0[f]
    T[f]['v'] = rot_about(T[f]['v'], ax, RETRO, c); T[f]['ax'] = rodrigues(ax, math.radians(RETRO)) @ T[f]['ax']
    LEVEL[f]['fa'] = rot_about(LEVEL[f]['fa'], ax, RETRO, c); LEVEL[f]['faN'] = rodrigues(ax, math.radians(RETRO)) @ LEVEL[f]['faN']
    LEVEL[f]['retroPivot'] = c
# START slot of 11 / 21 (rotated with the tooth) — the SS stop height is taken from it
y_slot11 = float(slot_of('11')[1])
print('11 slot after retroclination:', np.round(slot_of('11'), 2).tolist())

# ---------------------------------------------------------------- per-tooth landmarks
meta = {}
for fdi, TT in T.items():
    L = landmarks(fdi); v, en, ax = TT['v'], TT['en'], TT['ax']
    TT['n'] = smooth_normals(v, TT['t'])
    meta[fdi] = dict(fdi=fdi, cr=L['cr'].tolist(), axis=ax.tolist(), apex=L['apex'].tolist(), tip=L['tip'].tolist(),
                     cej=L['cej'].tolist(), rootLen=L['rootLen'], fa=LEVEL[fdi]['fa'].tolist(), faN=LEVEL[fdi]['faN'].tolist(),
                     md=mdir(fdi).tolist(), crown=v[en > 0.5].mean(0).tolist(), bmin=v.min(0).tolist(), bmax=v.max(0).tolist())
for f in INC: meta[f]['md'] = inc_axis(f).tolist() if f == '11' else (-inc_axis(f)).tolist()
SLOTS = {f: slot_of(f) for f in ARCH}

# ---------------------------------------------------------------- the SS base arch (one continuous wire 16 → 26)
def hband_radius(fs, y, half=0.45):
    """per-angle maximum radius (about the arch centre C0) of the crowns of `fs` in a horizontal band at height y"""
    pts = np.concatenate([T[f]['v'][(np.abs(T[f]['v'][:, 1] - y) < half)] for f in fs])
    return np.array([arch_th(p) for p in pts]), np.hypot(pts[:, 0] - C0[0], pts[:, 2] - C0[2])
def radial_profile(fs, y, A, extra, win=0.03, half=0.45):
    ba, br = hband_radius(fs, y, half)
    rr = np.array([(br[np.abs(ba - a) < win].max() if (np.abs(ba - a) < win).any() else np.nan) for a in A])
    for i in range(len(rr)):
        if np.isnan(rr[i]): rr[i] = rr[i - 1] if i else np.nanmax(rr)
    return rr + extra
th12 = arch_th(SLOTS['12']); th11 = arch_th(SLOTS['11'])
y_stop = y_slot11 - BR_PAD_HALF - SS['h'] / 2 - STOP_GAP        # SS centre line directly under the 11 / 21 bracket bases
# bypass under 11 / 21: the wire rests on the labial enamel (centre = enamel + w/2), smooth, convex, no dip into the embrasure
A = np.linspace(-abs(th12) * 0.98, abs(th12) * 0.98, 241)
rr = radial_profile(['11', '21', '12', '22'], y_stop, A, SS['w'] / 2, win=0.02, half=0.3)
rr = ndimage.maximum_filter1d(rr, 25); rr = ndimage.gaussian_filter1d(rr, 6)
rr = np.maximum(rr, radial_profile(['11', '21', '12', '22'], y_stop, A, SS['w'] / 2, win=0.02, half=0.3))     # never into the enamel
rr = (rr + rr[::-1]) / 2                                                                                      # exact symmetry
# resting contact: shift the whole bypass lingually until it touches 11 / 21 (no gap)
ba, br = hband_radius(INC, y_stop, half=SS['h'] / 2)
gapmin = min(float(np.interp(a, A, rr) - r - SS['w'] / 2) for a, r in zip(ba, br))
rr = rr - gapmin
BYP = dict(A=A, r=rr)
def bypass_pt(a): r = float(np.interp(a, A, rr)); return np.array([C0[0] + r * math.sin(a), y_stop, C0[2] + r * math.cos(a)])
# contact points (where the clearance is minimal) on 11 and 21
cont = {}
for f in INC:
    v = T[f]['v'][(T[f]['en'] > 0.5) & (np.abs(T[f]['v'][:, 1] - y_stop) < SS['h'] / 2)]
    g = np.array([np.interp(arch_th(p), A, rr) - math.hypot(p[0] - C0[0], p[2] - C0[2]) - SS['w'] / 2 for p in v])
    cont[f] = v[np.argmin(g)]
cont['21'] = cont['11'] * np.array([-1, 1, 1])
print('SS stop: y =', round(y_stop, 2), ' contact 11 =', np.round(cont['11'], 2).tolist(), ' min gap', round(gapmin, 3))

def ss_half(sg):
    """one half of the SS base arch, from the midline to the distal end of the cinch-back (sg = +1 left, −1 right)"""
    q = '2' if sg > 0 else '1'
    pts = []
    # bypass: midline → just distal to the 11 crown contact region (12/11 embrasure)
    a_end = abs(th11) + 0.62 * (abs(th12) - abs(th11))
    for a in np.linspace(0, a_end, 30): pts.append(bypass_pt(sg * a))
    # step: from the bypass up (+y, gingivally) and out to the 12 slot (S-curve, smooth), exits the 12 slot mesially
    s12 = SLOTS[q + '2']; rS12 = math.hypot(s12[0] - C0[0], s12[2] - C0[2])
    aS = abs(arch_th(s12)) - (BR_W_HALF + 0.35) / rS12               # just mesial to the mesial edge of the 12 bracket
    pA = pts[-1]
    for u in np.linspace(0, 1, 16)[1:]:
        e = u * u * (3 - 2 * u)
        a = sg * (a_end + (aS - a_end) * u)
        rA = float(np.interp(a, A, rr)); rS = math.hypot(s12[0] - C0[0], s12[2] - C0[2])
        r = rA + (rS - rA) * e; y = y_stop + (s12[1] - y_stop) * e
        pts.append(np.array([C0[0] + r * math.sin(a), y, C0[2] + r * math.cos(a)]))
    # through the slots 12 → 13 → 14 → 15 → 16 main tube (smooth spline through the slot centres)
    ctrl = [pts[-1]] + [SLOTS[q + k] for k in '23456']
    sp = np.array(ctrl)
    tt = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(sp, axis=0), axis=1))])
    from scipy.interpolate import CubicSpline
    cs = CubicSpline(tt, sp, bc_type=((1, (pts[-1] - pts[-2]) / np.linalg.norm(pts[-1] - pts[-2])), 'natural'))
    for s in np.linspace(0, tt[-1], 90)[1:]: pts.append(cs(s))
    # distal end: 1.2 mm straight past the 16 main tube distal end (tube 4.4 mm long, centred on the slot) → cinch-back:
    # bent GINGIVALLY (+y) through 90° about a 0.5 mm radius, leg 1.6 mm
    tdir = cs(tt[-1], 1); tdir = tdir / np.linalg.norm(tdir)
    P16 = SLOTS[q + '6']
    pE = P16 + tdir * (2.2 + 1.0)
    for s in np.linspace(0, 1, 6)[1:]: pts.append(P16 + tdir * (3.2 * s))
    up = np.array([0, 1.0, 0]); up = up - tdir * (up @ tdir); up /= np.linalg.norm(up)
    rb = 0.55
    for a in np.linspace(0, math.pi / 2, 9)[1:]: pts.append(pE + tdir * (rb * math.sin(a)) + up * (rb * (1 - math.cos(a))))
    top = pE + tdir * rb + up * rb
    for s in np.linspace(0, 1.5, 5)[1:]: pts.append(top + up * s)
    return pts, dict(tube=P16.tolist(), tdir=tdir.tolist(), bendStart=pE.tolist(), legTop=(top + up * 1.5).tolist())
ssL, cinchL = ss_half(+1)
MIR = np.array([-1.0, 1, 1])
ssR = [p * MIR for p in ssL]
cinchR = {k: (np.array(v) * MIR).tolist() if isinstance(v, list) else v for k, v in cinchL.items()}
SS_PTS = [p for p in reversed(ssR)] + ssL[1:]
print('SS wire points:', len(SS_PTS))

# ---------------------------------------------------------------- the TMA active arch (one continuous wire, aux tube 16 → aux tube 26)
AUX_UP, AUX_OUT = 1.85, 0.30          # auxiliary tube: gingival and slightly labial to the main tube (src/geom.js)
DELTA = 1.7                           # passive height of the anterior segment above (apical to) the 11 / 21 slots (illustrative)
H_ARM = {'5': 3.1, '4': 3.6, '3': 3.9, '2': 3.9}       # arm height above the local slot line (gingival to the brackets)
def tma_half(sg, act):
    """one half of the TMA arch (midline → distal end in the auxiliary tube). act = 0 passive, 1 engaged.
    Passive anterior segment: DELTA apical to the 11/21 slots. Active: in the slots. The free arm deflects as a
    cantilever-like beam fixed in the auxiliary tube: y(s) = δ·s²(3L − s)/(2L³) (shape only, qualitative)."""
    q = '2' if sg > 0 else '1'
    s11 = SLOTS[q + '1']
    # anterior segment through the two slots on the arch form (both incisor slots at the same level by symmetry)
    pts = []
    a11 = abs(arch_th(s11)); r11 = math.hypot(s11[0] - C0[0], s11[2] - C0[2])
    aA = a11 + 1.25 / r11                                                # 1.25 mm distal to the 11 slot centre (bracket edge)
    for a in np.linspace(0, aA, 18):
        pts.append(np.array([C0[0] + r11 * math.sin(sg * a), s11[1], C0[2] + r11 * math.cos(sg * a)]))
    nA = len(pts)
    # step up gingivally in the 11/12 embrasure, labial to the 12 crown, to the arm level
    s12 = SLOTS[q + '2']; a12 = abs(arch_th(s12)); r12 = math.hypot(s12[0] - C0[0], s12[2] - C0[2])
    yArm12 = s12[1] + H_ARM['2']
    aB = a12 - 1.9 / r12
    for u in np.linspace(0, 1, 12)[1:]:
        e = u * u * (3 - 2 * u); a = aA + (aB - aA) * u
        r = r11 + (r12 + 0.25 - r11) * e; y = s11[1] + (yArm12 - s11[1]) * e
        pts.append(np.array([C0[0] + r * math.sin(sg * a), y, C0[2] + r * math.cos(sg * a)]))
    # arm: gingival to the brackets 12 → 15, labial line of the slots + 0.25, then down into the aux tube of 16
    ctrl = [pts[-1]]
    for k in '2345':
        s = SLOTS[q + k]; a = abs(arch_th(s)); r = math.hypot(s[0] - C0[0], s[2] - C0[2]) + 0.25
        if k == '2': a = a12 - 0.4 / r12
        ctrl.append(np.array([C0[0] + r * math.sin(sg * a), s[1] + H_ARM[k], C0[2] + r * math.cos(sg * a)]))
    s16 = SLOTS[q + '6']; m16 = np.array(cinchL['tdir'] if sg > 0 else cinchR['tdir'])
    N16 = np.array(meta[q + '6']['faN']); N16[1] = 0; N16 /= np.linalg.norm(N16)
    aux = s16 + np.array([0, AUX_UP, 0]) + N16 * AUX_OUT
    ctrl.append(aux - m16 * 2.6); ctrl.append(aux - m16 * 1.6); ctrl.append(aux + m16 * 1.6)   # aux tube 3.2 mm, end flush
    from scipy.interpolate import CubicSpline
    sp = np.array(ctrl); tt = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(sp, axis=0), axis=1))])
    d0 = pts[-1] - pts[-2]; d0 /= np.linalg.norm(d0)
    cs = CubicSpline(tt, sp, bc_type=((1, d0 * 1.0), (1, m16)))
    for s in np.linspace(0, tt[-1], 70)[1:]: pts.append(cs(s))
    pts = np.array(pts)
    # passive geometry: the anterior part and the step are DELTA higher; the arm returns to its fixed end along the
    # beam shape (arc length from the tube s; L = arc length tube → 11 slot)
    if act < 1:
        seg = np.linalg.norm(np.diff(pts, axis=0), axis=1); s_from_mid = np.concatenate([[0], np.cumsum(seg)]); Ltot = s_from_mid[-1]
        s_tube = Ltot - s_from_mid; Lb = s_tube[nA - 1]
        x = np.clip(s_tube / Lb, 0, 1); shape = x * x * (3 - x) / 2
        pts = pts + np.outer(DELTA * (1 - act) * shape, [0, 1, 0])
    return pts, nA, aux
TMA_ACT_L, nAnt, auxL = tma_half(+1, 1.0); TMA_PAS_L, _, _ = tma_half(+1, 0.0)
TMA_ACT = np.concatenate([(TMA_ACT_L * MIR)[::-1], TMA_ACT_L[1:]]); TMA_PAS = np.concatenate([(TMA_PAS_L * MIR)[::-1], TMA_PAS_L[1:]])
print('TMA points:', len(TMA_ACT))

# ---------------------------------------------------------------- poses of 11 (21 = mirror)
# pose = rotation by theta (deg) about axis_11 through the pivot, then translation shift (mm). START = identity.
# Torque end pose (illustrative, qualitative): rotation about the STOP CONTACT (crown) by −7° (palatal root torque, 70 % of the
# retroclination), a small possible intrusive component along the long axis and a small labial crown shift (system compliance).
# Straight-wire scenario (scene 2): uncontrolled crown tipping about a point near the apex (root stays at the labial plate).
ax11 = inc_axis('11'); M11 = meta['11']
apex11 = np.array(M11['apex']); axis11 = np.array(M11['axis'])
POSES = {
    'start': dict(theta=0.0, pivot=cont['11'].tolist(), shift=[0, 0, 0]),
    'torque': dict(theta=-7.0, pivot=cont['11'].tolist(), shift=(axis11 * -0.22 * -1 * 1.0 + np.array([0, 0, 0.12])).tolist()),
    'tip': dict(theta=-8.0, pivot=(np.array(M11['cr']) - axis11 * 1.2).tolist(), shift=[0, 0, 0]),
}
# intrusion = towards the apex: axis points apex → crown, so intrusion = −axis (for the upper incisor −axis points superiorly)
POSES['torque']['shift'] = (-axis11 * 0.22 + np.array([0, 0, 0.12])).tolist()
def pose_fn(p, f='11'):
    a = inc_axis('11'); Rm = rodrigues(a, math.radians(p['theta'])); c = np.array(p['pivot']); sh = np.array(p['shift'])
    S = np.diag([-1.0, 1, 1])
    if f == '11': return lambda q: (np.asarray(q) - c) @ Rm.T + c + sh
    Rm2 = S @ Rm @ S; c2 = c * MIR; sh2 = sh * MIR
    return lambda q: (np.asarray(q) - c2) @ Rm2.T + c2 + sh2
for k, p in POSES.items():
    fn = pose_fn(p)
    print(f'pose {k}: apex Δ =', np.round(fn(apex11) - apex11, 2).tolist(), ' incisal Δ =', np.round(fn(np.array(M11['tip'])) - np.array(M11['tip']), 2).tolist(),
          ' contact Δ =', np.round(fn(cont['11']) - cont['11'], 2).tolist())

if os.environ.get('QUICK') == '1':
    json.dump({'slots': {f: s.tolist() for f, s in SLOTS.items()}, 'ss': [p.tolist() for p in SS_PTS]}, open('/tmp/quick.json', 'w'))
    raise SystemExit(0)

# ---------------------------------------------------------------- bone volume
def surf_samples(v, t, step=0.35, seed=1):
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    area = 0.5 * np.linalg.norm(np.cross(b - a, c - a), axis=1); cnt = np.maximum(1, (area / (step * step)).astype(int))
    rep = np.repeat(np.arange(len(t)), cnt); r1, r2 = np.random.default_rng(seed).random((2, len(rep))); s = np.sqrt(r1)
    return (1 - s)[:, None] * a[rep] + (s * (1 - r2))[:, None] * b[rep] + (s * r2)[:, None] * c[rep]
VX = 0.4
lo = np.array([-34.0, -10.0, -47.0]); hi = np.array([34.0, 26.0, 14.0])
shape = np.ceil((hi - lo) / VX).astype(int) + 1
gx, gy, gz = np.meshgrid(*[lo[k] + VX * np.arange(shape[k]) for k in range(3)], indexing='ij')
gp = np.stack([gx.ravel(), gy.ravel(), gz.ravel()], 1)
# maxilla (both halves) in the final frame
mv_l, mt_l, _, _ = submesh('Maxilla.l', flip=False); mv_r, mt_r, _, _ = submesh('Maxilla.r', flip=False)
mv = np.concatenate([mv_l, mv_r]); mt = np.concatenate([mt_l, mt_r + len(mv_l)])
mv = ((mv * FLIP - O) @ R.T) * FLIP - O2
# NB: the skull → arch transform was built in the mirrored frame: p_final = ((p·FLIP − O)·Rᵀ)·FLIP − O2
a_, b_, c_ = mv[mt[:, 0]], mv[mt[:, 1]], mv[mt[:, 2]]
fn_ = np.cross(b_ - a_, c_ - a_); area = 0.5 * np.linalg.norm(fn_, axis=1)
def winding(q):
    a = a_[None] - q[:, None]; b = b_[None] - q[:, None]; c = c_[None] - q[:, None]
    la, lb, lc_ = [np.linalg.norm(x, axis=2) for x in (a, b, c)]
    det = np.einsum('ijk,ijk->ij', a, np.cross(b, c))
    den = la * lb * lc_ + np.einsum('ijk,ijk->ij', a, b) * lc_ + np.einsum('ijk,ijk->ij', b, c) * la + np.einsum('ijk,ijk->ij', c, a) * lb
    return np.sum(2 * np.arctan2(det, den), 1) / (4 * np.pi)
# coarse winding number on a 1.2 mm grid, trilinear up-sampling (the maxilla is not watertight; |w| > 0.5 = inside)
CV = 1.2; cs_ = np.ceil((hi - lo) / CV).astype(int) + 1
cg = np.stack(np.meshgrid(*[lo[k] + CV * np.arange(cs_[k]) for k in range(3)], indexing='ij'), -1).reshape(-1, 3)
wv = np.zeros(len(cg))
for k in range(0, len(cg), 64): wv[k:k + 64] = winding(cg[k:k + 64])
wv = np.abs(wv).reshape(cs_)
wf = ndimage.map_coordinates(wv, ((gp - lo) / CV).T, order=1, mode='nearest').reshape(shape)
maxi = wf > 0.5
print('maxilla voxels', int(maxi.sum()))
def occ(pts):
    o = np.zeros(shape, bool); ij = np.round((pts - lo) / VX).astype(int)
    ok = ((ij >= 0) & (ij < shape)).all(1); o[tuple(ij[ok].T)] = True; return o
def solid_of(v, t):
    o = occ(surf_samples(v, t)); o = ndimage.binary_closing(o, iterations=1); return ndimage.binary_fill_holes(o)
def root_solid(f, fn=None, crest=1.5, dil=0.8):
    TT = T[f]; M = meta[f]; v = TT['v'] if fn is None else fn(TT['v'])
    s = ndimage.binary_dilation(solid_of(v, TT['t']), iterations=max(1, int(round(dil / VX)))) if dil > 0 else solid_of(v, TT['t'])
    ax = np.array(M['axis']); cej = np.array(M['cej'])
    if fn is not None: ax = fn(cej + ax) - fn(cej); cej = fn(cej)
    tp = (gx - cej[0]) * ax[0] + (gy - cej[1]) * ax[1] + (gz - cej[2]) * ax[2]
    return s & (tp < -crest)
ALLP = ['start', 'torque', 'tip']
BONEP = ['start', 'torque']          # the straight-wire scenario does NOT remodel the bone (risk only)
# thin labial plate over the retroclined incisor roots: remove maxilla voxels labial to the START roots (+ the plate)
PLATE = 0.8
inc_start = np.zeros(shape, bool)
for f in INC: inc_start |= root_solid(f, crest=0.0, dil=0)
zmax = np.where(inc_start.any(2), lo[2] + VX * (shape[2] - 1 - np.argmax(inc_start[:, :, ::-1], axis=2)), -1e9)
zmax = ndimage.grey_dilation(zmax, size=(3, 3))
labial_cut = gz > (zmax[:, :, None] + PLATE)
labial_cut &= (np.abs(gx) < 9.5) & (zmax > -1e8)[:, :, None]
maxi &= ~labial_cut
bone = maxi.copy()
for f in ARCH:
    if f in INC:
        for k in BONEP: bone |= root_solid(f, pose_fn(POSES[k], f), crest=1.4, dil=PLATE)
    else: bone |= root_solid(f, dil=1.1)
# anterior alveolar process: ≥ 3 mm of bone apical and palatal to the anterior roots (the source maxilla is thin there
# after the levelling); the labial side is trimmed back to the thin plate below
for f, dl in (('11', 3.2), ('21', 3.2), ('12', 2.4), ('22', 2.4), ('13', 2.0), ('23', 2.0)):
    if f in INC:
        for k in BONEP: bone |= root_solid(f, pose_fn(POSES[k], f), crest=1.4, dil=dl)
    else: bone |= root_solid(f, crest=1.4, dil=dl)
bone = ndimage.binary_closing(bone, iterations=2)
bone = ndimage.binary_fill_holes(bone)
bone &= ~labial_cut                              # keep the plate thin after the closing
# alveolar crest: no bone coronal to the crest (CEJ + 1.4 mm apically) — scalloped crest map from the CEJ rings of all teeth
ring = []
for f in ARCH:
    TT = T[f]; ax = np.array(meta[f]['axis']); e = TT['en']; sel = (e > 0.3) & (e < 0.7)
    ring.append(TT['v'][sel] - ax * 1.4)
ring = np.concatenate(ring)
rt = cKDTree(ring[:, [0, 2]])
colxz = np.stack([gx[:, 0, :].ravel(), gz[:, 0, :].ravel()], 1)
dd, ii = rt.query(colxz, k=10); w = 1 / np.maximum(dd, 0.3) ** 2
crest_y = ((ring[ii, 1] * w).sum(1) / w.sum(1)).reshape(shape[0], shape[2])
crest_y = ndimage.gaussian_filter(crest_y, 1.5)
bone &= gy > crest_y[:, None, :]
# sockets of 11 / 21 in START and torque end pose after the crest cut (the crest follows the cervical root)
for f in INC:
    for k in BONEP: bone |= root_solid(f, pose_fn(POSES[k], f), crest=1.4, dil=PLATE)
field = ndimage.gaussian_filter(bone.astype(np.float32), 1.0)
bv, bf, _, _ = measure.marching_cubes(field, 0.5, spacing=(VX, VX, VX))
bv = bv + lo; bf = bf[:, [0, 2, 1]]
bn = smooth_normals(bv, bf)
if np.mean(np.sum((bv - bv.mean(0)) * bn, 1)) < 0: bn = -bn; bf = bf[:, [0, 2, 1]]
print('bone', len(bv), 'verts', len(bf), 'tris')
sd_in = ndimage.distance_transform_edt(field > 0.5) * VX; sd_out = ndimage.distance_transform_edt(field <= 0.5) * VX
def bone_depth(p):
    ij = (np.asarray(p) - lo) / VX
    return ndimage.map_coordinates(sd_in, ij.T, order=1, mode='constant', cval=0.0) - ndimage.map_coordinates(sd_out, ij.T, order=1, mode='constant', cval=10.0)

# ---------------------------------------------------------------- QA (geometry)
qa = {}
def apical(f, frac=0.6, v=None):
    v = T[f]['v'] if v is None else v; M = meta[f]; tp = (v - np.array(M['cej'])) @ np.array(M['axis']); return v[tp < tp.min() * frac]
qa['rootsInBone'] = {k: round(min(float(bone_depth(pose_fn(POSES[k], f)(apical(f, 0.3))).min()) for f in INC), 2) for k in ALLP}
qa['rootsInBoneOther'] = round(min(float(bone_depth(apical(f, 0.75)).min()) for f in ARCH if f not in INC), 2)
# labial plate thickness over the START root of 11 (mid-root to apex): distance from the root surface to the outer bone surface
rv = apical('11', 0.3)
def labial_thickness(fn):
    pts = fn(rv); out = []
    for p in pts[::7]:
        q = p.copy()
        for s in np.arange(0, 6, 0.1):
            if bone_depth(q[None] + np.array([[0, 0, s]]))[0] < 0: out.append(s); break
    return float(np.percentile(out, 10)), float(np.median(out))
qa['labialPlate'] = {k: [round(x, 2) for x in labial_thickness(pose_fn(POSES[k]))] for k in ['start', 'torque']}
def palatal_thickness(fn):
    pts = fn(rv); out = []
    for p in pts[::7]:
        for s in np.arange(0, 12, 0.1):
            if bone_depth(p[None] + np.array([[0, 0, -s]]))[0] < 0: out.append(s); break
    return float(np.percentile(out, 10)) if out else 99.0
qa['palatalBoneBehindRoot'] = {k: round(palatal_thickness(pose_fn(POSES[k])), 2) for k in ['start', 'torque']}
# wire clearances
def tube_dist(pts, f, fn=None):
    v = T[f]['v'] if fn is None else fn(T[f]['v']); return cKDTree(v).query(np.asarray(pts))[0]
ssA = np.array(SS_PTS)
qa['ssToIncisorEnamel'] = {}
for k in ['start', 'torque']:
    fn = pose_fn(POSES[k]); d = tube_dist(ssA[np.abs(ssA[:, 0]) < 6], '11', fn) - SS['w'] / 2
    qa['ssToIncisorEnamel'][k] = round(float(d.min()), 3)
qa['ssToOtherTeeth'] = round(min(float((tube_dist(ssA, f) - SS['w'] / 2).min()) for f in ['12', '22', '13', '23']), 3)
qa['tmaToTeeth'] = {nm: round(min(float((tube_dist(W, f) - TMA['w'] / 2).min()) for f in ['12', '13', '14', '15', '22', '23', '24', '25']), 3) for nm, W in (('active', TMA_ACT), ('passive', TMA_PAS))}
qa['tmaToSS'] = {nm: round(float(cKDTree(ssA).query(W)[0].min()) - (SS['w'] + TMA['w']) / 2, 3) for nm, W in (('active', TMA_ACT), ('passive', TMA_PAS))}
qa['ssClearanceToBone'] = round(float(-bone_depth(ssA).max()) - SS['w'] / 2, 2)
qa['tmaClearanceToBone'] = {nm: round(float(-bone_depth(W).max()) - TMA['w'] / 2, 2) for nm, W in (('active', TMA_ACT), ('passive', TMA_PAS))}
print('QA', json.dumps(qa, indent=1))

# ---------------------------------------------------------------- sagittal section through 11 (textures)
# plane: through the FA point of 11 (bracket centre), normal = mesio-distal axis of 11 (= rotation axis of the torque)
n_sec = inc_axis('11'); fa11 = np.array(meta['11']['fa'])
v_sec = np.array([0, 1.0, 0]); v_sec = v_sec - n_sec * (v_sec @ n_sec); v_sec /= np.linalg.norm(v_sec)
u_sec = np.cross(v_sec, n_sec); u_sec /= np.linalg.norm(u_sec)
if u_sec[2] < 0: u_sec = -u_sec
PX = 40.0                                                    # px per mm
U0, U1, V0_, V1 = -21.0, 9.0, -11.0, 29.0                  # extent in mm (u labial, v superior) relative to fa11
W_, H_ = int((U1 - U0) * PX), int((V1 - V0_) * PX)
uu, vv = np.meshgrid(U0 + (np.arange(W_) + 0.5) / PX, V1 - (np.arange(H_) + 0.5) / PX)
plane_pts = fa11[None, None] + uu[..., None] * u_sec + vv[..., None] * v_sec
def to_uv(p): q = np.asarray(p) - fa11; return np.stack([q @ u_sec, q @ v_sec], -1)
def poly_mask(paths):
    from skimage.draw import polygon as dpoly
    m = np.zeros((H_, W_), bool)
    for poly in paths:
        if len(poly) < 3: continue
        rr_, cc_ = dpoly((V1 - poly[:, 1]) * PX - 0.5, (poly[:, 0] - U0) * PX - 0.5, (H_, W_))
        mm = np.zeros((H_, W_), bool); mm[rr_, cc_] = True; m ^= mm
    return m
def mesh_section(v, t):
    tm = trimesh.Trimesh(v, t, process=False)
    sec = tm.section(plane_origin=fa11, plane_normal=n_sec)
    if sec is None: return []
    out = []
    for ent in sec.entities:
        out.append(to_uv(sec.vertices[ent.points]))
    return out
# tooth 11 (START pose)
tpaths = mesh_section(T['11']['v'], T['11']['t'])
tooth = poly_mask(tpaths)
ys, xs = np.nonzero(tooth); print('tooth section px', tooth.sum())
dist_in = ndimage.distance_transform_edt(tooth) / PX
# axis-aligned coordinates of the tooth in the section (s along the long axis from the apex, c across)
ax2 = to_uv(fa11 + np.array(meta['11']['axis'])); ax2 = ax2 / np.linalg.norm(ax2)      # apex → crown, in uv
apex2 = to_uv(meta['11']['apex']); cej2 = to_uv(meta['11']['cej']); tip2 = to_uv(meta['11']['tip'])
S_ = (uu - apex2[0]) * ax2[0] + (vv - apex2[1]) * ax2[1]; Cc = (uu - apex2[0]) * (-ax2[1]) + (vv - apex2[1]) * ax2[0]
s_cej = float((cej2 - apex2) @ ax2); s_tip = float((tip2 - apex2) @ ax2)
# enamel: crown part (enamel flag of the nearest surface vertex) within a tapered thickness of the boundary
enm = T['11']['en'] > 0.5; tree_all = cKDTree(T['11']['v'])
_, nidx = tree_all.query(plane_pts.reshape(-1, 3)); near_en = enm[nidx].reshape(H_, W_)
th_en = 0.25 + 0.85 * np.clip((S_ - s_cej) / 4.0, 0, 1)
enamel = tooth & near_en & (dist_in < th_en) & (S_ > s_cej - 0.3)
# pulp: central canal (per-row width) — chamber in the crown, canal tapering to the apex, horn ~2.6 mm short of the edge
pulp = np.zeros_like(tooth)
smin, smax = 0.4, s_tip - 2.6
sbins = np.arange(0, s_tip + 0.5, 0.25)
for s0 in sbins:
    band = tooth & (np.abs(S_ - s0) < 0.13)
    if band.sum() < 3: continue
    c = Cc[band]; cmid = 0.5 * (c.min() + c.max()); wdt = c.max() - c.min()
    if s0 < smin or s0 > smax: continue
    k = 0.11 + 0.10 * np.clip((s0 - s_cej + 3) / 5, 0, 1)
    k *= np.clip((s0 - smin) / 2.0, 0.35, 1) * np.clip((smax - s0) / 1.2, 0, 1) ** 0.5
    pulp |= band & (np.abs(Cc - cmid) < k * wdt / 2)
pulp = ndimage.binary_opening(ndimage.binary_closing(pulp, iterations=3), iterations=1) & tooth & ~enamel
# PDL: around the root (apical to the crest = CEJ + 1.4 mm), 0.25 mm; lamina dura outside it (0.18 mm)
root_zone = S_ < s_cej - 1.4
dout = ndimage.distance_transform_edt(~tooth) / PX
pdl = (dout > 0) & (dout < 0.28) & root_zone
lam = (dout >= 0.28) & (dout < 0.48) & root_zone
def rgba(mask, col, a=1.0):
    img = np.zeros((H_, W_, 4), np.float32); img[mask] = list(np.array(col) / 255.0) + [a]; return img
rng = np.random.default_rng(7)
noise = ndimage.gaussian_filter(rng.random((H_, W_)), 2.0); noise = (noise - noise.mean()) / noise.std()
fine = ndimage.gaussian_filter(rng.random((H_, W_)), 0.8); fine = (fine - fine.mean()) / fine.std()
img = np.zeros((H_, W_, 4), np.float32)
den = np.array([226, 205, 166]) / 255; ena = np.array([246, 242, 233]) / 255; pul = np.array([196, 104, 100]) / 255
pdlc = np.array([150, 70, 72]) / 255; lamc = np.array([238, 228, 205]) / 255
dent = tooth & ~enamel & ~pulp
# dentin with faint tubule striation along the axis + shading toward the boundary
shade = np.clip(1.0 - 0.10 * np.exp(-dist_in / 0.6), 0.85, 1)
for m, col, var in ((dent, den, 0.025), (enamel, ena, 0.015), (pulp, pul, 0.04), (pdl, pdlc, 0.05), (lam, lamc, 0.03)):
    c = col[None] * (1 + var * fine[m][:, None] + 0.02 * noise[m][:, None])
    if m is dent: c = c * shade[m][:, None]
    img[m, :3] = np.clip(c, 0, 1); img[m, 3] = 1.0
img[pdl, 3] = 0.92
# crisp dark outline of the tooth and the pulp
edge = tooth & ~ndimage.binary_erosion(tooth, iterations=2)
img[edge, :3] *= 0.55
pedge = pulp & ~ndimage.binary_erosion(pulp, iterations=1); img[pedge, :3] *= 0.8
Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8), 'RGBA').save(os.path.join(SECDIR, 'tooth11.png'))
# bone section (static): bone field in the plane; cortical rim (0.9 mm) and cancellous interior
bf2 = ndimage.map_coordinates(field, ((plane_pts.reshape(-1, 3) - lo) / VX).T, order=1, mode='constant', cval=0.0).reshape(H_, W_)
bmask = bf2 > 0.5
din = ndimage.distance_transform_edt(bmask) / PX
cort = bmask & (din < 0.9)
canc = bmask & ~cort
trab = ndimage.gaussian_filter(rng.random((H_, W_)), 5.5); trab = (trab - trab.mean()) / trab.std()
trab2 = ndimage.gaussian_filter(rng.random((H_, W_)), 2.2); trab2 = (trab2 - trab2.mean()) / trab2.std()
marrow = canc & ((np.abs(trab) < 0.33) | (trab2 > 1.25))
bimg = np.zeros((H_, W_, 4), np.float32)
cortc = np.array([236, 226, 204]) / 255; cancc = np.array([214, 196, 160]) / 255; marc = np.array([150, 104, 86]) / 255
bimg[cort, :3] = cortc * (1 + 0.02 * fine[cort][:, None]); bimg[cort, 3] = 0.97
bimg[canc, :3] = cancc * (1 + 0.04 * fine[canc][:, None]); bimg[canc, 3] = 0.93
bimg[marrow, :3] = marc * (1 + 0.05 * fine[marrow][:, None]); bimg[marrow, 3] = 0.9
bedge = bmask & ~ndimage.binary_erosion(bmask, iterations=2); bimg[bedge, :3] *= 0.6
Image.fromarray((np.clip(bimg, 0, 1) * 255).astype(np.uint8), 'RGBA').save(os.path.join(SECDIR, 'bone11.png'))
# risk zone: labial cortical plate next to the START root (red mask)
root_px = tooth & root_zone
near_root = (ndimage.distance_transform_edt(~root_px) / PX) < 2.2
umax_row = np.array([uu[i][root_px[i]].max() if root_px[i].any() else 99.0 for i in range(H_)])
umax_row = ndimage.grey_erosion(umax_row, size=9)          # extend a little beyond the apex rows
lab_side = uu > (umax_row[:, None] - 0.3)
risk = cort & near_root & lab_side
risk = ndimage.binary_dilation(risk, iterations=2) & bmask
rimg = np.zeros((H_, W_, 4), np.float32); rimg[risk] = [1.0, 0.31, 0.27, 1.0]
Image.fromarray((rimg * 255).astype(np.uint8), 'RGBA').save(os.path.join(SECDIR, 'risk11.png'))
# palatal cortex mask (for QA only): the palatal plate is never crossed by the root in any pose
_main = max(tpaths, key=len); _main = _main[np.linspace(0, len(_main) - 1, min(len(_main), 420)).astype(int)]
_rootmask = np.array([((pt - apex2) @ ax2) < s_cej for pt in _main])
SECTION_OUTLINE = [[round(float(a), 3), round(float(b), 3), int(r)] for (a, b), r in zip(_main, _rootmask)]
SECTION = dict(outline=SECTION_OUTLINE, origin=fa11.tolist(), n=n_sec.tolist(), u=u_sec.tolist(), v=v_sec.tolist(), extent=[U0, U1, V0_, V1], px=PX, size=[W_, H_],
               tooth='assets/section/tooth11.png', bone='assets/section/bone11.png', risk='assets/section/risk11.png')
# QA in the section: root pixels outside bone in every pose (2D, rotated about the contact)
def sec_pose_mask(p):
    fn = pose_fn(p); a = to_uv(fn(fa11 + u_sec) ) - to_uv(fn(fa11)); ang2 = math.atan2(a[1], a[0]); t2 = to_uv(fn(fa11))
    c_, s_ = math.cos(-ang2), math.sin(-ang2)
    X = uu - t2[0]; Y = vv - t2[1]; ub = c_ * X - s_ * Y; vb = s_ * X + c_ * Y
    return ndimage.map_coordinates((tooth & root_zone).astype(float), [(V1 - vb) * PX - 0.5, (ub - U0) * PX - 0.5], order=0) > 0.5
qa['sectionRootOutsideBone_px'] = {k: int((sec_pose_mask(POSES[k]) & ~bmask).sum()) for k in ['start', 'torque', 'tip']}
qa['sectionPalatalCortexCrossed_px'] = int((sec_pose_mask(POSES['torque']) & cort & ~lab_side).sum())
DIAG = os.environ.get('DIAG')
if DIAG:
    for k in ALLP:
        im = np.zeros((H_, W_, 3), np.uint8); im[bmask] = (110, 110, 110); im[cort] = (200, 200, 200)
        rm = sec_pose_mask(POSES[k]); im[rm] = (230, 60, 60); im[rm & ~bmask] = (255, 255, 0)
        Image.fromarray(im).resize((W_ // 2, H_ // 2)).save(os.path.join(DIAG, f'diag_{k}.png'))
print('section QA', qa['sectionRootOutsideBone_px'], qa['sectionPalatalCortexCrossed_px'])

# ---------------------------------------------------------------- write
hdr = {'units': 'mm', 'frame': 'origin = mid-point of the CRs of 11/21 (START), +x patient left, +y superior (apical), +z anterior',
       'source': 'Z-Anatomy (CC BY-SA 4.0), derived from BodyParts3D (c) DBCLS (CC BY-SA 2.1 JP); bone procedural from it',
       'retro': RETRO, 'poses': POSES, 'qa': qa, 'archCentre': C0.tolist(),
       'wire': {'ss': [p.tolist() for p in SS_PTS], 'tmaActive': TMA_ACT.tolist(), 'tmaPassive': TMA_PAS.tolist(), 'nAnt': int(nAnt),
                'cinch': {'left': cinchL, 'right': cinchR}, 'aux': {'26': auxL.tolist(), '16': (auxL * MIR).tolist()},
                'ssDim': SS, 'tmaDim': TMA, 'slot': SLOT, 'yStop': y_stop, 'delta': DELTA},
       'contact': {f: cont[f].tolist() for f in INC}, 'incAxis': inc_axis('11').tolist(),
       'slots': {f: s.tolist() for f, s in SLOTS.items()}, 'auxUp': AUX_UP, 'auxOut': AUX_OUT,
       'section': SECTION, 'meshes': []}
blob = bytearray()
def add(a):
    b = np.ascontiguousarray(a).tobytes(); o = len(blob); blob.extend(b); blob.extend(b'\0' * ((-len(b)) % 4)); return o, len(b)
def write(name, v, n, ao, en, t, meta_=None):
    nn = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    e = {'name': name, 'vertices': int(len(v)), 'triangles': int(len(t)), **(meta_ or {})}
    e['position'] = add(v.astype(np.float32)); e['normal'] = add(np.clip(np.round(nn * 127), -127, 127).astype(np.int8))
    e['ao'] = add(np.round(np.clip(ao, 0, 1) * 255).astype(np.uint8)); e['enamel'] = add(np.round(np.clip(en, 0, 1) * 255).astype(np.uint8))
    e['index'] = add(t.astype(np.uint32)); hdr['meshes'].append(e)
for f in ARCH:
    TT = T[f]; write('U' + f, TT['v'], TT['n'], TT['ao'], TT['en'], TT['t'], meta[f])
write('bone', bv, bn, np.ones(len(bv)), np.zeros(len(bv)), bf)
open(OUT + '.bin', 'wb').write(bytes(blob))
json.dump(hdr, open(OUT + '.json', 'w'), indent=1)
print('written', round(len(blob) / 1e6, 2), 'MB', len(hdr['meshes']), 'meshes')
