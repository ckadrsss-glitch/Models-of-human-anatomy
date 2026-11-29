// ============================================================================
//  McNamara analysis V2 — 149-second timeline. Every value is a pure function of time t,
//  so playback, scrubbing and export render identical frames. Visual events are anchored
//  to the spoken words (src/words.js) of the actual narration (src/voice.js).
// ============================================================================
import { VOICE } from './voice.js';
import { WORDS } from './words.js';
import { STATES } from './states.js';

export const DURATION = 149.0;
export const FPS = 30;
export const OUTRO_T0 = 146.0;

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
  { id: '01', name: 'Hook', t0: 0, t1: 7.4 },
  { id: '02', name: 'McNamara 1984', t0: 7.4, t1: 10.7 },
  { id: '03', name: 'Soft tissue', t0: 10.7, t1: 20.4 },
  { id: '04', name: 'FH · N-perp', t0: 20.4, t1: 26.4 },
  { id: '05', name: 'A–N perp', t0: 26.4, t1: 35.4 },
  { id: '06', name: 'Size ≠ position', t0: 35.4, t1: 38.2 },
  { id: '07', name: 'Co–A · Co–Gn', t0: 38.2, t1: 48.1 },
  { id: '08', name: 'Examples', t0: 48.1, t1: 52.2 },
  { id: '09', name: 'Composite norms', t0: 52.2, t1: 58.5 },
  { id: '10', name: 'Vertical climax', t0: 58.5, t1: 75.2 },
  { id: '11', name: 'LAFH · MP · axis', t0: 75.2, t1: 82.7 },
  { id: '12', name: 'Pog–N perp', t0: 82.7, t1: 90.9 },
  { id: '13', name: 'U1 – A perp', t0: 90.9, t1: 103.3 },
  { id: '14', name: 'L1 – A-Pog', t0: 103.3, t1: 112.35 },
  { id: '15', name: 'Incisor vertical', t0: 112.35, t1: 120.1 },
  { id: '16', name: 'Airway', t0: 120.1, t1: 129.1 },
  { id: '17', name: 'Summary', t0: 129.1, t1: 141.9 },
  { id: '18', name: 'Question + outro', t0: 141.9, t1: 149.0 },
];
export const sceneAt = (t) => SCENES.find((s) => t >= s.t0 && t < s.t1) || SCENES[SCENES.length - 1];

