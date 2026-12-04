// ============================================================================
//  Steiner analysis — parametric skeletal/dental model of the specimen
//  (CK BIOMECHANICS McNamara/Kim model; same specimen and warp, + bodily incisor translation u1t/l1t)
//
//  One definition, emitted as JavaScript (landmarks, lines, numbers, QA) and as GLSL
//  (vertex shader), so every line and number on screen is measured on exactly the
//  geometry that is rendered.
//
//  Source space : mm of the Z-Anatomy specimen, [z = anterior, y = up].
//  Film space   : the specimen oriented to Frankfort horizontal (anatomic porion – orbitale
//                 made horizontal), scaled uniformly by SCALE about nasion, nasion at (0, 0).
//                 → Nasion perpendicular is the vertical line z = 0 and A–N perp = A.z.
//
//  Parameters (object P):
//    rot   deg  rigid rotation of the mandible about the centre of the condylar head
//               (+ clockwise on screen, face to the right: chin down and back). The upper
//               dentition and its alveolar process (below the level of point A) follow, so the teeth stay in occlusion;
//               ANS, point A and the rest of the cranium do not move. Co–Gn is unchanged.
//    chin  mm   symphysis advance along the Co→Gn direction (mandibular size; calibration)
//    max   mm   sagittal position of the maxilla (anterior maxilla + upper dentition), + forward
//    u1    deg  proclination of the upper incisors about their apex (+ labial crown tipping)
//    l1    deg  proclination of the lower incisors about their apex (+ labial crown tipping)
//    u1v   mm   vertical position of the upper incisors (+ extrusion = down)
//    l1v   mm   vertical position of the lower incisors (+ extrusion = up)
//    nas   mm   sagittal position of the fronto-nasal region (nasion, glabella, nasal bones), + forward
//    u1t   mm   bodily (parallel) translation of the upper incisors along FH, + forward (inclination unchanged)
//    l1t   mm   bodily translation of the lower incisors along FH (mandibular frame), + forward
//    sel   mm   vertical position of the sella turcica region (+ up; inner cranial base, not visible on the rendered skull) — SN inclination
//    gon   mm   vertical position of the mandibular angle region (+ up; ramus/gonial-angle morphology) — occlusal-to-mandibular-plane angle
//    pog   mm   prominence of the bony chin (symphysis below point B) along FH, + forward (B practically unchanged)
//    pal   mm   vertical position of the posterior hard palate around PNS (+ up), local smooth warp behind the
//               molars (calibration only: the specimen's palatal plane is tipped 5.9° upward anteriorly to the
//               anatomic-porion FH; the teaching model is calibrated to PP ∥ FH — see docs/SCIENCE.md)
// ============================================================================
import { CONTOURS } from './contours.js';

// ---- landmarks identified on the source specimen (see docs/SCIENCE.md §2, tools/plot_*.py)
export const SRC = {
  S: [19.0, -3.5],        // sella
  N: [84.5, 3.0],         // nasion: most anterior point of the fronto-nasal suture
  Po: [-3.0, -19.5],      // anatomic porion: superior aspect of the external acoustic meatus
  Or: [68.0, -25.5],      // orbitale: lowest point of the inferior orbital margin
  Ba: [-7.5, -41.3],      // basion: anterior margin of foramen magnum (lowest point of the clivus)
  PTM: [38.5, -24.0],     // posterosuperior point of the pterygomaxillary fissure
  PNS: [40.5, -50.0],     // posterior nasal spine
  C0: [9.0, -27.5],       // centre of the condylar head (hinge axis of the rigid rotation)
  Co: [4.6, -24.3],       // condylion: most posterosuperior point of the condylar outline
};
export const FH_DEG = Math.atan2(SRC.Po[1] - SRC.Or[1], SRC.Or[0] - SRC.Po[0]) * 180 / Math.PI; // ≈ 4.83°
// SCALE: the BodyParts3D skull is small. It is scaled uniformly so that the effective midfacial
// length Co–A equals 100 mm (calibrated by tools/calibrate.mjs; angles are scale-invariant).
// film-horizontal direction expressed in source space (sagittal shifts move points parallel to FH)
export const HOR = [Math.cos(FH_DEG * Math.PI / 180), -Math.sin(FH_DEG * Math.PI / 180)];
export const SCALE = 1.13074;
export const ZERO = { rot: 0, chin: 0, max: 0, u1: 0, l1: 0, u1v: 0, l1v: 0, nas: 0, pal: 0, u1t: 0, l1t: 0, pog: 0, sel: 0, gon: 0 };

