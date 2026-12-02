// Soundtrack of the extraction film (licence-free, procedural — same engine as the CK series):
//  1. music bed: minimal cinematic pad + muted pulse (96 BPM), dips on the mid-video hook, resolves on the
//     resolution, calm under the guide card, outro chord;
//  2. sound design: extraction pops (click + metallic ping), closure glides, vector ticks, keyword ticks,
//     whooshes on view changes, logo chimes;
//  3. voice-over (ElevenLabs «Принц Нури», assets/voice/*.wav) placed at VOICE[].start;
//  4. mix: bed side-chain ducked under the voice, −15 LUFS integrated, true peak −1.5 dBTP.
// usage: node tools/build_audio.mjs → assets/audio/{music,sfx,voiceover,mix}.m4a
import fs from 'fs';
import { execFileSync } from 'child_process';
import { VOICE_OUT as VOICE } from '../src/voice.js';
import { DURATION, OUTRO_T0, SC, WD, GUIDE, FAC, KIMT, KLEN, toOut, toAnim, LANG, V2 } from '../src/timeline.js';
const AD = { ru: 'assets/audio', en: 'assets/audio_en', en2: 'assets/audio_en2' }[LANG], BD = { ru: 'build', en: 'build/en', en2: 'build/en2' }[LANG];
// event times are written in ANIMATION time and converted to output time (O) where the sound is placed
const O = toOut;

process.chdir(new URL('..', import.meta.url).pathname);
const SR = 48000, N = Math.round(SR * DURATION);
const mk = () => [new Float32Array(N), new Float32Array(N)];
const [ML, MR] = mk(), [XL, XR] = mk();
let seed = 11; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sm = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const add = (L, R, i, l, r = l) => { if (i >= 0 && i < N) { L[i] += l; R[i] += r; } };

// ------------------------------------------------------------------ music
const BPM = 96, beat = 60 / BPM;
const chords = [
  [0, 73.42, [1, 1.5, 2, 2.4, 3.0, 4.5]],          // Dm9    hook: 4s or 5s?
  [5.2, 58.27, [1, 1.5, 2, 2.52, 3.0, 3.78]],      // B♭maj7 principle
  [13.7, 49.0, [1, 1.5, 2, 2.4, 3.0, 4.5]],        // Gm9    guide
  [19.7, 55.0, [1, 1.5, 2, 2.67, 3.0, 3.56]],      // A7sus
  [26.0, 73.42, [1, 1.5, 2, 2.4, 3.0, 4.5]],       // Dm9    class is not enough
  [32.8, 58.27, [1, 1.5, 2, 2.52, 3.0, 3.78]],     // B♭maj7
  [37.9, 55.0, [1, 1.5, 2, 2.67, 3.0, 3.56]],      // A7sus
  [44.0, 73.42, [1, 1.2, 1.5, 2, 2.4, 3.0]],       // Dm(add9) Kim case 1 — caution
  [52.9, 55.0, [1, 1.5, 2, 2.67, 3.0, 3.56]],      // A7sus  case 2 — surgery
  [59.8, 58.27, [1, 1.5, 2, 2.52, 3.0, 3.78]],     // B♭maj7 each indicator
  [44.0 + KLEN, 49.0, [1, 1.5, 2, 2.4, 3.0, 4.5]],        // Gm9    resolution
  [49.5 + KLEN, 58.27, [1, 1.5, 2, 2.52, 3.0, 4.5]],      // B♭maj9
  [53.6 + KLEN, 73.42, [1, 1.5, 2, 2.25, 3.0, 4.0]],      // D add9 guide card + outro
].map(([t, r, v]) => [O(t), r, v]);
const chordAt = (t) => { let i = 0; while (i < chords.length - 1 && t >= chords[i + 1][0]) i++; return i; };
const HOLD = [25.75, 26.9];
const energy = (tOut) => { const t = toAnim(tOut); return 0.7 + 0.15 * sm((t - 5) / 2) + 0.15 * sm((t - 13.7) / 2) - 0.5 * (sm((t - HOLD[0]) / 0.3) - sm((t - HOLD[1]) / 1.0))
  - 0.08 * sm((t - 44) / 1) + 0.18 * sm((t - 52.9) / 1) - 0.1 * sm((t - 59.8) / 1) + 0.1 * sm((t - 44 - KLEN) / 2) - 0.3 * sm((t - 53.6 - KLEN) / 1.5); };
