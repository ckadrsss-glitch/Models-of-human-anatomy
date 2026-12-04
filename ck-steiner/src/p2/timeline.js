// ============================================================================
//  STEINER — Part 2: treatment planning with the Acceptable Compromise (RU). No Chevron diagram (author's decision).
//  All values measured on the rendered specimen; events anchored to the narration words (src/p2/words.js).
// ============================================================================
import { VOICE } from './voice.js';
import { WORDS } from './words.js';
import { STATES as ST } from '../states.js';
import { C, CAM, nice, r1 } from '../style.js';
import { smooth, win, after, lerp, camKeys, stateKeys, wordClock } from '../tl.js';
import { warp2 } from '../morph.js';
import { CONTOURS } from '../contours.js';
import SECTION from '../section.js';
export { VOICE };

export const OUTRO_T0 = 54.9;
export const DURATION = 56.9;
const W = wordClock(VOICE, WORDS);
export const T = {
  why1: W(1, 'почему'), not1: W(1, 'не'), pat1: W(1, 'пациенту'),
  st2: W(2, 'steiner'), ind2: W(2, 'индивидуализировать'), skel2: W(2, 'скелетного'),
  tab3: W(3, 'таблицу'), ac3: W(3, 'acceptable'),
  anb4: W(4, 'anb'), up4: W(4, 'верхних'), low4: W(4, 'нижних'),
  zero5: W(5, 'ноль'), cross5: W(5, 'обратное'), six5: W(5, 'шести'), gap5: W(5, 'увеличенную'), ref5: W(5, 'ориентиры'), cont5: W(5, 'контакт'),
  look6: W(6, 'посмотрите'), prot6: W(6, 'протрузия'), ii6: W(6, 'межрезцовый'),
  anb7: W(7, 'anb'), clos7: W(7, 'ближе'), na7: W(7, 'na'),
  calc8: W(8, 'рассчитав'), anat8: W(8, 'анатомия'), move8: W(8, 'перемещение'),
  norm9: W(9, 'нормы'), ind9: W(9, 'индивидуальным'),
};
export const SC = { A: [0, 4.3], B: [4.3, 9.9], C: [9.9, 18.2], D: [18.2, 29.9], E: [29.9, 36.2], F: [36.2, 43.4], G: [43.4, 50.4], H: [50.4, OUTRO_T0] };
const HERO = { k: 4.0, cz: -36, cy: -46 };
const SECT = { k: 9.2, cz: 6, cy: -88 };
const CHART = [[-1, 25, 7, 22, 3.25], [0, 24, 6, 23, 3.5], [1, 23, 5, 24, 3.75], [2, 22, 4, 25, 4], [3, 21, 3, 26, 4.25], [4, 20, 2, 27, 4.5], [5, 19, 1, 28, 4.75], [6, 18, 0, 29, 5], [7, 17, -1, 30, 5.25], [8, 16, -2, 31, 5.5]];
const SKB = [[SC.B[0] + 0.3, ST.ANB0], [T.ind2, ST.ANB0], [T.ind2 + 0.8, ST.REF], [T.skel2 - 0.3, ST.REF], [T.skel2 + 0.5, ST.ANB6], [SC.B[1], ST.ANB6]];
const DEMO0 = [[SC.D[0], ST.ANB0_STD], [T.six5 - 0.2, ST.ANB0_STD]];
const DEMO6 = [[T.six5, ST.ANB6_STD], [T.ref5, ST.ANB6_STD], [T.ref5 + 0.8, ST.ANB6_AC], [T.cont5 + 0.6, ST.ANB6_AC]];
const DEMO0B = [[T.cont5 + 0.7, ST.ANB0_STD], [T.cont5 + 1.0, ST.ANB0_STD], [T.cont5 + 1.7, ST.ANB0_AC]];

