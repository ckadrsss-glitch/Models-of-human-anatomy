// Soundtrack builder (licence-free, procedural — same engine as the series), synchronised to src/timeline.js:
//  1. music bed — minimal cinematic / technological, no vocals (Dm9 → B♭maj7 → Gm9 → A7sus → Dm9 → B♭maj9 → D),
//     muted pulse (100 BPM), the pulse stops on the second hook ("А теперь самое интересное…"), resolve on the final;
//  2. sound design — wire installation creaks and clicks, tube insertion, activation tension, third-order "lock",
//     ligature clicks, stop contact tick, vector ticks, CR chime, root movement glide, logo chime, whooshes on cuts;
//  3. voice-over (ElevenLabs «Принц Нури», assets/voice/v01…v12.wav) placed at VOICE[].start;
//  4. mix — bed side-chain ducked under the voice, −15 LUFS integrated, true peak −1.5 dBTP.
// usage: node tools/build_audio.mjs   → assets/audio/{music,sfx,voiceover,mix}.m4a (+ build/*.wav)
import fs from 'fs';
import { execFileSync } from 'child_process';
import { VOICE } from '../src/voice.js';
import { DURATION, OUTRO_T0, S, W } from '../src/timeline.js';
import { KEYWORDS } from '../src/kinetic.js';

const SR = 48000, N = SR * DURATION;
const mk = () => [new Float32Array(N), new Float32Array(N)];
const [ML, MR] = mk(), [XL, XR] = mk();
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sm = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const add = (L, R, i, l, r = l) => { if (i >= 0 && i < N) { L[i] += l; R[i] += r; } };

// ------------------------------------------------------------------ music
const BPM = 100, beat = 60 / BPM;
const chords = [
  [0, 73.42, [1, 1.5, 2, 2.4, 3.0, 4.5]],          // Dm9    hook: thin cortical plate
  [12.62, 55.0, [1, 1.5, 2, 2.67, 3.0, 3.56]],     // A7sus  straight wire: protrusion
  [18.3, 58.27, [1, 1.5, 2, 2.52, 3.0, 3.78]],     // B♭maj7 SS base arch
  [28.9, 49.0, [1, 1.5, 2, 2.4, 3.0, 4.5]],        // Gm9    TMA active arch
  [38.7, 73.42, [1, 1.5, 2, 2.4, 3.0, 4.5]],       // Dm9    second hook
  [44.62, 55.0, [1, 1.5, 2, 2.67, 3.0, 3.56]],     // A7sus  force system
  [49.8, 58.27, [1, 1.5, 2, 2.52, 3.0, 4.5]],      // B♭maj9 root movement
  [53.68, 73.42, [1, 1.5, 2, 2.25, 3.0, 4.0]],     // D add9 final + outro
];
const chordAt = (t) => { let i = 0; while (i < chords.length - 1 && t >= chords[i + 1][0]) i++; return i; };
const HOLD = [S.freeze[0] - 0.2, W.moment5 - 0.3];
const energy = (t) => 0.62 + 0.14 * sm((t - 12.6) / 2) + 0.14 * sm((t - 18.3) / 3) - 0.45 * (sm((t - HOLD[0]) / 0.4) - sm((t - HOLD[1]) / 1.2))
  + 0.1 * sm((t - 44.6) / 2) - 0.2 * sm((t - 53.7) / 2);