const C0 = SRC.C0;
const APEX_U = CONTOURS.apexU, APEX_L = CONTOURS.apexL;
const len2 = (a) => Math.hypot(a[0], a[1]);
const unit = (a) => { const l = len2(a); return [a[0] / l, a[1] / l]; };
const GN_SRC = [80.7, -103.1];                       // anatomic gnathion on the source bone
export const CHIN_DIR = unit([GN_SRC[0] - SRC.Co[0], GN_SRC[1] - SRC.Co[1]]);
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function rot(p, c, deg) {   // clockwise on screen for deg > 0
  const a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a);
  const dz = p[0] - c[0], dy = p[1] - c[1];
  return [c[0] + dz * cs + dy * sn, c[1] - dz * sn + dy * cs];
}
const mixp = (a, b, w) => [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w];
/** source → film (FH horizontal, scaled about nasion, nasion at origin) */
export function G(q) {
  const r = rot(q, SRC.N, -FH_DEG);
  return [SCALE * (r[0] - SRC.N[0]), SCALE * (r[1] - SRC.N[1])];
}

// smooth weights (source space)
const wChin = (wp) => sstep(40, 70, wp[0]) * sstep(-80, -93, wp[1]);
const wMax = (wp) => sstep(50, 64, wp[0]) * sstep(-34, -44, wp[1]);
const wNas = (wp) => sstep(52, 72, wp[0]) * sstep(-34, -18, wp[1]) * sstep(80, 40, wp[1]);
const wPal = (wp) => sstep(22, 32, wp[0]) * sstep(54, 46, wp[0]) * sstep(-58, -52, wp[1]) * sstep(-28, -40, wp[1]);
const wPog = (wp) => sstep(-90.5, -96, wp[1]) * sstep(58, 74, wp[0]);
const wSel = (wp) => 1 - sstep(6, 22, Math.hypot(wp[0] - 19.0, wp[1] + 3.5));
const wGon = (wp) => sstep(45, 15, wp[0]) * sstep(-55, -72, wp[1]);
const wAlv = (wp) => sstep(-55, -63, wp[1]) * sstep(30, 40, wp[0]);
const wTooth = (p) => sstep(-55, -63, p[1]);   // upper teeth: evaluated per vertex → roots bend with the alveolus, crowns rigid

/**
 * warp a point (source space → film space).
 * part: 0 cranium · 1 mandible · 2 upper tooth · 3 lower tooth;  inc: 0 · 1 upper incisor · 2 lower incisor
 * wp: point at which the smooth weights are evaluated (the tooth anchor for rigid teeth)
 */
export function warp2(p, part, P, inc = 0, wp = p) {
  let q = [p[0], p[1]];
  if (part === 1 || part === 3) {
    if (inc === 2) { q = rot(q, APEX_L, P.l1); q[1] += P.l1v; q = [q[0] + HOR[0] * (P.l1t || 0), q[1] + HOR[1] * (P.l1t || 0)]; }
    if (part === 1) { const w = wChin(wp) * P.chin; q = [q[0] + CHIN_DIR[0] * w, q[1] + CHIN_DIR[1] * w]; const g = wPog(wp) * (P.pog || 0); q = [q[0] + HOR[0] * g, q[1] + HOR[1] * g + (P.gon || 0) * wGon(wp)]; }
    q = rot(q, C0, P.rot);
  } else if (part === 2) {
    if (inc === 1) { q = rot(q, APEX_U, -P.u1); q[1] -= P.u1v; q = [q[0] + HOR[0] * (P.u1t || 0), q[1] + HOR[1] * (P.u1t || 0)]; }
    q = [q[0] + HOR[0] * P.max, q[1] + HOR[1] * P.max];
    q = mixp(q, rot(q, C0, P.rot), wTooth(p));
  } else {
    const sh = P.max * wMax(wp) + P.nas * wNas(wp);
    q = [q[0] + HOR[0] * sh, q[1] + HOR[1] * sh + (P.pal || 0) * wPal(wp) + (P.sel || 0) * wSel(wp)];
    q = mixp(q, rot(q, C0, P.rot), wAlv(wp));
  }
  return G(q);
}
/** bone-fixed point on the mandible (identified once on the source bone, moves rigidly) */
const mandPt = (p, P) => warp2(p, 1, P, 0, p);