export function frame(t) {
  const dip = (a, w = 0.18) => Math.min(1, smooth(Math.abs(t - a) / w));
  const alpha = Math.min(dip(SC.A[1]), dip(SC.E[0]), dip(T.six5 - 0.1), dip(T.cont5 + 0.65));
  if (t < SC.A[1]) {
    const tri = CAM.tri;
    return { cam: camKeys(t, [[0, tri], [SC.A[1], { ...tri, k: 3.05, cz: -12 }]]), alpha, skulls: [ST.ANB0_STD, ST.REF, ST.ANB6_STD].map((P, i) => ({ P, y: tri.dy[i], clip: tri.clip[i] })), draw: sHook };
  }
  if (t < SC.B[1]) return { cam: camKeys(t, [[SC.B[0], { ...HERO, k: 3.6 }], [SC.B[1], CAM.skel]]), alpha: alpha * 0.9, skulls: [{ P: stateKeys(t, SKB) }], draw: sSkel };
  if (t < SC.C[1]) return { cam: CAM.full, alpha: 0.1, skulls: [{ P: ST.REF }], draw: sTable };
  if (t < SC.D[1]) {
    const P = t < T.six5 - 0.1 ? stateKeys(t, DEMO0) : t < T.cont5 + 0.65 ? stateKeys(t, DEMO6) : stateKeys(t, DEMO0B);
    return { cam: camKeys(t, [[SC.D[0], CAM.full], [SC.D[0] + 0.9, CAM.teeth]]), alpha: alpha * 0.82, skulls: [{ P }], draw: sDemo };
  }
  if (t < SC.E[1]) return { cam: camKeys(t, [[SC.E[0], CAM.full], [SC.E[1], { ...CAM.full, k: 4.6, cz: -24, cy: -66 }]]), alpha: alpha * 0.88, skulls: [{ P: ST.CASE2 }], draw: sCase };
  if (t < SC.F[1]) return { cam: camKeys(t, [[SC.F[0], { ...CAM.full, k: 4.6, cz: -24, cy: -66 }], [SC.F[0] + 1.0, CAM.teeth]]), alpha: 0.8, skulls: [{ P: ST.CASE2 }], draw: sTarget };
  if (t < SC.G[1]) return { cam: camKeys(t, [[SC.G[0], CAM.teeth], [SC.G[0] + 1.0, SECT]]), alpha: lerp(0.8, 0.12, after(t, SC.G[0] + 0.3, 0.8)), skulls: [{ P: ST.CASE2 }], draw: sSection };
  return { cam: CAM.full, alpha: 0.12, skulls: [{ P: ST.REF }], draw: sFinal };
}

