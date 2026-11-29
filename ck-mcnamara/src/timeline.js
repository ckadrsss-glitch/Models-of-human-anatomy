// ============================================================================
//  McNamara analysis — 123.5-second timeline. Every value is a pure function of time t,
//  so playback, scrubbing and export render identical frames. Visual events are anchored
//  to the spoken words (src/words.js) of the actual narration (src/voice.js).
// ============================================================================
import { VOICE } from './voice.js';
import { WORDS } from './words.js';
import { STATES } from './states.js';

export const DURATION = 123.5;
export const FPS = 30;
export const OUTRO_T0 = 120.5;

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
export const easeOut = (x) => { const t = clamp01(x); return 1 - Math.pow(1 - t, 3); };
export const easeInOut = (x) => { const t = clamp01(x); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const lerp = (a, b, t) => a + (b - a) * t;
export const ramp = (t, a, b, ease = easeInOut) => ease((t - a) / (b - a));
/** fade in over [a, a+fi], hold, fade out over [b-fo, b] */
export const win = (t, a, b, fi = 0.4, fo = 0.4) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));

const norm = (s) => s.toLowerCase().replace(/[.,?!—«»:]/g, '');
/** absolute start (film clock) of the n-th word of narration line `line` (1-based) beginning with `stem` */
export function W(line, stem, nth = 0) {
  const ws = WORDS[line - 1].filter((x) => norm(x[0]).startsWith(stem));
  if (!ws[nth]) throw new Error(`word ${stem} not in line ${line}`);
  return +(VOICE[line - 1].start + ws[nth][1]).toFixed(3);
}
export const lineEnd = (line) => VOICE[line - 1].start + VOICE[line - 1].dur;

export const SCENES = [
  { id: '01', name: 'Hook', t0: 0, t1: 5.7 },
  { id: '02', name: 'McNamara 1984', t0: 5.7, t1: 8.9 },
  { id: '03', name: 'Soft tissue', t0: 8.9, t1: 15.4 },
  { id: '04', name: 'FH · N-perp', t0: 15.4, t1: 21.6 },
  { id: '05', name: 'A–N perp', t0: 21.6, t1: 29.7 },
  { id: '06', name: 'Position ≠ size', t0: 29.7, t1: 32.9 },
  { id: '07', name: 'Co–A · Co–Gn', t0: 32.9, t1: 44.8 },
  { id: '08', name: 'Differential', t0: 44.8, t1: 49.0 },
  { id: '09', name: 'Composite norms', t0: 49.0, t1: 53.0 },
  { id: '10', name: 'Vertical climax', t0: 53.0, t1: 64.6 },
  { id: '11', name: 'LAFH · MP · axis', t0: 64.6, t1: 72.2 },
  { id: '12', name: 'Pog–N perp', t0: 72.2, t1: 76.4 },
  { id: '13', name: 'U1 – A perp', t0: 76.4, t1: 87.8 },
  { id: '14', name: 'L1 – A-Pog', t0: 87.8, t1: 94.0 },
  { id: '15', name: 'Incisor vertical', t0: 94.0, t1: 101.8 },
  { id: '16', name: 'Airway', t0: 101.8, t1: 108.4 },
  { id: '17', name: 'Summary', t0: 108.4, t1: 115.6 },
  { id: '18', name: 'Question + outro', t0: 115.6, t1: 123.5 },
];
export const sceneAt = (t) => SCENES.find((s) => t >= s.t0 && t < s.t1) || SCENES[SCENES.length - 1];

