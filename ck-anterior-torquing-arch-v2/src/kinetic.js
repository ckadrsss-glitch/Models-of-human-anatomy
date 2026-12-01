// ============================================================================
//  Kinetic typography synchronised to the narration (pure functions of time; no DOM). Same engine as the series:
//  HEAR → READ → SEE — every keyword enters ON the spoken word (Scribe word timing), 95 → 100 % scale, opacity,
//  directional reveal, settling tracking and a short motion-blur trail; it holds for readability and leaves softly.
//  English scientific terms, Russian narration. No running subtitles.
//  Colours (V2 code): green = main stabilising SS arch, blue = active TMA and torque moment, orange = mechanical stop
//  and its reaction, red = risk for the cortical plate, yellow = CR, white = neutral.
// ============================================================================
import { W, S, OUTRO_T0, clamp01, smooth, easeOut } from './timeline.js';

export const KEYWORDS = [
  { id: 'cort', text: 'CORTICAL BONE', at: W.cort1, hold: W.retro1 - W.cort1 - 0.45, color: 'red', row: 0, dir: [0, -1], size: 84 },
  { id: 'retro', text: 'RETROINCLINATION', at: W.retro1, hold: 9.2 - W.retro1, color: 'white', row: 0, dir: [1, 0], size: 76 },
  { id: 'rootpos', text: 'ROOT POSITION', at: W.roots1, hold: 9.2 - W.roots1, color: 'white', row: 1, dir: [-1, 0], size: 70 },
  { id: 'protr', text: 'CROWN PROTRUSION', at: 14.15, hold: 1.85, color: 'red', row: 0, dir: [1, 0], size: 80 },
  { id: 'rctl', text: 'ROOT CONTROL?', at: 14.75, hold: 1.25, color: 'white', row: 1, dir: [-1, 0], size: 70 },
  { id: 'two', text: 'TWO-ARCH MECHANICS', at: W.two3, hold: W.main3 - W.two3 - 0.1, color: 'white', row: 0, dir: [0, -1], size: 74 },
  { id: 'ss', text: 'SS .019 × .025', at: W.main3, hold: W.stop3 - W.main3 - 0.35, color: 'green', row: 0, dir: [0, -1], size: 86 },
  { id: 'stop', text: 'MECHANICAL STOP', at: W.stop3, hold: W.omega3 - W.stop3 - 0.3, color: 'orange', row: 0, dir: [1, 0], size: 82 },
  { id: 'omega', text: 'OMEGA LOOP', at: W.omega3, hold: 27.0 - W.omega3, color: 'green', row: 0, dir: [-1, 0], size: 88 },
  { id: 'stab', text: 'ARCHWIRE STABILIZATION', at: W.stab3, hold: 27.0 - W.stab3, color: 'white', row: 1, dir: [1, 0], size: 56 },
  { id: 'tma', text: 'TMA .017 × .025', at: W.tma4, hold: W.cant4 - W.tma4 - 0.35, color: 'blue', row: 0, dir: [0, -1], size: 84 },
  { id: 'cant', text: 'CANTILEVER ARMS', at: W.cant4, hold: W.sys4 - W.cant4 - 0.35, color: 'blue', row: 0, dir: [1, 0], size: 80 },
  { id: 'fs', text: 'FORCES & MOMENTS', at: W.sys4, hold: 35.75 - W.sys4, color: 'blue', row: 0, dir: [-1, 0], size: 78 },
  { id: 'play', text: 'TORQUE PLAY', at: 35.95, hold: 1.25, color: 'white', row: 0, dir: [0, -1], size: 84 },
  { id: 'wall', text: 'SLOT-WALL CONTACT', at: 36.65, hold: 0.6, color: 'blue', row: 1, dir: [1, 0], size: 62 },
  { id: 'f50', text: 'F ≈ 50 gf', at: S.act[0] + 0.6, hold: 35.7 - S.act[0] - 0.6, color: 'white', row: 1, dir: [1, 0], size: 64 },
  { id: 'hook', text: 'HOOK ON THE MAIN ARCHWIRE', at: 37.45, hold: 1.9, color: 'blue', row: 0, dir: [0, -1], size: 58 },
  { id: 'fdm', text: 'F × d = M', at: S.forces + 0.25, hold: 42.1 - S.forces - 0.25, color: 'white', row: 0, dir: [0, -1], size: 92 },
  { id: 'calc', text: '50 × 25 = 1250 gf·mm', at: S.forces + 1.0, hold: 42.1 - S.forces - 1.0, color: 'blue', row: 1, dir: [1, 0], size: 58 },
  { id: 'next', text: 'WHAT HAPPENS NEXT?', at: W.most6 - 0.05, hold: 44.5 - W.most6, color: 'white', row: 0, dir: [0, -1], size: 74 },
  { id: 'tend', text: 'LABIAL CROWN TENDENCY', at: W.vest7, hold: W.limit7 - W.vest7 - 0.3, color: 'white', row: 0, dir: [1, 0], size: 62 },
  { id: 'stop2', text: 'MECHANICAL STOP', at: W.limit7, hold: W.move8 - W.limit7 - 0.3, color: 'orange', row: 0, dir: [-1, 0], size: 82 },
  { id: 'prt', text: 'PALATAL ROOT TORQUE', at: W.move8, hold: 54.2 - W.move8, color: 'blue', row: 0, dir: [0, -1], size: 70 },
  { id: 'cctl', text: 'CROWN CONTROL', at: W.ctrl9, hold: OUTRO_T0 - 0.15 - W.ctrl9, color: 'green', row: 0, dir: [1, 0], size: 82 },
  { id: 'rctl9', text: 'ROOT CONTROL', at: W.pos9, hold: OUTRO_T0 - 0.15 - W.pos9, color: 'blue', row: 1, dir: [-1, 0], size: 82 },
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
