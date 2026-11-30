# Build the dentition asset of the extraction film from the Z-Anatomy / BodyParts3D skull export that already
# exists in the repository (assets/skull.bin, copied unchanged from ../ck-jarabak-analysis).
#
#   python3 -I tools/build_assets.py          (numpy, scipy, trimesh)
#
# Output: assets/dentition.bin + assets/dentition.json
#   * all 28 permanent teeth 11–17, 21–27, 31–37, 41–47 (no third molars) as SEPARATE meshes, Loop-subdivided once,
#     in the SKULL frame (mm; +x = patient's LEFT, +y = up, +z = anterior) so that the same meshes serve the dental
#     close-ups AND the lateral skull (morphology warp of ../ck-jarabak-analysis — attributes part/anchor/rigid kept);
#   * per tooth: FDI number, type (1 central … 7 second molar), centroid, long axis (apex → crown), incisal/cusp tip,
#     CEJ, estimated centre of resistance, crown mesio-distal width, facial (FA) point + outward normal, arch tangent
#     (mesial → distal) — used by src/model.js for brackets, wire, movements and QA.
# Licence of the anatomy: CC BY-SA 4.0 (Z-Anatomy; BodyParts3D © DBCLS).
import json, os
import numpy as np
from scipy.spatial import cKDTree
import trimesh

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, 'assets', 'skull')
OUT = os.path.join(ROOT, 'assets', 'dentition')

h = json.load(open(SRC + '.json'))
raw = open(SRC + '.bin', 'rb').read()
def chunk(n):
    c = next(c for c in h['chunks'] if c['name'] == n)
    return np.frombuffer(raw, dtype=c['dtype'], count=int(np.prod(c['shape'])), offset=c['offset']).reshape(c['shape'])
P = chunk('position').astype(np.float64)
AO = chunk('ao').astype(np.float64) / 255.0
ENA = chunk('enamel').astype(np.float64)
RIG = chunk('rigid').astype(np.float64) / 255.0
ANC = chunk('anchor').astype(np.float64)
IDX = chunk('index').reshape(-1, 3)
objs = {o[0]: o for o in h['objects']}

NAMES = {1: 'medial incisor', 2: 'lateral incisor', 3: 'canine', 4: 'first premolar', 5: 'second premolar',
         6: 'first molar tooth', 7: 'second molar tooth'}
TEETH = {}
for q, (jaw, side) in {1: ('Upper', 'r'), 2: ('Upper', 'l'), 3: ('Lower', 'l'), 4: ('Lower', 'r')}.items():
    for k, nm in NAMES.items():
        TEETH[f'{q}{k}'] = f'{jaw} {nm}.{side}'
ORDER = [f'{q}{k}' for q in (1, 2, 3, 4) for k in range(1, 8)]

def submesh(nm):
    _, part, base, nv = objs[nm]
    sel = (IDX >= base).all(1) & (IDX < base + nv).all(1)
    v, t = P[base:base + nv].copy(), (IDX[sel] - base).astype(np.int64)
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    if np.mean(np.sign(np.sum(fn * (v[t[:, 0]] - v.mean(0)), 1))) < 0: t = t[:, [0, 2, 1]]
    sl = slice(base, base + nv)
    return part, v, t, dict(ao=AO[sl], en=ENA[sl], rig=RIG[sl], anc=ANC[sl])

def subdivide(v, t, attrs, it=1):
    mesh = trimesh.Trimesh(v, t, process=True, validate=True)
    vol0 = abs(mesh.volume)
    tree = cKDTree(v)
    mesh = mesh.subdivide_loop(iterations=it)
    nv, nt = np.asarray(mesh.vertices), np.asarray(mesh.faces)
    s = (vol0 / max(abs(mesh.volume), 1e-6)) ** (1 / 3)        # Loop shrinks: restore the volume
    c = nv.mean(0); nv = c + (nv - c) * s
    dd, ii = tree.query(nv, k=4)
    w = 1 / np.maximum(dd, 0.05) ** 2; w /= w.sum(1, keepdims=True)
    out = {}
    for k, a in attrs.items():
        out[k] = (a[ii] * w[..., None]).sum(1) if a.ndim == 2 else (a[ii] * w).sum(1)
    out['anc'] = attrs['anc'][ii[:, 0]]                         # anchor: nearest original (piecewise constant)
    out['rig'] = attrs['rig'][ii[:, 0]]
    return nv, nt, out

