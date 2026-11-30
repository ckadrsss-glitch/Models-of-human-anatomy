// ============================================================================
//  Biomechanical model of the film (pure JS — used by the renderer AND by tools/qa.mjs).
//
//  Skull frame (mm): +x = patient's LEFT, +y = up, +z = anterior. Teeth: FDI 11–17, 21–27, 31–37, 41–47.
//
//  ONE initial anatomy for every model (same crowding, same arch):
//    * crowding D per quadrant (D = 2 mm → 4 mm per arch): the buccal teeth (4–7) sit D mm mesial to the aligned
//      arrangement, the anterior teeth are compressed (lateral incisor blocked palatally/lingually and rotated,
//      canine displaced labially, the upper canine also high), central incisor slightly rotated;
//  * after the extraction of E (4 = first or 5 = second premolar) the available space per quadrant is
//      W_E (crown width of the extracted tooth) − D (consumed by alignment) = R + M
//    R = retraction of the anterior unit (1–3, and the first premolar when E = 5),
//    M = mesialisation of the posterior unit (teeth distal to E).
//  * the DISTRIBUTION R : M is set by the anchorage plan (frac = share of the space used for retraction), NOT by
//    the extracted tooth: 4s are drawn with reinforced posterior anchorage, 5s with incisor-position control.
//  * movements: en-masse translation + small controlled crown tipping (1.1°/mm anterior, 0.5°/mm molars) about
//    each tooth's estimated centre of resistance. NO vertical component is ever added (no automatic intrusion
//    or extrusion of molars). Contacts are re-tightened along the arch after retraction; the posterior unit
//    slides mesially until it contacts the anterior unit (space closed).
// ============================================================================