for (let i = 0; i < N; i++) {
  const t = i / SR, ci = chordAt(t), [, root, vo] = chords[ci];
  const nxt = chords[Math.min(ci + 1, chords.length - 1)];
  const xf = ci < chords.length - 1 ? sm((t - (nxt[0] - 1.4)) / 1.4) : 0;
  const g = sm(t / 0.3) * (1 - sm((t - (DURATION - 1.2)) / 1.2)) * 0.032 * energy(t);
  let l = 0, r = 0;
  for (const [rt, v, w] of [[root, vo, 1 - xf], [nxt[1], nxt[2], xf]]) {
    if (w < 1e-4) continue;
    v.forEach((k, j) => {
      const f = rt * k * 2, amp = (j === 0 ? 0.8 : 0.55) / (1 + j * 0.25) * (0.8 + 0.2 * Math.sin(t * 0.37 + j * 1.3));
      l += w * amp * Math.sin(2 * Math.PI * f * t + 0.6 * Math.sin(t * 0.21 + j));
      r += w * amp * Math.sin(2 * Math.PI * f * 1.0025 * t + 0.6 * Math.sin(t * 0.19 + j * 2));
    });
  }
  add(ML, MR, i, l * g, r * g);
}
function pluck(t0, f, d, gain, pan = 0) {
  let y = 0;
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + d) * SR); i++) {
    const u = i / SR - t0, e = Math.exp(-u * 14) * Math.min(1, u * 800);
    const s = (Math.sin(2 * Math.PI * f * u) + 0.35 * Math.sin(4 * Math.PI * f * u) + 0.12 * Math.sin(6 * Math.PI * f * u)) * e;
    y += 0.35 * (s - y);
    add(ML, MR, i, y * gain * (1 - pan), y * gain * (1 + pan));
  }
}
const arp = [0, 2, 1, 3, 2, 4, 1, 3];
for (let t = 0.05; t < O(OUTRO_T0); t += beat / 2) {
  const ta = toAnim(t);
  if (ta > HOLD[0] && ta < HOLD[1]) continue;
  if (ta > 53.6 + KLEN && Math.round((t - 0.05) / (beat / 2)) % 2) continue;
  const k = Math.round((t - 0.05) / (beat / 2));
  const [, root, vo] = chords[chordAt(t)];
  const f = root * 4 * vo[arp[k % 8] % vo.length] / (vo[arp[k % 8] % vo.length] > 3 ? 2 : 1);
  pluck(t, f, 0.5, 0.045 * energy(t) * (k % 2 ? 0.65 : 1), (k % 2 ? 0.25 : -0.25));
}
function sub(t0, f, gain) {
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + 1.2) * SR); i++) {
    const u = i / SR - t0, e = Math.exp(-u * 3.2) * Math.min(1, u * 200);
    add(ML, MR, i, Math.sin(2 * Math.PI * f * u) * e * gain);
  }
}
for (let t = O(5.2); t < O(53.6 + KLEN); t += beat * 2) { const ta = toAnim(t); if (ta > HOLD[0] - 0.3 && ta < HOLD[1]) continue; sub(t, chords[chordAt(t)][1], 0.08); }
function riser(t1, d, gain) {
  let y = 0;
  for (let i = Math.floor((t1 - d) * SR); i < Math.min(N, t1 * SR); i++) {
    const u = (i / SR - (t1 - d)) / d, c = 0.01 + 0.25 * u * u;
    y += c * (rnd() - y);
    add(ML, MR, i, y * gain * u * u, y * gain * u * u * 0.9);
  }
}
riser(O(HOLD[0] + 0.2), 1.5, 0.12); riser(O(52.9), 1.0, 0.07); riser(O(SC.resolve[0]), 1.2, 0.08); riser(O(SC.sheet[0]), 1.0, 0.07);