// ---------------------------------------------------------------------------
// geometry helpers
// ---------------------------------------------------------------------------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
export const dist = (a, b) => len2(sub(a, b));
export function angle(a, o, b) {
  const u = sub(a, o), w = sub(b, o);
  return Math.acos(Math.max(-1, Math.min(1, (u[0] * w[0] + u[1] * w[1]) / len2(u) / len2(w)))) * 180 / Math.PI;
}
export function lineX(a, da, b, db) {
  const d = da[0] * db[1] - da[1] * db[0];
  const t = ((b[0] - a[0]) * db[1] - (b[1] - a[1]) * db[0]) / d;
  return [a[0] + da[0] * t, a[1] + da[1] * t];
}
function segX(p1, p2, p3, p4) {
  const d = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0]);
  if (Math.abs(d) < 1e-9) return null;
  const t = ((p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0])) / d;
  const u = ((p3[0] - p1[0]) * (p2[1] - p1[1]) - (p3[1] - p1[1]) * (p2[0] - p1[0])) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [p1[0] + t * (p2[0] - p1[0]), p1[1] + t * (p2[1] - p1[1])] : null;
}
/** signed distance of p from line a→b, positive = anterior (+z side) */
export function signedFromLine(p, a, b) {
  const d = unit(sub(b, a)); let n = [d[1], -d[0]]; if (n[0] < 0) n = [-n[0], -n[1]];
  return (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1];
}

/** z of a contour (list of [z, y] sorted by y descending) at height y, linear interpolation */
function zAt(poly, y) {
  for (let i = 0; i < poly.length - 1; i++) {
    const a = poly[i], b = poly[i + 1];
    if ((a[1] - y) * (b[1] - y) <= 0) { const t = (y - a[1]) / (b[1] - a[1] || 1); return a[0] + (b[0] - a[0]) * t; }
  }
  return y > poly[0][1] ? poly[0][0] : poly[poly.length - 1][0];
}