// ---------------------------------------------------------------- key word times
export const T = {
  same: W(1, 'одинаковой'), diff: W(1, 'разные'), prof: W(1, 'профили'),
  mcn: W(2, 'макнамары'),
  soft: W(3, 'мягких'), nasolab: W(3, 'носогубный'), lip: W(3, 'наклон'),
  fh: W(4, 'франкфуртскую'), po: W(4, 'порион'), or: W(4, 'орбитале'), na: W(4, 'назион'), perp: W(4, 'перпендикуляр'),
  a5: W(5, 'а'), line5: W(5, 'линии'), sag5: W(5, 'сагиттальное'), max5: W(5, 'верхней'),
  pos6: W(6, 'положение'), size6: W(6, 'размер'), not6: W(6, 'не'),
  eff7: W(7, 'эффективную'), mid7: W(7, 'средней'), co7: W(7, 'кондилион'), a7: W(7, 'а'), mand7: W(7, 'нижней'), co7b: W(7, 'кондилион', 1), gn7: W(7, 'гнатион'),
  sub8: W(8, 'вычитаем'), prop8: W(8, 'пропорциональность'),
  now9: W(9, 'теперь'), int9: W(9, 'интересное'),
  same10: W(10, 'одинаковой'), inc10: W(10, 'увеличение'), back10: W(10, 'назад'), dec10: W(10, 'уменьшение'), fwd10: W(10, 'вперёд'),
  ans11: W(11, 'а-эн-эс'), mp11: W(11, 'угол'), axis11: W(11, 'лицевую'),
  pog12: W(12, 'погонион'), np12: W(12, 'назион'),
  teeth13: W(13, 'зубам'),
  u14: W(14, 'верхние'), perp14: W(14, 'перпендикуляра'), a14: W(14, 'а'), cls14: W(14, 'классический'), val14: W(14, 'четыре'),
  l15: W(15, 'нижние'), apog15: W(15, 'линии'), val15: W(15, 'один'),
  v16: W(16, 'вертикальное'), exp16: W(16, 'экспозиции'), ob16: W(16, 'резцового'), op16: W(16, 'окклюзионной'),
  air17: W(17, 'анализируем'), up17: W(17, 'верхнее'), lo17: W(17, 'нижнее'),
  rem18: W(18, 'помните'), norm18: W(18, 'нормативы'), plan18: W(18, 'план'),
  which19: W(19, 'какой'), trg19: W(19, 'тэ-эр-гэ'), use19: W(19, 'используете'),
};

// ---------------------------------------------------------------- cameras (film mm; N = origin, FH horizontal)
export const CAM = {
  full: { k: 3.9, cz: -82, cy: -10 },        // whole skull, face to the right
  face: { k: 7.6, cz: -14, cy: -58 },        // face, FH and N-perp, mandible
  mid: { k: 5.8, cz: -30, cy: -50 },         // Co → Gn effective lengths
  teeth: { k: 13.5, cz: 13, cy: -78 },        // incisors, A vertical, A–Pog
  airway: { k: 8.6, cz: -57, cy: -82 },      // pharynx
  stack: { k: 3.0, cz: -32, cy: -40, dyA: 120, dyB: -73.3, clipA: [300, 885], clipB: [885, 1500] },  // two faces stacked (hook, payoff)
};
const mixCam = (A, B, u) => ({ k: Math.exp(lerp(Math.log(A.k), Math.log(B.k), u)), cz: lerp(A.cz, B.cz, u), cy: lerp(A.cy, B.cy, u) });
/** piecewise camera keys [[t, CAM], ...] with eased moves */
function camKeys(t, ks) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) return mixCam(ks[i - 1][1], ks[i][1], easeInOut((t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0])));
  return ks[ks.length - 1][1];
}
export const lerpP = (A, B, u) => Object.fromEntries(Object.keys(A).map((k) => [k, lerp(A[k], B[k], u)]));
export const ST = STATES;
/** piecewise state keys: [[t, STATE], ...] with eased transitions (hold between equal neighbours) */
export function stateKeys(t, ks) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) return lerpP(ks[i - 1][1], ks[i][1], easeInOut((t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0])));
  return ks[ks.length - 1][1];
}

