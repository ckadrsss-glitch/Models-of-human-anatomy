// ============================================================================
//  CK BIOMECHANICS — STEINER ANALYSIS (standalone film, RU). Every value is a pure function of time; every
//  number on screen is measured on the rendered specimen (src/morph.js → ceph). Visual events are anchored to
//  the spoken words (src/ps/words.js) of the actual narration (src/ps/voice.js). Patients A / B are conditional.
// ============================================================================
import { VOICE } from './voice.js';
import { WORDS } from './words.js';
import { STATES as ST } from '../states.js';
import { C, CAM, nice, r1 } from '../style.js';
import { smooth, win, after, lerp, camKeys, stateKeys, wordClock } from '../tl.js';
export { VOICE };

const W = wordClock(VOICE, WORDS);
export const T = {
  oj1: W(1, 'overjet'), jaw1: W(1, 'челюстей'), tooth1: W(1, 'зубов'), how1: W(1, 'как'),
  sna2: W(2, 'sna'), snb2: W(2, 'snb'), each2: W(2, 'каждой'), base2: W(2, 'основания'), anb2: W(2, 'anb'), sag2: W(2, 'сагиттальное'),
  same3: W(3, 'одинаковый'), diff3: W(3, 'разном'), jaw3: W(3, 'челюстей'),
  next4: W(4, 'далее'), ver4: W(4, 'вертикальный'), pat4: W(4, 'паттерн'), dir4: W(4, 'направления'), ctl4: W(4, 'контроле'), size4: W(4, 'размера'),
  ref5: W(5, 'ориентиры'), u22: W(5, 'двадцать'), u4: W(5, 'четыре'), l25: W(5, 'двадцать', 1), l4: W(5, 'четыре', 1),
  ang6: W(6, 'угол'), incl6: W(6, 'наклон'), lin6: W(6, 'линейное'), pos6: W(6, 'положение'), line6: W(6, 'линии'), diff6: W(6, 'разные'), tog6: W(6, 'вместе'),
  low7: W(7, 'нижних'), chin7: W(7, 'подбородком'), lips7: W(7, 'губ'), sl7: W(7, 's-линией'),
  ref8: W(8, 'ориентиры'), aes8: W(8, 'эстетическая'),
  a9: W(9, 'первого'), sk9: W(9, 'скелетный'), ver9: W(9, 'вертикальный'), comp9: W(9, 'компенсируют'), b9: W(9, 'второго'), skB9: W(9, 'скелет', 1), norm9: W(9, 'норме'),
  up9: W(9, 'верхние'), sim9: W(9, 'похожая'), plan9: W(9, 'разные'),
  pr10: W(10, 'проблема'), sk10: W(10, 'скелетных'), te10: W(10, 'зубов'), both10: W(10, 'сочетании'), but10: W(10, 'но'), uni10: W(10, 'универсальные'), goal10: W(10, 'цели'),
};
const lastV = VOICE[VOICE.length - 1];
export const OUTRO_T0 = +(lastV.start + lastV.dur + 1.9).toFixed(2);
export const DURATION = +(OUTRO_T0 + 2.0).toFixed(2);
const v0 = (i) => VOICE[i - 1].start;
export const SC = {
  A: [0, v0(2) - 0.15], B: [v0(2) - 0.15, v0(3) - 0.2], C: [v0(3) - 0.2, v0(4) - 0.2], D: [v0(4) - 0.2, v0(5) - 0.2],
  E: [v0(5) - 0.2, v0(7) - 0.25], F: [v0(7) - 0.25, v0(9) - 0.3], G: [v0(9) - 0.3, v0(10) - 0.15], H: [v0(10) - 0.15, OUTRO_T0],
};
const PAIR = { ...CAM.pair, cz: CAM.pair.cz + 22 };          // patients shifted left: the value column never sits on the face
const PAIR2 = { ...PAIR, k: 3.68, cz: PAIR.cz + 3 };
const pairSk = (cam, A, B) => [{ P: A, y: cam.dyA, clip: cam.clipA }, { P: B, y: cam.dyB, clip: cam.clipB }];

