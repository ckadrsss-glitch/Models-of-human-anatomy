// ============================================================================
//  STEINER ANALYSIS — Part 1 (RU). Every value is a pure function of time; every number on screen is
//  measured on the rendered specimen (src/morph.js → ceph). Visual events are anchored to the spoken
//  words (src/p1/words.js) of the actual narration (src/p1/voice.js).
// ============================================================================
import { VOICE } from './voice.js';
import { WORDS } from './words.js';
import { STATES as ST } from '../states.js';
import { C, CAM, nice, r1 } from '../style.js';
import { smooth, win, after, lerp, camKeys, stateKeys, wordClock } from '../tl.js';
export { VOICE };

export const OUTRO_T0 = 62.5;
export const DURATION = 64.5;
const W = wordClock(VOICE, WORDS);
export const T = {
  skel1: W(1, 'скелетная'), dent1: W(1, 'зубная'), how1: W(1, 'как'),
  an2: W(2, 'анализ'), sk2: W(2, 'скелет'), te2: W(2, 'зубы'), so2: W(2, 'мягкие'),
  sna3: W(3, 'sna'), up3: W(3, 'верхней'), snb3: W(3, 'snb'), low3: W(3, 'нижней'), anb3: W(3, 'anb'), sag3: W(3, 'сагиттальное'),
  occ4: W(4, 'окклюзионная'), man4: W(4, 'мандибулярная'), ver4: W(4, 'вертикальный'),
  int5: W(5, 'самое'), inc5: W(5, 'резцов'),
  u22: W(6, 'двадцать'), u4: W(6, 'четыре'), l25: W(6, 'двадцать', 1), l4: W(6, 'четыре', 1), low6: W(6, 'нижних'),
  incl7: W(7, 'наклон'), lin7: W(7, 'линейное'), diff7: W(7, 'разные'),
  sl8: W(8, 's-линия'), lips8: W(8, 'губ'),
  look9: W(9, 'посмотрите'), anb9: W(9, 'anb'), ten9: W(9, 'десять'), forty9: W(9, 'сорок'),
  sk10: W(10, 'скелетное'), dent10: W(10, 'зубоальвеолярной'), comp10: W(10, 'компенсацией'),
  same11: W(11, 'одинаковому'), pat11: W(11, 'пациента'),
};
export const SC = { A: [0, 4.6], B: [4.6, 9.4], C: [9.4, 20.5], D: [20.5, 26.3], E: [26.3, 35.8], F: [35.8, 43.0], G: [43.0, 47.2], H: [47.2, 58.1], I: [58.1, OUTRO_T0] };
const HERO = { k: 4.0, cz: -36, cy: -46 };

// morph schedules (calibrated states, src/states.js)
const SKEL = [[T.sag3 - 0.1, ST.REF], [T.sag3 + 0.45, ST.SNA91], [T.sag3 + 0.85, ST.SNA91], [T.sag3 + 1.35, ST.SNA77], [T.sag3 + 1.75, ST.SNA77], [T.sag3 + 2.25, ST.REF],
  [T.sag3 + 2.5, ST.REF], [T.sag3 + 3.0, ST.SNB77], [T.sag3 + 3.35, ST.SNB77], [T.sag3 + 3.95, ST.SNB86], [T.sag3 + 4.25, ST.SNB86], [SC.C[1] + 0.1, ST.REF]];
const VERT = [[T.ver4 - 0.4, ST.REF], [T.ver4 + 0.2, ST.HYPO], [T.ver4 + 0.75, ST.HYPO], [T.ver4 + 1.45, ST.HYPER], [T.ver4 + 2.1, ST.HYPER], [SC.D[1] - 0.2, ST.REF]];
const EXA = [[SC.F[0] + 0.2, ST.REF], [SC.F[0] + 0.7, ST.U1_M2], [SC.F[0] + 1.1, ST.U1_M2], [SC.F[0] + 1.6, ST.REF], [SC.F[0] + 1.9, ST.REF], [SC.F[0] + 2.4, ST.U1_P8], [SC.F[0] + 2.85, ST.U1_P8], [SC.F[0] + 3.3, ST.REF],
  [SC.F[0] + 3.5, ST.REF], [SC.F[0] + 4.0, ST.U1_40], [SC.F[0] + 4.4, ST.U1_40], [SC.F[0] + 5.0, ST.U1_03], [SC.F[0] + 5.4, ST.U1_03], [SC.F[0] + 5.9, ST.REF]];
