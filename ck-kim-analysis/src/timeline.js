// ============================================================================
//  Kim's analysis (ODI · APDI · CF) — 60-second timeline. Every value is a pure function of time t,
//  so playback, scrubbing and export render identical frames. Visual events are anchored to the
//  spoken words (src/words.js) of the actual narration (src/voice.js).
// ============================================================================
import { VOICE } from './voice.js';
import { WORDS } from './words.js';
import { STATES } from './states.js';

export const DURATION = 60.0;
export const FPS = 30;
export const OUTRO_T0 = 57.0;          // BIOMECHANICS fades in (outro +1.15 s) on the spoken word «биомеханика»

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

// ---------------------------------------------------------------- key word times (line numbers = src/voice.js order)
export const T = {
  three: W(1, 'три'), trg: W(1, 'трг'), every: W(1, 'каждого'), pat1: W(1, 'пациента'),
  first: W(2, 'первый'), apdi: W(2, 'apdi'), helps: W(2, 'помогает'), sag2: W(2, 'сагиттальные'), jaws2: W(2, 'челюстей'),
  below: W(2, 'ниже'), second: W(2, 'второму'), above: W(2, 'выше'), third: W(2, 'третьему'),
  sec3: W(3, 'второй'), odi: W(3, 'odi'), shows3: W(3, 'показывает'), vert3: W(3, 'вертикальную'), tend3: W(3, 'тенденцию'),
  low3: W(3, 'низкий'), open3: W(3, 'открытому'), high3: W(3, 'высокий'), deep3: W(3, 'глубокому'),
  int4: W(4, 'интересное'), add4: W(4, 'сложить'), odi4: W(4, 'odi'), apdi4: W(4, 'apdi'), get4: W(4, 'получим'), comb4: W(4, 'combination'), cf4: W(4, 'cf'),
  two5: W(5, 'два'), same5: W(5, 'одинаковым'), cf5: W(5, 'cf'), diff5: W(5, 'разные'), pat5: W(5, 'паттерны'),
  one5: W(5, 'одного'), ii5: W(5, 'второму'), deep5: W(5, 'глубокому'), other5: W(5, 'другого'), iii5: W(5, 'третьему'), open5: W(5, 'открытому'),
  never6: W(6, 'никогда'), cf6: W(6, 'cf'), comp6: W(6, 'составляющих'), apdi6: W(6, 'apdi'), sag6: W(6, 'сагитталь'), odi6: W(6, 'odi'), vert6: W(6, 'вертикаль'),
  cf6b: W(6, 'cf', 1), comb6: W(6, 'сочетание'), dx6: W(6, 'диагностика'), bio6: W(6, 'биомеханика'),
};

export const SCENES = [
  { id: '01', name: 'Triple hook', t0: 0, t1: 5.35 },
  { id: '02', name: 'APDI', t0: 5.35, t1: 16.15 },
  { id: '03', name: 'ODI', t0: 16.15, t1: 26.55 },
  { id: '04', name: 'Combination factor', t0: 26.55, t1: 34.6 },
  { id: '05', name: 'Same CF ≠ same pattern', t0: 34.6, t1: 45.9 },
  { id: '06', name: 'Clinical takeaway', t0: 45.9, t1: OUTRO_T0 },
  { id: '07', name: 'Brand outro', t0: OUTRO_T0, t1: DURATION },
];
export const sceneAt = (t) => SCENES.find((s) => t >= s.t0 && t < s.t1) || SCENES[SCENES.length - 1];

// ---------------------------------------------------------------- cameras (film mm; N = origin, FH horizontal)
export const CAM = {
  full: { k: 3.9, cz: -82, cy: -10 },
  ceph: { k: 5.4, cz: -42, cy: -70 },        // Po … Pog: FH, facial plane, A–B, palatal and mandibular planes
  // two faces stacked (hook, comparison): same scale; each skull rendered only inside its own band
  stack: { k: 3.0, cz: -32, cy: -40, dyA: 120, dyB: -73.3, clipA: [300, 885], clipB: [885, 1500] },
  stackIn: { k: 3.25, cz: -26, cy: -46, dyA: 120, dyB: -73.3, clipA: [300, 885], clipB: [885, 1500] },
};
const mixCam = (A, B, u) => ({ ...A, k: Math.exp(lerp(Math.log(A.k), Math.log(B.k), u)), cz: lerp(A.cz, B.cz, u), cy: lerp(A.cy, B.cy, u) });
/** piecewise camera keys [[t, CAM], ...] with eased moves */
function camKeys(t, ks) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) return mixCam(ks[i - 1][1], ks[i][1], easeInOut((t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0])));
  return ks[ks.length - 1][1];
}
export const lerpP = (A, B, u) => Object.fromEntries(Object.keys(A).map((k) => [k, lerp(A[k], B[k] ?? A[k], u)]));
export const ST = STATES;
/** piecewise state keys: [[t, STATE], ...] with eased transitions (hold between equal neighbours) */
export function stateKeys(t, ks) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) return lerpP(ks[i - 1][1], ks[i][1], easeInOut((t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0])));
  return ks[ks.length - 1][1];
}

