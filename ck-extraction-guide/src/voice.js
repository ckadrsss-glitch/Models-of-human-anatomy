// Narration switch: Russian (default) or English (?lang=en in the player / renderer, FILM_LANG=en in node tools).
// Both languages share the same animation timeline; each has its own audio, word timings and output-time warp.
import * as RU from './voice_ru.js';
import * as EN from './voice_en.js';
import * as EN2 from './voice_en2.js';
const pick = () => {
  try { if (typeof process !== 'undefined' && process.env && process.env.FILM_LANG) return process.env.FILM_LANG; } catch (e) { /* browser */ }
  try { return new URLSearchParams(globalThis.location?.search || '').get('lang') || 'ru'; } catch (e) { return 'ru'; }
};
const p = pick();
export const LANG = p === 'en2' ? 'en2' : p === 'en' ? 'en' : 'ru';   // en2 = English HOOK OPTIMIZATION V2
const L = LANG === 'en2' ? EN2 : LANG === 'en' ? EN : RU;
export const V2 = LANG === 'en2';
export const { DURATION_OUT, ANIM_END, OUTRO_ANIM, ASK, KIM, VOICE, VOICE_OUT, WARP, w, toOut, toAnim } = L;