// ---------------------------------------------------------------- key word times (line numbers = src/voice.js order)
export const T = {
  same: W(1, 'одинаковой'), why: W(1, 'почему'), chin: W(1, 'подбородок'), pron: W(1, 'выраженным'), retro: W(1, 'ретрогнатичным'),
  mcn: W(2, 'макнамары'),
  soft: W(3, 'мягких'), nasolab: W(3, 'носогубный'), lip: W(3, 'наклон'), dep3: W(3, 'зависят'), inc3: W(3, 'резцов'), nose3: W(3, 'носа'), thick3: W(3, 'толщины'), pos3: W(3, 'положения'),
  fh: W(4, 'франкфуртскую'), po: W(4, 'порион'), or: W(4, 'орбитале'), na: W(4, 'назион'), perp: W(4, 'перпендикуляр'),
  a5: W(5, 'а'), line5: W(5, 'линии'), sag5: W(5, 'сагиттальную'), pos5: W(5, 'позицию'), plus5: W(5, 'плюс'), minus5: W(5, 'минус'),
  size6: W(6, 'размер'), pos6: W(6, 'положение'), not6: W(6, 'не'),
  eff7: W(7, 'эффективную'), mid7: W(7, 'средней'), co7: W(7, 'кондилион'), a7: W(7, 'а'), mand7: W(7, 'нижней'), co7b: W(7, 'кондилион', 1), gn7: W(7, 'гнатион'),
  sub8: W(8, 'вычитаем'), prop8: W(8, 'пропорциональность'),
  exp9: W(9, 'ожидаемая'), len9: W(9, 'длина'), lafh9: W(9, 'нижняя'), size9: W(9, 'размера'),
  same10: W(10, 'одинаковой'), inc10: W(10, 'увеличение'), back10: W(10, 'назад'), dec10: W(10, 'уменьшение'), fwd10: W(10, 'вперёд'),
  int11: W(11, 'интересное'), short11: W(11, 'короче'), not11: W(11, 'не'), chg11: W(11, 'изменилась'), orient11: W(11, 'ориентация'),
  ans12: W(12, 'а-эн-эс'), mp12: W(12, 'угол'), axis12: W(12, 'лицевую'),
  pog13: W(13, 'погонион'), np13: W(13, 'назион-перпендикуляра'), neg13: W(13, 'отрицательное'), micro13: W(13, 'микрогнатию'),
  u14: W(14, 'верхние'), perp14: W(14, 'перпендикуляра'), a14: W(14, 'а'), cls14: W(14, 'классический'), val14: W(14, 'четыре'),
  tooth15: W(15, 'зуба'), jaw15: W(15, 'челюсти'), diff15: W(15, 'разные'),
  l16: W(16, 'нижние'), apog16: W(16, 'линии'), val16: W(16, 'один'), line16: W(16, 'линия'), shift16: W(16, 'смещается'),
  v17: W(17, 'вертикальное'), exp17: W(17, 'экспозиции'), ob17: W(17, 'резцового'), op17: W(17, 'окклюзионной'),
  air18: W(18, 'оцениваем'), up18: W(18, 'верхнее'), lo18: W(18, 'нижнее'), d2_18: W(18, 'двухмерная'), dx18: W(18, 'диагноз'),
  size19: W(19, 'размеры'), pos19: W(19, 'пространственное'), vert19: W(19, 'вертикальные'), comp19: W(19, 'зубоальвеолярную'), plan19: W(19, 'план'), num19: W(19, 'цифр'), und19: W(19, 'понимания'),
  which20: W(20, 'какой'), next20: W(20, 'разобрать'),
};