const LIPS = [[T.lips8 + 0.6, ST.REF], [T.lips8 + 1.1, ST.U1_P8], [T.lips8 + 1.6, ST.U1_P8], [T.lips8 + 2.2, ST.U1_M2], [T.lips8 + 2.7, ST.U1_M2], [SC.G[1] - 0.05, ST.REF]];

export function frame(t) {
  const dip = (a, w = 0.2) => Math.min(1, smooth(Math.abs(t - a) / w));
  let alpha = Math.min(dip(SC.A[1]), dip(SC.H[0]), dip(SC.I[0]));
  if (t < SC.A[1]) {
    const cam = camKeys(t, [[0, CAM.pair], [SC.A[1], { ...CAM.pair, k: 3.65, cz: -16 }]]);
    return { cam, alpha, skulls: [{ P: ST.REF, y: cam.dyA, clip: cam.clipA }, { P: ST.CASE1, y: cam.dyB, clip: cam.clipB }], draw: sHook };
  }
  if (t < SC.B[1]) return { cam: camKeys(t, [[SC.B[0], { ...HERO, k: 3.6 }], [SC.B[1], HERO]]), alpha, skulls: [{ P: ST.REF }], draw: sIntro };
  if (t < SC.C[1]) return { cam: camKeys(t, [[SC.C[0], HERO], [SC.C[0] + 0.8, CAM.skel]]), alpha: alpha * lerp(1, 0.82, after(t, SC.C[0] + 0.5)), skulls: [{ P: stateKeys(t, SKEL) }], draw: sSkeletal };
  if (t < SC.D[1]) return { cam: camKeys(t, [[SC.D[0], CAM.skel], [SC.D[0] + 0.8, CAM.vert]]), alpha: 0.85, skulls: [{ P: stateKeys(t, VERT) }], draw: sVertical };
  if (t < SC.E[1]) return { cam: camKeys(t, [[SC.E[0], CAM.vert], [SC.E[0] + 1.4, CAM.teeth]]), alpha: 0.8, skulls: [{ P: ST.REF }], draw: sDental };
  if (t < SC.F[1]) {
    const cam = t < T.incl7 + 4.6 ? CAM.teeth : camKeys(t, [[T.incl7 + 4.6, CAM.teeth], [T.incl7 + 5.4, CAM.soft]]);
    return { cam, alpha: 0.8, skulls: [{ P: stateKeys(t, EXA) }], draw: sIncl };
  }
  if (t < SC.G[1]) return { cam: CAM.soft, alpha: 0.85, skulls: [{ P: stateKeys(t, LIPS) }], draw: sSline };
  if (t < SC.H[1]) return { cam: camKeys(t, [[SC.H[0], CAM.full], [T.dent10 - 0.3, CAM.full], [T.dent10 + 0.5, { k: 6.4, cz: -4, cy: -86 }]]), alpha: alpha * 0.88, skulls: [{ P: ST.CASE1 }], draw: sCase };
  return { cam: CAM.full, alpha: alpha * 0.15, skulls: [{ P: ST.REF }], draw: sFinal };
}

