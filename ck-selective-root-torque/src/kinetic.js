// ============================================================================
//  Kinetic typography synchronised to the narration (pure functions of time; no DOM). Same engine as the series:
//  HEAR → READ → SEE — every keyword enters ON the spoken word (Scribe word timing), 95 → 100 % scale, opacity,
//  directional reveal, settling tracking and a short motion-blur trail; it holds for readability and leaves softly.
//  English scientific terms, Russian narration. No running subtitles.
//  Colours follow the biomechanical code of the film: orange = mechanical stop & its reaction, blue = active moment
//  and root movement, red = risk for the cortical plate, white = neutral.
// ============================================================================
import { W, clamp01, smooth, easeOut } from './timeline.js';

export const KEYWORDS = [
  { id: 'cort', text: 'CORTICAL BONE', at: W.cort1, hold: W.retro1 - W.cort1 - 0.45, color: 'red', row: 0, dir: [0, -1], size: 84 },
  { id: 'retro', text: 'RETROCLINATION', at: W.retro1, hold: 8.25 - W.retro1, color: 'white', row: 0, dir: [1, 0], size: 82 },
  { id: 'rootpos', text: 'ROOT POSITION', at: W.roots1, hold: 8.25 - W.roots1, color: 'white', row: 1, dir: [-1, 0], size: 70 },
  { id: 'protr', text: 'CROWN PROTRUSION', at: W.protr2, hold: 18.0 - W.protr2, color: 'red', row: 0, dir: [1, 0], size: 80 },
  { id: 'rctl', text: 'ROOT CONTROL?', at: W.corr2, hold: 18.0 - W.corr2, color: 'white', row: 1, dir: [-1, 0], size: 70 },
  { id: 'ss', text: 'SS .017 × .025', at: W.main3, hold: 23.55 - W.main3, color: 'white', row: 0, dir: [0, -1], size: 86 },
  { id: 'stop', text: 'MECHANICAL STOP', at: W.stop3, hold: W.distal3 - W.stop3 - 0.35, color: 'orange', row: 0, dir: [1, 0], size: 82 },
  { id: 'cinch', text: 'CINCH-BACK', at: W.distal3, hold: 28.7 - W.distal3, color: 'orange', row: 0, dir: [-1, 0], size: 88 },
  { id: 'tma', text: 'TMA .019 × .025', at: W.tma4, hold: W.act4 - W.tma4 - 0.4, color: 'blue', row: 0, dir: [0, -1], size: 84 },
  { id: 'act', text: 'ACTIVATION', at: W.act4, hold: 38.55 - W.act4, color: 'blue', row: 0, dir: [1, 0], size: 86 },
  { id: 'torque', text: 'TORQUE', at: W.slots4, hold: 38.55 - W.slots4, color: 'blue', row: 1, dir: [-1, 0], size: 76 },
  { id: 'moment', text: 'MOMENT', at: W.moment5, hold: 44.45 - W.moment5, color: 'blue', row: 0, dir: [0, -1], size: 92 },
  { id: 'cctl5', text: 'CROWN CONTROL', at: W.limit5, hold: 44.45 - W.limit5, color: 'orange', row: 1, dir: [1, 0], size: 72 },
  { id: 'prt', text: 'PALATAL ROOT TORQUE', at: W.moment6, hold: W.pal6 - W.moment6 - 0.4, color: 'blue', row: 0, dir: [1, 0], size: 70 },
  { id: 'rmov', text: 'ROOT MOVEMENT', at: W.pal6, hold: 53.55 - W.pal6, color: 'blue', row: 0, dir: [0, -1], size: 84 },
  { id: 'cctl7', text: 'CROWN CONTROL', at: W.ctrl7, hold: 57.05 - W.ctrl7, color: 'orange', row: 0, dir: [1, 0], size: 82 },
  { id: 'rctl7', text: 'ROOT CONTROL', at: W.pos7, hold: 57.05 - W.pos7, color: 'blue', row: 1, dir: [-1, 0], size: 82 },
];
export const KW = Object.fromEntries(KEYWORDS.map((k) => [k.id, k]));

const PRE = 0.06;          // enters just before the vowel onset, so it reads "on" the word
const IN = 0.3, OUT = 0.35;
function envelope(t, t0, t1, out) {
  if (t < t0 || t > t1 + out) return null;
  const a = Math.min(smooth((t - t0) / IN), 1 - smooth((t - t1) / out));
  const e = easeOut((t - t0) / 0.55);
  return {
    alpha: a, scale: 0.95 + 0.05 * e, reveal: easeOut((t - t0) / 0.45), tracking: 10 * (1 - e) + 3,
    drift: 22 * (1 - e) + 8 * smooth((t - t1) / out), blur: clamp01(1 - (t - t0) / 0.3), accent: 1 - smooth((t - t0 - 0.35) / 0.5),
  };
}
export function keywordState(k, t) { return envelope(t, k.at - PRE, k.at + k.hold, k.out ?? OUT); }