// ---------------------------------------------------------------------------
// soft-tissue profile (procedural, film mm): attached to the bony / dental landmarks with
// average adult tissue thicknesses; the nose follows the Z-Anatomy nasal cartilages.
// ---------------------------------------------------------------------------
function softProfile(c, P) {
  const nose = (p) => G(p);                       // cartilages: rigid with the cranium (+ maxilla)
  const prn = nose([119.0, -44.5]); prn[0] += P.max * SCALE * 0.5;
  const cm = nose([113.0, -50.5]); cm[0] += P.max * SCALE * 0.6;   // columella
  const sn = [c.A[0] + 15.5, c.ANS[1] - 3.5];     // subnasale
  const ls = [0.6 * (c.U1f[0] + 13.0) + 0.4 * (c.A[0] + 18.0) + 2.0, c.U1f[1] + 3.0];   // Steiner: +2 mm so that the reference lips touch the S-line   // labrale superius: follows ~60 % of incisor change
  const sto = [c.tipU[0] + 4.5, c.tipU[1] + 2.4]; // stomion: upper incisal edge 2–3 mm below the lip at rest
  const li = [c.L1f[0] + 15.9, c.L1f[1] - 3.5];   // labrale inferius
  const bs = [c.B[0] + 11.5, c.B[1] - 1.0];       // soft-tissue B (labiomental fold)
  const pgs = [c.Pog[0] + 11.0, c.Pog[1] - 1.0];  // soft-tissue pogonion
  const mes = [c.Me[0] + 3.0, c.Me[1] - 7.5];     // soft-tissue menton
  const neck = [c.Me[0] - 34, c.Me[1] - 10];      // submental → cervical point
  const N = c.N;
  const gl = [N[0] + 9.0, N[1] + 14];             // soft-tissue glabella
  const ns = [N[0] + 6.5, N[1] + 0.5];            // soft-tissue nasion (concavity)
  const pts = [[N[0] - 8, N[1] + 120], [N[0] + 1, N[1] + 82], [N[0] + 6, N[1] + 44], gl, ns, [N[0] + 10, N[1] - 10], [(N[0] + 13 + prn[0]) / 2, (N[1] - 22 + prn[1]) / 2], prn, [prn[0] - 1.2, prn[1] - 3.0], cm, sn,
    [sn[0] + 0.3, sn[1] - 4.0], ls, [ls[0] - 1.5, ls[1] - 3.2], sto, [li[0] - 1.0, li[1] + 3.5], li,
    [li[0] - 3.5, li[1] - 4.5], bs, [pgs[0] - 0.4, pgs[1] + 5], pgs, [pgs[0] - 2.5, pgs[1] - 6], mes, neck, [neck[0] - 18, neck[1] - 26]];
  return { pts, prn, cm, sn, ls, sto, li, bs, pgs, mes, gl, ns };
}