// ------------------------------------------------------------------ sound design
function whoosh(t0, d, gain) { t0 = O(t0);
  let y1 = 0, y2 = 0;
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + d) * SR); i++) {
    const u = (i / SR - t0) / d, e = Math.sin(Math.PI * u) ** 2, c = 0.004 + 0.05 * u;
    y1 += c * (rnd() - y1); y2 += c * (y1 - y2);
    add(XL, XR, i, y2 * e * gain * (1 - u * 0.6), y2 * e * gain * (0.4 + u * 0.6));
  }
}
/** metallic ping: inharmonic partials of a thin bar */
function ping(t0, f, gain, decay = 9) { t0 = O(t0);
  const parts = [[1, 1], [2.756, 0.5], [5.404, 0.28], [8.933, 0.12]];
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + 1.2) * SR); i++) {
    const u = i / SR - t0, a = Math.min(1, u * 2000);
    let s = 0; for (const [k, w] of parts) s += w * Math.sin(2 * Math.PI * f * k * u) * Math.exp(-u * decay * (0.7 + k * 0.25));
    add(XL, XR, i, s * a * gain);
  }
}
/** wire creak while bending: band-passed noise with a slowly gliding resonance */
function creak(t0, d, gain, f0 = 1800) { t0 = O(t0);
  let bp1 = 0, bp2 = 0;
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + d) * SR); i++) {
    const u = (i / SR - t0) / d, f = f0 * (1 + 0.25 * Math.sin(u * 7)), w = 2 * Math.PI * f / SR, q = 0.035;
    const x = rnd() * (0.4 + 0.6 * Math.abs(Math.sin(u * 60)));    // grainy friction
    bp1 += w * (x - bp1 - bp2 * q * 10); bp2 += w * bp1;
    add(XL, XR, i, bp2 * gain * Math.sin(Math.PI * u) * 0.6, bp2 * gain * Math.sin(Math.PI * u) * 0.6);
  }
}
function click(t0, gain, f = 3200) { t0 = O(t0);
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + 0.06) * SR); i++) {
    const u = i / SR - t0, e = Math.exp(-u * 160);
    add(XL, XR, i, (rnd() * 0.6 + Math.sin(2 * Math.PI * f * u)) * e * gain);
  }
}
function thud(t0, gain) { t0 = O(t0);
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + 0.9) * SR); i++) {
    const u = i / SR - t0, f = 72 * Math.exp(-u * 3), e = Math.exp(-u * 5) * Math.min(1, u * 400);
    add(XL, XR, i, Math.sin(2 * Math.PI * f * u) * e * gain);
  }
}
function tone(t0, f, d, gain, decay = 6) { t0 = O(t0);
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + d) * SR); i++) {
    const u = i / SR - t0, e = Math.exp(-u * decay) * Math.min(1, u * 300);
    add(XL, XR, i, (Math.sin(2 * Math.PI * f * u) + 0.25 * Math.sin(4 * Math.PI * f * u)) * e * gain);
  }
}
function tension(t0, d, gain) { t0 = O(t0);                 // activation: a soft rising sine "spring" tone
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + d) * SR); i++) {
    const u = (i / SR - t0) / d, f = 220 + 260 * u * u, e = Math.sin(Math.PI * Math.min(1, u * 1.1)) * 0.9;
    add(XL, XR, i, Math.sin(2 * Math.PI * f * (i / SR - t0)) * e * gain);
  }
}


function glide(t0, d, f0, f1, gain) { t0 = O(t0); for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + d) * SR); i++) { const u = (i / SR - t0) / d, f = f0 * Math.pow(f1 / f0, u), e = Math.sin(Math.PI * u) * gain; add(XL, XR, i, Math.sin(2 * Math.PI * f * (i / SR - t0)) * e); } }
/** extraction: soft click + metallic ping + short airy lift */
function pop(t0, g = 1) { click(t0, 0.12 * g, 2600); ping(t0 + 0.01, 1850, 0.035 * g, 10); whoosh(t0, 0.45, 0.12 * g); }
whoosh(0.0, 0.6, 0.4); thud(0.02, 0.12); tone(0.05, 293.66, 1.2, 0.016, 2.5);
[[5.15, 0.8, 0.3], [13.6, 0.9, 0.32], [16.6, 0.7, 0.24], [19.6, 0.7, 0.24], [22.6, 0.7, 0.24], [25.9, 1.0, 0.45], [28.55, 0.8, 0.3], [32.75, 0.8, 0.3],
 [37.85, 0.8, 0.3], [43.95, 0.9, 0.36], [KIMT.c1[1] - 0.1, 0.9, 0.32], [KIMT.fin[0] - 0.1, 0.8, 0.26], [SC.resolve[0] - 0.05, 0.9, 0.34], [SC.sheet[0] - 0.1, 1.0, 0.3], [OUTRO_T0 - 0.1, 1.3, 0.14]].forEach(([t, d, g]) => whoosh(t, d, g));
