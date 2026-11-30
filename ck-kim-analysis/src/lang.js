// Single-language film (Russian). Kept as an identity layer so the shared CK tools (render, audio, srt) work unchanged.
import { VOICE } from './voice.js';
import { DURATION } from './timeline.js';
export const LANG = 'ru';
export const VOICE_OUT = VOICE;
export const DURATION_OUT = DURATION;
export const warp = (t) => t;
export const unwarp = (t) => t;