// ---------------------------------------------------------------- cameras (film mm; N = origin, FH horizontal)
export const CAM = {
  full: { k: 3.9, cz: -82, cy: -10 },        // whole skull, face to the right
  face: { k: 7.6, cz: -14, cy: -58 },        // face, FH and N-perp, mandible
  mid: { k: 5.8, cz: -30, cy: -60 },         // Co → Gn effective lengths
  vert: { k: 5.6, cz: -30, cy: -68 },        // vertical climax, LAFH / MP / axis, Pog (room for the A state)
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
// A–N perp: reference → anterior («плюс») → posterior («минус») → reference
export const MAX_KEYS = [[T.plus5 - 0.25, ST.REF], [T.plus5 + 0.45, ST.MAX_P], [T.minus5 - 0.3, ST.MAX_P], [T.minus5 + 0.45, ST.MAX_R], [T.minus5 + 1.3, ST.MAX_R], [T.minus5 + 2.0, ST.REF]];
// vertical climax: same rigid mandible rotated about the condylar centre (ANS–Me 70 → 85 → 55 → 70)
export const VERT_KEYS = [[T.inc10 - 0.2, ST.REF], [T.back10 + 0.25, ST.V85], [T.dec10 - 0.15, ST.V85], [T.fwd10 + 0.45, ST.V55], [T.fwd10 + 0.75, ST.V55], [T.int11 + 0.6, ST.REF]];
export const OVERLAY = [T.int11 + 0.3, 72.55];   // three states superimposed (A · B · C)
export const PAYOFF = [72.5, 75.2];   // return to the two hook profiles
// upper incisor: reference → anterior → posterior → reference
export const U1_KEYS = [[T.val14 + 0.6, ST.REF], [T.val14 + 1.05, ST.U1_P], [T.val14 + 1.5, ST.U1_P], [T.val14 + 2.05, ST.U1_R], [T.val14 + 2.5, ST.U1_R], [T.val14 + 2.95, ST.REF]];
// lower incisor: dentoalveolar compensation
export const L1_KEYS = [[T.val16 + 0.7, ST.REF], [T.val16 + 1.25, ST.L1_P], [T.line16 - 0.3, ST.L1_P], [T.line16 + 0.3, ST.REF]];
// vertical incisor position: intrusion of the upper, then of the lower incisor (short illustrations)
export const V16_KEYS = [[T.ob17 - 0.2, ST.REF], [T.ob17 + 0.4, ST.U1_INT], [T.ob17 + 1.0, ST.U1_INT], [T.op17 - 0.1, ST.REF], [T.op17 + 0.5, ST.L1_INT], [T.op17 + 1.15, ST.L1_INT], [T.op17 + 1.8, ST.REF]];

/** 3D layer opacity (fades through the identical brand background at the hard cuts, dims behind charts) */
export function layerAlpha(t) {
  const dip = (a) => Math.min(1, smooth(Math.abs(t - a) / 0.3));
  let a = Math.min(dip(7.4), dip(58.5), dip(PAYOFF[0]), dip(PAYOFF[1]));
  a *= lerp(1, 0.1, win(t, 48.05, 58.6, 0.45, 0.5));       // examples chart + composite table
  a *= lerp(1, 0.45, win(t, 120.5, 129.0, 0.7, 0.5));       // airway: midsagittal section in front of the dimmed skull
  a *= lerp(1, 0.25, win(t, 141.8, 146.1, 0.6, 0.1));      // question
  return a;
}

export function stateAt(t) {
  const skulls = [];
  let cam;
  const S = CAM.stack;
  if (t < 7.4 || (t >= PAYOFF[0] && t < PAYOFF[1])) {   // 01 hook / 10 payoff — two faces, same Co–Gn, different LAFH
    cam = { ...S };
    skulls.push({ P: ST.V55, z: 0, y: S.dyA, role: 'A', clip: S.clipA }, { P: ST.V85, z: 0, y: S.dyB, role: 'B', clip: S.clipB });
  } else if (t < 58.5) {                                 // 02–09 single reference skull
    cam = camKeys(t, [[7.4, CAM.full], [10.6, CAM.full], [11.4, CAM.face], [20.3, CAM.face], [21.1, CAM.full], [26.3, CAM.full],
      [27.1, CAM.face], [35.3, CAM.face], [36.0, CAM.full], [38.4, CAM.full], [39.2, CAM.mid], [58.5, CAM.mid]]);
    let P = ST.REF;
    if (t > MAX_KEYS[0][0] && t < MAX_KEYS[5][0] + 0.05) P = stateKeys(t, MAX_KEYS);
    skulls.push({ P, z: 0, y: 0, role: 'single' });
  } else {                                               // 10–18 single skull
    cam = camKeys(t, [[58.5, CAM.vert], [90.9, CAM.vert], [91.8, CAM.teeth], [120.1, CAM.teeth], [121.0, CAM.airway], [129.0, CAM.airway], [129.9, CAM.full]]);
    let P = ST.REF;
    if (t > VERT_KEYS[0][0] && t < VERT_KEYS[5][0] + 0.05) P = stateKeys(t, VERT_KEYS);
    if (t > U1_KEYS[0][0] && t < U1_KEYS[5][0] + 0.05) P = stateKeys(t, U1_KEYS);
    if (t > L1_KEYS[0][0] && t < L1_KEYS[3][0] + 0.05) P = stateKeys(t, L1_KEYS);
    if (t > V16_KEYS[0][0] && t < V16_KEYS[6][0] + 0.05) P = stateKeys(t, V16_KEYS);
    skulls.push({ P, z: 0, y: 0, role: 'single' });
  }
  return { t, cam, skulls, alpha: layerAlpha(t) };
}
