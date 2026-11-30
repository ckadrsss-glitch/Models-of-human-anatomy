// ============================================================================
//  Timeline of «FIRST vs SECOND PREMOLAR EXTRACTIONS» (61 s, 30 fps). Every frame is a pure function of t.
//  All kinetic words and animation events are tied to the actual narration words (src/voice.js, ElevenLabs Scribe).
// ============================================================================
import { w, DURATION_OUT, ANIM_END, KIM, toOut, toAnim } from './voice.js';
export { toOut, toAnim };

// The film is authored in ANIMATION time (V1 timeline + the Kim block inserted at 44.0 s); the video and the audio run in
// OUTPUT time. src/voice.js → WARP maps one onto the other with an anchor on every narration word.
export const FPS = 30;
export const DURATION = DURATION_OUT;          // output duration (video, audio, player)
export const ANIM_DURATION = ANIM_END;
export const KLEN = KIM[1] - KIM[0];           // 20.6 s of animation time
export const OUTRO_T0 = 58.6 + KLEN;           // animation time

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
export const smoother = (x) => { const t = clamp01(x); return t * t * t * (t * (t * 6 - 15) + 10); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const ramp = (t, a, b) => smooth((t - a) / (b - a));
/** fade in over [a, a+fi], hold, fade out over [b−fo, b] */
export const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(ramp(t, a, a + fi), 1 - ramp(t, b - fo, b));
export const easeOutBack = (x) => { const t = clamp01(x), c = 1.6; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };

// ------------------------------------------------------------------ scenes
export const SC = {
  hook: [0, 5.2],
  principle: [5.2, 13.7],
  guide: [13.7, 26.0],
  midhook: [26.0, 28.6],
  factors: [28.6, 44.0],
  kim: [KIM[0], KIM[1]],
  resolve: [44.0 + KLEN, 53.6 + KLEN],
  sheet: [53.6 + KLEN, OUTRO_T0],
  outro: [OUTRO_T0, ANIM_END],
};
// Kim's-analysis block (animation time)
export const KIMT = { c1: [KIM[0], KIM[0] + 8.9], c2: [KIM[0] + 8.9, KIM[0] + 15.8], fin: [KIM[0] + 15.8, KIM[1]] };
export const SCENE_LIST = [
  ['01 Hook', 0], ['02 Principle', 5.2], ['03 Guide', 13.7], ['04 Class?', 26.0], ['05 Factors', 28.6], ['05D Kim · Class III', KIM[0]], ['06 Resolution', 44.0 + KLEN], ['07 Guide card', 53.6 + KLEN], ['Outro', OUTRO_T0],
].map(([n, t]) => [n, toOut(t)]);   // output time (player buttons)

// ------------------------------------------------------------------ word anchors (absolute film time)
export const WD = {
  fours: w('v1', 'четвёртые')[0], fives: w('v1', 'пятые')[0], same: w('v1', 'одинаковый')[0], deficit: w('v1', 'дефицит')[0],
  different: w('v1', 'разные')[0], goals: w('v1', 'цели')[0],
  retr: w('v2a', 'ретракция')[0], fours2: w('v2a', 'четвёртые')[0],
  mes: w('v2b', 'мезиализация')[0], seg: w('v2b', 'сегмента')[0], fives2: w('v2b', 'пятые')[0],
  g44: w('v3a', 'четыре')[0], g45: w('v3b', 'четыре')[0], g54: w('v3c', 'пять')[0], g55: w('v3d', 'пять')[0],
  bimax: w('v3a', 'бимаксиллярная')[0], camo2: w('v3b', 'камуфляж')[0], camo3: w('v3c', 'третьего')[0], minimal: w('v3d', 'минимальная')[0],
  classWord: w('v4', 'класс')[0], notAll: w('v4', 'далеко')[0],
  lips: w('v5a', 'протрузию')[0], cons4: w('v5a', 'четвёртые')[0],
  molars: w('v5b', 'мезиализация')[0], vert: w('v5b', 'вертикали')[0], cons5: w('v5b', 'пятые')[0],
  impa: w('v5c', 'impa')[0], retrLow: w('v5c', 'ретракции')[0], lower4: w('v5c', 'четвёртые')[0],
  k1class: w('k1', 'третьем')[0], k1hor: w('k1', 'горизонтальном')[0], k1caution: w('k1', 'осторожно')[0], k1extr: w('k1', 'удалению')[0],
  k1profile: w('k1', 'профиль')[0], k1depth: w('k1', 'глубину')[0], k1limits: w('k1', 'пределы')[0],
  k2vert: w('k2', 'вертикальном')[0], k2severe: w('k2', 'тяжёлом')[0], k2skel: w('k2', 'скелетном')[0], k2must: w('k2', 'обязательно')[0], k2surg: w('k2', 'ортогнатическую')[0],
  k3only: w('k3', 'только')[0], k3cf: w('k3', 'cf')[0], k3each: w('k3', 'каждый')[0], k3sep: w('k3', 'отдельно')[0],
  remember: w('v6', 'запомните')[0], notJust: w('v6', 'просто')[0], tooth: w('v6', 'зуб')[0], how: w('v6', 'как')[0],
  space: w('v6', 'пространство')[0], biomech: w('v6', 'биомеханика')[0], defines: w('v6', 'определяет')[0],
};

// ------------------------------------------------------------------ scene 03: four schemes, 3.0 s each
export const GUIDE = [
  { key: 'g44', t0: 13.7, word: WD.g44, titleT: WD.bimax },
  { key: 'g45', t0: 16.7, word: WD.g45, titleT: WD.camo2 },
  { key: 'g54', t0: 19.7, word: WD.g54, titleT: WD.camo3 },
  { key: 'g55', t0: 22.7, word: WD.g55, titleT: WD.minimal },
];
export const GUIDE_LEN = 3.0;

// ------------------------------------------------------------------ scene 05 sub-scenes
export const FAC = {
  A: [28.6, 32.8],
  B: [32.8, 37.9],
  C: [37.9, 44.0],
};