// ---------------------------------------------------------------- scenes (this = film)
function topTitle(x, s, sub, a, col = C.white, size = 84) {
  this.text(x, s, 540, 296, { size, weight: 800, color: col, alpha: a, spacing: 4, maxW: 1000 });
  if (sub) this.text(x, sub, 540, 380, { size: 40, weight: 700, alpha: a, spacing: 3, maxW: 1000 });
}
function sHook(x, items, t) {
  const out = 1 - smooth((t - (SC.A[1] - 0.25)) / 0.25);
  items.forEach(([d, c], j) => {
    this.soft(x, d, c, { fill: 0.16 * out, edge: 0.65 * out, clip: d.clip });
    this.na(x, d, c, { width: 4, alpha: out }); this.nb(x, d, c, { width: 4, alpha: out });
    this.axis(x, d, c.apexU, c.tipU, C.white, 0.15); this.axis(x, d, c.apexL, c.tipL, j ? C.dev : C.white, 0.15);
    const y0 = d.clip[0] + 100, a = out * after(t, j ? T.dent1 : T.skel1, 0.3);
    this.text(x, `ANB ${nice(c.ANB)}°`, 1046, y0, { size: 54, weight: 800, color: j ? C.dev : C.line, align: 'right', alpha: a });
    this.text(x, `L1–NB ${nice(c.L1NBdeg)}°`, 1046, y0 + 64, { size: 40, weight: 700, color: j ? C.dev : C.white, align: 'right', alpha: a });
  });
  this.bigPill(x, 885, [['SKELETAL', C.line], [' OR ', C.dim], ['DENTAL?', C.ang]], { size: 60, a: out });
  this.text(x, 'STEINER ANALYSIS', 540, 1590, { size: 60, weight: 800, spacing: 5, alpha: out * after(t, T.how1, 0.3) });
}
function sIntro(x, [[d, c]], t) {
  const a = win(t, SC.B[0], SC.B[1], 0.3, 0.25);
  this.soft(x, d, c, { fill: 0.1 * a, edge: 0.45 * a });
  topTitle.call(this, x, 'STEINER ANALYSIS', 'Cecil C. Steiner', a * after(t, SC.B[0] + 0.1));
  [['SKELETAL', C.line, T.sk2, 290], ['DENTAL', C.ang, T.te2, 540], ['SOFT TISSUE', C.soft, T.so2, 820]].forEach(([s, col, t0, cx]) =>
    this.pill(x, cx, 1470, s, { color: col, size: 42, alpha: a * after(t, t0 - 0.05, 0.25), glow: Math.exp(-Math.max(0, t - t0) * 2.5) * (t >= t0 ? 1 : 0), padX: 22 }));
}
function sSkeletal(x, [[d, c]], t) {
  const a = win(t, SC.C[0], SC.C[1], 0.3, 0.25);
  this.tracing(x, d, c, a * 0.55);
  const g = (t0) => a * after(t, t0, 0.3);
  for (const [p, n, t0, dx, dy, al] of [[c.S, 'S', SC.C[0] + 0.3, -14, -28, 'right'], [c.N, 'N', SC.C[0] + 0.5, 18, -24, 'left'], [c.A, 'A', T.up3 - 0.6, 22, -6, 'left'], [c.B, 'B', T.low3 - 0.8, 22, 6, 'left']])
    this.lm(x, d, p, n, { t0, alpha: a, dx, dy, align: al, size: 40, r: 7 });
  this.sn(x, d, c, { alpha: g(SC.C[0] + 0.6), progress: after(t, SC.C[0] + 0.6, 0.5) });
  this.na(x, d, c, { alpha: g(T.sna3 + 0.1), progress: after(t, T.sna3 + 0.1, 0.5) });
  this.nb(x, d, c, { alpha: g(T.snb3), progress: after(t, T.snb3, 0.5) });
  this.angle(x, d, c.N, c.S, c.A, `SNA ${nice(c.SNA)}°`, { color: C.ang, radius: 120, lr: 1.55, size: 42, ldx: -150, ldy: 40, alpha: g(T.sna3 + 0.4), progress: after(t, T.sna3 + 0.4, 0.5) });
  this.angle(x, d, c.N, c.S, c.B, '', { color: C.ang, radius: 200, lr: 1.2, alpha: g(T.snb3 + 0.3), progress: after(t, T.snb3 + 0.3, 0.5) });
  const L = this.bisect(this.proj(d, c.N), this.proj(d, c.S), this.proj(d, c.B), 240);
  this.text(x, `SNB ${nice(c.SNB)}°`, L[0] - 120, L[1] + 70, { size: 42, weight: 800, color: C.ang, alpha: g(T.snb3 + 0.6) });
  topTitle.call(this, x, 'SKELETAL', 'SNA · SNB · ANB', a);
  const dev = Math.abs(c.SNA - 82) > 1 || Math.abs(c.SNB - 80) > 1;
  this.vals(x, [[`SNA ${nice(c.SNA)}°  ·  SNB ${nice(c.SNB)}°  ·  ANB ${nice(c.ANB)}°`, dev ? C.dev : C.ang, 46],
    [t > T.sag3 + 2.4 ? 'ANB зависит и от основания черепа (S–N), и от ротации челюстей' : 'Steiner: SNA 82° · SNB 80° · ANB 2°', C.dim, 32, 600]], { y: 1400, alpha: a });
}
function sVertical(x, [[d, c]], t) {
  const a = win(t, SC.D[0], SC.D[1], 0.3, 0.25), g = (t0) => a * after(t, t0, 0.35);
  this.ghost(x, d, ST.REF, a * 0.5 * (t > T.ver4 - 0.3 ? 1 : 0)); this.tracing(x, d, c, a * 0.55);
  this.sn(x, d, c, { alpha: a });
  this.plane(x, d, c.m6, c.p4, -2.6, 3.4, { color: C.line, width: 4.5, dash: [14, 9], alpha: g(T.occ4), progress: after(t, T.occ4, 0.5) });
  this.plane(x, d, c.Go, c.Gn, -0.1, 1.15, { color: C.line, width: 5, alpha: g(T.man4), progress: after(t, T.man4, 0.5) });
  this.lineAngle(x, d, c.N, c.S, c.p4, c.m6, '', { radius: 150, alpha: g(T.occ4 + 0.4) });
  this.lineAngle(x, d, c.N, c.S, c.Gn, c.Go, '', { radius: 95, alpha: g(T.man4 + 0.4) });
  topTitle.call(this, x, 'VERTICAL', 'SN–OP · SN–GoGn', a);
  const lab = c.SNGoGn < 28.5 ? 'HYPODIVERGENT' : c.SNGoGn > 35.5 ? 'HYPERDIVERGENT' : 'NORMODIVERGENT';
  this.vals(x, [[`SN–OP ${nice(c.SNOP)}°  ·  SN–GoGn ${nice(c.SNGoGn)}°`, C.ang, 46], [lab, lab === 'NORMODIVERGENT' ? C.line : C.dev, 40], ['Steiner: 14° · 32° — паттерн, а не прогноз роста', C.dim, 30, 600]], { y: 1350, alpha: a });
}
function sDental(x, [[d, c]], t) {
  const a = win(t, SC.E[0], SC.E[1], 0.3, 0.25), g = (t0) => a * after(t, t0, 0.3);
  this.tracing(x, d, c, a * 0.45);
  this.na(x, d, c, { alpha: a }); this.nb(x, d, c, { alpha: a });
  this.axis(x, d, c.apexU, c.tipU); this.axis(x, d, c.apexL, c.tipL);
  this.lineAngle(x, d, c.apexU, c.tipU, c.N, c.A, `${nice(c.U1NAdeg)}°`, { radius: 70, lr: 1.9, alpha: g(T.u22) });
  if (g(T.u4) > 0.01) this.perp(x, d, c.U1f, c.N, c.A, `${nice(c.U1NAmm)} mm`, { dx: 30 });
  this.lineAngle(x, d, c.apexL, c.tipL, c.N, c.B, `${nice(c.L1NBdeg)}°`, { radius: 70, lr: 1.9, flipA: true, flipB: true, alpha: g(T.l25) });
  if (g(T.l4) > 0.01) this.perp(x, d, c.L1fNB, c.N, c.B, `${nice(c.L1NBmm)} mm`, { dx: 30, dy: 36 });
  topTitle.call(this, x, 'DENTAL', 'U1–NA · L1–NB', a * after(t, T.int5));
  if (t > T.u22 - 0.1) this.vals(x, [[`U1–NA ${t > T.u4 ? `${nice(c.U1NAdeg)}° / ${nice(c.U1NAmm)} mm` : `${nice(c.U1NAdeg)}°`}${t > T.l25 ? `   ·   L1–NB ${t > T.l4 ? `${nice(c.L1NBdeg)}° / ${nice(c.L1NBmm)} mm` : `${nice(c.L1NBdeg)}°`}` : ''}`, C.ang, 40],
    [t > T.low6 + 0.4 ? `межрезцовый угол ${nice(c.II)}°` : ' ', C.dim, 34, 600]], { y: 1400, alpha: a });
}
function sIncl(x, [[d, c]], t) {
  const a = win(t, SC.F[0], SC.F[1], 0.25, 0.25), pog = after(t, T.incl7 + 4.8, 0.4);
  if (pog < 0.99) {
    const b = a * (1 - pog);
    this.na(x, d, c, { alpha: b });
    const exB = t > SC.F[0] + 3.4;
    for (const S of exB ? [ST.U1_40, ST.REF, ST.U1_03] : [ST.U1_M2, ST.REF, ST.U1_P8]) this.incisorGhost(x, d, S, 'U', 0.55 * b);
    this.axis(x, d, c.apexU, c.tipU, exB ? C.dev : C.white);
    this.lineAngle(x, d, c.apexU, c.tipU, c.N, c.A, `${nice(c.U1NAdeg)}°`, { radius: 70, lr: 1.9, alpha: b, col: exB ? C.dev : C.ang });
    this.perp(x, d, c.U1f, c.N, c.A, `${nice(c.U1NAmm)} mm`, { dx: 30 });
    this.title(x, 'INCLINATION ≠ POSITION', exB ? 'ОДНО ПОЛОЖЕНИЕ — РАЗНЫЙ НАКЛОН' : 'ОДИН НАКЛОН — РАЗНОЕ ПОЛОЖЕНИЕ', { size: 70 });
    this.vals(x, [[exB ? 'U1–NA 4 mm:   40°  ·  22°  ·  3°' : 'U1–NA 22°:   −2 mm  ·  4 mm  ·  8 mm', C.ang, 42], [exB ? 'изменение наклона' : 'корпусное перемещение', C.dim, 32, 600]], { y: 1400, alpha: a });
  } else {
    this.tracing(x, d, c, a * 0.5); this.nb(x, d, c, { alpha: a });
    this.perp(x, d, c.L1fNB, c.N, c.B, `L1 ${nice(c.L1NBmm)} mm`, { dx: 30 });
    this.perp(x, d, c.Pog, c.N, c.B, `Pog ${nice(c.PogNB)} mm`, { dx: 30, col: C.line });
    this.title(x, 'Pog–NB', 'HOLDAWAY RATIO');
    this.vals(x, [[`L1–NB ${nice(c.L1NBmm)} mm  :  Pog–NB ${nice(c.PogNB)} mm`, C.ang, 42], ['1 : 1 — исторический ориентир, не обязательная цель лечения', C.dim, 32, 600]], { y: 1400, alpha: a });
  }
}
function sSline(x, [[d, c]], t) {
  const a = win(t, SC.G[0], SC.G[1], 0.25, 0.25), s = c.soft, P = (q) => this.proj(d, q);
  this.soft(x, d, c, { fill: 0.42 * a, edge: a });
  this.plane(x, d, s.pgs, c.Spt, -0.12, 1.25, { color: C.line, width: 5, glow: 0.4, alpha: a, progress: after(t, T.sl8, 0.5) });
  this.dot(x, P(s.pgs), { r: 7, color: C.line, alpha: a }); this.dot(x, P(c.Spt), { r: 7, color: C.line, alpha: a });
  this.text(x, 'S-line', P(c.Spt)[0] + 30, P(c.Spt)[1] - 40, { size: 40, weight: 800, color: C.line, align: 'left', alpha: a });
  if (t > T.lips8) { this.perp(x, d, s.ls, s.pgs, c.Spt, '', { col: C.soft }); this.perp(x, d, s.li, s.pgs, c.Spt, '', { col: C.soft }); }
  const lab = c.ULs > 1.5 ? ['PROTRUSIVE LIPS', C.dev] : c.ULs < -1.5 ? ['RETRUSIVE LIPS', C.dev] : ['BALANCED LIPS', C.line];
  this.title(x, 'STEINER S-LINE', 'Pog′ → середина «S» носа');
  this.vals(x, [[lab[0], lab[1], 44], [`верхняя губа ${r1(c.ULs)} mm  ·  нижняя ${r1(c.LLs)} mm`, C.soft, 36], ['≠ Ricketts E-line (кончик носа)', C.dim, 30, 600]], { y: 1350, alpha: a });
}
function sCase(x, [[d, c]], t) {
  const a = win(t, SC.H[0], SC.H[1], 0.25, 0.25), g = (t0) => a * after(t, t0, 0.3);
  this.soft(x, d, c, { fill: 0.1 * a, edge: 0.5 * a }); this.tracing(x, d, c, a * 0.6);
  this.sn(x, d, c, { width: 4, alpha: a }); this.na(x, d, c, { width: 4, alpha: a }); this.nb(x, d, c, { width: 4, alpha: a });
  const sk = win(t, T.anb9, SC.H[1], 0.3, 0.3) * (t > T.dent10 + 0.2 ? 0.35 : 1);
  this.angle(x, d, c.N, c.S, c.A, '', { color: C.dev, radius: 120, alpha: sk * a }); this.angle(x, d, c.N, c.S, c.B, '', { color: C.dev, radius: 190, alpha: sk * a });
  this.axis(x, d, c.apexU, c.tipU); this.axis(x, d, c.apexL, c.tipL, t > T.forty9 ? C.dev : C.white);
  if (t > T.forty9) this.lineAngle(x, d, c.apexL, c.tipL, c.N, c.B, `${nice(c.L1NBdeg)}°`, { radius: 60, lr: 2.0, flipA: true, flipB: true, col: C.dev, alpha: g(T.forty9) });
  if (t > T.dent10) this.perp(x, d, c.L1fNB, c.N, c.B, `${nice(c.L1NBmm)} mm`, { dx: 30, dy: 30, col: C.dev });
  this.title(x, 'CLINICAL CASE', t > T.dent10 ? 'ЗУБОАЛЬВЕОЛЯРНАЯ КОМПЕНСАЦИЯ' : t > T.sk10 ? 'СКЕЛЕТНЫЙ II КЛАСС' : 'ANB 10°', { col: C.white });
  this.vals(x, [[`SNA ${nice(c.SNA)}°  ·  SNB ${nice(c.SNB)}°  ·  ANB ${nice(c.ANB)}°`, C.dev, 40],
    [`U1–NA ${nice(c.U1NAdeg)}°/${nice(c.U1NAmm)} mm  ·  L1–NB ${nice(c.L1NBdeg)}°/${nice(c.L1NBmm)} mm`, t > T.forty9 ? C.dev : C.ang, 38],
    [`SN–OP ${nice(c.SNOP)}°  ·  SN–GoGn ${nice(c.SNGoGn)}°  ·  Pog–NB ${nice(c.PogNB)} mm  ·  межрезц. ${nice(c.II)}°`, C.dim, 30, 600]], { y: 1350, alpha: a });
}
function sFinal(x, items, t) {
  const a = after(t, SC.I[0], 0.3);
  this.text(x, '22° / 4 mm', 540, 700, { size: 100, weight: 800, color: C.ang, alpha: a });
  this.text(x, '25° / 4 mm', 540, 840, { size: 100, weight: 800, color: C.ang, alpha: a * after(t, SC.I[0] + 0.3) });
  this.bigPill(x, 1080, [['SAME TARGETS', null], [' FOR EVERY ', C.dim], ['PATIENT?', C.dev]], { size: 50, a: after(t, T.same11 - 0.1) });
  this.text(x, 'PART 2 →', 540, 1240, { size: 54, weight: 800, color: C.line, spacing: 6, alpha: after(t, T.pat11) });
}

