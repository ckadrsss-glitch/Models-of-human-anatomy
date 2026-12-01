// ============================================================================
//  Timeline V2 «Anterior Torquing Arch» (60 s, 30 fps). Pure functions of time t (film seconds = audio seconds).
//  01 hook: sagittal section — retroinclined 11, root against a thin labial plate → 02 potential problem of a straight
//  wire (silent) → 03 SS .019 × .025 main archwire: incisal bypass under the 11 / 21 bracket bases = mechanical stop;
//  omega loops tied back to the 16 / 26 tubes + cinch-backs → 04 TMA .017 × .025 torquing arch: passive placement,
//  long cantilever arms, engagement in the 11 / 21 slots → 05 (silent) torque play → slot-wall contact, activation check
//  with a gauge (≈ 50 gf, lecture example), F × d = M → 06 re-hook + mechanical stop in section: crown tendency vs stop
//  reaction → preferential palatal root movement → 07 final: one wire controls the crown, the other the root → outro.
// ============================================================================
import { wordTime } from './words.js';
import { VOICE } from './voice.js';
export { VOICE };

export const DURATION = 60;
export const FPS = 30;
export const OUTRO_T0 = 57.72;

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
export const easeInOut = (x) => { const t = clamp01(x); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);
export const lerp = (a, b, t) => a + (b - a) * t;
export const ramp = (t, a, b, ease = easeInOut) => ease((t - a) / (b - a));
export const win = (t, a, b, fi = 0.4, fo = 0.4) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));

const w = (line, stem, nth = 0) => wordTime(line, stem, nth)[0];
const we = (line, stem, nth = 0) => wordTime(line, stem, nth)[1];
export const W = {   // EN narration: word anchors (Scribe) — same keys as the Russian version
  cort1: w(0, 'cortical'), vest1: w(0, 'labial'), retro1: w(1, 'retroclined'), roots1: w(1, 'roots'), plate1: w(1, 'labial'),
  torque1: w(2, 'torque'), protr1: w(2, 'protrusion'), end1: we(2, 'protrusion'),
  two3: w(3, 'twoarch'), arcs3: w(3, 'mechanics'),
  main3: w(4, 'main'), steel3: w(4, 'steel'), around3: w(4, 'bypasses'), below3: w(4, 'below'), stop3: w(4, 'mechanical'),
  omega3: w(4, 'omega'), fix3: w(4, 'tieback'), stab3: w(4, 'stabilize'), end3: we(4, 'system'),
  second4: w(5, 'second'), tma4: w(5, 'tma'), long4: w(5, 'long'), cant4: w(5, 'cantilever'), form4: w(5, 'build'), sys4: w(5, 'system'), end4: we(5, 'moments'),
  most6: w(6, 'interesting'), end6: we(6, 'next'),
  crown7: w(7, 'crown'), vest7: w(7, 'labially'), however7: w(7, 'but'), limit7: w(7, 'blocks'), end7: we(7, 'movement'),
  thus8: w(8, 'so'), move8: w(8, 'movement'), pref8: w(8, 'mainly'), root8: w(8, 'root'), end8: we(8, 'root'),
  one9: w(9, 'one'), ctrl9: w(9, 'controls'), crown9: w(9, 'crown'), two9: w(9, 'other'), pos9: w(9, 'controls', 1), end9: we(9, 'root'),
};

export const SCENES = [
  { id: '01', name: 'Hook', t0: 0, t1: 12.8 },
  { id: '02', name: 'Straight wire (risk)', t0: 12.8, t1: 16.2 },
  { id: '03', name: 'SS main archwire + omega', t0: 16.2, t1: 27.1 },
  { id: '04', name: 'TMA torquing arch', t0: 27.1, t1: 35.8 },
  { id: '05', name: 'Play · gauge · F × d', t0: 35.8, t1: 44.6 },
  { id: '06', name: 'Mechanical stop', t0: 44.6, t1: 54.3 },
  { id: '07', name: 'Final', t0: 54.3, t1: OUTRO_T0 },
  { id: '08', name: 'Outro', t0: OUTRO_T0, t1: 60 },
];

