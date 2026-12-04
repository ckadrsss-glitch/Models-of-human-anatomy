// ============================================================================
//  Kim's analysis V2 (retention cut) — 45.3-second timeline. Every value is a pure function of time t,
//  so playback, scrubbing and export render identical frames. Visual events are anchored to the
//  spoken words (src/words.js) of the actual narration (src/voice.js).
//  Dramaturgy: clinical problem → curiosity → mechanism → second hook → clinical reveal → takeaway.
// ============================================================================
import { VOICE } from './voice.js';
import { WORDS } from './words.js';
import { STATES } from './states.js';

export const OUTRO_T0 = 44.3;          // 1-second brand outro
export const OUTRO_DUR = 1.0;
export const DURATION = 45.3;
export const FPS = 30;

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
  same1: W(1, 'одинаковый'), trg1: W(1, 'трг'), but1: W(1, 'но'), diff1: W(1, 'разные'), pat1: W(1, 'паттерны'), why1: W(1, 'почему'),
  kim2: W(2, 'кима'), three2: W(2, 'трём'), ind2: W(2, 'показателям'),
  apdi3: W(3, 'apdi'), sag3: W(3, 'сагиттальный'), pat3: W(3, 'паттерн'), low3: W(3, 'низкие'), ii3: W(3, 'второму'), cls3: W(3, 'классу'), high3: W(3, 'высокие'), iii3: W(3, 'третьему'),
  odi4: W(4, 'odi'), vert4: W(4, 'вертикальный'), pat4: W(4, 'паттерн'), low4: W(4, 'низкие'), open4: W(4, 'открытому'), high4: W(4, 'высокие'), deep4: W(4, 'глубокому'),
  sum5: W(5, 'сумма'), two5: W(5, 'двух'), forms5: W(5, 'образует'), comb5: W(5, 'combination'), fac5: W(5, 'factor'),
  but6: W(6, 'но'), err6: W(6, 'ошибиться'), same6: W(6, 'одинаковая'), sum6: W(6, 'сумма'), not6: W(6, 'не'), mean6: W(6, 'означает'), dx6: W(6, 'диагноз'),
  first7: W(7, 'первого'), tend7: W(7, 'тенденция'), ii7: W(7, 'второму'), deep7: W(7, 'глубокому'), second7: W(7, 'второго'), iii7: W(7, 'третьему'), open7: W(7, 'открытому'),
  so7: W(7, 'поэтому'), each7: W(7, 'каждый'), sep7: W(7, 'отдельно'),
  use8: W(8, 'используйте'), part8: W(8, 'часть'), cplx8: W(8, 'комплексной'), num8: W(8, 'цифр'),
};

// ---------------------------------------------------------------- scene boundaries
export const S1 = [0, 4.57];                 // triple hook — two patients
export const S2 = [S1[1], 7.82];             // context — hero model, three indices
export const S3 = [S2[1], 16.62];            // APDI
export const S4 = [S3[1], 24.0];             // ODI
export const S5 = [S4[1], 27.22];            // combination factor
export const S6 = [S5[1], 31.3];             // second hook — two patients return
export const S7A = [S6[1], T.second7 - 0.12];    // reveal: patient A full frame
export const S7B = [S7A[1], T.so7 - 0.12];       // reveal: patient B full frame
export const S7C = [S7B[1], 39.88];          // both: each index separately
export const S8 = [S7C[1], OUTRO_T0];        // takeaway table
export const SCENES = [
  { id: '01', name: 'Triple hook', t0: S1[0], t1: S1[1] },
  { id: '02', name: 'Context', t0: S2[0], t1: S2[1] },
  { id: '03', name: 'APDI', t0: S3[0], t1: S3[1] },
  { id: '04', name: 'ODI', t0: S4[0], t1: S4[1] },
  { id: '05', name: 'Combination factor', t0: S5[0], t1: S5[1] },
  { id: '06', name: 'Second hook', t0: S6[0], t1: S6[1] },
  { id: '07', name: 'Clinical reveal', t0: S7A[0], t1: S7C[1] },
  { id: '08', name: 'Takeaway', t0: S8[0], t1: S8[1] },
  { id: '09', name: 'Brand outro', t0: OUTRO_T0, t1: DURATION },
];
export const sceneAt = (t) => SCENES.find((s) => t >= s.t0 && t < s.t1) || SCENES[SCENES.length - 1];

// ---------------------------------------------------------------- cameras (film mm; N = origin, FH horizontal; yaw = orbit, deg)
export const CAM = {
  hero: { k: 4.7, cz: -38, cy: -52, yaw: 0 },
  hero34: { k: 4.3, cz: -30, cy: -46, yaw: 38 },
  apdiW: { k: 5.3, cz: -42, cy: -66, yaw: 0 },     // Po … Pog: FH, facial plane, A–B, PP
  apdiN: { k: 8.6, cz: -6, cy: -86, yaw: 0 },      // push-in on the jaws: the A–B relation
  odi: { k: 6.4, cz: -30, cy: -92, yaw: 0 },       // lower face: mandibular plane, AB–MP, ANS–Me
  dim: { k: 4.4, cz: -40, cy: -50, yaw: 0 },
  // two large faces stacked (hook, second hook, comparison): same scale; each skull rendered only inside its own band
  pair: { k: 3.5, cz: -19.7, cy: -40, yaw: 0, dyA: 148.7, dyB: -35.6, clipA: [240, 885], clipB: [885, 1530] },
  pairIn: { k: 3.62, cz: -17.5, cy: -40, yaw: 0, dyA: 148.7, dyB: -35.6, clipA: [240, 885], clipB: [885, 1530] },
  // single patient, full frame (reveal)
  focus: { k: 5.6, cz: -26, cy: -78, yaw: 0 },
  focusIn: { k: 6.0, cz: -22, cy: -82, yaw: 0 },
};
const mixCam = (A, B, u) => ({ ...A, k: Math.exp(lerp(Math.log(A.k), Math.log(B.k), u)), cz: lerp(A.cz, B.cz, u), cy: lerp(A.cy, B.cy, u), yaw: lerp(A.yaw || 0, B.yaw || 0, u) });
/** piecewise camera keys [[t, CAM], ...] with eased moves */
export function camKeys(t, ks) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) return mixCam(ks[i - 1][1], ks[i][1], easeInOut((t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0])));
  return ks[ks.length - 1][1];
}
export const lerpP = (A, B, u) => Object.fromEntries(Object.keys(A).map((k) => [k, lerp(A[k], B[k] ?? A[k], u)]));
export const ST = STATES;
export function stateKeys(t, ks) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) return lerpP(ks[i - 1][1], ks[i][1], easeInOut((t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0])));
  return ks[ks.length - 1][1];
}