// morph schedules (calibrated states, src/states.js)
const SKEL = [[T.each2 - 0.1, ST.REF], [T.each2 + 0.45, ST.SNA91], [T.base2 - 0.1, ST.SNA91], [T.base2 + 0.35, ST.REF],
  [T.base2 + 0.45, ST.REF], [T.base2 + 0.95, ST.SNB77], [T.anb2 - 0.55, ST.SNB77], [T.anb2 - 0.05, ST.REF]];
const VERT = [[T.dir4 - 0.5, ST.REF], [T.dir4 + 0.15, ST.HYPO2], [T.ctl4 - 0.2, ST.HYPO2], [T.ctl4 + 0.55, ST.HYPER2], [T.size4 + 0.55, ST.HYPER2], [SC.D[1] - 0.1, ST.REF]];
const INCL = [[T.incl6 - 0.05, ST.REF], [T.incl6 + 0.5, ST.U1_40], [T.incl6 + 0.8, ST.U1_40], [T.lin6 + 0.2, ST.U1_03], [T.lin6 + 0.55, ST.U1_03], [T.pos6 - 0.15, ST.REF],
  [T.pos6 + 0.45, ST.U1_P8], [T.pos6 + 0.85, ST.U1_P8], [T.line6 - 0.25, ST.U1_M2], [T.line6 + 0.1, ST.U1_M2], [T.line6 + 0.6, ST.U1_P8], [T.diff6 + 0.1, ST.U1_P8], [T.diff6 + 0.7, ST.REF]];
const LIPS = [[T.ref8 - 0.1, ST.REF], [T.ref8 + 0.4, ST.U1_P8], [T.aes8 - 0.05, ST.U1_P8], [T.aes8 + 0.5, ST.U1_M2], [T.aes8 + 0.9, ST.U1_M2], [SC.F[1] - 0.1, ST.REF]];
const INCL_PH = (t) => (t < T.pos6 - 0.15 ? 'incl' : t < T.diff6 + 0.1 ? 'pos' : 'ii');

export function frame(t) {
  const dip = (a, w = 0.2) => Math.min(1, smooth(Math.abs(t - a) / w));
  if (t < SC.A[1]) {
    const cam = camKeys(t, [[0, PAIR], [SC.A[1], PAIR2]]);
    return { cam, alpha: dip(SC.A[1]), skulls: pairSk(cam, ST.PA, ST.PB), draw: sHook };
  }
  if (t < SC.B[1]) return { cam: camKeys(t, [[SC.B[0], { ...CAM.skel, k: 4.4, cz: -34 }], [SC.B[0] + 1.0, CAM.skel]]), alpha: 0.85, skulls: [{ P: stateKeys(t, SKEL) }], draw: sSkeletal };
  if (t < SC.C[1]) return { cam: PAIR, alpha: Math.min(dip(SC.C[0]), dip(SC.C[1])), skulls: pairSk(PAIR, ST.ANB2_HI, ST.ANB2_LO), draw: sSameANB };
  if (t < SC.D[1]) return { cam: CAM.vert, alpha: 0.85, skulls: [{ P: stateKeys(t, VERT) }], draw: sVertical };
  if (t < SC.F[0]) return { cam: camKeys(t, [[SC.E[0], { ...CAM.teeth, k: 8.5, cy: -80 }], [SC.E[0] + 0.9, CAM.teeth]]), alpha: 0.78, skulls: [{ P: stateKeys(t, INCL) }], draw: sDental };
  if (t < SC.F[1]) return { cam: camKeys(t, [[SC.F[0], CAM.soft], [T.lips7 - 0.2, CAM.soft], [T.lips7 + 0.5, { ...CAM.soft, k: 6.4, cy: -80 }]]), alpha: 0.82, skulls: [{ P: stateKeys(t, LIPS) }], draw: sSoft };
  if (t < SC.G[1]) return { cam: PAIR, alpha: dip(SC.G[0]), skulls: pairSk(PAIR, ST.PA, ST.PB), draw: sClinical };
  const fade = after(t, T.but10 - 0.2, 0.8);
  const cam = camKeys(t, [[SC.H[0], PAIR], [T.but10, { ...PAIR, k: 3.2, cz: PAIR.cz - 6 }]]);
  return { cam, alpha: lerp(0.5, 0.1, fade), skulls: pairSk(cam, ST.PA, ST.PB), draw: sFinal };
}

