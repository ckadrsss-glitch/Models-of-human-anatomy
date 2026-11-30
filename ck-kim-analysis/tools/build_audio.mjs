// Soundtrack builder — Kim's analysis (ODI · APDI · CF).
//  1. Music bed: restrained cinematic medical ambient (no vocals, no percussion): evolving detuned pads, soft sub,
//     airy shimmer; a muted pulse under the two-patient comparison; breaths before «самое интересное» and the reveal.
//  2. Accents synchronised to src/timeline.js (planes, angles, changing values, ODI + APDI sum, CF = 155° ×2, reveal).
//  3. Voice-over (ElevenLabs «Принц Нури», assets/voice/v01…v06.mp3) at VOICE[].start.
//  4. Mix: bed ducked under the voice (sidechain), −15 LUFS integrated, true peak −1.5 dBTP.
// usage: node tools/build_audio.mjs        outputs: assets/audio/{music,voiceover,mix}.m4a, build/*.wav
import fs from 'fs';
import { execFileSync } from 'child_process';
import { T, APDI_KEYS, ODI_KEYS, HOOK, CMP, SUM5, OUTRO_T0 } from '../src/timeline.js';
import { LANG, VOICE_OUT as VOICE, DURATION_OUT, unwarp as U } from '../src/lang.js';
const SUF = LANG === 'en' ? '_en' : '', EN_TEMPO_ACTIVE = 1;
const SR = 48000, DUR = DURATION_OUT, N = Math.round(SR * DUR);
const L = new Float32Array(N), R = new Float32Array(N);
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
const sm = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const env = (t, a, b, fi, fo) => Math.max(0, Math.min(1, (t - a) / fi, (b - t) / fo));
const CH = [
  [0, [73.42, [1, 1.5, 2, 2.4, 3.0, 4.5]]],          // Dm9 — hook
  [5.35, [58.27, [1, 1.5, 2, 2.52, 3.0, 3.78]]],     // B♭maj7 — APDI
  [16.15, [87.31, [1, 1.5, 2, 2.52, 3.0, 4.5]]],     // Fmaj9 — ODI
  [26.55, [98.0, [1, 1.5, 2, 2.4, 3.0, 4.5]]],       // Gm9 — combination factor
  [34.6, [73.42, [1, 1.5, 2, 2.4, 3.0, 4.5]]],       // Dm9 — comparison
  [45.9, [58.27, [1, 1.5, 2, 2.52, 3.0, 3.78]]],     // B♭maj7 — takeaway
];
const breath = (t, c) => 0.8 * sm((t - (c - 0.8)) / 0.35) * (1 - sm((t - (c + 0.5)) / 0.4));
const thin = (t) => 1 - Math.max(breath(t, T.int4), breath(t, T.diff5));
for (let ci = 0; ci < CH.length; ci++) {
  const t0 = U(CH[ci][0]), [root, iv] = CH[ci][1], t1 = ci + 1 < CH.length ? U(CH[ci + 1][0]) : DUR;
  const a0 = Math.max(0, t0 - 1.5), a1 = Math.min(DUR, t1 + 1.5);
  for (let i = Math.floor(a0 * SR); i < a1 * SR; i++) {
    const t = i / SR;
    const g = Math.min(sm((t - a0) / 2.6), 1 - sm((t - (t1 - 1.0)) / 2.5)) * env(t, 0, DUR, 0.6, 3) * 0.045 * thin(t);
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
  const t = i / SR, th = thin(t);
  const sub = Math.sin(2 * Math.PI * 36.71 * t) * 0.03 * env(t, 0, DUR, 2, 3) * th;
  a1 += 0.018 * (rnd() - a1); a2 += 0.018 * (rnd() - a2);
  const air = 0.04 * env(t, 0, DUR, 2, 3) * th;
  s1 += 0.35 * (rnd() - s1); s2 += 0.35 * (rnd() - s2);             // bright noise, amplitude-modulated = shimmer
  const sh = 0.006 * (0.5 + 0.5 * Math.sin(t * 1.3)) * env(t, 0, DUR, 3, 3) * th;
  L[i] += sub + a1 * air + s1 * sh; R[i] += sub + a2 * air + s2 * sh;
}
// ---- muted pulse under the comparison (tension until SAME CF ≠ SAME PATTERN)
for (let n = 0; ; n++) {
  const ta = T.two5 + n * 0.3; if (ta > T.diff5 - 0.35) break;
  const t0 = U(ta), f = (n % 8 < 4) ? 196.0 : 174.6, g = 0.011 * sm((ta - T.two5) / 1.5);
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + 0.26) * SR); i++) {
    const u = i / SR - t0, e = Math.min(1, u / 0.02) * Math.exp(-u * 10);
    const s = Math.sin(2 * Math.PI * f * u) * e * g; L[i] += s * 0.9; R[i] += s;
  }
}
// ---- 2. accents
function tick(t0, f, gain, pan = 0) {
  t0 = U(t0);
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + 0.5) * SR); i++) {
    const u = i / SR - t0, e = Math.exp(-u * 12) * Math.min(1, u * 600);
    const s = (Math.sin(2 * Math.PI * f * u) + 0.25 * Math.sin(4 * Math.PI * f * u)) * e * gain; L[i] += s * (1 - pan); R[i] += s * (1 + pan);
  }
}
function toneOut(t0, f, gain) {   // output-clock tick (used for impact bells)
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + 0.5) * SR); i++) {
    const u = i / SR - t0, e = Math.exp(-u * 12) * Math.min(1, u * 600);
    const s = (Math.sin(2 * Math.PI * f * u) + 0.25 * Math.sin(4 * Math.PI * f * u)) * e * gain; L[i] += s; R[i] += s;
  }
}
function sweep(t0, d, f0, f1, gain) {
  t0 = U(t0);
  let ph = 0;
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + d) * SR); i++) {
    const u = (i / SR - t0) / d, f = f0 * Math.pow(f1 / f0, u); ph += 2 * Math.PI * f / SR;
    const e = Math.sin(Math.PI * u) ** 2 * gain, s = Math.sin(ph) * e; L[i] += s * (1 - u * 0.5); R[i] += s * (0.5 + u * 0.5);
  }
}
function chime(t0, f, gain) { [1, 2.01, 3.03].forEach((m, k) => tick(t0 + k * 0.004, f * m, gain / (k + 1.5))); }   // anim time (tick converts)
function whoosh(t0, d, gain) {
  t0 = U(t0);
  let y1 = 0, y2 = 0;
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + d) * SR); i++) {
    const u = (i / SR - t0) / d, e = Math.sin(Math.PI * u) ** 2, c = 0.004 + 0.05 * u;
    y1 += c * (rnd() - y1); y2 += c * (y1 - y2); L[i] += y2 * e * gain * (1 - u * 0.6); R[i] += y2 * e * gain * (0.4 + u * 0.6);
  }
}
function riser(t0, t1, gain) {
  t0 = U(t0); t1 = U(t1);
  let ph = 0, y = 0;
  for (let i = Math.floor(t0 * SR); i < Math.min(N, t1 * SR); i++) {
    const u = (i / SR - t0) / (t1 - t0), f = 120 * Math.pow(6, u); ph += 2 * Math.PI * f / SR;
    y += (0.01 + 0.2 * u) * (rnd() - y);
    const e = u * u * gain, s = (Math.sin(ph) * 0.5 + y) * e; L[i] += s; R[i] += s;
  }
}
function impact(t0, gain) {      // soft low impact (sine drop) + bell
  t0 = U(t0);
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + 2.2) * SR); i++) {
    const u = i / SR - t0, f = 70 * Math.exp(-u * 1.5) + 34, e = Math.exp(-u * 2.2) * Math.min(1, u * 300);
    const s = Math.sin(2 * Math.PI * f * u) * e * gain; L[i] += s; R[i] += s;
  }
  ICH.push([t0 + 0.02, gain]);
}
const ICH = [];
// scene transitions
[[HOOK[1] - 0.35, 0.9, 0.24], [16.0, 0.8, 0.18], [26.4, 0.9, 0.22], [CMP[0] - 0.35, 0.9, 0.26], [CMP[1] - 0.3, 0.9, 0.24]].forEach((w) => whoosh(...w));
// 01 triple hook (visible from frame 0)
tick(0.05, 659.25, 0.05); sweep(0.45, 0.6, 500, 950, 0.012);
[1.0, 1.35, 1.7].forEach((t, k) => chime(t, [783.99, 659.25, 880][k], 0.045)); tick(1.2, 698.5, 0.02);
// 02 APDI: landmarks, planes, three angles, formula, sagittal patterns
[6.0, 6.2, 6.75, 6.95, 7.45, 7.6, 8.05, 8.2].forEach((t, k) => tick(t, 1046.5 + (k % 4) * 60, 0.028, -0.3 + (k % 3) * 0.3));
[6.35, 7.1, 7.75, 8.35].forEach((t) => sweep(t, 0.5, 450, 900, 0.009));
[T.helps, T.sag2 - 0.1, T.jaws2 - 0.3].forEach((t, k) => chime(t + 0.3, [783.99, 739.99, 659.25][k], 0.04));
chime(T.jaws2, 880, 0.045);
APDI_KEYS.slice(1, 4).forEach(([t], k) => { sweep(t - 0.4, 0.6, k === 2 ? 700 : 400, k === 2 ? 400 : 700, 0.01); tick(t, 659.25 + k * 40, 0.025); });
// 03 ODI: mandibular plane, AB–MP angle, formula, vertical patterns
tick(T.odi + 0.1, 1046.5, 0.03); tick(T.odi + 0.3, 1108.7, 0.03); sweep(T.odi + 0.5, 0.6, 450, 850, 0.01);
chime(T.shows3 + 0.3, 783.99, 0.045); tick(T.vert3 + 0.3, 987.8, 0.025); chime(T.tend3, 880, 0.045);
ODI_KEYS.slice(1, 4).forEach(([t], k) => { sweep(t - 0.4, 0.6, k === 2 ? 700 : 400, k === 2 ? 400 : 700, 0.01); tick(t, 659.25 + k * 40, 0.025); });
// 04 combination factor: chips, sum, guide values
tick(T.int4 - 0.1, 880, 0.03); whoosh(T.add4, 0.8, 0.12); tick(T.odi4, 987.8, 0.035); tick(T.apdi4, 1046.5, 0.035);
chime(T.get4, 659.25, 0.05); riser(T.comb4 + 0.1, T.comb4 + 1.1, 0.025); impact(T.comb4 + 1.1, 0.07); chime(T.comb4 + 1.1, 880, 0.05);
[0, 0.12, 0.24].forEach((d, k) => tick(T.cf4 - 0.25 + d, 783.99 + k * 70, 0.028));
// 05 same CF ≠ same pattern
sweep(CMP[0] + 0.3, 0.6, 450, 900, 0.01); tick(CMP[0] + 0.7, 783.99, 0.025); tick(CMP[0] + 0.75, 698.5, 0.025);
riser(SUM5[0], SUM5[1], 0.03); impact(SUM5[1], 0.09); chime(SUM5[1], 783.99, 0.055); chime(SUM5[1] + 0.02, 1174.7, 0.03);
impact(T.diff5, 0.13); chime(T.diff5 + 0.05, 587.33, 0.06);
[T.ii5, T.deep5, T.iii5, T.open5].forEach((t, k) => tick(t, 739.99 + k * 30, 0.026));
// 06 takeaway: cards, highlights
[CMP[1] + 0.1, CMP[1] + 0.32, CMP[1] + 0.54].forEach((t, k) => tick(t, 783.99 + k * 90, 0.028));
[T.apdi6, T.odi6, T.cf6b].forEach((t, k) => chime(t, [659.25, 739.99, 880][k], 0.035));
tick(T.dx6, 587.33, 0.03);
// outro: soft D-major-add9 swell under the logo
const OT0 = U(OUTRO_T0);
for (let i = Math.floor((OT0 + 0.4) * SR); i < N; i++) {
  const t = i / SR, g = sm((t - OT0 - 0.4) / 0.8) * (1 - sm((t - (DUR - 1.6)) / 1.4)) * 0.05;
  let s = 0; [146.83, 220, 293.66, 369.99, 440].forEach((f, k) => { s += Math.sin(2 * Math.PI * f * t + k) * (k ? 0.6 : 1); });
  L[i] += s * g; R[i] += s * g * 0.96;
}
chime(OUTRO_T0 + 0.6, 587.33, 0.08); chime(OUTRO_T0 + 1.2, 880, 0.06);
for (const [t0, g] of ICH) [1, 2.01, 3.03].forEach((m, k) => toneOut(t0 + k * 0.004, 587.3 * m, g * 0.5 / (k + 1.5)));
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
  const ch = VOICE.map((v, i) => `[${i}:a]aresample=48000,aformat=channel_layouts=stereo${EN_TEMPO_ACTIVE !== 1 ? `,atempo=${EN_TEMPO_ACTIVE}` : ''},adelay=${Math.round(v.start * 1000)}|${Math.round(v.start * 1000)}[v${i}]`).join(';');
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
