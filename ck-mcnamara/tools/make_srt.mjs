// Writes docs/voiceover_ru.srt from VOICE (src/voice.js). Subtitles are NOT burned into the exports.
import fs from 'fs';
import { VOICE } from '../src/voice.js';
const ts = (s) => { const ms = Math.round(s * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
fs.writeFileSync('docs/voiceover_ru.srt', VOICE.map((v, i) => `${i + 1}\n${ts(v.start)} --> ${ts(v.start + v.dur)}\n${v.text}\n`).join('\n'));
console.log('docs/voiceover_ru.srt');
