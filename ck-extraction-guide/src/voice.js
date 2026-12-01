// Narration switch: Russian (default) or English (?lang=en in the player / renderer, FILM_LANG=en in node tools).
// Both languages share the same animation timeline; each has its own audio, word timings and output-time warp.
import * as RU from './voice_ru.js';
import * as EN from './voice_en.js';
const pick = () => {
  try { if (typeof process !== 'undefined' && process.env && process.env.FILM_LANG) return process.env.FILM_LANG; } catch (e) { /* browser */ }
  try { return new URLSearchParams(globalThis.location?.search || '').get('lang') || 'ru'; } catch (e) { return 'ru'; }
};
export const LANG = pick() === 'en' ? 'en' : 'ru';
const L = LANG === 'en' ? EN : RU;
export const { DURATION_OUT, ANIM_END, KIM, VOICE, VOICE_OUT, WARP, w, toOut, toAnim } = L;
