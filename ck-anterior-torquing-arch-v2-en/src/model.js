// ============================================================================
//  Biomechanical model of the film (pure math, no Three.js) — shared by the player and tools/qa.mjs.
//
//  FRAME (mm): origin = mid-point of the estimated CRs of 11 and 21 (START), +x = patient's LEFT, +y = SUPERIOR
//  (apical for the upper teeth), +z = ANTERIOR. Sagittal view from the patient's right: anterior → screen right,
//  superior → up.
//
//  QUALITATIVE model — no FE simulation; no force (g, N) or moment (N·mm) values and no activation angle are claimed.
//  • Base arch SS .017 × .025 (continuous 16 → 26), NOT engaged in the 11 / 21 slots: its anterior bypass rests on the
//    labial enamel of 11 / 21 right under the bracket bases → unilateral contact: it can push the crown palatally
//    (compressive contact force), it cannot pull it. Cinch-back bends distal to the 16 / 26 main tubes keep the wire
//    from sliding mesially when the crowns push on it.
//  • Active arch TMA .019 × .025 from the auxiliary tubes of 16 / 26, engaged in the 11 / 21 slots with a third-order
//    (torsional) activation that exceeds the torque play of .019 × .025 in a .022 slot → a couple M on each incisor
//    (palatal root / labial crown torque). The vertical deflection needed to bring the anterior segment into the slots
//    adds a force (possible intrusive component on the incisors, extrusive + tip-back moment at the molars).
//    A vertical deflection ALONE does not produce the torque: the couple comes from the torsion of the rectangular wire.
//  • Couple at the bracket alone → rotation about a centre near the CR: the crown moves labially (protrusion) and the
//    root palatally. With the crown blocked by the stop, a contact force F_s (palatal) appears at the crown; the
//    resulting system M + F_s moves the centre of rotation coronally, towards the contact → preferential palatal root
//    movement. Compliance of the SS wire and of the PDL is acknowledged: a small labial crown displacement remains.
//  • Reactions (equilibrium of each wire): on the molars from the TMA — vertical force + moment; from the SS — a mesial
//    pull transmitted through the cinch-backs.
// ============================================================================

export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
};
export const MIR = (p) => [-p[0], p[1], p[2]];
const DEG = Math.PI / 180;

/** Rodrigues rotation of vector v about unit axis k by angle a (rad) */
export function rot(v, k, a) {
  const c = Math.cos(a), s = Math.sin(a), kv = V.cross(k, v), kd = V.dot(k, v);
  return V.add(V.add(V.mul(v, c), V.mul(kv, s)), V.mul(k, kd * (1 - c)));
}
/**
 * Pose of incisor 11 (21 = mirror image): rotation theta (deg) about AXIS through `pivot`, then `shift`.
 * POSITIVE theta about AXIS moves the root labially (retroclination); NEGATIVE = palatal root torque.
 * `s` scales the pose from START (s = 0) to the given pose (s = 1).
 */
export function poseApply(pose, axis, p, s = 1, tooth = '11') {
  if (tooth === '21') return MIR(poseApply(pose, axis, MIR(p), s, '11'));
  const q = V.sub(p, pose.pivot);
  return V.add(V.add(pose.pivot, rot(q, axis, pose.theta * DEG * s)), V.mul(pose.shift, s));
}
export function poseDir(pose, axis, d, s = 1, tooth = '11') {
  if (tooth === '21') return MIR(poseDir(pose, axis, MIR(d), s, '11'));
  return rot(d, axis, pose.theta * DEG * s);
}
/** 4×4 column-major matrix (Three.js order) of the pose — rotation about axis through pivot + shift */
export function poseMatrix(pose, axis, s = 1, tooth = '11') {
  const o = poseApply(pose, axis, [0, 0, 0], s, tooth);
  const ex = V.sub(poseApply(pose, axis, [1, 0, 0], s, tooth), o), ey = V.sub(poseApply(pose, axis, [0, 1, 0], s, tooth), o), ez = V.sub(poseApply(pose, axis, [0, 0, 1], s, tooth), o);
  return [ex[0], ex[1], ex[2], 0, ey[0], ey[1], ey[2], 0, ez[0], ez[1], ez[2], 0, o[0], o[1], o[2], 1];
}

/**
 * Qualitative force system on 11 in the sagittal (section) plane, for drawing: unit magnitudes, directions only.
 * sec = { origin, u (labial), v (superior), n }, contact (world), cr (world), slot (world).
 * Returns 2D (u, v) anchors and directions + the consistency checks used by tools/qa.mjs.
 */
export function forceSystem(sec, { contact, cr, slot, axis11 }) {
  const uv = (p) => { const q = V.sub(p, sec.origin); return [V.dot(q, sec.u), V.dot(q, sec.v)]; };
  const C = uv(contact), CR = uv(cr), S = uv(slot);
  // TMA couple on the bracket: sense of a palatal-root rotation in the section = rotation about +n by a NEGATIVE angle
  // about AXIS (the incisor axis is the section normal) → in (u, v) with u labial / v superior this is COUNTER-CLOCKWISE
  // (superior part → −u, palatal).
  const n = sec.n, ax = axis11;
  const sense = Math.sign(V.dot(n, ax));                            // +1: the section normal equals the torque axis
  const ccw = sense > 0;                                            // negative θ about ax = clockwise about +n seen from +n,
  // the camera looks from −n, so a clockwise rotation about +n appears counter-clockwise on screen.
  return {
    contact: C, cr: CR, slot: S,
    momentScreenSense: ccw ? 'ccw' : 'cw',                           // as seen by the sagittal camera (from the patient's right)
    crownTendency: [1, 0],                                          // couple alone: crown → labial (+u)
    stopReaction: [-1, 0],                                          // contact force of the SS on the crown: palatal (−u)
    rootMovement: [-1, 0],                                          // preferential palatal root movement (−u)
    intrusive: [0, 1],                                              // possible intrusive component (towards the apex, +v)
    // moment of the stop force about the CR: r × F (2D, z-component): r = C − CR, F = (−1, 0)
    stopMomentAboutCR: (C[0] - CR[0]) * 0 - (C[1] - CR[1]) * -1,
  };
}