function topTitle(x, s, sub, a, col = C.white, size = 84) {
  this.text(x, s, 540, 296, { size, weight: 800, color: col, alpha: a, spacing: 4, maxW: 1000 });
  if (sub) this.text(x, sub, 540, 380, { size: 40, weight: 700, alpha: a, spacing: 3, maxW: 1000 });
}
const fit = (c) => (c.tipDX < -0.3 ? ['CROSSBITE', C.dev] : c.tipDX > 5 ? [`OVERJET ${nice(c.tipDX)} mm`, C.dev] : ['CONTACT', C.line]);
function sHook(x, items, t) {
  const out = 1 - smooth((t - (SC.A[1] - 0.25)) / 0.25);
  items.forEach(([d, c]) => {
    this.na(x, d, c, { width: 3.5, alpha: out }); this.nb(x, d, c, { width: 3.5, alpha: out });
    this.axis(x, d, c.apexU, c.tipU, C.white, 0.1); this.axis(x, d, c.apexL, c.tipL, C.white, 0.1);
    const y0 = d.clip[0] + 80, f = fit(c);
    this.text(x, `ANB ${nice(c.ANB)}°`, 1046, y0, { size: 50, weight: 800, color: C.line, align: 'right', alpha: out });
    this.text(x, '22°/4 · 25°/4', 1046, y0 + 60, { size: 36, weight: 700, color: C.ang, align: 'right', alpha: out });
    this.text(x, f[0], 1046, y0 + 112, { size: 36, weight: 800, color: f[1], align: 'right', alpha: out * after(t, T.not1 - 0.2) });
  });
  this.text(x, 'STOP USING THE SAME TARGETS', 540, 1830, { size: 50, weight: 800, color: C.dev, maxW: 1000, alpha: out });
}
function sSkel(x, [[d, c]], t) {
  const a = win(t, SC.B[0], SC.B[1], 0.3, 0.25);
  this.tracing(x, d, c, a * 0.5); this.sn(x, d, c, { alpha: a }); this.na(x, d, c, { alpha: a }); this.nb(x, d, c, { alpha: a });
  topTitle.call(this, x, "STEINER'S", 'ACCEPTABLE COMPROMISE', a);
  this.vals(x, [[`ANB ${nice(c.ANB)}°`, C.line, 60], ['индивидуализация резцов по скелетному соотношению', C.dim, 32, 600]], { y: 1380, alpha: a });
}
function sTable(x, items, t) {
  const a = win(t, SC.C[0], SC.C[1], 0.3, 0.25);
  topTitle.call(this, x, 'ACCEPTABLE COMPROMISE', 'ACCEPTABLE ARRANGEMENTS · STEINER', a, C.white, 64);
  // highlight sweep on «ANB … верхних … нижних»: 0° → 2° → 6°
  const hlANB = t < T.anb4 ? 2 : t < T.up4 ? 0 : t < T.low4 + 0.6 ? 2 : 6;
  CHART.forEach((r, i) => {
    const ca = a * after(t, SC.C[0] + 0.15 + i * 0.06, 0.25);
    if (ca > 0.003) { this.ctx.save(); this.ctx.globalAlpha = ca; this.chartCell(x, 140 + (i % 5) * 200, 640 + Math.floor(i / 5) * 300, r, { ideal: r[0] === 2, hl: r[0] === hlANB && r[0] !== 2 }); this.ctx.restore(); }
  });
  this.text(x, 'IDEAL', 540, 470, { size: 34, weight: 800, color: C.dev, spacing: 4, alpha: a });
  this.text(x, 'угол U1–NA · мм U1–NA  /  угол L1–NB · мм L1–NB', 540, 1190, { size: 30, weight: 600, color: C.dim, alpha: a });
  this.text(x, 'на 1° ANB: U1 −1° / −1 mm · L1 +1° / +0.25 mm', 540, 1270, { size: 36, weight: 700, color: C.ang, alpha: a * after(t, T.anb4) });
}
function sDemo(x, [[d, c]], t) {
  const a = win(t, SC.D[0], SC.D[1], 0.3, 0.25);
  const std = Math.abs(c.U1NAdeg - 22) < 0.6 && Math.abs(c.L1NBdeg - 25) < 0.6;
  this.na(x, d, c, { alpha: a }); this.nb(x, d, c, { alpha: a });
  this.axis(x, d, c.apexU, c.tipU, std ? C.dev : C.line); this.axis(x, d, c.apexL, c.tipL, std ? C.dev : C.line);
  this.perp(x, d, c.U1f, c.N, c.A, `${nice(c.U1NAmm)} mm`, { dx: 30, col: std ? C.dev : C.line });
  this.perp(x, d, c.L1fNB, c.N, c.B, `${nice(c.L1NBmm)} mm`, { dx: 30, dy: 36, col: std ? C.dev : C.line });
  const f = fit(c);
  topTitle.call(this, x, `ANB ${nice(c.ANB)}°`, std ? 'стандарт 22°/4 · 25°/4' : 'ориентир таблицы', a);
  this.pill(x, 540, 470, f[0], { color: f[1], size: 44, alpha: a * after(t, std && c.ANB < 1 ? T.cross5 - 0.1 : SC.D[0] + 0.5), padX: 30 });
  this.vals(x, [[`U1–NA ${nice(c.U1NAdeg)}°/${nice(c.U1NAmm)} mm  ·  L1–NB ${nice(c.L1NBdeg)}°/${nice(c.L1NBmm)} mm`, std ? C.dev : C.line, 38]], { y: 1440, alpha: a });
}
function sCase(x, [[d, c]], t) {
  const a = win(t, SC.E[0], SC.E[1], 0.25, 0.25), g = (t0) => a * after(t, t0, 0.3);
  this.soft(x, d, c, { fill: 0.14 * a, edge: 0.6 * a }); this.tracing(x, d, c, a * 0.6);
  this.na(x, d, c, { width: 4, alpha: a }); this.nb(x, d, c, { width: 4, alpha: a });
  this.axis(x, d, c.apexU, c.tipU, t > T.prot6 ? C.dev : C.white); this.axis(x, d, c.apexL, c.tipL, t > T.prot6 ? C.dev : C.white);
  topTitle.call(this, x, 'ПАЦИЕНТКА, 18 ЛЕТ', t > T.prot6 ? 'БИМАКСИЛЛЯРНАЯ ПРОТРУЗИЯ' : 'CASE', a, C.white, 64);
  this.vals(x, [[`SNA ${nice(c.SNA)}°  ·  SNB ${nice(c.SNB)}°  ·  ANB ${nice(c.ANB)}°`, C.line, 38],
    [`U1–NA ${nice(c.U1NAdeg)}°/${nice(c.U1NAmm)} mm  ·  L1–NB ${nice(c.L1NBdeg)}°/${nice(c.L1NBmm)} mm`, t > T.prot6 ? C.dev : C.ang, 36],
    [`межрезцовый угол ${nice(c.II)}°`, t > T.ii6 ? C.dev : C.dim, 36],
    [`SN–OP ${nice(c.SNOP)}°  ·  SN–GoGn ${nice(c.SNGoGn)}°  ·  Pog–NB ${nice(c.PogNB)} mm`, C.dim, 30, 600]], { y: 1310, alpha: a });
}
function sTarget(x, [[d, c]], t) {
  const a = win(t, SC.F[0], SC.F[1], 0.25, 0.25);
  this.na(x, d, c, { alpha: a }); this.nb(x, d, c, { alpha: a });
  const g = a * after(t, T.anb7 + 0.3, 0.4);
  this.incisorGhost(x, d, ST.CASE2_AC, 'U', 0.9 * g, C.line); this.incisorGhost(x, d, ST.CASE2_AC, 'L', 0.9 * g, C.line);
  this.axis(x, d, c.apexU, c.tipU, C.dev); this.axis(x, d, c.apexL, c.tipL, C.dev);
  this.perp(x, d, c.U1f, c.N, c.A, `${nice(c.U1NAmm)} mm`, { dx: 60, dy: -40, col: C.dev });
  this.perp(x, d, c.L1fNB, c.N, c.B, `${nice(c.L1NBmm)} mm`, { dx: 60, dy: 50, col: C.dev });
  topTitle.call(this, x, `ANB ${nice(c.ANB)}°`, 'ориентир таблицы — бирюзовый контур', a, C.white, 80);
  this.vals(x, [[`сейчас: U1–NA ${nice(c.U1NAdeg)}°/${nice(c.U1NAmm)} mm · L1–NB ${nice(c.L1NBdeg)}°/${nice(c.L1NBmm)} mm`, C.dev, 34],
    ['таблица (ANB 4.5°): U1 19.5° / 1.5 mm · L1 27.5° / 4.6 mm', C.line, 34], ['ориентир, не результат лечения', C.dim, 30, 600]], { y: 1400, alpha: a * after(t, T.clos7 - 0.3) });
}
/** midsagittal section of the alveolar processes (mesh slice through the central incisors, src/section.json), warped to state P */
function sectionPolys(P) {
  const map = (pts, part, inc, anc) => pts.map((q) => warp2(q, part, P, inc, anc || q));
  return {
    mand: SECTION.mand.map((p) => map(p, 1, 0)), max: SECTION.max.map((p) => map(p, 0, 0)),
    incL: SECTION.incL.map((p) => map(p, 3, 2, CONTOURS.apexL)), incU: SECTION.incU.map((p) => map(p, 2, 1, CONTOURS.apexU)),
  };
}
function sSection(x, [[d, c]], t) {
  const a = win(t, SC.G[0] + 0.3, SC.G[1], 0.5, 0.25), Pp = (q) => this.proj(d, q);
  const S = sectionPolys(ST.CASE2), G = sectionPolys(ST.CASE2_AC);
  const fill = (poly, col, fa, stroke, w) => { if (!poly.length) return; x.save(); x.globalAlpha = a; x.beginPath(); poly.map(Pp).forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.closePath();
    if (fa) { x.globalAlpha = a * fa; x.fillStyle = col; x.fill(); } x.globalAlpha = a; x.strokeStyle = stroke; x.lineWidth = w; x.lineJoin = 'round'; x.stroke(); x.restore(); };
  for (const p of S.mand) fill(p, '#d9c7a4', 0.55, '#ffffff', 6);
  for (const p of S.max) fill(p, '#d9c7a4', 0.55, '#ffffff', 6);
  for (const p of S.incL) fill(p, '#f2ece0', 0.75, C.dev, 3);
  for (const p of S.incU) fill(p, '#f2ece0', 0.75, C.dev, 3);
  const ga = a * after(t, T.calc8 + 0.2, 0.4);
  for (const p of [...G.incL, ...G.incU]) this.polyline(x, p.map(Pp), { color: C.line, width: 3, alpha: ga, dash: [10, 8], close: true });
  // cortical plate labels (vestibular = most anterior, lingual/palatal = most posterior part of each section)
  const lab = (poly, side, str, dy) => { if (!poly.length) return; const pts = poly.filter((q) => q[1] < poly.reduce((m, r) => Math.max(m, r[1]), -1e9) - 2);
    const q = pts.reduce((m, r) => ((side > 0 ? r[0] > m[0] : r[0] < m[0]) ? r : m), pts[0]); const P = Pp(q);
    this.text(x, str, P[0] + side * 24, P[1] + dy, { size: 30, weight: 700, color: '#ffffff', alpha: a * after(t, T.anat8 - 0.4), align: side > 0 ? 'left' : 'right' }); };
  lab(S.mand[0] || [], 1, 'вестибулярная кортикальная пластинка', 40); lab(S.mand[0] || [], -1, 'язычная', 40); lab(S.max[0] || [], -1, 'нёбная', -10);
  topTitle.call(this, x, 'BIOLOGICAL LIMITS', 'сагиттальный срез альвеолы', a, C.line, 76);
  this.vals(x, [['красный — сейчас · бирюзовый пунктир — ориентир таблицы', C.white, 32, 700], ['перемещение ограничено альвеолой, пародонтом и профилем', C.dim, 30, 600],
    ['цефалометрия не определяет показания к удалению или операции', C.dim, 28, 500]], { y: 1420, alpha: a * after(t, T.anat8) });
}
function sFinal(x, items, t) {
  const g = (t0) => after(t, t0, 0.35);
  this.text(x, 'INDIVIDUAL TARGETS', 540, 720, { size: 76, weight: 800, color: C.ang, alpha: g(SC.H[0]) });
  this.text(x, 'BIOLOGICAL LIMITS', 540, 860, { size: 76, weight: 800, color: C.line, alpha: g(SC.H[0] + 0.5) });
  this.text(x, 'DIAGNOSIS BEFORE MECHANICS', 540, 1000, { size: 62, weight: 800, color: '#ffffff', alpha: g(T.ind9 - 0.3) });
}