// ---------------------------------------------------------------- morph schedules
// APDI: reference → Class II tendency («второму») → Class I reference → Class III tendency («третьему»)
export const APDI_KEYS = [[T.low3 + 0.1, ST.REF], [T.ii3 + 0.15, ST.APDI_II], [T.cls3 + 0.25, ST.APDI_II], [T.high3 + 0.1, ST.REF], [T.high3 + 0.4, ST.REF], [T.iii3 + 0.2, ST.APDI_III]];
// ODI: intermediate («паттерн») → open-bite tendency («открытому») → deep-bite tendency («глубокому»)
export const ODI_KEYS = [[T.low4 + 0.1, ST.REF], [T.open4 + 0.2, ST.ODI_LO], [T.high4 - 0.15, ST.ODI_LO], [T.deep4 + 0.2, ST.ODI_HI]];
export const APDI_LABELS = [[S3[0], 'REF'], [T.ii3 - 0.25, 'II'], [T.high3 - 0.25, 'I'], [T.iii3 - 0.25, 'III']];
export const ODI_LABELS = [[S4[0], 'INT'], [T.open4 - 0.25, 'OPEN'], [T.deep4 - 0.25, 'DEEP']];

/** 3D layer opacity (fades through the identical brand background at the cuts, dims behind charts) */
export function layerAlpha(t) {
  const dip = (a, w = 0.22) => Math.min(1, smooth(Math.abs(t - a) / w));
  let a = Math.min(dip(S1[1]), dip(S3[1], 0.2), dip(S6[0], 0.16), dip(S7A[1], 0.18), dip(S7B[1], 0.18));
  a *= lerp(1, 0.62, win(t, S3[0] + 0.3, T.low3 + 0.1, 0.5, 0.4));     // translucent bone while the APDI planes are built
  a *= lerp(1, 0.18, win(t, S5[0] - 0.05, S6[0] + 0.05, 0.35, 0.12));  // combination factor in front of the dimmed skull
  a *= lerp(1, 0.07, win(t, S8[0] - 0.05, DURATION + 1, 0.35, 0.1));   // takeaway table
  return a;
}

export function stateAt(t) {
  const skulls = [];
  let cam;
  const pair = t < S1[1] || (t >= S6[0] && t < S6[1]) || (t >= S7C[0] && t < S7C[1]);
  if (pair) {
    if (t < S1[1]) cam = camKeys(t, [[0, CAM.pair], [S1[1], CAM.pairIn]]);
    else if (t < S6[1]) cam = camKeys(t, [[S6[0], CAM.pairIn], [S6[1], CAM.pair]]);
    else cam = camKeys(t, [[S7C[0], CAM.pair], [S7C[1], CAM.pairIn]]);
    skulls.push({ P: ST.PA, z: 0, y: cam.dyA, role: 'A', clip: cam.clipA }, { P: ST.PB, z: 0, y: cam.dyB, role: 'B', clip: cam.clipB });
  } else if (t >= S7A[0] && t < S7B[1]) {             // reveal: one patient at a time, full frame
    const A = t < S7A[1], s = A ? S7A : S7B;
    cam = camKeys(t, [[s[0], CAM.focus], [s[1], CAM.focusIn]]);
    skulls.push({ P: A ? ST.PA : ST.PB, z: 0, y: 0, role: A ? 'FA' : 'FB' });
  } else {
    cam = camKeys(t, [[S2[0], CAM.hero34], [S2[1] - 0.15, CAM.hero], [S3[0] + 0.5, CAM.apdiW], [T.low3 - 0.2, CAM.apdiW], [T.ii3 + 0.2, CAM.apdiN],
      [S3[1], CAM.apdiN], [S4[0] + 0.5, CAM.odi], [S4[1], CAM.odi], [S5[0] + 0.6, CAM.dim], [S5[1], CAM.dim]]);
    let P = ST.REF;
    if (t > APDI_KEYS[0][0] && t < S3[1]) P = stateKeys(t, APDI_KEYS);
    if (t > ODI_KEYS[0][0] && t < S4[1] + 0.05) P = stateKeys(t, ODI_KEYS);
    if (t >= S4[1] + 0.05 && t < S5[1]) P = stateKeys(t, [[S4[1] + 0.05, ST.ODI_HI], [S5[0] + 0.8, ST.REF]]);
    skulls.push({ P, z: 0, y: 0, role: 'single' });
  }
  return { t, cam, skulls, alpha: layerAlpha(t) };
}