// ---------------------------------------------------------------------------
// McNamara landmarks and measurements for parameter set P (film mm, degrees)
// ---------------------------------------------------------------------------
export function ceph(P) {
  const K = CONTOURS;
  const post = K.mandible.post.map((p) => warp2(p, 1, P));
  const inf = K.mandible.inf.map((p) => warp2(p, 1, P));
  const ant = K.mandible.ant.map((p) => warp2(p, 1, P));
  const maxa = K.maxilla.ant.map((p) => warp2(p, 0, P));
  const incU = K.incU.map((p) => warp2(p, 2, P, 1, APEX_U));
  const incL = K.incL.map((p) => warp2(p, 3, P, 2, APEX_L));
  const crn = (p) => warp2(p, 0, P);
  const N = crn(SRC.N), S = crn(SRC.S), Po = crn(SRC.Po), Or = crn(SRC.Or), Ba = crn(SRC.Ba), PTM = crn(SRC.PTM), PNS = crn(SRC.PNS);
  const Co = mandPt(SRC.Co, P), C0f = mandPt(C0, P), Gn = mandPt(GN_SRC, P);
  // ANS: tip of the anterior nasal spine (most anterior point of the maxillary contour above A)
  let ANS = maxa[0];
  for (const p of maxa) if (p[0] > ANS[0]) ANS = p; else if (ANS !== maxa[0] && p[1] < ANS[1] - 4) break;
  // A: deepest (most posterior, relative to N-perp) point of the concavity between ANS and prosthion
  let A = null;
  for (const p of maxa) if (p[1] < ANS[1] - 1.5 && p[1] > ANS[1] - 11 && (!A || p[0] < A[0])) A = p;
  const Pr = maxa.reduce((m, p) => (p[1] < A[1] && (!m || p[0] > m[0]) ? p : m), null);   // prosthion region
  // Me: lowest point of the symphysis
  let Me = null;
  for (const p of inf) if (p[0] > N[0] - 30 && (!Me || p[1] < Me[1])) Me = p;
  // Pog: most anterior point of the chin (relative to N-perp); B: deepest point above it
  // anatomically stable windows on the source symphysis contour (Steiner: B deepest, Pog most anterior, relative to N-perp)
  let Pog = null, B = null;
  K.mandible.ant.forEach((q, i) => { const p = ant[i];
    if (q[1] <= -93.5 && q[1] >= -101.5 && (!Pog || p[0] > Pog[0])) Pog = p;
    if (q[1] <= -84.0 && q[1] > -93.0 && (!B || p[0] < B[0])) B = p; });
  // gonion: bisector of the ramus tangent (posterior border) and the mandibular tangent (lower border)
  const ramus = post.filter((p) => p[1] < Co[1] - 6);
  let T1 = ramus[0], T0 = Co;
  {  // posterior tangent through the condyle's posterior border: point minimising the angle seen from the top
    const top = post.filter((p) => p[1] < Co[1] - 1 && p[1] > Co[1] - 12).reduce((m, p) => (p[0] < m[0] ? p : m));
    T0 = top; let best = Infinity;
    for (const p of ramus) { if (p[1] > T0[1] - 15) continue; const phi = Math.atan2(p[0] - T0[0], T0[1] - p[1]); if (phi < best) { best = phi; T1 = p; } }
  }
  const hull = [];
  for (const p of inf) {
    while (hull.length >= 2) {
      const a = hull[hull.length - 2], b = hull[hull.length - 1];
      if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) <= 0) hull.pop(); else break;
    }
    hull.push(p);
  }
  const zm = (T1[0] + Me[0]) / 2;
  let T2 = hull[0], T3 = hull[hull.length - 1];
  for (let i = 0; i < hull.length - 1; i++) if (hull[i][0] <= zm && hull[i + 1][0] > zm) { T2 = hull[i]; T3 = hull[i + 1]; }
  const X = lineX(T0, sub(T1, T0), T3, sub(T2, T3));
  const u1 = sub(T0, X), u2 = sub(T3, X);
  const bis = unit([u1[0] / len2(u1) + u2[0] / len2(u2), u1[1] / len2(u1) + u2[1] / len2(u2)]);
  let Go = null, bd = Infinity;
  const far = [X[0] + bis[0] * 40, X[1] + bis[1] * 40];
  for (const poly of [post, inf]) for (let i = 0; i < poly.length - 1; i++) {
    const h = segX(X, far, poly[i], poly[i + 1]);
    if (h) { const dd = dist(h, X); if (dd < bd) { bd = dd; Go = h; } }
  }
  // constructed gnathion: facial plane N–Pog ∩ mandibular plane Go–Me
  const GnC = lineX(N, sub(Pog, N), Go, sub(Me, Go));
  // facial axis PTM→GnC vs Ba–N: angle Ba–X–GnC (90° = 0° deviation; < 90° = vertical)
  const XF = lineX(Ba, sub(N, Ba), PTM, sub(GnC, PTM));
  const facialAxis = angle(Ba, XF, GnC);
  // incisors
  const crownU = incU.filter((p, i) => K.incU[i][1] < -60), crownL = incL.filter((p, i) => K.incL[i][1] > -84);
  const U1f = crownU.reduce((m, p) => (p[0] > m[0] ? p : m));                 // most labial point of the upper incisor crown
  const tipU = warp2(K.tipU, 2, P, 1, APEX_U), tipL = warp2(K.tipL, 3, P, 2, APEX_L);
  let L1f = crownL[0], l1best = -Infinity;
  for (const p of crownL) { const s = signedFromLine(p, A, Pog); if (s > l1best) { l1best = s; L1f = p; } }
  const m6 = mixp(warp2(K.m6U, 2, P, 0, K.m6U), warp2(K.m6L, 3, P, 0, K.m6L), 0.5);
  const p4 = mixp(warp2(K.p4U, 2, P, 0, K.p4U), warp2(K.p4L, 3, P, 0, K.p4L), 0.5);
  const c = {
    S, N, Po, Or, Ba, PTM, PNS, ANS, A, Pr, Co, C0: C0f, Gn, GnC, Me, Pog, B, Go, T0, T1, T2, T3, X, XF,
    U1f, L1f, tipU, tipL, m6, p4, post, inf, ant, maxa, incU, incL,
    FHdeg: Math.atan2(Or[1] - Po[1], Or[0] - Po[0]) * 180 / Math.PI,  // ≈ 0 by construction
    ANperp: A[0] - N[0],
    PogNperp: Pog[0] - N[0],
    CoA: dist(Co, A), CoGn: dist(Co, Gn),
    LAFH: dist(ANS, Me),
    MPFH: Math.atan2(Go[1] - Me[1], Me[0] - Go[0]) * 180 / Math.PI,  // FH is horizontal in film space
    facialAxis, facialAxisDev: facialAxis - 90,
    U1A: U1f[0] - A[0],                                                // to the line through A parallel to N-perp
    L1APog: l1best,
    overbite: tipL[1] - tipU[1], overjet: tipU[0] - zAt(incL, tipU[1]),
    FOPdeg: Math.atan2(p4[1] - m6[1], p4[0] - m6[0]) * 180 / Math.PI,
  };
  c.diff = c.CoGn - c.CoA;
  // ---- Kim (1974) ODI · Kim & Vietas (1978) APDI · CF. FH is horizontal in film space.
  //  tilt(top→bottom) = inclination of a line to the FH-perpendicular, + when its lower end is anterior.
  const tilt = (p, q) => Math.atan2(q[0] - p[0], p[1] - q[1]) * 180 / Math.PI;
  c.PPup = Math.atan2(ANS[1] - PNS[1], ANS[0] - PNS[0]) * 180 / Math.PI;   // palatal plane to FH, + = anterior end tipped UP
  c.tNPog = tilt(N, Pog); c.tAB = tilt(A, B);
  c.FA = 90 + c.tNPog;                       // facial angle FH–NPog (Downs): inferior-posterior angle
  c.ABNP = c.tAB - c.tNPog;                  // A–B plane angle to the facial plane (Downs sign: − when B is behind A)
  c.ABMP = 90 - c.MPFH - c.tAB;              // angle between the A–B plane and Go–Me (posterosuperior angle at their intersection)
  c.PPodi = -c.PPup;                         // ODI: + when the palatal plane is inclined downward and forward (Kim 1974)
  c.PPapdi = c.PPup;                         // APDI: + when tipped upward anteriorly (Kim & Vietas 1978) — PP ∥ FH in every state shown
  c.ODI = c.ABMP + c.PPodi;
  c.APDI = c.FA + c.ABNP + c.PPapdi;
  c.CF = c.ODI + c.APDI;
  c.XAB_MP = lineX(A, sub(B, A), Go, sub(Me, Go));     // vertex of the A–B / mandibular-plane angle
  c.XNP_FH = lineX(N, sub(Pog, N), Po, [1, 0]);        // vertex of the facial angle
  c.XAB_NP = lineX(A, sub(B, A), N, sub(Pog, N));      // vertex of the A–B plane angle
  // ---- Steiner (1953, 1959, 1960)
  const D = 180 / Math.PI, dirOf = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]);
  const acute = (p1, p2, q1, q2) => { let d = Math.abs(dirOf(p1, p2) - dirOf(q1, q2)) * D % 180; return d > 90 ? 180 - d : d; };
  c.apexU = warp2(APEX_U, 2, P, 1, APEX_U); c.apexL = warp2(APEX_L, 3, P, 2, APEX_L);
  c.SNA = angle(S, N, A); c.SNB = angle(S, N, B); c.ANB = c.SNA - c.SNB;
  c.SNOP = acute(S, N, c.m6, c.p4); c.SNGoGn = acute(S, N, Go, Gn); c.SNFH = acute(S, N, Po, Or);
  // incisor long axes (apex → incisal edge) to NA / NB: angle between the lines; distance of the most labial crown point
  c.U1NAdeg = acute(c.apexU, tipU, N, A); c.L1NBdeg = acute(c.apexL, tipL, N, B);
  c.U1NAmm = signedFromLine(U1f, N, A);
  let L1fNB = crownL[0], l1nb = -Infinity;
  for (const p of crownL) { const s = signedFromLine(p, N, B); if (s > l1nb) { l1nb = s; L1fNB = p; } }
  c.L1fNB = L1fNB; c.L1NBmm = l1nb;
  c.PogNB = signedFromLine(Pog, N, B);
  c.tipDX = tipU[0] - tipL[0]; c.tipDY = tipL[1] - tipU[1];   // incisal edges: horizontal / vertical overlap (tip to tip)
  { const a = dirOf(tipU, c.apexU), b = dirOf(tipL, c.apexL); let d = Math.abs(a - b) * D % 360; c.II = d > 180 ? 360 - d : d; }   // interincisal angle
  c.soft = softProfile(c, P);
  const s = c.soft;
  c.nasolabial = angle(s.cm, s.sn, s.ls);
  c.lipCant = Math.atan2(s.ls[0] - s.sn[0], s.sn[1] - s.ls[1]) * 180 / Math.PI;   // upper lip vs true vertical (N-perp), + forward
  c.exposure = s.sto[1] - tipU[1];
  // Steiner S-line: soft-tissue pogonion → midpoint of the S-shaped curve between subnasale and pronasale (columella)
  c.Spt = [(s.sn[0] + s.prn[0]) / 2 + 0.0, (s.sn[1] + s.prn[1]) / 2];
  { const pts = s.pts, i0 = pts.indexOf(s.prn), i1 = pts.indexOf(s.sn); let best = null, bd = Infinity;
    // point of the soft profile between pronasale and subnasale closest to their mid-height (the middle of the «S»)
    const ym = (s.prn[1] + s.sn[1]) / 2;
    for (let i = Math.min(i0, i1); i <= Math.max(i0, i1); i++) { const d = Math.abs(pts[i][1] - ym); if (d < bd) { bd = d; best = pts[i]; } }
    if (best) c.Spt = best; }
  c.ULs = signedFromLine(s.ls, s.pgs, c.Spt); c.LLs = signedFromLine(s.li, s.pgs, c.Spt);   // lips to S-line, + ahead
  return c;
}

