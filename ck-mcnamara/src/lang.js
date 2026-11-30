// ============================================================================
//  Language layer. The film is authored once on the "animation clock" (the Russian V2 timeline,
//  0–149 s, src/timeline.js). A language version only changes the OUTPUT clock:
//    • RU — identity (output = animation).
//    • EN — each narration line gets its own slot sized to the English clip; inside a slot the
//      animation is warped piecewise-linearly so that every word-anchored event (T.*) lands on the
//      onset of the corresponding English word. Pauses between lines keep their Russian length.
//  warp(tOut) → tAnim, unwarp(tAnim) → tOut. Select with ?lang=en (browser) or FILM_LANG=en (Node).
// ============================================================================
import { VOICE as VOICE_RU } from './voice.js';
import { VOICE_EN } from './voice_en.js';
import { WORDS_EN } from './words_en.js';
import { T, DURATION as ANIM_DURATION } from './timeline.js';

const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('lang') : globalThis.process?.env?.FILM_LANG;
export const LANG = q === 'en' ? 'en' : 'ru';

// T key → [line (1-based), English word, nth]. Words of ≤ 2 letters match exactly, longer ones by prefix.
export const ANCHORS_EN = {
  same: [1, 'same'], why: [1, 'why'], chin: [1, 'chin'], pron: [1, 'prominent'], retro: [1, 'retrognathic'],
  mcn: [2, 'mcnamara'],
  soft: [3, 'soft'], nasolab: [3, 'nasolabial'], lip: [3, 'upper'], dep3: [3, 'depend'], inc3: [3, 'incisors'], nose3: [3, 'nose'], thick3: [3, 'thickness'], pos3: [3, 'position'],
  fh: [4, 'frankfort'], po: [4, 'porion'], or: [4, 'orbitale'], na: [4, 'nasion'], perp: [4, 'perpendicular'],
  a5: [5, 'a'], line5: [5, 'line'], sag5: [5, 'sagittal'], pos5: [5, 'position', 1], plus5: [5, 'plus'], minus5: [5, 'minus'],
  size6: [6, 'size'], pos6: [6, 'position'], not6: [6, 'not'],
  eff7: [7, 'effective'], mid7: [7, 'midface'], co7: [7, 'condylion'], a7: [7, 'a'], mand7: [7, 'mandibular'], co7b: [7, 'condylion', 1], gn7: [7, 'gnathion'],
  sub8: [8, 'subtract'], prop8: [8, 'proportional'],
  exp9: [9, 'expected'], len9: [9, 'length'], lafh9: [9, 'lower'], size9: [9, 'size'],
  same10: [10, 'same'], inc10: [10, 'increase'], back10: [10, 'backward'], dec10: [10, 'decrease'], fwd10: [10, 'forward'],
  int11: [11, 'interesting'], not11: [11, 'not'], short11: [11, 'shorter'], chg11: [11, 'changed'], orient11: [11, 'orientation'],
  ans12: [12, 'a-n-s'], mp12: [12, 'mandibular'], axis12: [12, 'facial'],
  pog13: [13, 'pogonion'], np13: [13, 'nasion'], neg13: [13, 'negative'], micro13: [13, 'micrognathia'],
  u14: [14, 'upper'], perp14: [14, 'perpendicular'], a14: [14, 'a', 1], cls14: [14, 'classic'], val14: [14, 'four'],
  tooth15: [15, 'tooth'], jaw15: [15, 'jaw'], diff15: [15, 'different'],
  l16: [16, 'lower'], apog16: [16, 'a'], val16: [16, 'one'], line16: [16, 'line', 1], shift16: [16, 'moves'],
  v17: [17, 'vertical'], exp17: [17, 'exposure'], ob17: [17, 'overbite'], op17: [17, 'occlusal'],
  air18: [18, 'assess'], up18: [18, 'upper'], lo18: [18, 'lower'], d2_18: [18, 'two'], dx18: [18, 'diagnosis'],
  size19: [19, 'size'], pos19: [19, 'spatial'], vert19: [19, 'vertical'], comp19: [19, 'dentoalveolar'], plan19: [19, 'plan'], num19: [19, 'numbers'], und19: [19, 'understanding'],
  which20: [20, 'which'], next20: [20, 'break'],
};
const norm = (s) => s.toLowerCase().replace(/[.,?!:;"«»]/g, '');
export function wordEN(line, stem, nth = 0) {
  const ws = WORDS_EN[line - 1].filter(([w]) => { const n = norm(w); return stem.length <= 2 ? n === stem : n.startsWith(stem); });
  if (!ws[nth]) throw new Error(`EN word ${stem} not in line ${line}`);
  return ws[nth][1];
}

const MIN_SLOT = 0.85;   // a line slot is never shorter than 85 % of the Russian line (animation never runs > 1.18× faster)
const SPD_MIN = 0.25, SPD_MAX = 2.2;
function buildEN() {
  const knots = [[0, 0]], voice = [], dropped = [];
  let out = 0, prevEndRU = 0;
  VOICE_RU.forEach((ru, i) => {
    const s = ru.start, e = ru.start + ru.dur, en = VOICE_EN[i];
    const o0 = out + (s - prevEndRU), o1 = o0 + Math.max(en.dur, MIN_SLOT * ru.dur);
    voice.push({ ...en, start: +o0.toFixed(3) });
    const inner = Object.entries(ANCHORS_EN).filter(([, a]) => a[0] === i + 1)
      .map(([k, [ln, w, n]]) => [T[k], o0 + wordEN(ln, w, n), k]).sort((a, b) => a[0] - b[0]);
    // accept an anchor only if the animation speed (anim s per output s) stays within [SPD_MIN, SPD_MAX]
    // both from the previous knot and onward to the end of the slot
    const ok = (a, b) => { const da = b[0] - a[0], dout = b[1] - a[1]; return da > 0.04 && dout > 0.04 && da / dout >= SPD_MIN && da / dout <= SPD_MAX; };
    knots.push([s, o0]);
    for (const p of inner) {
      if (ok(knots[knots.length - 1], p) && ok(p, [e, o1])) knots.push([p[0], p[1]]);
      else dropped.push(p[2]);
    }
    knots.push([e, o1]);
    out = o1; prevEndRU = e;
  });
  const end = out + (ANIM_DURATION - prevEndRU);
  knots.push([ANIM_DURATION, end]);
  return { knots, voice, duration: +end.toFixed(3), dropped };
}
const EN = LANG === 'en' ? buildEN() : null;

export const DURATION_OUT = EN ? EN.duration : ANIM_DURATION;
export const VOICE_OUT = EN ? EN.voice : VOICE_RU;
export const KNOTS = EN ? EN.knots : null;
export const DROPPED = EN ? EN.dropped : [];

function interp(t, from, to) {
  const K = EN.knots;
  if (t <= K[0][from]) return K[0][to];
  for (let i = 1; i < K.length; i++) if (t <= K[i][from]) {
    const a = K[i - 1], b = K[i];
    return a[to] + (t - a[from]) * (b[to] - a[to]) / (b[from] - a[from]);
  }
  return K[K.length - 1][to];
}
export const warp = (tOut) => (EN ? interp(tOut, 1, 0) : tOut);
export const unwarp = (tAnim) => (EN ? interp(tAnim, 0, 1) : tAnim);