// ---------------------------------------------------------------- morph schedules
// A–N perp: retrusive → reference → protrusive maxilla (after the definition has been shown)
export const MAX_KEYS = [[26.9, ST.REF], [27.5, ST.MAX_R], [28.05, ST.MAX_R], [28.65, ST.MAX_P], [29.15, ST.MAX_P], [29.65, ST.REF]];
// vertical climax: same mandible rotated about the condylar centre (ANS–Me 70 → 85 → 55 → 70)
export const VERT_KEYS = [[T.inc10 - 0.2, ST.REF], [T.back10 + 0.25, ST.V85], [T.dec10 - 0.15, ST.V85], [T.fwd10 + 0.45, ST.V55], [62.0, ST.V55], [62.3, ST.V55]];
export const PAYOFF = [62.25, 64.6];   // return to the two hook profiles
// upper incisor: retroclined → reference → proclined
export const U1_KEYS = [[T.val14 + 0.9, ST.REF], [T.val14 + 1.4, ST.U1_R], [T.val14 + 2.0, ST.U1_R], [T.val14 + 2.65, ST.U1_P], [T.val14 + 3.3, ST.U1_P], [T.val14 + 3.9, ST.REF]];
// lower incisor: compensation
export const L1_KEYS = [[T.val15 + 0.7, ST.REF], [T.val15 + 1.25, ST.L1_P], [T.val15 + 1.9, ST.L1_P], [T.val15 + 2.4, ST.REF]];
// vertical incisor position: intrusion of the upper, then of the lower incisor (short illustrations)
export const V16_KEYS = [[T.ob16 - 0.2, ST.REF], [T.ob16 + 0.4, ST.U1_INT], [T.ob16 + 1.0, ST.U1_INT], [T.op16 - 0.1, ST.REF], [T.op16 + 0.5, ST.L1_INT], [T.op16 + 1.15, ST.L1_INT], [T.op16 + 1.8, ST.REF]];

/** 3D layer opacity (fades through the identical brand background at the hard cuts, dims behind charts) */
export function layerAlpha(t) {
  const dip = (a) => Math.min(1, smooth(Math.abs(t - a) / 0.3));
  let a = Math.min(dip(5.7), dip(53.0), dip(PAYOFF[0]), dip(PAYOFF[1]));
  a *= lerp(1, 0.1, win(t, 44.75, 53.1, 0.45, 0.5));       // differential chart + composite table
  a *= lerp(1, 0.3, win(t, 115.5, 120.6, 0.6, 0.1));       // question
  return a;
}

export function stateAt(t) {
  const skulls = [];
  let cam;
  const S = CAM.stack;
  if (t < 5.7 || (t >= PAYOFF[0] && t < PAYOFF[1])) {   // 01 hook / 10 payoff — two faces, same Co–Gn, different LAFH
    cam = { ...S };
    skulls.push({ P: ST.V55, z: 0, y: S.dyA, role: 'A', clip: S.clipA }, { P: ST.V85, z: 0, y: S.dyB, role: 'B', clip: S.clipB });
  } else if (t < 53.0) {                                 // 02–09 single reference skull
    cam = camKeys(t, [[5.7, CAM.full], [9.2, CAM.full], [10.2, CAM.face], [15.3, CAM.face], [16.2, CAM.full], [21.4, CAM.full],
      [22.3, CAM.face], [29.6, CAM.face], [30.4, CAM.full], [33.2, CAM.full], [34.0, CAM.mid], [53, CAM.mid]]);
    let P = ST.REF;
    if (t > MAX_KEYS[0][0] && t < MAX_KEYS[5][0] + 0.05) P = stateKeys(t, MAX_KEYS);
    skulls.push({ P, z: 0, y: 0, role: 'single' });
  } else {                                               // 10–18 single skull
    cam = camKeys(t, [[53.0, CAM.mid], [76.4, CAM.mid], [77.4, CAM.teeth], [101.8, CAM.teeth], [102.7, CAM.airway], [108.4, CAM.airway], [109.4, CAM.full]]);
    let P = ST.REF;
    if (t > VERT_KEYS[0][0] && t < VERT_KEYS[5][0] + 0.05) P = stateKeys(t, VERT_KEYS);
    if (t > U1_KEYS[0][0] && t < U1_KEYS[5][0] + 0.05) P = stateKeys(t, U1_KEYS);
    if (t > L1_KEYS[0][0] && t < L1_KEYS[3][0] + 0.05) P = stateKeys(t, L1_KEYS);
    if (t > V16_KEYS[0][0] && t < V16_KEYS[6][0] + 0.05) P = stateKeys(t, V16_KEYS);
    skulls.push({ P, z: 0, y: 0, role: 'single' });
  }
  return { t, cam, skulls, alpha: layerAlpha(t) };
}