// ------------------------------------------------------------------ small vector / quaternion helpers
export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  hor: (a) => { const l = Math.hypot(a[0], a[2]) || 1; return [a[0] / l, 0, a[2] / l]; },
};
export const Q = {
  id: () => [0, 0, 0, 1],
  axis: (ax, ang) => { const s = Math.sin(ang / 2); const n = V.norm(ax); return [n[0] * s, n[1] * s, n[2] * s, Math.cos(ang / 2)]; },
  mul: (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
  rot: (q, v) => { const u = [q[0], q[1], q[2]], s = q[3]; const t = V.mul(V.cross(u, v), 2); return V.add(V.add(v, V.mul(t, s)), V.cross(u, t)); },
};
/** pose = rotation q about pivot p, then translation t:  x' = q(x − p) + p + t */
export function applyPose(P, x) { return V.add(V.add(Q.rot(P.q, V.sub(x, P.p)), P.p), P.t); }
export function applyDir(P, d) { return Q.rot(P.q, d); }

const DEG = Math.PI / 180;
export const D_CROWD = 2.0;            // mm per quadrant (4 mm per arch) — identical in every model
export const TIP_ANT = 1.1 * DEG;      // controlled crown tipping per mm of retraction
export const TIP_MOL = 0.5 * DEG;      // mesial crown tipping per mm of mesialisation
const CONTACT_TOL = 0.3;
/** animation path of a treatment: one progress u (0→1) drives alignment (faster) and space closure */
export function stageOf(u) {
  const s = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
  return { a: s(u / 0.7), c: s((u - 0.08) / 0.92) };
}

let TEETH = null, BY = null;
export function initModel(meta) {
  TEETH = meta.teeth; BY = Object.fromEntries(TEETH.map((t) => [t.fdi, t]));
  for (const t of TEETH) {
    // bracket frame: z out of the crown (FA normal made perpendicular to the long axis), y gingival, x = y × z (mesio-distal)
    const ax = t.axis;
    let n = V.sub(t.faNormal, V.mul(ax, V.dot(t.faNormal, ax)));
    if (V.dot(n, t.facial) < 0) n = V.mul(n, -1);
    t.bz = V.norm(n); t.by = V.mul(ax, -1);
    t.bx = V.norm(V.cross(t.by, t.bz)); t.by = V.norm(V.cross(t.bz, t.bx));
  }
  return BY;
}
export const tooth = (f) => BY[f];
export const quadrant = (q) => [1, 2, 3, 4, 5, 6, 7].map((k) => BY[`${q}${k}`]);

// contact points along the arch (mesial / distal) of a tooth in pose P
function contacts(t, P) {
  const c = P ? applyPose(P, t.fa) : t.fa, tg = P ? applyDir(P, t.tangent) : t.tangent;
  return { m: V.sub(c, V.mul(tg, t.extM)), d: V.add(c, V.mul(tg, t.extD)), tg };
}
function gapBetween(A, PA, B, PB) {      // A mesial of B
  const a = contacts(A, PA), b = contacts(B, PB);
  const d = V.hor(V.add(a.tg, b.tg));
  return V.dot(V.sub(b.m, a.d), d);
}
const IDP = (t) => ({ q: Q.id(), p: t.cr, t: [0, 0, 0] });

/** smallest slide s (mm) of tooth B along dir until B's crown cloud comes within `clr` of A's (in pose PA) */
function contactSlide(A, PA, B, dir, clr = 0.4) {
  const ca = cloudOf(A).map((p) => applyPose(PA, p)), cb = cloudOf(B);
  const minDist = (s) => {
    let best = 1e9;
    for (const p of cb) { const q = [p[0] + dir[0] * s, p[1] + dir[1] * s, p[2] + dir[2] * s];
      for (const r of ca) { const d = (q[0] - r[0]) ** 2 + (q[1] - r[1]) ** 2 + (q[2] - r[2]) ** 2; if (d < best) best = d; } }
    return Math.sqrt(best);
  };
  let s = 0; while (s < 14 && minDist(s) > clr + 0.6) s += 0.4;
  while (s < 14 && minDist(s) > clr) s += 0.04;
  return s;
}
function cloudOf(t) {
  if (!t._cloud) { t._cloud = []; for (let i = 0; i < t.cloud.length; i += 3) t._cloud.push([t.cloud[i], t.cloud[i + 1], t.cloud[i + 2]]); }
  return t._cloud;
}

// ------------------------------------------------------------------ crowding (initial anatomy)
/** crowding pose of a tooth (identical for every model) */
export const CANINE = { up: { mes: 0.25, tip: 5.5, rot: 12, ax: -1.4, lab: 0.9 }, lo: { mes: 0.25, tip: 6, rot: 10, ax: -0.3, lab: 2.5 } };
export function crowdPose(t) {
  const k = t.type, up = t.upper;
  const mes = V.mul(t.tangent, -1);                         // mesial direction
  if (k >= 4) {
    // buccal segment drifted mesially: crown tipped mesially about the apex so the crown centre moves D
    // premolars partly tipped (crown D, apex less), molars bodily (no vertical change of the molars)
    const f = { 4: 0.25, 5: 0.7, 6: 1, 7: 1 }[k];
    const cc = V.lerp(t.tip, t.cej, 0.5);
    const ang = D_CROWD * (1 - f) / V.len(V.sub(cc, t.apex));
    return tipPose(t, mesialBuccal(t.q), ang, t.apex, Q.id(), V.mul(mesialBuccal(t.q), D_CROWD * f));
  }
  const sideSign = (t.q === 1 || t.q === 4) ? -1 : 1;       // patient's right = −x
  const rotAx = (deg) => Q.axis(t.axis, deg * DEG * sideSign);
  const P = IDP(t);
  if (k === 1) { P.q = rotAx(up ? 7 : -6); P.t = V.mul(t.facial, 0.45); return P; }
  if (k === 2) { P.q = rotAx(up ? -13 : 8); P.t = V.add(V.mul(t.facial, up ? -1.8 : -1.9), V.mul(mes, up ? 0.55 : 0.0)); return P; }
  // canine: crown tipped labially (and a little mesially) about the apex, rotated; the upper canine is also high
  const C = up ? CANINE.up : CANINE.lo;
  const dir = V.norm(V.add(t.facial, V.mul(mes, C.mes)));
  return tipPose(t, dir, C.tip * DEG, t.apex, rotAx(C.rot), V.add(V.mul(t.axis, C.ax), V.mul(t.facial, C.lab)));
}
/** pose that tips the crown toward `dir` by `ang` about pivot `piv` (then rotation qa about the long axis, axial shift) */
function tipPose(t, dir, ang, piv, qa, shift) {
  const v = V.sub(t.tip, piv);
  const kax = V.norm(V.cross(v, dir));
  const qt = Q.axis(kax, ang);
  const q = Q.mul(qt, qa);
  // keep the pivot fixed:  piv' = q(piv − cr) + cr + tr = piv  →  tr = (piv − cr) − q(piv − cr)
  const d = V.sub(piv, t.cr);
  const tr = V.add(V.sub(d, Q.rot(qt, d)), shift);
  return { q, p: t.cr, t: tr };
}
/** mesial direction of the buccal segment of quadrant q (from the first-molar tangent) */
export function mesialBuccal(q) { return V.mul(V.hor(BY[`${q}6`].tangent), -1); }

// ------------------------------------------------------------------ space closure plan per quadrant
/**
 * plan(q, E, frac) → per-tooth FINAL poses (aligned + space closed) and the numbers R, M (mm).
 * frac = share of the available space used for anterior retraction (anchorage plan).
 */
const _plans = new Map();
export function plan(q, E, frac) {
  const key = `${q}|${E}|${frac}`;
  if (_plans.has(key)) return _plans.get(key);
  // solve the retraction so that the measured distribution R / (R + M) equals the anchorage plan
  let Rt = frac * (BY[`${q}${E}`].width - D_CROWD), res = null;
  for (let it = 0; it < 30; it++) {
    res = planFor(q, E, frac, Rt);
    const tot = res.R + res.M, err = frac * tot - res.R;
    if (Math.abs(err) < 0.005) break;
    Rt += err * 0.9;
  }
  _plans.set(key, res);
  return res;
}
function planFor(q, E, frac, Rt) {
  const T = quadrant(q), tE = BY[`${q}${E}`];
  const dist = V.hor(tE.tangent);                           // distal direction at the extraction site
  const ant = T.filter((t) => t.type < 4 || (E === 5 && t.type === 4));
  const post = T.filter((t) => t.type > E);
  const fin = {};
  // anterior unit: en-masse retraction — incisors straight back (−z), canine (and 4) along the buccal line, lateral blended
  const lastAnt = ant[ant.length - 1];
  for (const t of ant) {
    const w = t.type === 1 ? 0 : t.type === 2 ? 0.45 : 1;
    const dirC = V.hor(V.lerp([0, 0, -1], dist, w));
    const P = IDP(t);
    // retraction amount in z so that the last anterior tooth moves Rt along the buccal line
    P.t = V.mul(dirC, Rt * (t.type === 1 ? Math.abs(dist[2]) : 1) * (w === 0 ? 1 : 1));
    const tipAmt = TIP_ANT * Rt * (t.type <= 3 ? 1 : 0.5);
    const v = V.sub(t.tip, t.cr);
    const kax = V.norm(V.cross(v, dirC));
    P.q = Q.axis(kax, tipAmt);
    fin[t.fdi] = P;
  }
  // tooth 4 in a 5s case starts D mesial (crowded base) — its final pose is the aligned position − retraction
  // tighten contacts from the midline outward (slide along the tooth tangent)
  for (let i = 1; i < ant.length; i++) {
    const A = ant[i - 1], B = ant[i];
    const g0 = gapBetween(A, null, B, null);
    const g = gapBetween(A, fin[A.fdi], B, fin[B.fdi]);
    const tg = V.hor(applyDir(fin[B.fdi], B.tangent));
    fin[B.fdi].t = V.add(fin[B.fdi].t, V.mul(tg, -(g - g0) + CONTACT_TOL));
  }
  // posterior unit: slides mesially (along the buccal line) until it contacts the anterior unit
  const mdir = mesialBuccal(q);
  const P0 = post[0];
  const g0 = gapBetween(BY[`${q}${E - 1}`], null, BY[`${q}${E}`], null);   // natural contact gap (original arrangement)
  // gap between last anterior (final) and first posterior at original position
  const gOrig = gapBetween(lastAnt, fin[lastAnt.fdi], P0, null) - (tE.width + g0);
  // slide needed from the ORIGINAL position: until the crown point clouds come into contact (0.3 mm)
  let Mtot = contactSlide(lastAnt, fin[lastAnt.fdi], P0, mdir);
  for (const t of post) {
    const P = IDP(t);
    P.t = V.mul(mdir, Mtot);
    const v = V.sub(t.tip, t.cr);
    P.q = Q.axis(V.norm(V.cross(v, mdir)), TIP_MOL * Math.max(0, Mtot - D_CROWD));
    fin[t.fdi] = P;
  }
  const lastAntMove = V.len(V.sub(applyPose(fin[lastAnt.fdi], lastAnt.fa), lastAnt.fa)) * (E === 5 ? 1 : 1);
  const incMove = -fin[`${q}1`].t[2];
  const prev = BY[`${q}${E - 1}`], next = BY[`${q}${E + 1}`];
  const space = contactSlide(prev, IDP(prev), next, mdir);         // effective space created by the extraction (same contact criterion as the closure)
  const res = {
    fin, E, frac, space, avail: space - D_CROWD, ant: ant.map((t) => t.fdi), post: post.map((t) => t.fdi),
    R: lastAntMove,                    // canine (or 4) movement along the buccal line, from the aligned position
    Rinc: incMove,                     // incisor retraction (sagittal, at the centroid)
    M: Mtot - D_CROWD,                 // molar mesialisation from the INITIAL (crowded) position
    Mtot, gOrig,
  };
  return res;
}

// ------------------------------------------------------------------ pose at a stage of treatment
/**
 * Model = { U: 4|5, L: 4|5, fU, fL }  (extraction type and retraction share per arch)
 * stage: { a: alignment 0→1, c: space closure 0→1 }
 * Returns the pose of tooth f, or null for the extracted tooth (caller fades it out).
 */
export function poseAt(f, model, a = 0, c = 0) {
  const t = BY[f];
  const E = t.upper ? model.U : model.L;
  const frac = t.upper ? model.fU : model.fL;
  const C = crowdPose(t);
  if (!E || t.type === E) return C;                        // no extraction in this arch, or the extracted tooth (stays put)
  const pl = plan(t.q, E, frac);
  const F = pl.fin[f] || IDP(t);
  // crowding offsets resolve with alignment (a); closure adds the final displacement (c)
  // teeth 4–7 keep their crowded base (D mesial) unless they are moved by the closure
  let tr, q;
  if (t.type < 4) {
    tr = V.add(V.mul(C.t, 1 - a), V.mul(F.t, c));
    q = Q.mul(slerpId(F.q, c), slerpId(C.q, 1 - a));
  } else {
    // buccal teeth: base = C.t (D mesial); final = F.t (absolute from the original)
    // in a 5s case the first premolar is retracted with the canine: it starts moving with the alignment
    const cc = (E === 5 && t.type === 4) ? Math.max(c, a * 0.8) : c;
    tr = V.lerp(C.t, F.t, cc);
    q = Q.mul(slerpId(F.q, cc), slerpId(C.q, 1 - cc));
  }
  return { q, p: t.cr, t: tr };
}
function slerpId(q, s) {          // fraction s of rotation q (from identity)
  const ang = 2 * Math.acos(Math.min(1, Math.max(-1, q[3])));
  if (ang < 1e-9) return Q.id();
  const sn = Math.sin(ang / 2);
  return Q.axis([q[0] / sn, q[1] / sn, q[2] / sn], ang * s);
}

// ------------------------------------------------------------------ the film's models
export const MODELS = {
  m4: { key: 'm4', U: 4, L: 4, fU: 0.8, fL: 0.8, label: '4s', anchorage: 'MAX POSTERIOR ANCHORAGE' },
  m5: { key: 'm5', U: 5, L: 5, fU: 0.25, fL: 0.25, label: '5s', anchorage: 'INCISOR POSITION CONTROL' },
  g44: { key: 'g44', U: 4, L: 4, fU: 0.85, fL: 0.85, label: '4/4', title: 'BIMAXILLARY PROTRUSION', cls: 'I' },
  g45: { key: 'g45', U: 4, L: 5, fU: 0.85, fL: 0.25, label: '4/5', title: 'CLASS II CAMOUFLAGE', cls: 'II' },
  g54: { key: 'g54', U: 5, L: 4, fU: 0.25, fL: 0.85, label: '5/4', title: 'CLASS III CAMOUFLAGE', cls: 'III' },
  g55: { key: 'g55', U: 5, L: 5, fU: 0.2, fL: 0.2, label: '5/5', title: 'MINIMAL ANTERIOR RETRACTION', cls: 'I' },
};
/** extracted teeth of a model (FDI) */
export function extracted(model) {
  return [`1${model.U}`, `2${model.U}`, `3${model.L}`, `4${model.L}`];
}
/** space distribution summary of a model (per arch, right quadrant — symmetric) */
export function distribution(model) {
  const up = plan(1, model.U, model.fU), lo = plan(4, model.L, model.fL);
  return { upper: { R: up.R, M: up.M, avail: up.avail, Rinc: up.Rinc }, lower: { R: lo.R, M: lo.M, avail: lo.avail, Rinc: lo.Rinc } };
}

// ------------------------------------------------------------------ bracket slot points (wire) for a pose set
export const SLOT_Z = 1.55;
export function slotPoint(t, P) { return applyPose(P, V.add(t.fa, V.mul(t.bz, SLOT_Z))); }