for (let i = 0; i < N; i++) {
  const t = i / SR, ci = chordAt(t), [, root, vo] = chords[ci];
  const nxt = chords[Math.min(ci + 1, chords.length - 1)];
  const xf = ci < chords.length - 1 ? sm((t - (nxt[0] - 1.6)) / 1.6) : 0;
  const g = sm(t / 0.6) * (1 - sm((t - (DURATION - 1.5)) / 1.5)) * 0.032 * energy(t);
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
for (let t = 0.3; t < 56.8; t += beat / 2) {
  if (t > HOLD[0] && t < HOLD[1]) continue;              // the question: silence of the pulse
  if (t < 12.6 && Math.round((t - 0.3) / (beat / 2)) % 2) continue;
  const k = Math.round((t - 0.3) / (beat / 2));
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
for (let t = 18.3; t < 53.6; t += beat * 2) { if (t > HOLD[0] - 0.3 && t < HOLD[1]) continue; sub(t, chords[chordAt(t)][1], 0.085); }
function riser(t1, d, gain) {
  let y = 0;
  for (let i = Math.floor((t1 - d) * SR); i < Math.min(N, t1 * SR); i++) {
    const u = (i / SR - (t1 - d)) / d, c = 0.01 + 0.25 * u * u;
    y += c * (rnd() - y);
    add(ML, MR, i, y * gain * u * u, y * gain * u * u * 0.9);
  }
}
riser(HOLD[0], 1.6, 0.12); riser(S.move6[0], 1.6, 0.08); riser(53.68, 1.2, 0.08);

// ------------------------------------------------------------------ sound design
function whoosh(t0, d, gain) {
  let y1 = 0, y2 = 0;
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + d) * SR); i++) {
    const u = (i / SR - t0) / d, e = Math.sin(Math.PI * u) ** 2, c = 0.004 + 0.05 * u;
    y1 += c * (rnd() - y1); y2 += c * (y1 - y2);
    add(XL, XR, i, y2 * e * gain * (1 - u * 0.6), y2 * e * gain * (0.4 + u * 0.6));
  }
}
/** metallic ping: inharmonic partials of a thin bar */
function ping(t0, f, gain, decay = 9) {
  const parts = [[1, 1], [2.756, 0.5], [5.404, 0.28], [8.933, 0.12]];
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + 1.2) * SR); i++) {
    const u = i / SR - t0, a = Math.min(1, u * 2000);
    let s = 0; for (const [k, w] of parts) s += w * Math.sin(2 * Math.PI * f * k * u) * Math.exp(-u * decay * (0.7 + k * 0.25));
    add(XL, XR, i, s * a * gain);
  }
}
/** wire creak while bending: band-passed noise with a slowly gliding resonance */
function creak(t0, d, gain, f0 = 1800) {
  let bp1 = 0, bp2 = 0;
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + d) * SR); i++) {
    const u = (i / SR - t0) / d, f = f0 * (1 + 0.25 * Math.sin(u * 7)), w = 2 * Math.PI * f / SR, q = 0.035;
    const x = rnd() * (0.4 + 0.6 * Math.abs(Math.sin(u * 60)));    // grainy friction
    bp1 += w * (x - bp1 - bp2 * q * 10); bp2 += w * bp1;
    add(XL, XR, i, bp2 * gain * Math.sin(Math.PI * u) * 0.6, bp2 * gain * Math.sin(Math.PI * u) * 0.6);
  }
}
function click(t0, gain, f = 3200) {
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + 0.06) * SR); i++) {
    const u = i / SR - t0, e = Math.exp(-u * 160);
    add(XL, XR, i, (rnd() * 0.6 + Math.sin(2 * Math.PI * f * u)) * e * gain);
  }
}
function thud(t0, gain) {
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + 0.9) * SR); i++) {
    const u = i / SR - t0, f = 72 * Math.exp(-u * 3), e = Math.exp(-u * 5) * Math.min(1, u * 400);
    add(XL, XR, i, Math.sin(2 * Math.PI * f * u) * e * gain);
  }
}
function tone(t0, f, d, gain, decay = 6) {
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + d) * SR); i++) {
    const u = i / SR - t0, e = Math.exp(-u * decay) * Math.min(1, u * 300);
    add(XL, XR, i, (Math.sin(2 * Math.PI * f * u) + 0.25 * Math.sin(4 * Math.PI * f * u)) * e * gain);
  }
}
function tension(t0, d, gain) {                 // activation: a soft rising sine "spring" tone
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + d) * SR); i++) {
    const u = (i / SR - t0) / d, f = 220 + 260 * u * u, e = Math.sin(Math.PI * Math.min(1, u * 1.1)) * 0.9;
    add(XL, XR, i, Math.sin(2 * Math.PI * f * (i / SR - t0)) * e * gain);
  }
}

function glide(t0, d, f0, f1, gain) { for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + d) * SR); i++) { const u = (i / SR - t0) / d, f = f0 * Math.pow(f1 / f0, u), e = Math.sin(Math.PI * u) * gain; add(XL, XR, i, Math.sin(2 * Math.PI * f * (i / SR - t0)) * e); } }
// cuts / camera moves
[[0.0, 0.7, 0.4], [12.5, 0.9, 0.35], [13.9, 0.8, 0.3], [18.2, 0.9, 0.35], [22.6, 0.9, 0.25], [26.0, 0.9, 0.3], [28.8, 0.9, 0.35], [33.8, 1.0, 0.3],
 [35.6, 0.8, 0.25], [37.6, 0.7, 0.2], [38.6, 0.9, 0.35], [46.0, 1.0, 0.25], [52.1, 0.9, 0.3], [53.6, 0.9, 0.35], [OUTRO_T0 - 0.1, 1.4, 0.14]].forEach(([t, d, g]) => whoosh(t, d, g));