export const ACCENTS = [
  [0.05, 'tick'], [T.not1 - 0.2, 'impact'], [SC.A[1] - 0.3, 'whoosh'], [T.ind2, 'sweep'], [T.skel2, 'sweep'],
  [SC.C[0], 'whoosh'], [T.ac3, 'chime'], [T.anb4, 'tick'], [T.up4, 'tick'], [T.low4 + 0.6, 'tick'],
  [SC.D[0], 'whoosh'], [T.cross5, 'impact'], [T.six5, 'whoosh'], [T.gap5, 'impact'], [T.ref5 + 0.4, 'sweep'], [T.cont5, 'chime'], [T.cont5 + 1.4, 'chime'],
  [SC.E[0], 'whoosh'], [T.prot6, 'chime'], [T.ii6, 'chime'], [SC.F[0], 'whoosh'], [T.anb7 + 0.3, 'sweep'], [T.clos7, 'chime'],
  [SC.G[0], 'whoosh'], [T.calc8 + 0.2, 'sweep'], [T.anat8, 'impact'], [SC.H[0], 'whoosh'], [SC.H[0] + 0.5, 'chime'], [T.ind9 - 0.3, 'impact'],
];
export const CHORDS = [[0, 'Dm9'], [SC.C[0], 'Bbmaj7'], [SC.E[0], 'Fmaj9'], [SC.G[0], 'Gm9'], [SC.H[0], 'Dm9']];
