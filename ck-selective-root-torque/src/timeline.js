// ============================================================================
//  Timeline (60 s, 30 fps). Every value is a pure function of time t (seconds) — playback, scrubbing and the
//  frame-by-frame export give the same frame. All word-synchronised events are taken from the actual narration
//  (src/words.js → wordTime). Film time = audio time (no warp).
//  01 hook (sagittal section, retroclined 11, thin labial plate) → 02 straight wire: crown protrusion without root
//  control → 03 SS base arch: bypass under 11 / 21 = mechanical stop, cinch-backs → 04 TMA active arch: auxiliary
//  tubes, activation, third-order engagement → 05 second hook: both wires in section, moment + crown block →
//  06 force system and palatal root movement, reactions at the molars → 07 final: one wire controls the crown, the
//  other the root → brand outro.
// ============================================================================
import { wordTime } from './words.js';
import { VOICE } from './voice.js';
export { VOICE };

export const DURATION = 60;
export const FPS = 30;
export const OUTRO_T0 = 57.25;

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
export const easeInOut = (x) => { const t = clamp01(x); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);
export const lerp = (a, b, t) => a + (b - a) * t;
export const ramp = (t, a, b, ease = easeInOut) => ease((t - a) / (b - a));
/** fade in over [a, a+fi], hold, fade out over [b-fo, b] */
export const win = (t, a, b, fi = 0.4, fo = 0.4) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));

const w = (line, stem, nth = 0) => wordTime(line, stem, nth)[0];
const we = (line, stem, nth = 0) => wordTime(line, stem, nth)[1];
export const W = {
  cort1: w(0, 'кортикальной'), vest1: w(0, 'вестибулярной'), retro1: w(1, 'ретрузии'), roots1: w(1, 'корни'), plate1: w(1, 'вестибулярной'),
  torque1: w(2, 'торк'), protr1: w(2, 'протрузии'),
  usual2: w(3, 'обычном'), protr2: w(3, 'протрузию'), corr2: w(3, 'коррекции'), roots2: w(3, 'корней'), end2: we(3, 'корней'),
  two3: w(4, 'двух'), main3: w(4, 'основная'), steel3: w(4, 'стальная'), size3: w(4, 'семнадцать'),
  around3: w(5, 'огибает'), below3: w(5, 'снизу'), stop3: w(5, 'механический'), distal3: w(5, 'дистальные'), fwd3: w(5, 'смещению'),
  second4: w(6, 'вторая'), active4: w(6, 'активная'), tma4: w(6, 'tma'), size4: w(6, 'девятнадцать'),
  fix4: w(7, 'фиксируем'), aux4: w(7, 'дополнительных'), sixes4: w(7, 'шестых'), act4: w(7, 'активируем'), slots4: w(7, 'пазы'), end4: we(7, 'резцов'),
  most5: w(8, 'интересное'), what5: w(8, 'что'), moment5: w(8, 'момент'), mech5: w(8, 'механически'), limit5: w(8, 'ограничим'), end5: we(8, 'коронки'),
  base6: w(9, 'основная'), limit6: w(9, 'ограничивает'), active6: w(9, 'активная'), moment6: w(9, 'момент'), corr6: w(9, 'коррекции'), root6: w(9, 'корня'),
  thus6: w(10, 'таким'), pref6: w(10, 'преимущественное'), pal6: w(10, 'нёбное'), move6: w(10, 'перемещение'), end6: we(10, 'части'),
  one7: w(11, 'одна'), ctrl7: w(11, 'контролирует'), crown7: w(11, 'коронку'), two7: w(11, 'вторая'), pos7: w(11, 'положение'), end7: we(11, 'корня'),
};

// ---------------------------------------------------------------- scenes (film seconds)
export const SCENES = [
  { id: '01', name: 'Hook', t0: 0, t1: 12.62 },
  { id: '02', name: 'Straight wire', t0: 12.62, t1: 18.3 },
  { id: '03', name: 'SS base arch', t0: 18.3, t1: 28.9 },
  { id: '04', name: 'TMA active arch', t0: 28.9, t1: 38.7 },
  { id: '05', name: 'Second hook', t0: 38.7, t1: 44.62 },
  { id: '06', name: 'Force system', t0: 44.62, t1: 53.68 },
  { id: '07', name: 'Final', t0: 53.68, t1: OUTRO_T0 },
  { id: '08', name: 'Outro', t0: OUTRO_T0, t1: 60 },
];
export const sceneAt = (t) => SCENES.find((s) => t >= s.t0 && t < s.t1) || SCENES[SCENES.length - 1];

// ---------------------------------------------------------------- schedule
export const S = {
  // 01
  risk1: [W.vest1 - 0.1, 12.62],
  // 02 straight wire
  appear2: [12.62, 13.3],            // standard brackets + straight wire
  sec2: 14.05,                        // cut to the section
  tip2: [W.protr2 - 0.25, W.protr2 + 1.4],
  back2: [W.end2 - 0.1, 18.25],
  // 03 SS base arch
  ssDraw: [18.9, 23.2],
  stopGlow: [W.stop3 - 0.05, W.distal3 + 0.1],
  cinchGlow: [W.distal3 - 0.05, 28.85],
  slideTry: [W.fwd3 - 0.2, 28.85],
  // 04 TMA
  tmaIn: [29.25, 30.9],              // slid into the auxiliary tubes (passive)
  act: [W.act4 + 0.05, W.act4 + 1.05],
  torq: [W.slots4 - 0.15, W.slots4 + 0.75],
  lig: [W.end4 - 0.5, W.end4 + 0.1],
  // 05 second hook
  freeze: [W.most5 - 0.1, W.what5 + 0.2],
  contact5: W.what5 - 0.45,
  moment5: W.moment5,
  tend5: W.mech5,
  react5: W.limit5,
  // 06 force system → root movement
  move6: [W.corr6 - 0.1, W.pref6 + 0.4],
  lateral6: 52.25,
  // 07 final
  ssGlow7: [W.one7, W.crown7 + 0.75],
  tmaGlow7: [W.two7 - 0.05, W.end7 + 0.55],
};