// 01 hook: low tension on the thin plate
thud(0.02, 0.12); tone(0.04, 293.66, 1.4, 0.016, 2.5); tone(W.cort1, 220, 1.4, 0.016, 3); tone(W.cort1 + 0.02, 233.08, 1.4, 0.01, 3);
// 02 straight wire: installation, tipping (tension), return
creak(S.appear2[0], 0.7, 0.03, 2600); click(S.appear2[1], 0.1, 2500);
tone(W.protr2, 220, 1.2, 0.02, 3); tone(W.protr2 + 0.02, 233.08, 1.2, 0.012, 3); glide(S.back2[0], 0.8, 500, 330, 0.01);
// 03 SS base arch: draw-on creak, bypass ticks, stop, cinch-back bend
creak(S.ssDraw[0], S.ssDraw[1] - S.ssDraw[0], 0.028, 2700); click(S.ssDraw[1], 0.1, 2400);
click(W.below3, 0.08, 3400); click(W.below3 + 0.08, 0.06, 3600);
tone(W.stop3, 1567.98, 0.35, 0.016, 14); ping(W.stop3 + 0.02, 2100, 0.03, 10);
creak(W.distal3, 0.35, 0.04, 1900); ping(W.distal3 + 0.35, 1800, 0.035, 10); click(S.slideTry[0] + 0.5, 0.14, 2200);
// 04 TMA: insertion into the auxiliary tubes, activation tension, third-order lock, ligatures
creak(S.tmaIn[0], S.tmaIn[1] - S.tmaIn[0], 0.03, 3300); click(S.tmaIn[1], 0.12, 2600); click(S.tmaIn[1] + 0.04, 0.08, 2900);
tension(S.act[0], S.act[1] - S.act[0] + 0.05, 0.024);
creak(S.torq[0], S.torq[1] - S.torq[0], 0.025, 1500); click(S.torq[1], 0.16, 2800); ping(S.torq[1] + 0.01, 2300, 0.045, 12);
click(S.lig[0] + 0.1, 0.12, 3000); click(S.lig[0] + 0.35, 0.12, 3100);
// 05 second hook: the pulse stops; contact tick, moment, reaction
tone(S.contact5, 880, 0.6, 0.02, 7); click(S.contact5, 0.1, 3600);
tone(W.moment5, 587.33, 1.4, 0.024, 2.2); tone(W.moment5 + 0.02, 880, 1.2, 0.018, 2.4);
thud(W.limit5 + 0.02, 0.14); tone(W.limit5, 1567.98, 0.35, 0.014, 14);
// 06 force system, CR chime, root movement glide, reactions
[W.limit6, W.active6, W.moment6].forEach((t) => { tone(t, 1567.98, 0.35, 0.013, 14); whoosh(t - 0.05, 0.3, 0.08); });
tone(W.moment6 - 0.2, 587.33, 1.6, 0.026, 2.2); tone(W.moment6 - 0.18, 880, 1.4, 0.02, 2.4); ping(W.moment6 - 0.2, 2637, 0.012, 6);
glide(S.move6[0], S.move6[1] - S.move6[0], 330, 440, 0.012); tone(W.pal6, 659.25, 1.6, 0.02, 2);
thud(S.lateral6 + 0.15, 0.13);
// 07 final
tone(W.one7, 659.25, 1.4, 0.02, 2.6); tone(W.two7, 880, 1.4, 0.016, 2.6); tone(W.pos7 + 0.1, 1318.5, 1.8, 0.01, 1.8);
KEYWORDS.forEach((k) => tone(Math.max(0.02, k.at - 0.04), 1975.5, 0.25, 0.006, 16));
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
fs.mkdirSync('build', { recursive: true }); fs.mkdirSync('assets/audio', { recursive: true });
wav('build/music.wav', ML, MR); wav('build/sfx.wav', XL, XR);
const ff = (args) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...args]);
const ins = VOICE.flatMap((v) => ['-i', v.file]);
const chains = VOICE.map((v, i) => `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${Math.round(v.start * 1000)}|${Math.round(v.start * 1000)}[v${i}]`).join(';');
ff([...ins, '-filter_complex', `${chains};${VOICE.map((_, i) => `[v${i}]`).join('')}amix=inputs=${VOICE.length}:normalize=0,apad,atrim=0:${DURATION}[vo]`, '-map', '[vo]', 'build/voiceover.wav']);
ff(['-i', 'build/voiceover.wav', '-i', 'build/music.wav', '-i', 'build/sfx.wav', '-filter_complex',
  `[0:a]loudnorm=I=-15:TP=-2:LRA=9,apad,atrim=0:${DURATION},asplit=2[vo][sc];` +
  '[1:a]loudnorm=I=-27:TP=-8:LRA=11[mu];[2:a]loudnorm=I=-24:TP=-5:LRA=14[fx];' +
  `[mu][fx]amix=inputs=2:normalize=0,apad,atrim=0:${DURATION}[bed];` +
  '[bed][sc]sidechaincompress=threshold=0.025:ratio=6:attack=12:release=380[duck];' +
  `[vo][duck]amix=inputs=2:normalize=0:duration=longest,loudnorm=I=-15:TP=-1.5:LRA=11,apad,atrim=0:${DURATION}[out]`,
  '-map', '[out]', '-ar', '48000', 'build/mix.wav']);
for (const n of ['music', 'sfx', 'voiceover', 'mix']) ff(['-i', `build/${n}.wav`, '-c:a', 'aac', '-b:a', '160k', `assets/audio/${n}.m4a`]);
console.log('assets/audio/{music,sfx,voiceover,mix}.m4a');