def smooth_normals(v, t):
    n = np.zeros_like(v)
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    for k in range(3): np.add.at(n, t[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)

T = {}
for fdi in ORDER:
    part, v, t, at = submesh(TEETH[fdi])
    v, t, at = subdivide(v, t, at, 1)
    T[fdi] = dict(part=part, v=v, t=t, **at)

# ---------------------------------------------------------------- per-tooth landmarks
def long_axis(v, en, upper):
    X = v - v.mean(0)
    _, _, vt = np.linalg.svd(X, full_matrices=False)
    ax = vt[0]
    if np.dot(v[en > 0.5].mean(0) - v.mean(0), ax) < 0: ax = -ax   # apex → crown
    return ax / np.linalg.norm(ax)

meta = []
cent = {f: T[f]['v'].mean(0) for f in ORDER}
for fdi in ORDER:
    TT = T[fdi]; v, en = TT['v'], TT['en']
    q, k = int(fdi[0]), int(fdi[1]); upper = q in (1, 2)
    ax = long_axis(v, en, upper)
    m = v.mean(0); tp = (v - m) @ ax
    tip = m + ax * tp.max(); apex = m + ax * tp.min()
    # crown = the coronal H mm along the axis (the enamel mask of some BodyParts3D molars also covers the roots)
    H = {1: 10.5, 2: 9.0, 3: 10.0, 4: 8.2, 5: 7.6, 6: 7.2, 7: 6.8}[k]
    t_cej = tp.max() - H
    cej = m + ax * t_cej
    root = t_cej - tp.min()
    n_roots = 1 if k <= 5 else 2
    # CR: single-rooted ≈ 0.4 of the root from the crest (crest ≈ 1.5 mm apical to the CEJ); multi-rooted ≈ near the furcation
    t_cr = (t_cej - 1.5) - (0.40 if n_roots == 1 else 0.25) * (root - 1.5)
    cr = m + ax * t_cr
    # arch tangent (mesial → distal) in the horizontal plane, from the neighbours' centroids
    mes = cent[f'{q}{k - 1}'] if k > 1 else cent[{1: '21', 2: '11', 3: '41', 4: '31'}[q]]
    dis = cent[f'{q}{k + 1}'] if k < 7 else 2 * cent[fdi] - cent[f'{q}{k - 1}']
    tg = dis - mes; tg[1] = 0; tg /= np.linalg.norm(tg)
    # outward (facial) horizontal normal: perpendicular to the tangent, away from the arch centre (x = 0 side)
    nrm = np.cross([0, 1, 0], tg); nrm /= np.linalg.norm(nrm)
    side = 1 if q in (2, 3) else -1                                  # +x = patient's left
    if k <= 2:   # incisors: outward = anterior-ish
        if nrm[2] < 0: nrm = -nrm
    elif np.sign(nrm[0]) != side: nrm = -nrm
    # crown mesio-distal width
    crown = v[tp > t_cej]
    w = (crown - m) @ tg
    width = float(w.max() - w.min())
    # FA point: facial-most crown vertex near the crown's mid-height (between CEJ and tip)
    mid_t = t_cej + 0.5 * (tp.max() - t_cej) * (0.95 if k >= 6 else 1.0)
    band = np.abs(tp - mid_t) < 0.9
    band &= np.abs((v - m) @ tg) < 0.25 * width + 0.6
    cand = v[band]
    fa = cand[np.argmax(cand @ nrm)]
    # local surface normal at FA (average of nearby vertex normals)
    nn = smooth_normals(v, TT['t'])
    near = np.linalg.norm(v - fa, axis=1) < 1.2
    fan = nn[near].mean(0); fan /= np.linalg.norm(fan)
    # contact extents along the arch from the FA point (mesial / distal), measured on the crown vertices near the contact level
    cz = (crown - fa) @ tg
    ext_m, ext_d = float(-cz.min()), float(cz.max())
    cl = crown[np.linspace(0, len(crown) - 1, min(700, len(crown))).astype(int)]
    meta.append(dict(fdi=fdi, cloud=np.round(cl, 2).ravel().tolist(), extM=round(ext_m, 3), extD=round(ext_d, 3), q=q, type=k, upper=upper, part=int(TT['part']),
                     centroid=m.round(4).tolist(), axis=ax.round(5).tolist(), tip=tip.round(4).tolist(),
                     apex=apex.round(4).tolist(), cej=cej.round(4).tolist(), cr=cr.round(4).tolist(),
                     rootLen=round(float(root), 3), width=round(width, 3), tangent=tg.round(5).tolist(),
                     facial=nrm.round(5).tolist(), fa=fa.round(4).tolist(), faNormal=fan.round(5).tolist()))
    TT['n'] = nn

# ---------------------------------------------------------------- write
chunks, blobs, off = [], [], 0
def put(name, arr, dtype):
    global off
    a = np.ascontiguousarray(arr.astype(dtype))
    b = a.tobytes(); pad = (-len(b)) % 4
    chunks.append(dict(name=name, offset=off, bytes=len(b), dtype=str(np.dtype(dtype)), shape=list(a.shape)))
    blobs.append(b + b'\0' * pad); off += len(b) + pad

V, N, AOo, EN, ANCo, RIGo, IX, ranges = [], [], [], [], [], [], [], []
vb = ib = 0
for fdi in ORDER:
    TT = T[fdi]
    V.append(TT['v']); N.append(TT['n']); AOo.append(TT['ao']); EN.append(TT['en']); ANCo.append(TT['anc']); RIGo.append(TT['rig'])
    IX.append(TT['t'] + vb)
    ranges.append([fdi, vb, len(TT['v']), ib, TT['t'].size])
    vb += len(TT['v']); ib += TT['t'].size
put('position', np.concatenate(V), np.float32)
put('normal', np.round(np.concatenate(N) * 127), np.int8)
put('ao', np.round(np.clip(np.concatenate(AOo), 0, 1) * 255), np.uint8)
put('enamel', np.round(np.clip(np.concatenate(EN), 0, 1) * 255), np.uint8)
put('anchor', np.concatenate(ANCo), np.float32)
put('rigid', np.round(np.clip(np.concatenate(RIGo), 0, 1) * 255), np.uint8)
put('index', np.concatenate(IX).ravel(), np.uint32)
open(OUT + '.bin', 'wb').write(b''.join(blobs))
json.dump(dict(units='mm', frame='skull: +x patient left, +y up, +z anterior', source='Z-Anatomy / BodyParts3D (CC BY-SA 4.0)',
               chunks=chunks, ranges=ranges, teeth=meta), open(OUT + '.json', 'w'), indent=0)
print('vertices', vb, 'triangles', ib // 3, 'bytes', off)
for m in meta:
    print(m['fdi'], 'w=%.2f' % m['width'], 'root=%.1f' % m['rootLen'], 'fa', np.round(m['fa'], 1), 'n', np.round(m['faNormal'], 2), 'tg', np.round(m['tangent'], 2))