/** airway (film mm): posterior pharyngeal wall, soft palate, tongue base — from the midline Z-Anatomy soft tissues */
export function airway(c) {
  const K = CONTOURS.airway;
  const wall = K.wall.map(G), tongue = K.tongue.map(G);
  // soft palate: drooping velum from PNS (130° to the palatal plane, 34 mm, 9 mm thick), drawn as a closed outline
  const pal = sub(c.ANS, c.PNS), pa = Math.atan2(pal[1], pal[0]);
  const vd = pa + Math.PI + (180 - 130) * Math.PI / 180;    // velum direction (posteroinferior)
  const Lv = 34, dir = [Math.cos(vd), Math.sin(vd)], nrm = [-dir[1], dir[0]];
  const up = [], lo = [];
  for (let i = 0; i <= 20; i++) {
    const u = i / 20, th = 9.2 * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.95)) * (1 - 0.35 * u) + 1.2;
    const m = [c.PNS[0] + dir[0] * Lv * u, c.PNS[1] + dir[1] * Lv * u];
    up.push([m[0] - nrm[0] * th * 0.45, m[1] - nrm[1] * th * 0.45]);   // nasal (posterior) surface
    lo.push([m[0] + nrm[0] * th * 0.55, m[1] + nrm[1] * th * 0.55]);   // oral surface
  }
  const velum = up.concat(lo.reverse());
  const nearest = (p) => { let b = null, bd = Infinity; for (let i = 0; i < wall.length - 1; i++) { const a = wall[i], d = sub(wall[i + 1], a), l = d[0] * d[0] + d[1] * d[1]; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / l)); const q = [a[0] + d[0] * t, a[1] + d[1] * t]; const dd = dist(p, q); if (dd < bd) { bd = dd; b = q; } } return [b, bd]; };
  // upper pharynx: point on the posterior outline of the anterior half of the soft palate closest to the wall
  let upP = null, upQ = null, upD = Infinity;
  for (let i = 0; i <= 10; i++) { const p = up[i]; const [q, d] = nearest(p); if (d < upD) { upD = d; upP = p; upQ = q; } }
  // lower pharynx: posterior border of the tongue ∩ inferior border of the mandible → closest wall point
  const ib = [c.Go, c.Me];
  let loP = null;
  for (let i = 0; i < tongue.length - 1 && !loP; i++) loP = segX(tongue[i], tongue[i + 1], [ib[0][0] - 30 * (ib[1][0] - ib[0][0]) / dist(ib[0], ib[1]), ib[0][1] - 30 * (ib[1][1] - ib[0][1]) / dist(ib[0], ib[1])], ib[1]);
  const [loQ, loD] = loP ? nearest(loP) : [null, NaN];
  return { wall, tongue, velum, upP, upQ, upper: upD, loP, loQ, lower: loD };
}

