// ============================================================================
//  Timeline of «FIRST vs SECOND PREMOLAR EXTRACTIONS» (61 s, 30 fps). Every frame is a pure function of t.
//  All kinetic words and animation events are tied to the actual narration words (src/voice.js, ElevenLabs Scribe).
// ============================================================================
import { w, DURATION_OUT, ANIM_END, OUTRO_ANIM, ASK, KIM, toOut, toAnim, LANG, V2 } from './voice.js';
export { toOut, toAnim, LANG, V2, ASK };

// The film is authored in ANIMATION time (V1 timeline + the Kim block inserted at 44.0 s); the video and the audio run in
// OUTPUT time. src/voice.js → WARP maps one onto the other with an anchor on every narration word.
export const FPS = 30;
export const DURATION = DURATION_OUT;          // output duration (video, audio, player)
export const ANIM_DURATION = ANIM_END;
export const KLEN = KIM[1] - KIM[0];           // 20.6 s of animation time
export const OUTRO_T0 = OUTRO_ANIM;            // animation time (58.6 + KLEN; V2: after the closing question)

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
  sheet: [53.6 + KLEN, ASK ? ASK[0] : OUTRO_T0],
  ask: ASK,
  outro: [OUTRO_T0, ANIM_END],
};
// Kim's-analysis block (animation time)
export const KIMT = { c1: [KIM[0], KIM[0] + 8.9], c2: [KIM[0] + 8.9, KIM[0] + 15.8], fin: [KIM[0] + 15.8, KIM[1]] };
export const SCENE_LIST = [
  ['01 Hook', 0], ['02 Principle', 5.2], ['03 Guide', 13.7], ['04 Class?', 26.0], ['05 Factors', 28.6], ['05D Kim · Class III', KIM[0]], ['06 Resolution', 44.0 + KLEN], ['07 Guide card', 53.6 + KLEN], ...(ASK ? [['Question', ASK[0]]] : []), ['Outro', OUTRO_T0],
].map(([n, t]) => [n, toOut(t)]);   // output time (player buttons)

// ------------------------------------------------------------------ word anchors (absolute film time)
// key: [segment, Russian stem, English stem] — the kinetic word appears on this spoken word
const STEMS = {
  fours: ['v1', 'четвёртые', 'fours'], fives: ['v1', 'пятые', 'fives'], same: ['v1', 'одинаковый', 'same'], deficit: ['v1', 'дефицит', 'deficit'],
  different: ['v1', 'разные', 'different'], goals: ['v1', 'цели', 'goals'],
  retr: ['v2a', 'ретракция', 'retraction'], fours2: ['v2a', 'четвёртые', 'fours'],
  mes: ['v2b', 'мезиализация', 'mesialization'], seg: ['v2b', 'сегмента', 'segment'], fives2: ['v2b', 'пятые', 'fives'],
  g44: ['v3a', 'четыре', 'four'], g45: ['v3b', 'четыре', 'four'], g54: ['v3c', 'пять', 'five'], g55: ['v3d', 'пять', 'five'],
  bimax: ['v3a', 'бимаксиллярная', 'bimaxillary'], camo2: ['v3b', 'камуфляж', 'class'], camo3: ['v3c', 'третьего', 'class'], minimal: ['v3d', 'минимальная', 'minimal'],
  classWord: ['v4', 'класс', 'class'], notAll: ['v4', 'далеко', 'isn'],
  lips: ['v5a', 'протрузию', 'lip'], cons4: ['v5a', 'четвёртые', 'fours'],
  molars: ['v5b', 'мезиализация', 'mesialization'], vert: ['v5b', 'вертикали', 'vertical'], cons5: ['v5b', 'пятые', 'fives'],
  impa: ['v5c', 'impa', 'impa'], retrLow: ['v5c', 'ретракции', 'retraction'], lower4: ['v5c', 'четвёртые', 'fours'],
  k1class: ['k1', 'третьем', 'class'], k1hor: ['k1', 'горизонтальном', 'horizontal'], k1caution: ['k1', 'осторожно', 'careful'], k1extr: ['k1', 'удалению', 'extractions'],
  k1profile: ['k1', 'профиль', 'profile'], k1depth: ['k1', 'глубину', 'overbite'], k1limits: ['k1', 'пределы', 'limits'],
  k2vert: ['k2', 'вертикальном', 'vertical'], k2severe: ['k2', 'тяжёлом', 'severe'], k2skel: ['k2', 'скелетном', 'skeletal'], k2must: ['k2', 'обязательно', 'always'], k2surg: ['k2', 'ортогнатическую', 'orthognathic'],
  k3only: ['k3', 'только', 'only'], k3cf: ['k3', 'cf', 'c-f'], k3each: ['k3', 'каждый', 'each'], k3sep: ['k3', 'отдельно', 'separately'],
  remember: ['v6', 'запомните', 'remember'], notJust: ['v6', 'просто', 'just'], tooth: ['v6', 'зуб', 'tooth'], how: ['v6', 'как', 'how'],
  space: ['v6', 'пространство', 'space'], biomech: ['v6', 'биомеханика', 'biomechanics'], defines: ['v6', 'определяет', 'defined'],
};
// HOOK OPTIMIZATION V2 (English): new hook / mid-hook / closing question words
const V2STEMS = {
  fours: ['v1', 'same'], fives: ['v1', 'not'], same: ['v1', 'same'], deficit: ['v1', 'crowding'], different: ['v1', 'not'], goals: ['v1', 'which'],
  classWord: ['v4', 'real'], notAll: ['v4', 'crowding'],
  hSame1: ['v1', 'same', 0], hCrowd: ['v1', 'crowding'], hSame2: ['v1', 'same', 1], hPlan: ['v1', 'plan'], hNot: ['v1', 'not'], hWhich: ['v1', 'which'], hExtract: ['v1', 'extract'],
  mWhat: ['v4', 'what'], mReal: ['v4', 'real'], mCrowd: ['v4', 'crowding'],
  qFirst: ['q', 'first'], qWhat: ['q', 'what'], qDecision: ['q', 'decision'],
};
export const WD = Object.fromEntries(Object.entries(STEMS).map(([k, [id, ru, en]]) => [k, (V2 && V2STEMS[k]) ? null : w(id, LANG === 'ru' ? ru : en)[0]]));
if (V2) for (const [k, [id, stem, n]] of Object.entries(V2STEMS)) WD[k] = w(id, stem, n || 0)[0];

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
