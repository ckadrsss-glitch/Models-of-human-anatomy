// ============================================================================
//  Sagittal tooth poses for the lateral-skull scenes (05 A / B / C). Pure JS (renderer + QA).
//  Every movement is a planned, illustrative one — not a predicted outcome.
//    lips : 4s removed; upper and lower anterior segments (1–3) retracted bodily 3.0 mm (same amount → the
//           incisor relationship is preserved, no new contact);
//    vert : 5s removed; first and second molars of both arches mesialised 3.5 mm PARALLEL to the occlusal
//           plane at their original vertical level (vertical controlled separately — no intrusion is drawn);
//    impa : lower incisors start proclined (+7° = high IMPA), are retracted (−1.6 mm) and uprighted to −2°;
//           lower 4s highlighted as one option to create the space.
// ============================================================================
import { Q, V } from './model.js';

const DEG = Math.PI / 180;
export const SKULL_POSES = {
  lips: { hide: ['14', '24', '34', '44'], red: ['14', '24', '34', '44'] },
  vert: { hide: ['15', '25', '35', '45'], red: ['15', '25', '35', '45'] },
  impa: { hide: ['34', '44'], red: ['34', '44'] },
};
export const LIPS_RETRACT = 3.0, VERT_MESIAL = 3.5, IMPA_PRO = 7, IMPA_FIN = -2, IMPA_BACK = 1.6;

/** pose of tooth t in skull state st at progress u (0 = initial, 1 = planned end) */
export function skullToothPose(t, st, u) {
  const P = { q: Q.id(), p: t.cr, t: [0, 0, 0] };
  const k = t.type;
  if (st === SKULL_POSES.lips && k <= 3) P.t = [0, 0, -LIPS_RETRACT * u];
  if (st === SKULL_POSES.vert && k >= 6) P.t = [0, 0, VERT_MESIAL * u];
  if (st === SKULL_POSES.impa && !t.upper && k <= 2) {
    const ang = (IMPA_PRO + (IMPA_FIN - IMPA_PRO) * u) * DEG;
    P.q = Q.axis([1, 0, 0], ang);
    P.t = [0, 0, -IMPA_BACK * u];
  }
  if (st === SKULL_POSES.impa && !t.upper && k === 3) P.t = [0, 0, -IMPA_BACK * u * 0.8];
  return P;
}

// ------------------------------------------------------------------ Kim's-analysis block: two Class III skulls
// Skeletal states (morph.js warp): v = vertical pattern, r = slight mandibular opening (rest-like interocclusal space, so the
// forward mandible never interpenetrates the upper incisors), M = mandibular body advance (mm), C = chin prominence (mm).
//   CASE 1 — Class III + horizontal pattern, prominent chin (Jarabak ratio ≈ 70 %): dentoalveolar compensation present
//            (lower incisors retroclined, upper proclined); the RISK animation (u) shows what unjustified extraction and
//            excessive lower incisor retraction would add: further retroclination / retraction and bite deepening.
//   CASE 2 — severe Class III + marked vertical pattern (ratio ≈ 52 %, long lower face, large sagittal discrepancy):
//            compensation pushed toward its limit (u) — the orthodontic camouflage limit; surgery must be evaluated.
export const KIM_STATES = {
  c1: { v: -0.5, r: 1.6, M: 4.0, C: 2.5, hide: ['34', '44'], red: ['34', '44'] },
  c2: { v: 2.1, r: 2.4, M: 6.5, C: 0.5, hide: [], red: [] },
};
export const KIM_COMP = { c1: { lo: -6, up: 5, loRisk: -5, back: 1.0, ext: 1.0 }, c2: { lo: -7, up: 6, loRisk: -4.5, upRisk: 5 } };
export function kimToothPose(t, key, u) {
  // the anterior segment of each arch tips as a unit about the transverse axis (centrals and laterals fully, canines 60 %),
  // so the contacts inside the segment stay closed and no crown enters its neighbour
  const P = { q: Q.id(), p: t.cr, t: [0, 0, 0] };
  const C = KIM_COMP[key], k = t.type;
  if (k > 3) return P;
  const w = k === 3 ? (t.upper ? 0.6 : 0) : k === 2 && !t.upper ? 0 : 1;
  if (!t.upper) {
    // lower crowns lingual (retroclination) — controlled tipping about a point near the apex (root apex stays)
    P.q = Q.axis([1, 0, 0], (C.lo + C.loRisk * u) * w * DEG);
    const piv = V.lerp(t.cr, t.apex, 0.75), d = V.sub(piv, t.cr);
    P.t = V.sub(d, Q.rot(P.q, d));
    if (key === 'c1') P.t = V.add(P.t, [0, C.ext * u * w, -C.back * u * w]);   // excessive retraction + extrusion → bite deepening
  } else {
    P.q = Q.axis([1, 0, 0], -(C.up + (C.upRisk || 0) * u) * w * DEG);   // upper crowns labial (proclination)
  }
  return P;
}
