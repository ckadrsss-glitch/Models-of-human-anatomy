// Soundtrack builder — CK BIOMECHANICS · Steiner (PART=1|2).
//  1. Music bed: restrained cinematic medical ambient (no vocals, no percussion): detuned pads following MOD.CHORDS,
//     soft sub, airy shimmer.
//  2. Accents from MOD.ACCENTS ([time, 'tick'|'chime'|'sweep'|'whoosh'|'impact']), synchronised to the part timeline.
//  3. Voice-over (ElevenLabs «Принц Нури», MOD.VOICE clips) at VOICE[].start — natural speed, no tempo change.
//  4. Mix: bed ducked under the voice (sidechain), −15 LUFS integrated, true peak −1.5 dBTP.
// usage: PART=1 node tools/build_audio.mjs     outputs: assets/audio/{music,voiceover,mix}_p{PART}.m4a, build/*.wav
import fs from 'fs';
import { execFileSync } from 'child_process';
import { MOD, PART } from '../src/part.js';
const { VOICE, ACCENTS, CHORDS, OUTRO_T0, DURATION } = MOD;
const SUF = `_p${PART}`;
const SR = 48000, DUR = DURATION, N = Math.round(SR * DUR);
const L = new Float32Array(N), R = new Float32Array(N);
let seed = 7 + Number(PART); const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
const sm = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const env = (t, a, b, fi, fo) => Math.max(0, Math.min(1, (t - a) / fi, (b - t) / fo));
const VOIC = {
  Dm9: [73.42, [1, 1.5, 2, 2.4, 3.0, 4.5]], Bbmaj7: [58.27, [1, 1.5, 2, 2.52, 3.0, 3.78]],
  Fmaj9: [87.31, [1, 1.5, 2, 2.52, 3.0, 4.5]], Gm9: [98.0, [1, 1.5, 2, 2.4, 3.0, 4.5]],
};
const CH = CHORDS.map(([t, n]) => [t, VOIC[n]]);
const BED_END = OUTRO_T0 + 0.6;
for (let ci = 0; ci < CH.length; ci++) {
  const t0 = CH[ci][0], [root, iv] = CH[ci][1], t1 = ci + 1 < CH.length ? CH[ci + 1][0] : BED_END;
  const a0 = Math.max(0, t0 - 1.5), a1 = Math.min(DUR, t1 + 1.5);
  for (let i = Math.floor(a0 * SR); i < a1 * SR; i++) {
    const t = i / SR;
    const g = Math.min(sm((t - a0) / 2.6), 1 - sm((t - (t1 - 1.0)) / 2.5)) * env(t, 0, DUR, 0.6, 3) * 0.045;
    let l = 0, r = 0;
    iv.forEach((m, k) => {
      const f = root * m, amp = (k === 0 ? 1.1 : 0.55) * (0.7 + 0.3 * Math.sin(t * 0.31 + k * 1.7));
      l += Math.sin(2 * Math.PI * f * t + 0.6 * Math.sin(t * 0.21 + k)) * amp;
      r += Math.sin(2 * Math.PI * f * 1.0035 * t + 0.6 * Math.sin(t * 0.19 + k * 2)) * amp;
    });
    L[i] += l * g; R[i] += r * g;
  }
}
// ---- sub + air + shimmer
let a1 = 0, a2 = 0, s1 = 0, s2 = 0;
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const sub = Math.sin(2 * Math.PI * 36.71 * t) * 0.03 * env(t, 0, DUR, 2, 3);
  a1 += 0.018 * (rnd() - a1); a2 += 0.018 * (rnd() - a2);
  const air = 0.04 * env(t, 0, DUR, 2, 3);
  s1 += 0.35 * (rnd() - s1); s2 += 0.35 * (rnd() - s2);
  const sh = 0.006 * (0.5 + 0.5 * Math.sin(t * 1.3)) * env(t, 0, DUR, 3, 3);
  L[i] += sub + a1 * air + s1 * sh; R[i] += sub + a2 * air + s2 * sh;
}
// ---- muted pulse under the hook
for (let n = 0; ; n++) {
  const t0 = 0.1 + n * 0.3; if (t0 > (CH[1] ? Math.min(4.2, CH[1][0]) : 4.2)) break;
  const f = (n % 8 < 4) ? 196.0 : 174.6, g = 0.012;
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + 0.26) * SR); i++) {
    const u = i / SR - t0, e = Math.min(1, u / 0.02) * Math.exp(-u * 10);
    const s = Math.sin(2 * Math.PI * f * u) * e * g; L[i] += s * 0.9; R[i] += s;
  }
}
// ---- 2. accents
function tick(t0, f, gain, pan = 0) {
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + 0.5) * SR); i++) {
    const u = i / SR - t0, e = Math.exp(-u * 12) * Math.min(1, u * 600);
    const s = (Math.sin(2 * Math.PI * f * u) + 0.25 * Math.sin(4 * Math.PI * f * u)) * e * gain; L[i] += s * (1 - pan); R[i] += s * (1 + pan);
  }
}
function sweep(t0, d, f0, f1, gain) {
  let ph = 0;
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + d) * SR); i++) {
    const u = (i / SR - t0) / d, f = f0 * Math.pow(f1 / f0, u); ph += 2 * Math.PI * f / SR;
    const e = Math.sin(Math.PI * u) ** 2 * gain, s = Math.sin(ph) * e; L[i] += s * (1 - u * 0.5); R[i] += s * (0.5 + u * 0.5);
  }
}
function chime(t0, f, gain) { [1, 2.01, 3.03].forEach((m, k) => tick(t0 + k * 0.004, f * m, gain / (k + 1.5))); }
function whoosh(t0, d, gain) {
  let y1 = 0, y2 = 0;
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + d) * SR); i++) {
    const u = (i / SR - t0) / d, e = Math.sin(Math.PI * u) ** 2, c = 0.004 + 0.05 * u;
    y1 += c * (rnd() - y1); y2 += c * (y1 - y2); L[i] += y2 * e * gain * (1 - u * 0.6); R[i] += y2 * e * gain * (0.4 + u * 0.6);
  }
}
function impact(t0, gain) {      // soft low impact (sine drop) + bell
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + 2.2) * SR); i++) {
    const u = i / SR - t0, f = 70 * Math.exp(-u * 1.5) + 34, e = Math.exp(-u * 2.2) * Math.min(1, u * 300);
    const s = Math.sin(2 * Math.PI * f * u) * e * gain; L[i] += s; R[i] += s;
  }
  chime(t0 + 0.02, 587.33, gain * 0.5);
}
const BELLS = [659.25, 783.99, 880, 739.99, 987.8];
let kc = 0;
for (const [t, kind] of [...ACCENTS].sort((a, b) => a[0] - b[0])) {
  if (t < 0 || t >= OUTRO_T0) continue;
  const k = kc++;
  if (kind === 'tick') tick(t, 987.8 + (k % 4) * 60, 0.026, -0.3 + (k % 3) * 0.3);
  else if (kind === 'chime') chime(t, BELLS[k % BELLS.length], 0.045);
  else if (kind === 'sweep') sweep(t, 0.5, 450, 900, 0.011);
  else if (kind === 'whoosh') whoosh(t - 0.3, 0.7, 0.18);
  else if (kind === 'impact') impact(t, 0.11);
}
// outro: soft D-major-add9 swell under the logo
for (let i = Math.floor(OUTRO_T0 * SR); i < N; i++) {
  const t = i / SR, g = sm((t - OUTRO_T0 - 0.2) / 0.6) * (1 - sm((t - (DUR - 1.0)) / 0.9)) * 0.05;
  let s = 0; [146.83, 220, 293.66, 369.99, 440].forEach((f, k) => { s += Math.sin(2 * Math.PI * f * t + k) * (k ? 0.6 : 1); });
  L[i] += s * g; R[i] += s * g * 0.96;
}
chime(OUTRO_T0 + 0.25, 587.33, 0.07); chime(OUTRO_T0 + 0.6, 880, 0.05);
// ---- write masters
function wav(path, Lc, Rc) {
  const n = Lc.length, buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, Lc[i])) * 32000), 44 + i * 4); buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, Rc[i])) * 32000), 46 + i * 4); }
  fs.writeFileSync(path, buf);
}
fs.mkdirSync('build', { recursive: true }); fs.mkdirSync('assets/audio', { recursive: true });
wav(`build/music${SUF}.wav`, L, R);
const ff = (args) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...args]);
const ext = process.argv[2];
if (ext) ff(['-i', ext, '-af', `apad,atrim=0:${DUR}`, '-ar', '48000', '-ac', '2', `build/voiceover${SUF}.wav`]);
else {
  const ins = VOICE.flatMap((v) => ['-i', v.file]);
  const ch = VOICE.map((v, i) => `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${Math.round(v.start * 1000)}|${Math.round(v.start * 1000)}[v${i}]`).join(';');
  ff([...ins, '-filter_complex', `${ch};${VOICE.map((_, i) => `[v${i}]`).join('')}amix=inputs=${VOICE.length}:normalize=0,apad,atrim=0:${DUR}[vo]`, '-map', '[vo]', `build/voiceover${SUF}.wav`]);
}
ff(['-i', `build/voiceover${SUF}.wav`, '-i', `build/music${SUF}.wav`, '-filter_complex',
  '[0:a]apad=pad_dur=4,loudnorm=I=-15:TP=-2:LRA=9,asplit=2[vo][sc];[1:a]apad=pad_dur=4,loudnorm=I=-25:TP=-5:LRA=12[bed];' +
  '[bed][sc]sidechaincompress=threshold=0.035:ratio=5:attack=20:release=380[duck];' +
  `[vo][duck]amix=inputs=2:normalize=0:duration=longest,apad=pad_dur=4,loudnorm=I=-15:TP=-1.5:LRA=11,apad,atrim=0:${DUR}[out]`,
  '-map', '[out]', '-ar', '48000', `build/mix${SUF}.wav`]);
ff(['-i', `build/music${SUF}.wav`, '-af', `apad=pad_dur=4,loudnorm=I=-25:TP=-5,atrim=0:${DUR}`, '-c:a', 'aac', '-b:a', '192k', `assets/audio/music${SUF}.m4a`]);
ff(['-i', `build/voiceover${SUF}.wav`, '-c:a', 'aac', '-b:a', '192k', `assets/audio/voiceover${SUF}.m4a`]);
ff(['-i', `build/mix${SUF}.wav`, '-c:a', 'aac', '-b:a', '192k', `assets/audio/mix${SUF}.m4a`]);
console.log(`assets/audio/{music,voiceover,mix}${SUF}.m4a  (${DUR} s)`);
