// Writes docs/voiceover_ru.srt (or docs/voiceover_en.srt with FILM_LANG=en) from the active narration.
// Subtitles are NOT burned into the exports.
import fs from 'fs';
import { LANG, VOICE_OUT as VOICE } from '../src/lang.js';
const ts = (s) => { const ms = Math.round(s * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
const out = `docs/voiceover_${LANG}.srt`;
fs.writeFileSync(out, VOICE.map((v, i) => `${i + 1}\n${ts(v.start)} --> ${ts(v.start + v.dur)}\n${v.text}\n`).join('\n'));
console.log(out);