// ---------------------------------------------------------------- camera (orbit: az 0 = frontal (+z), −90 = from the patient's right)
const K = (t, az, el, dist, tgt, fov = 30, ease = 'io') => ({ t, az, el, dist, tgt, fov, ease });
// sagittal camera perpendicular to the section through 11 (normal n = (0.988, 0, 0.154) → az ≈ −98.8°)
export const SEC_AZ = -98.8;
const sec = (t, dist, tgt, ease = 'io', el = 0) => K(t, SEC_AZ, el, dist, tgt, 30, ease);
const SEC_T = [-3.6, -2.2, 6.2];          // section view centre: crown + root of 11
export const CAMERA = [
  sec(0, 92, SEC_T), sec(8.4, 84, [-3.6, -2.0, 6.0], 'lin'),
  K(11.4, -70, 10, 96, [-3.0, -3.0, 6.0]), K(12.6, -64, 12, 100, [-2.5, -4.0, 6.0], 30, 'lin'),
  // 02: standard brackets + straight wire (3/4 view), then the section
  K(12.62, -34, 6, 132, [-4, -11, 4], 30, 'lin'), K(14.04, -44, 4, 120, [-4, -10, 5]),
  sec(14.05, 96, [-3.8, -4.0, 6.6], 'lin'), sec(18.29, 92, [-3.8, -4.0, 6.6], 'lin'),
  // 03: from the right molar along the arch to the incisors
  K(18.3, -112, 8, 96, [-27, -11, -16], 30, 'lin'), K(19.4, -104, 8, 100, [-26, -11, -14]),
  K(20.6, -82, 8, 104, [-22, -11, -6]), K(21.8, -58, 6, 100, [-14, -12, 2]),
  K(22.9, -26, 4, 78, [-5, -13.5, 8]),
  K(24.2, -16, -6, 70, [-2.0, -14.6, 11.6]),               // close-up: bypass under the 11 / 21 bracket bases
  K(25.9, -38, -4, 66, [-3.0, -14.5, 11.2], 30, 'lin'),
  K(26.6, -118, 6, 54, [-30.5, -11.4, -21.5]),              // cinch-back distal to the 16 main tube
  K(28.88, -132, 10, 58, [-30.5, -11.4, -21.5], 30, 'lin'),
  // 04: TMA — both wires, auxiliary tubes, activation, torque
  K(28.9, -24, 16, 200, [0, -9, -6], 30, 'lin'), K(31.6, -8, 14, 188, [0, -9, -5]),
  K(33.4, -14, 12, 186, [0, -9, -5]),
  K(34.3, -104, 4, 56, [-30.8, -10.6, -20.5]),             // two separate tubes on 16
  K(35.55, -96, 6, 58, [-30.8, -10.6, -20.0], 30, 'lin'),
  K(36.25, -20, 4, 88, [-2.0, -11.0, 9.0]),                // incisors: activation
  K(37.25, -24, 4, 84, [-2.0, -11.5, 9.0]),
  K(38.0, -58, 6, 56, [-4.0, -12.4, 11.6]),                // 3/4 close-up of 11: engagement + ligature
  K(38.69, -64, 6, 54, [-4.0, -12.4, 11.6], 30, 'lin'),
  // 05 + 06: section with both wires
  sec(38.7, 68, [-4.3, -12.2, 10.6], 'lin'), sec(40.8, 60, [-4.3, -12.8, 11.0]),
  sec(44.6, 60, [-4.3, -12.8, 11.0], 'lin'),
  sec(46.4, 104, [-3.4, -1.6, 5.4]), sec(52.2, 102, [-3.4, -1.6, 5.2], 'lin'),
  K(52.25, -94, 4, 150, [-17, -8, -8], 30, 'lin'), K(53.67, -90, 4, 146, [-17, -8, -8], 30, 'lin'),   // lateral: reactions at 16
  // 07: final 3/4
  K(53.68, -30, 8, 128, [-1, -3, 3], 30, 'lin'), K(55.5, -18, 8, 122, [-1, -3, 3]), K(57.3, -10, 8, 118, [-1, -3, 3]),
];
const EASE = { io: easeInOut, out: easeOut, lin: (x) => clamp01(x) };
export function cameraAt(t) {
  const C = CAMERA;
  if (t <= C[0].t) return C[0];
  for (let i = 1; i < C.length; i++) {
    if (t <= C[i].t) {
      const a = C[i - 1], b = C[i], u = EASE[b.ease]((t - a.t) / Math.max(1e-6, b.t - a.t));
      return { az: lerp(a.az, b.az, u), el: lerp(a.el, b.el, u), dist: Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), u)),
        tgt: [0, 1, 2].map((k) => lerp(a.tgt[k], b.tgt[k], u)), fov: lerp(a.fov, b.fov, u) };
    }
  }
  return C[C.length - 1];
}
/** cut-away (sagittal section through 11) on/off — hard cuts at scene changes */
export const sectionOn = (t) => (t < 12.62) || (t >= S.sec2 && t < 18.3) || (t >= 38.7 && t < S.lateral6);
