// ============================================================================
//  Word-level timing of the narration (ElevenLabs Scribe transcription of the ORIGINAL clips
//  assets/voice_raw/*.mp3). Times are seconds in the original clip; the film plays every clip
//  time-stretched by TEMPO (pitch preserved), so absolute (film) time = VOICE[line].start + t / TEMPO.
// ============================================================================
import { VOICE, TEMPO } from './voice.js';

const R = (s) => s.trim().split(/\s+/).map((x) => { const [w, a, b] = x.split('|'); return [w, +a, +b]; });
export const WORDS = [
  R('Afraid|0|0.36 of|0.395|0.441 pushing|0.499|0.766 the|0.813|0.882 roots|0.917|1.138 through|1.173|1.37 the|1.405|1.474 labial|1.521|1.881 cortical|1.962|2.31 plate?|2.357|2.972'),
  R('The|0|0.151 incisors|0.209|0.708 are|0.743|0.836 retroclined,|0.871|1.556 and|1.591|1.73 their|1.765|1.892 roots|1.927|2.148 already|2.183|2.45 sit|2.496|2.682 right|2.752|2.961 against|2.995|3.239 the|3.262|3.332 labial|3.379|3.704 cortical|3.773|4.11 plate.|4.168|4.783'),
  R('How|0|0.174 do|0.209|0.267 you|0.302|0.372 correct|0.418|0.697 torque|0.743|1.022 without|1.045|1.335 unwanted|1.405|1.869 crown|1.916|2.148 protrusion?|2.194|3.019'),
  R('We|0|0.174 use|0.232|0.395 two-arch|0.43|0.778 mechanics.|0.813|1.579'),
  R('The|0|0.151 main|0.197|0.372 steel|0.418|0.673 archwire|0.731|1.138 bypasses|1.184|1.672 the|1.718|1.788 central|1.823|2.09 incisor|2.136|2.496 brackets|2.531|2.833 from|2.856|2.972 below,|3.019|3.402 creating|3.518|3.843 a|3.866|3.889 mechanical|3.936|4.331 stop.|4.389|4.853 Omega|5.364|5.724 loops|5.77|5.991 and|6.026|6.095 tie-backs|6.13|6.548 stabilize|6.571|7.047 the|7.082|7.152 system.|7.187|7.895'),
  R('The|0|0.151 second|0.197|0.453 wire|0.499|0.755 is|0.789|0.859 active,|0.906|1.37 made|1.544|1.718 of|1.741|1.788 TMA.|1.858|2.577 Its|3.019|3.193 long|3.262|3.483 cantilever|3.541|4.029 arms|4.098|4.377 build|4.435|4.644 the|4.667|4.737 required|4.783|5.201 system|5.236|5.515 of|5.561|5.608 forces|5.677|6.014 and|6.049|6.13 moments.|6.177|6.92'),
  R('But|0|0.174 the|0.197|0.267 most|0.313|0.511 interesting|0.557|0.94 part|0.998|1.219 comes|1.277|1.486 next.|1.544|2.183'),
  R('The|0|0.151 crown|0.197|0.441 tends|0.488|0.708 to|0.743|0.789 move|0.848|1.01 labially,|1.057|1.614 but|1.73|1.869 the|1.892|1.962 main|2.009|2.206 archwire|2.264|2.694 blocks|2.728|3.007 this|3.042|3.181 movement.|3.239|3.901'),
  R('So|0|0.163 the|0.209|0.279 movement|0.325|0.65 is|0.685|0.743 directed|0.789|1.138 mainly|1.196|1.474 to|1.521|1.579 the|1.637|1.707 root.|1.753|2.322'),
  R('One|0|0.186 wire|0.221|0.488 controls|0.522|0.871 the|0.917|0.987 crown.|1.01|1.382 The|1.556|1.672 other|1.718|1.858 controls|1.892|2.206 the|2.252|2.322 root.|2.357|2.926'),
];
const norm = (s) => s.toLowerCase().replace(/[^a-zа-яё]/g, '');
/** absolute (film) [start, end] of the nth word of `line` whose normalised text starts with `stem` */
export function wordTime(line, stem, nth = 0) {
  const st = norm(stem);
  const hits = WORDS[line].filter((w) => norm(w[0]).startsWith(st));
  const w = hits[nth];
  if (!w) throw new Error(`word "${stem}" not found in line ${line}`);
  return [VOICE[line].start + w[1] / TEMPO, VOICE[line].start + w[2] / TEMPO];
}