// hook keywords
tone(WD.fours, 880, 0.5, 0.014, 9); tone(WD.fives, 987.77, 0.5, 0.014, 9); tone(WD.same - 0.03, 1318.5, 0.3, 0.008, 14); tone(WD.different - 0.03, 1318.5, 0.3, 0.008, 14);
// principle: extractions, vectors, closure glides
pop(5.55); tone(6.25, 1567.98, 0.35, 0.012, 14); glide(6.3, 2.6, 520, 390, 0.008);
pop(9.5); tone(10.15, 1567.98, 0.35, 0.012, 14); glide(10.2, 2.7, 390, 520, 0.008);
tone(WD.retr - 0.04, 1975.5, 0.25, 0.007, 16); tone(WD.mes - 0.04, 1975.5, 0.25, 0.007, 16);
// guide: four schemes
for (const G of GUIDE) { pop(G.t0 + 0.38, 0.8); tone(G.word - 0.04, 1174.66, 0.4, 0.013, 10); glide(G.t0 + 0.9, 1.7, 480, 420, 0.006); }
// mid hook: stop + low hit
thud(26.0, 0.2); tone(26.02, 146.83, 1.6, 0.03, 2.2); tone(WD.notAll - 0.03, 587.33, 1.2, 0.018, 3);
// factors
pop(WD.lips + 0.15, 0.8); glide(WD.lips + 0.5, 1.9, 520, 400, 0.007); tone(WD.cons4 - 0.04, 1174.66, 0.4, 0.013, 10);
pop(WD.molars + 0.15, 0.8); glide(WD.molars + 0.3, 2.2, 400, 520, 0.007); tone(WD.vert - 0.04, 659.25, 0.6, 0.012, 6); tone(WD.cons5 - 0.04, 1174.66, 0.4, 0.013, 10);
pop(WD.impa + 0.15, 0.8); tone(WD.impa - 0.04, 1318.5, 0.4, 0.01, 10); glide(WD.retrLow + 0.1, 2.0, 520, 400, 0.007); tone(WD.lower4 - 0.04, 1174.66, 0.4, 0.013, 10);
// resolution
// Kim's analysis · Class III
for (const tw of [WD.k1class - 0.1, WD.k1class + 0.15, WD.k1class + 0.4, KIMT.c2[0] + 0.3, KIMT.c2[0] + 0.55, KIMT.c2[0] + 0.8]) tone(tw, 1318.5, 0.3, 0.008, 14);
tone(WD.k1caution - 0.05, 220, 1.4, 0.026, 2.4); tone(WD.k1caution - 0.03, 233.08, 1.3, 0.016, 2.6); thud(WD.k1caution - 0.05, 0.12);
pop(WD.k1extr + 0.25, 0.8); glide(WD.k1extr + 0.4, 2.4, 480, 380, 0.007); tone(WD.k1depth - 0.04, 659.25, 0.5, 0.01, 8);
tone(WD.k2vert - 0.04, 587.33, 0.5, 0.01, 8); tone(WD.k2severe - 0.04, 466.16, 0.6, 0.012, 6); glide(WD.k2skel - 0.1, 2.4, 400, 560, 0.007);
thud(WD.k2surg - 0.08, 0.2); tone(WD.k2surg - 0.06, 146.83, 1.8, 0.03, 2); tone(WD.k2surg, 440, 1.6, 0.018, 2.2);
tone(WD.k3only - 0.04, 1567.98, 0.3, 0.01, 12); tone(WD.k3each - 0.04, 880, 1.4, 0.018, 2.4); tone(WD.k3each, 1318.5, 1.2, 0.012, 2.6);
// resolution
pop(SC.resolve[0] + 0.65, 0.9); glide(SC.resolve[0] + 1.4, 3.4, 440, 440 * 1.12, 0.007);
tone(WD.notJust - 0.04, 1567.98, 0.3, 0.01, 12); tone(WD.space - 0.6, 1567.98, 0.3, 0.01, 12);
tone(WD.biomech - 0.03, 587.33, 2.2, 0.022, 1.6); tone(WD.biomech, 880, 2.0, 0.016, 1.8);
// guide card: rows tick
for (let k = 0; k < 13; k++) tone(SC.sheet[0] + 0.25 + k * 0.1, 1760 + (k % 3) * 220, 0.18, 0.004, 18);
// V2: hook accents (punch on «not necessarily», question rise), closing question
if (V2) {
  thud(WD.hNot - 0.03, 0.2); tone(WD.hNot - 0.02, 146.83, 1.0, 0.03, 3); whoosh(WD.hNot - 0.12, 0.35, 0.3);
  tone(WD.hSame2 - 0.03, 1318.5, 0.3, 0.008, 14); glide(WD.hWhich, 1.0, 520, 780, 0.008); tone(WD.hWhich - 0.03, 1567.98, 0.3, 0.01, 12);
  whoosh(SC.ask[0] - 0.1, 0.6, 0.25); tone(WD.qFirst - 0.03, 880, 0.6, 0.014, 6); tone(WD.qWhat - 0.03, 1174.66, 0.8, 0.016, 5);
}
// outro (logo)
tone(OUTRO_T0 + 0.55, 440, 2.4, 0.05, 1.6); tone(OUTRO_T0 + 0.57, 659.25, 2.4, 0.04, 1.6); tone(OUTRO_T0 + 1.15, 880, 1.8, 0.035, 1.8);

