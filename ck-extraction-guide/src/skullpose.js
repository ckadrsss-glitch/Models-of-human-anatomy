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