export const S = {
  risk1: [W.vest1 - 0.1, 12.8],
  // 02 straight wire (silent)
  appear2: [12.8, 13.4], sec2: 13.7, tip2: [14.0, 15.1], back2: [15.45, 16.15],
  // 03 SS + omega
  ssDraw: [18.1, 21.0],
  stopGlow: [W.stop3 - 0.05, W.omega3 + 0.05],
  omegaCut: W.omega3 - 0.12,
  omegaGlow: [W.omega3, W.end3 + 0.6],
  ligGlow: [W.fix3 - 0.05, W.end3 + 0.6],
  slideTry: [25.35, 27.05],
  // 04 TMA
  tmaIn: [27.35, 28.6],
  ins: [W.tma4 + 0.1, W.tma4 + 1.4],          // anterior segment into the 11 / 21 slots
  torq: [W.tma4 + 0.6, W.tma4 + 1.55],       // third-order engagement (slot walls)
  lig: [W.tma4 + 1.5, W.tma4 + 2.1],
  armGlow: [W.long4 - 0.2, W.form4 + 0.15],  // free cantilever arms
  act: [W.form4 + 0.05, W.end4 - 0.4],       // arms deflected occlusally (gauge) → hooks engaged on the SS
  // 05 silent: play → wall contact, gauge check, F × d
  play: [35.85, 37.3],
  forces: 39.45,
  // 06 mechanical stop
  sec6: 44.6,
  tend: W.vest7 - 0.3,
  react: W.limit7 - 0.15,
  move6: [W.move8 - 0.4, W.end8 + 0.1],
  // 07 final
  ssGlow7: [W.one9, W.crown9 + 0.6],
  tmaGlow7: [W.two9 - 0.05, W.end9 + 0.4],
  concept: [W.end9 - 0.25, OUTRO_T0 + 0.5],
};

const K = (t, az, el, dist, tgt, fov = 30, ease = 'io') => ({ t, az, el, dist, tgt, fov, ease });
export const SEC_AZ = -98.8;
const sec = (t, dist, tgt, ease = 'io', el = 0) => K(t, SEC_AZ, el, dist, tgt, 30, ease);
export const CAMERA = [
  // 01 hook: sagittal section of 11
  sec(0, 106, [-3.6, 1.2, 4.6]), sec(9.2, 100, [-3.6, 1.0, 4.8], 'lin'),
  K(11.6, -72, 10, 104, [-3.0, -3.0, 5.0]), K(12.79, -66, 12, 106, [-2.5, -4.0, 5.0], 30, 'lin'),
  // 02 straight wire
  K(12.8, -34, 6, 132, [-4, -11, 4], 30, 'lin'), K(13.69, -42, 4, 124, [-4, -10, 5]),
  sec(13.7, 100, [-3.8, -4.0, 5.6], 'lin'), sec(16.19, 96, [-3.8, -4.0, 5.6], 'lin'),
  // 03 SS: two arcs overview → follow the wire from the right molar to the incisors → stop close-up → omega close-up
  K(16.2, -14, 12, 196, [0, -9, -5], 30, 'lin'), K(18.05, -22, 12, 188, [0, -9, -5]),
  K(18.6, -108, 8, 100, [-26, -11, -15]), K(19.6, -84, 8, 104, [-22, -11, -6]), K(20.6, -54, 6, 98, [-13, -12, 3]),
  K(21.3, -20, -4, 74, [-2.4, -14.4, 11.0]), K(22.7, -32, -4, 68, [-3.0, -14.6, 11.0], 30, 'lin'),
  K(22.72, -86, 4, 44, [-30.0, -11.3, -19.0], 30, 'lin'), K(24.9, -94, 6, 42, [-30.0, -11.3, -19.2]),
  K(27.08, -104, 8, 46, [-30.0, -11.3, -19.4], 30, 'lin'),
  // 04 TMA: frontal 3/4 — passive, arms, engagement; close 3/4 of 11 at the engagement
  K(27.1, -22, 14, 196, [0, -9, -5], 30, 'lin'), K(29.5, -14, 12, 188, [0, -9, -5]),
  K(30.9, -36, 6, 120, [-4, -10, 4]),
  K(32.6, -78, 6, 132, [-18, -9, -2]),
  K(35.79, -86, 4, 120, [-20, -11, -3], 30, 'lin'),
  // 05 play (section close-up) → gauge at the right molar → lateral force system
  sec(35.8, 40, [-4.4, -13.1, 13.4], 'lin'), sec(37.3, 36, [-4.4, -13.2, 13.4], 'lin'),
  K(37.32, -92, 2, 40, [-29.0, -12.0, -10.4], 30, 'lin'), K(39.4, -104, 6, 44, [-29.0, -12.0, -10.4], 30, 'lin'),
  K(39.42, -90, 3, 168, [-14, -6, -3], 30, 'lin'), K(44.58, -88, 3, 160, [-14, -6, -3], 30, 'lin'),
  // 06 mechanical stop in section
  sec(44.6, 64, [-4.3, -12.4, 10.8], 'lin'), sec(48.9, 60, [-4.3, -12.8, 11.0]),
  sec(50.4, 108, [-3.4, -1.6, 8.6]), sec(54.29, 104, [-3.4, -1.6, 8.4], 'lin'),
  // 07 final
  K(54.3, -30, 8, 128, [-1, -3, 3], 30, 'lin'), K(56.0, -18, 8, 122, [-1, -3, 3]), K(57.72, -10, 8, 118, [-1, -3, 3]),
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
export const sectionOn = (t) => (t < 12.8) || (t >= S.sec2 && t < 16.2) || (t >= 35.8 && t < 37.32) || (t >= S.sec6 && t < 54.3);