// sound accents (tools/build_audio.mjs): [time, kind]
export const ACCENTS = [
  [0.05, 'tick'], [T.dent1, 'chime'], [T.how1, 'chime'], [SC.A[1] - 0.3, 'whoosh'], [T.sk2, 'tick'], [T.te2, 'tick'], [T.so2, 'tick'],
  [SC.C[0] + 0.3, 'tick'], [SC.C[0] + 0.6, 'sweep'], [T.sna3 + 0.4, 'chime'], [T.snb3 + 0.3, 'chime'], [T.anb3, 'chime'],
  ...SKEL.slice(1).filter((_, i) => i % 2 === 0).map(([tt]) => [tt, 'tick']),
  [SC.D[0], 'whoosh'], [T.occ4, 'sweep'], [T.man4, 'sweep'], [T.ver4 + 0.2, 'tick'], [T.ver4 + 1.45, 'tick'],
  [SC.E[0], 'whoosh'], [T.int5, 'impact'], [T.u22, 'chime'], [T.u4, 'tick'], [T.l25, 'chime'], [T.l4, 'tick'], [T.low6 + 0.4, 'chime'],
  [T.incl7, 'impact'], ...EXA.slice(1).filter((_, i) => i % 2 === 0).map(([tt]) => [tt, 'tick']), [T.incl7 + 4.8, 'sweep'],
  [SC.G[0], 'whoosh'], [T.sl8, 'sweep'], [T.lips8 + 1.1, 'tick'], [T.lips8 + 2.2, 'tick'],
  [SC.H[0], 'whoosh'], [T.anb9, 'chime'], [T.forty9, 'impact'], [T.sk10, 'chime'], [T.dent10, 'chime'],
  [SC.I[0], 'whoosh'], [T.same11, 'impact'], [T.pat11, 'chime'],
];
export const CHORDS = [[0, 'Dm9'], [SC.C[0], 'Bbmaj7'], [SC.E[0], 'Fmaj9'], [SC.H[0], 'Gm9'], [SC.I[0], 'Dm9']];