// ------------------------------------------------------------------ write + mix
function wav(path, Lc, Rc) {
  const n = Lc.length, buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { buf.writeInt16LE(Math.round(clamp(Lc[i], -1, 1) * 32000), 44 + i * 4); buf.writeInt16LE(Math.round(clamp(Rc[i], -1, 1) * 32000), 46 + i * 4); }
  fs.writeFileSync(path, buf);
}
fs.mkdirSync(BD, { recursive: true }); fs.mkdirSync(AD, { recursive: true });
wav(`${BD}/music.wav`, ML, MR); wav(`${BD}/sfx.wav`, XL, XR);
const ff = (args) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...args]);
const ins = VOICE.flatMap((v) => ['-i', v.file]);
const chains = VOICE.map((v, i) => `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${Math.round(v.start * 1000)}|${Math.round(v.start * 1000)}[v${i}]`).join(';');
ff([...ins, '-filter_complex', `${chains};${VOICE.map((_, i) => `[v${i}]`).join('')}amix=inputs=${VOICE.length}:normalize=0,apad,atrim=0:${DURATION}[vo]`, '-map', '[vo]', `${BD}/voiceover.wav`]);
ff(['-i', `${BD}/voiceover.wav`, '-i', `${BD}/music.wav`, '-i', `${BD}/sfx.wav`, '-filter_complex',
  `[0:a]loudnorm=I=-15:TP=-2:LRA=9,apad,atrim=0:${DURATION},asplit=2[vo][sc];` +
  '[1:a]loudnorm=I=-27:TP=-8:LRA=11[mu];[2:a]loudnorm=I=-24:TP=-5:LRA=14[fx];' +
  `[mu][fx]amix=inputs=2:normalize=0,apad,atrim=0:${DURATION}[bed];` +
  '[bed][sc]sidechaincompress=threshold=0.025:ratio=6:attack=12:release=380[duck];' +
  `[vo][duck]amix=inputs=2:normalize=0:duration=longest,loudnorm=I=-15:TP=-1.5:LRA=11,apad,atrim=0:${DURATION}[out]`,
  '-map', '[out]', '-ar', '48000', `${BD}/mix.wav`]);
for (const n of ['music', 'sfx', 'voiceover', 'mix']) ff(['-i', `${BD}/${n}.wav`, '-c:a', 'aac', '-b:a', '160k', `${AD}/${n}.m4a`]);
console.log(`${AD}/{music,sfx,voiceover,mix}.m4a (${LANG})`);