// ---------------------------------------------------------------- scenes (this = film)
function topTitle(x, s, sub, a, col = C.white, size = 84) {
  this.text(x, s, 540, 296, { size, weight: 800, color: col, alpha: a, spacing: 4, maxW: 1000 });
  if (sub) this.text(x, sub, 540, 380, { size: 40, weight: 700, alpha: a, spacing: 3, maxW: 1000 });
}
const XR = 1046;
function patientHead(x, d, j, a) {
  return [[`ПАЦИЕНТ ${'AB'[j]}`, C.white, 44, a], ['условный пример', C.dim, 32, a]];
}
function sHook(x, items, t) {
  const sw = after(t, T.tooth1, 0.25);
  items.forEach(([d, c], j) => {
    this.soft(x, d, c, { fill: 0.16, edge: 0.65, clip: d.clip });
    const ja = j === 0 ? after(t, T.jaw1 - 0.1, 0.4) : 0;
    this.sn(x, d, c, { width: 3.5, alpha: ja, progress: after(t, T.jaw1 - 0.1, 0.5) });
    this.na(x, d, c, { width: 3.5, alpha: ja, progress: after(t, T.jaw1, 0.5) }); this.nb(x, d, c, { width: 3.5, alpha: ja, progress: after(t, T.jaw1 + 0.1, 0.5) });
    if (ja > 0.01) { this.angle(x, d, c.N, c.A, c.B, '', { color: C.dev, radius: 150, alpha: ja * after(t, T.jaw1 + 0.4), progress: after(t, T.jaw1 + 0.4, 0.4) }); }
    const ua = j === 1 ? after(t, T.tooth1, 0.3) : 0;
    this.axis(x, d, c.apexU, c.tipU, ua > 0.5 ? C.dev : C.white, 0.15); this.axis(x, d, c.apexL, c.tipL, C.white, 0.15);
    this.ojMark(x, d, c, C.ang, after(t, T.oj1, 0.3));
    this.tags(x, XR, d.clip[0] + 60, [...patientHead(x, d, j, 1),
      [`OVERJET ${nice(c.overjet)} mm`, C.ang, 44, after(t, T.oj1, 0.3)],
      j ? [`U1–NA ${nice(c.U1NAdeg)}° / ${nice(c.U1NAmm)} mm`, C.dev, 38, ua] : [`ANB ${nice(c.ANB)}°`, C.dev, 46, ja]]);
  });
  this.bigPill(x, 885, [['SAME OVERJET.', C.ang]], { size: 60, a: after(t, T.oj1, 0.3) * (1 - sw) });
  this.bigPill(x, 885, [['DIFFERENT CAUSES.', C.dev]], { size: 60, a: sw });
  this.text(x, 'STEINER ANALYSIS', 540, 1650, { size: 76, weight: 800, spacing: 6, alpha: after(t, T.how1 + 0.1, 0.4) });
}
function sSkeletal(x, [[d, c]], t) {
  const a = win(t, SC.B[0], SC.B[1], 0.3, 0.25), g = (t0, dd = 0.3) => a * after(t, t0, dd);
  this.tracing(x, d, c, a * 0.55);
  const t0 = SC.B[0] + 0.25;
  for (const [p, n, tt, dx, dy, al] of [[c.S, 'S', t0, -14, -28, 'right'], [c.N, 'N', t0 + 0.2, 18, -24, 'left'], [c.A, 'A', t0 + 0.4, 22, -6, 'left'], [c.B, 'B', t0 + 0.6, 22, 6, 'left']])
    this.lm(x, d, p, n, { t0: -10, alpha: g(tt, 0.2), dx, dy, align: al, size: 42, r: 8 });
  this.sn(x, d, c, { alpha: g(t0 + 0.5), progress: after(t, t0 + 0.5, 0.5) });
  this.na(x, d, c, { alpha: g(T.sna2), progress: after(t, T.sna2, 0.5) });
  this.nb(x, d, c, { alpha: g(T.snb2), progress: after(t, T.snb2, 0.5) });
  this.angle(x, d, c.N, c.S, c.A, `SNA ${nice(c.SNA)}°`, { color: C.ang, radius: 120, lr: 1.55, size: 44, ldx: -150, ldy: 40, alpha: g(T.sna2 + 0.3), progress: after(t, T.sna2 + 0.3, 0.5) });
  this.angle(x, d, c.N, c.S, c.B, '', { color: C.ang, radius: 200, lr: 1.2, alpha: g(T.snb2 + 0.3), progress: after(t, T.snb2 + 0.3, 0.5) });
  const L = this.bisect(this.proj(d, c.N), this.proj(d, c.S), this.proj(d, c.B), 240);
  this.text(x, `SNB ${nice(c.SNB)}°`, L[0] - 120, L[1] + 70, { size: 44, weight: 800, color: C.ang, alpha: g(T.snb2 + 0.6) });
  this.angle(x, d, c.N, c.A, c.B, `ANB ${nice(c.ANB)}°`, { color: C.line, radius: 300, lr: 1.12, size: 44, ldx: 70, ldy: 10, alpha: g(T.anb2), progress: after(t, T.anb2, 0.5) });
  topTitle.call(this, x, 'SKELETAL', 'SNA · SNB · ANB', a, C.white, 84);
  const dev = Math.abs(c.SNA - 82) > 0.6 || Math.abs(c.SNB - 80) > 0.6;
  const note = t > T.base2 + 0.4 && t < T.anb2 - 0.1 ? ['меняется только нижняя челюсть: SNB и ANB', C.dev] : t > T.each2 && t < T.base2 + 0.4 ? ['меняется только верхняя челюсть: SNA и ANB', C.dev]
    : t > T.anb2 ? ['ANB — сагиттальное соотношение челюстей', C.line] : ['классические ориентиры Steiner: 82° · 80° · 2°', C.dim];
  this.vals(x, [[`SNA ${nice(c.SNA)}°  ·  SNB ${t > T.snb2 ? nice(c.SNB) + '°' : '—'}  ·  ANB ${t > T.anb2 ? nice(c.ANB) + '°' : '—'}`, dev ? C.dev : C.ang, 48], [note[0], note[1], 34, 700]], { y: 1400, alpha: g(T.sna2 + 0.2) });
  this.bigPill(x, 1640, [['REFERENCE', C.ang], [' ≠ ', C.dim], ['TARGET', C.dev]], { size: 54, a: a * win(t, T.sag2 - 0.1, SC.B[1], 0.3, 0.25) });
}
function sSameANB(x, items, t) {
  const a = win(t, SC.C[0], SC.C[1], 0.25, 0.25);
  items.forEach(([d, c], j) => {
    this.ghost(x, d, ST.REF, 0.45 * a);
    this.sn(x, d, c, { width: 3.5, alpha: a }); this.na(x, d, c, { width: 3.5, alpha: a }); this.nb(x, d, c, { width: 3.5, alpha: a });
    this.tags(x, XR, d.clip[0] + 70, [[`SNA ${nice(c.SNA)}°`, C.ang, 44], [`SNB ${nice(c.SNB)}°`, C.ang, 44], [`ANB ${nice(c.ANB)}°`, C.line, 50],
      [j ? 'обе челюсти назад' : 'обе челюсти вперёд', C.dim, 34, after(t, T.diff3, 0.3)]], { a });
  });
  this.bigPill(x, 885, [['SAME ANB.', C.line], [' DIFFERENT JAWS.', C.dev]], { size: 50, a: a * after(t, T.same3, 0.3) });
  this.text(x, 'ANB не интерпретируют изолированно', 540, 1640, { size: 46, weight: 800, maxW: 1000, alpha: a * after(t, T.jaw3, 0.3) });
}
function sVertical(x, [[d, c]], t) {
  const a = win(t, SC.D[0], SC.D[1], 0.3, 0.25), g = (t0) => a * after(t, t0, 0.35);
  this.ghost(x, d, ST.REF, a * 0.5 * after(t, T.dir4 - 0.5, 0.3)); this.tracing(x, d, c, a * 0.55);
  this.sn(x, d, c, { alpha: g(SC.D[0] + 0.2), progress: after(t, SC.D[0] + 0.2, 0.5) });
  const dv = c.SNGoGn < 28.5 || c.SNGoGn > 35.5;
  this.plane(x, d, c.m6, c.p4, -2.6, 3.4, { color: C.line, width: 4.5, dash: [14, 9], alpha: g(T.next4 + 0.4), progress: after(t, T.next4 + 0.4, 0.5) });
  this.plane(x, d, c.Go, c.Gn, -0.1, 1.15, { color: dv ? C.dev : C.line, width: 5, alpha: g(T.ver4), progress: after(t, T.ver4, 0.5) });
  this.lineAngle(x, d, c.N, c.S, c.p4, c.m6, '', { radius: 150, alpha: g(T.next4 + 0.8) });
  this.lineAngle(x, d, c.N, c.S, c.Gn, c.Go, '', { radius: 95, alpha: g(T.ver4 + 0.4) });
  topTitle.call(this, x, 'VERTICAL', 'SN–GoGn · SN–OP', a);
  const lab = c.SNGoGn < 28.5 ? ['ГИПОДИВЕРГЕНТНЫЙ', C.dev] : c.SNGoGn > 35.5 ? ['ГИПЕРДИВЕРГЕНТНЫЙ', C.dev] : ['НОРМОДИВЕРГЕНТНЫЙ', C.line];
  this.vals(x, [[`SN–GoGn ${nice(c.SNGoGn)}°  ·  SN–OP ${nice(c.SNOP)}°`, C.ang, 48], [lab[0], lab[1], 42],
    [t > T.dir4 - 0.5 ? 'ротация нижней челюсти и наклон окклюзионной плоскости' : 'Steiner: 32° · 14° — паттерн, а не прогноз роста', C.dim, 32, 600]], { y: 1350, alpha: g(T.pat4) });
}
function sDental(x, [[d, c]], t) {
  const a = win(t, SC.E[0], SC.E[1], 0.3, 0.25), g = (t0) => a * after(t, t0, 0.3), ph = INCL_PH(t), demo = t > T.ang6 - 0.2;
  this.tracing(x, d, c, a * 0.45);
  this.na(x, d, c, { alpha: a }); this.nb(x, d, c, { alpha: a * (demo && ph !== 'ii' ? 0.35 : 1) });
  if (demo && ph !== 'ii') this.incisorGhost(x, d, ST.REF, 'U', 0.6 * a);
  const hiA = demo && ph === 'incl', hiP = demo && ph === 'pos';
  this.axis(x, d, c.apexU, c.tipU, hiA ? C.dev : C.white, 0.35, a); this.axis(x, d, c.apexL, c.tipL, C.white, 0.35, a * (demo && ph !== 'ii' ? 0.4 : 1));
  this.lineAngle(x, d, c.apexU, c.tipU, c.N, c.A, `${nice(c.U1NAdeg)}°`, { radius: 70, lr: 1.9, size: 44, col: hiA ? C.dev : C.ang, alpha: g(T.u22), progress: after(t, T.u22, 0.4) });
  this.perp(x, d, c.U1f, c.N, c.A, `${nice(c.U1NAmm)} mm`, { dx: 30, size: 44, col: hiP ? C.dev : C.ang, alpha: g(T.u4) });
  if (!demo || ph === 'ii') {
    const b = demo ? a : 1;
    this.lineAngle(x, d, c.apexL, c.tipL, c.N, c.B, `${nice(c.L1NBdeg)}°`, { radius: 70, lr: 1.9, size: 44, flipA: true, flipB: true, alpha: b * g(T.l25), progress: after(t, T.l25, 0.4) });
    this.perp(x, d, c.L1fNB, c.N, c.B, `${nice(c.L1NBmm)} mm`, { dx: 30, dy: 36, size: 44, alpha: b * g(T.l4) });
  }
  if (ph === 'ii') this.lineAngle(x, d, c.tipU, c.apexU, c.tipL, c.apexL, `${nice(c.II)}°`, { col: C.line, radius: 110, lr: 1.45, size: 48, ldx: -40, alpha: a * after(t, T.diff6 + 0.5, 0.3), progress: after(t, T.diff6 + 0.5, 0.5) });
  const title = !demo ? ['DENTAL', 'U1–NA · L1–NB', C.white] : ph === 'incl' ? ['НАКЛОН', 'угол меняется · положение 4 mm', C.dev] : ph === 'pos' ? ['SAME ANGLE.', 'DIFFERENT POSITION.', C.ang] : ['МЕЖРЕЗЦОВЫЙ УГОЛ', 'наклон и положение — вместе', C.line];
  topTitle.call(this, x, title[0], title[1], a, title[2], 82);
  const row1 = !demo ? `U1–NA ${t > T.u4 ? `${nice(c.U1NAdeg)}° / ${nice(c.U1NAmm)} mm` : `${nice(c.U1NAdeg)}°`}${t > T.l25 ? `   ·   L1–NB ${t > T.l4 ? `${nice(c.L1NBdeg)}° / ${nice(c.L1NBmm)} mm` : `${nice(c.L1NBdeg)}°`}` : ''}`
    : ph === 'ii' ? `межрезцовый угол ${nice(c.II)}°` : `U1–NA ${nice(c.U1NAdeg)}° / ${nice(c.U1NAmm)} mm`;
  const row2 = !demo ? 'угол — наклон · мм — положение относительно линии' : ph === 'incl' ? 'наклон: 22° → 40° → 3°, режущий край на 4 mm' : ph === 'pos' ? 'корпусное перемещение: 4 → 8 → −2 mm, угол 22°' : 'классический ориентир 131°';
  this.vals(x, [[row1, ph === 'ii' && demo ? C.line : C.ang, 42], [row2, C.dim, 32, 600]], { y: 1400, alpha: g(T.u22 - 0.1) });
}
function sSoft(x, [[d, c]], t) {
  const a = win(t, SC.F[0], SC.F[1], 0.25, 0.25), sl = after(t, T.lips7 - 0.1, 0.3), s = c.soft, P = (q) => this.proj(d, q);
  if (sl < 0.99) {
    const b = a * (1 - sl);
    this.tracing(x, d, c, b * 0.5); this.nb(x, d, c, { alpha: b });
    this.perp(x, d, c.L1fNB, c.N, c.B, `L1 ${nice(c.L1NBmm)} mm`, { dx: 30, size: 42, alpha: b * after(t, T.low7, 0.3) });
    this.perp(x, d, c.Pog, c.N, c.B, `Pog ${nice(c.PogNB)} mm`, { dx: 30, size: 42, col: C.line, alpha: b * after(t, T.chin7, 0.3) });
    topTitle.call(this, x, 'HOLDAWAY RATIO', 'L1–NB : Pog–NB', b);
    this.vals(x, [[`L1–NB ${nice(c.L1NBmm)} mm  :  Pog–NB ${nice(c.PogNB)} mm`, C.ang, 44], ['чем выраженнее подбородок, тем лучше он маскирует выдвинутые резцы', C.dim, 32, 600]], { y: 1400, alpha: b * after(t, T.chin7, 0.3) });
  }
  if (sl > 0.01) {
    const b = a * sl;
    this.soft(x, d, c, { fill: 0.42 * b, edge: b });
    this.plane(x, d, s.pgs, c.Spt, -0.12, 1.25, { color: C.line, width: 5, glow: 0.4, alpha: b, progress: after(t, T.lips7, 0.5) });
    this.dot(x, P(s.pgs), { r: 7, color: C.line, alpha: b }); this.dot(x, P(c.Spt), { r: 7, color: C.line, alpha: b });
    this.text(x, 'S-line', P(c.Spt)[0] + 30, P(c.Spt)[1] - 40, { size: 42, weight: 800, color: C.line, align: 'left', alpha: b });
    if (t > T.sl7) { this.perp(x, d, s.ls, s.pgs, c.Spt, '', { col: C.soft, alpha: b }); this.perp(x, d, s.li, s.pgs, c.Spt, '', { col: C.soft, alpha: b }); }
    const lab = c.ULs > 1.5 ? ['ГУБЫ ВПЕРЕДИ S-LINE', C.dev] : c.ULs < -1.5 ? ['ГУБЫ ПОЗАДИ S-LINE', C.dev] : ['ГУБЫ НА S-LINE', C.line];
    topTitle.call(this, x, 'STEINER S-LINE', 'Pog′ → середина «S» носа', b);
    this.vals(x, [[lab[0], lab[1], 44], [`верхняя ${r1(c.ULs)} mm  ·  нижняя ${r1(c.LLs)} mm`, C.soft, 38]], { y: 1350, alpha: b * after(t, T.sl7, 0.3) });
    this.bigPill(x, 1640, [['NOT A UNIVERSAL AESTHETIC GOAL', C.ang]], { size: 44, a: b * after(t, T.aes8 - 0.1, 0.3) });
  }
}
function sClinical(x, items, t) {
  const a = win(t, SC.G[0], SC.G[1], 0.25, 0.2);
  const dim = (t0, t1) => (t < t0 ? 0 : t < t1 ? after(t, t0, 0.3) : lerp(1, 0.45, after(t, t1, 0.3)));
  items.forEach(([d, c], j) => {
    const prof = after(t, T.sim9 - 0.1, 0.4);
    this.soft(x, d, c, { fill: 0.16 * prof, edge: 0.65 * prof, clip: d.clip });
    const skA = j === 0 ? after(t, T.sk9 - 0.1, 0.4) : after(t, T.skB9 - 0.1, 0.4);
    this.sn(x, d, c, { width: 3.5, alpha: a * skA * 0.9 }); this.na(x, d, c, { width: 3.5, alpha: a * skA * 0.9 }); this.nb(x, d, c, { width: 3.5, alpha: a * skA * 0.9 });
    const vA = j === 0 ? after(t, T.ver9 - 0.1, 0.4) : after(t, T.norm9 - 0.2, 0.4);
    this.plane(x, d, c.Go, c.Gn, -0.1, 1.15, { color: j ? C.line : C.dev, width: 4, alpha: a * vA * 0.9 });
    const incA = j === 0 ? after(t, T.comp9 - 0.1, 0.3) : after(t, T.up9 - 0.1, 0.3);
    this.axis(x, d, c.apexU, c.tipU, j && incA > 0.5 ? C.dev : C.white, 0.15, a); this.axis(x, d, c.apexL, c.tipL, !j && incA > 0.5 ? C.dev : C.white, 0.15, a);
    this.ojMark(x, d, c, C.ang, a * 0.9);
    const rows = j === 0
      ? [[`ANB ${nice(c.ANB)}° · SNB ${nice(c.SNB)}°`, C.dev, 40, dim(T.sk9 - 0.1, T.ver9 - 0.1)],
        [`SN–GoGn ${nice(c.SNGoGn)}°`, C.dev, 40, dim(T.ver9 - 0.1, T.comp9 - 0.1)],
        [`L1–NB ${nice(c.L1NBdeg)}° / ${nice(c.L1NBmm)} mm`, C.dev, 40, dim(T.comp9 - 0.1, T.sim9 - 0.1)],
        [`U1–NA ${nice(c.U1NAdeg)}° / ${nice(c.U1NAmm)} mm`, C.line, 36, dim(T.comp9 + 0.3, T.sim9 - 0.1)]]
      : [[`ANB ${nice(c.ANB)}° · SNB ${nice(c.SNB)}°`, C.line, 40, dim(T.skB9 - 0.1, T.up9 - 0.1)],
        [`SN–GoGn ${nice(c.SNGoGn)}°`, C.line, 40, dim(T.norm9 - 0.2, T.up9 - 0.1)],
        [`U1–NA ${nice(c.U1NAdeg)}° / ${nice(c.U1NAmm)} mm`, C.dev, 40, dim(T.up9 - 0.1, T.sim9 - 0.1)],
        [`L1–NB ${nice(c.L1NBdeg)}° / ${nice(c.L1NBmm)} mm`, C.line, 36, dim(T.up9 + 0.3, T.sim9 - 0.1)]];
    const tag = j === 0 ? ['компенсация L1', after(t, T.comp9 + 0.2, 0.3)] : ['проклинация U1', after(t, T.up9 + 0.3, 0.3)];
    this.tags(x, XR, d.clip[0] + 50, [...patientHead(x, d, j, 1), ...rows, [tag[0], C.ang, 36, tag[1] * (t < T.sim9 - 0.1 ? 1 : 0.45)],
      [`губы / S-line: ${r1(c.ULs)} · ${r1(c.LLs)} mm`, C.soft, 34, after(t, T.sim9, 0.3)]], { a });
  });
  const pills = t < T.ver9 - 0.1 ? 'SKELETON' : t < T.comp9 - 0.1 ? 'VERTICAL' : t < T.up9 - 0.1 ? 'COMPENSATION' : t < T.sim9 - 0.1 ? 'INCISORS' : 'PROFILE';
  const plan = after(t, T.plan9 - 0.1, 0.3);
  this.bigPill(x, 885, [[pills, C.line]], { size: 52, a: a * after(t, T.sk9 - 0.2, 0.3) * (1 - plan) });
  this.bigPill(x, 885, [['SAME OVERJET', C.ang], [' ≠ ', C.dim], ['SAME PLAN', C.dev]], { size: 50, a: a * plan });
}
function sFinal(x, items, t) {
  const fade = after(t, T.but10 - 0.2, 0.8), a = after(t, SC.H[0], 0.3);
  [['СКЕЛЕТ', C.line, T.sk10, 1250], ['ЗУБЫ', C.ang, T.te10, 1370], ['СОЧЕТАНИЕ', C.soft, T.both10, 1490]].forEach(([s, col, t0, y]) =>
    this.pill(x, 540, y, s, { color: col, size: 48, alpha: a * after(t, t0 - 0.05, 0.25) * (1 - fade), glow: t >= t0 ? Math.exp(-(t - t0) * 2.5) : 0, padX: 30 }));
  this.text(x, 'ГДЕ ПРОБЛЕМА?', 540, 1110, { size: 56, weight: 800, alpha: a * after(t, T.pr10, 0.3) * (1 - fade) });
  this.text(x, 'UNDERSTAND THE PATIENT.', 540, 780, { size: 70, weight: 800, color: C.line, maxW: 1000, alpha: after(t, T.uni10 - 0.1, 0.35) });
  this.text(x, 'NOT JUST THE NUMBERS.', 540, 900, { size: 70, weight: 800, color: C.ang, maxW: 1000, alpha: after(t, T.goal10 + 0.2, 0.35) });
}