// ---------------------------------------------------------------- morph schedules
// APDI: reference → Class II tendency (lower APDI) on «второму» → Class III tendency (higher) on «третьему» → reference
export const APDI_KEYS = [[T.below - 0.1, ST.REF], [T.second + 0.15, ST.APDI_II], [T.above - 0.25, ST.APDI_II], [T.third + 0.2, ST.APDI_III], [lineEnd(2) - 0.05, ST.APDI_III], [16.45, ST.REF]];
// ODI: same APDI, mandibular rotation: low ODI on «открытому», high ODI on «глубокому», back to the reference
export const ODI_KEYS = [[T.low3 + 0.2, ST.REF], [T.open3 + 0.25, ST.ODI_LO], [T.high3 - 0.2, ST.ODI_LO], [T.deep3 + 0.25, ST.ODI_HI], [lineEnd(3) - 0.15, ST.ODI_HI], [26.95, ST.REF]];
// scene markers
export const HOOK = [0, 5.35];
export const CMP = [34.6, 45.9];       // scene 05 comparison (the two hook skulls return)
export const SUM5 = [T.same5 + 0.05, T.cf5 + 0.35];   // ODI + APDI → CF counts up on both, reaching 155° together
export const PAUSE5 = [SUM5[1], T.diff5 - 0.05];       // short visual pause before the reveal

/** 3D layer opacity (fades through the identical brand background at the hard cuts, dims behind charts) */
export function layerAlpha(t) {
  const dip = (a, w = 0.3) => Math.min(1, smooth(Math.abs(t - a) / w));
  let a = Math.min(dip(HOOK[1]), dip(CMP[0]), dip(CMP[1]));
  a *= lerp(1, 0.55, win(t, T.helps - 0.2, T.below - 0.05, 0.5, 0.5));    // translucent bone while the APDI angles are built
  a *= lerp(1, 0.55, win(t, T.shows3 - 0.2, T.low3 + 0.1, 0.5, 0.5));     // translucent bone while the ODI angles are built
  a *= lerp(1, 0.16, win(t, 26.75, CMP[0] + 0.05, 0.6, 0.2));            // combination factor: formula in front of the dimmed skull
  a *= lerp(1, 0.08, win(t, CMP[1] - 0.05, DURATION + 1, 0.4, 0.1));      // cheat sheet
  return a;
}

export function stateAt(t) {
  const skulls = [];
  let cam;
  if (t < HOOK[1] || (t >= CMP[0] && t < CMP[1])) {   // 01 hook / 05 comparison — patient A (top) and B (bottom), same scale
    const hook = t < HOOK[1];
    cam = hook ? camKeys(t, [[0, CAM.stack], [HOOK[1], CAM.stackIn]]) : camKeys(t, [[CMP[0], CAM.stackIn], [CMP[0] + 1.2, CAM.stack]]);
    const S = cam;
    skulls.push({ P: ST.PA, z: 0, y: S.dyA, role: 'A', clip: S.clipA }, { P: ST.PB, z: 0, y: S.dyB, role: 'B', clip: S.clipB });
  } else {
    cam = camKeys(t, [[HOOK[1], CAM.full], [6.6, CAM.ceph], [CMP[0], CAM.ceph], [CMP[1], CAM.ceph], [CMP[1] + 1.0, CAM.full]]);
    let P = ST.REF;
    if (t > APDI_KEYS[0][0] && t < APDI_KEYS[5][0] + 0.05) P = stateKeys(t, APDI_KEYS);
    if (t > ODI_KEYS[0][0] && t < ODI_KEYS[5][0] + 0.05) P = stateKeys(t, ODI_KEYS);
    skulls.push({ P, z: 0, y: 0, role: 'single' });
  }
  return { t, cam, skulls, alpha: layerAlpha(t) };
}