// ---------------------------------------------------------------------------
// GLSL implementation (same maths). p.zy = (anterior, up)
// ---------------------------------------------------------------------------
const f = (x) => (Number.isInteger(x) ? x.toFixed(1) : String(x));
const v2 = (a) => `vec2(${f(a[0])}, ${f(a[1])})`;
export const WARP_GLSL = /* glsl */`
uniform float uRot; uniform float uChin; uniform float uMax; uniform float uU1; uniform float uL1; uniform float uU1v; uniform float uL1v; uniform float uNas; uniform float uPal; uniform float uU1t; uniform float uL1t; uniform float uPog; uniform float uSel; uniform float uGon;
vec2 rotCW(vec2 p, vec2 c, float deg){ float a = radians(deg); float cs = cos(a), sn = sin(a);
  vec2 d = p - c; return vec2(c.x + d.x*cs + d.y*sn, c.y - d.x*sn + d.y*cs); }
vec2 toFilm(vec2 q){ vec2 r = rotCW(q, ${v2(SRC.N)}, ${f(-FH_DEG)}); return ${f(SCALE)}*(r - ${v2(SRC.N)}); }
vec3 warpPoint(vec3 P, float part, float inc, vec3 anc, float rig){
  vec2 q = P.zy;
  vec2 wp = mix(P, anc, rig).zy;
  if (part > 0.5 && part < 1.5 || part > 2.5) {
    if (inc > 1.5) { q = rotCW(q, ${v2(APEX_L)}, uL1); q.y += uL1v; q += ${v2(HOR)}*uL1t; }
    if (part < 1.5) { float w = smoothstep(40.0, 70.0, wp.x)*smoothstep(-80.0, -93.0, wp.y)*uChin; q += ${v2(CHIN_DIR)}*w; q += ${v2(HOR)}*(smoothstep(-90.5, -96.0, wp.y)*smoothstep(58.0, 74.0, wp.x)*uPog); q.y += uGon*smoothstep(45.0, 15.0, wp.x)*smoothstep(-55.0, -72.0, wp.y); }
    q = rotCW(q, ${v2(C0)}, uRot);
  } else if (part > 1.5) {
    if (inc > 0.5 && inc < 1.5) { q = rotCW(q, ${v2(APEX_U)}, -uU1); q.y -= uU1v; q += ${v2(HOR)}*uU1t; }
    q += ${v2(HOR)}*uMax;
    q = mix(q, rotCW(q, ${v2(C0)}, uRot), smoothstep(-55.0, -63.0, P.y));
  } else {
    q += ${v2(HOR)}*(uMax*smoothstep(50.0, 64.0, wp.x)*smoothstep(-34.0, -44.0, wp.y) + uNas*smoothstep(52.0, 72.0, wp.x)*smoothstep(-34.0, -18.0, wp.y)*smoothstep(80.0, 40.0, wp.y));
    q.y += uSel*(1.0 - smoothstep(6.0, 22.0, length(wp - vec2(19.0, -3.5))));
    q.y += uPal*smoothstep(22.0, 32.0, wp.x)*smoothstep(54.0, 46.0, wp.x)*smoothstep(-58.0, -52.0, wp.y)*smoothstep(-28.0, -40.0, wp.y);
    q = mix(q, rotCW(q, ${v2(C0)}, uRot), smoothstep(-55.0, -63.0, wp.y)*smoothstep(30.0, 40.0, wp.x));
  }
  q = toFilm(q);
  return vec3(P.x*${f(SCALE)}, q.y, q.x);
}
`;