// sound accents (tools/build_audio.mjs): [time, kind]
export const ACCENTS = [
  [0.05, 'tick'], [T.oj1, 'chime'], [T.jaw1, 'tick'], [T.tooth1, 'impact'], [T.how1 + 0.1, 'sweep'],
  [SC.B[0], 'whoosh'], [SC.B[0] + 0.25, 'tick'], [SC.B[0] + 0.45, 'tick'], [SC.B[0] + 0.65, 'tick'], [SC.B[0] + 0.85, 'tick'],
  [T.sna2 + 0.3, 'chime'], [T.snb2 + 0.3, 'chime'], [T.each2 + 0.1, 'sweep'], [T.base2 + 0.5, 'sweep'], [T.anb2, 'chime'], [T.sag2, 'tick'],
  [SC.C[0], 'whoosh'], [T.same3, 'impact'],
  [SC.D[0], 'whoosh'], [T.next4 + 0.4, 'sweep'], [T.ver4, 'sweep'], [T.dir4, 'tick'], [T.ctl4 + 0.2, 'tick'],
  [SC.E[0], 'whoosh'], [T.u22, 'chime'], [T.u4, 'tick'], [T.l25, 'chime'], [T.l4, 'tick'],
  [T.incl6, 'sweep'], [T.pos6, 'sweep'], [T.line6 + 0.05, 'impact'], [T.diff6 + 0.5, 'chime'],
  [SC.F[0], 'whoosh'], [T.low7, 'tick'], [T.chin7, 'tick'], [T.lips7, 'sweep'], [T.aes8, 'chime'],
  [SC.G[0], 'whoosh'], [T.sk9, 'tick'], [T.ver9, 'tick'], [T.comp9, 'chime'], [T.skB9, 'tick'], [T.up9, 'chime'], [T.sim9, 'tick'], [T.plan9, 'impact'],
  [SC.H[0], 'whoosh'], [T.sk10, 'tick'], [T.te10, 'tick'], [T.both10, 'tick'], [T.uni10, 'chime'], [T.goal10 + 0.2, 'chime'],
];
export const CHORDS = [[0, 'Dm9'], [SC.B[0], 'Bbmaj7'], [SC.E[0], 'Fmaj9'], [SC.G[0], 'Gm9'], [SC.H[0], 'Dm9']];
