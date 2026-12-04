// ============================================================================
//  Steiner analysis — KEYFRAMES for approval (static compositions, same renderer as the film).
//  Every line, angle and number is measured on the rendered (deformed) specimen: src/morph.js → ceph().
//  Visual language of the CK Jarabak film: turquoise diagnostic lines, gold angles, red deviations.
//  usage: CK.key('P1_02') in index.html?render=1  (tools/keyframes.cjs renders them all)
// ============================================================================
import { Film } from './film.js';
import { STATES as ST } from './states.js';
import { backgroundCanvas, drawTopLabel, drawLogo, BRAND } from './brand.js';
import { lineX } from './morph.js';
import { CHART, chevrons } from './chevron.js';

const W = BRAND.width, H = BRAND.height;
const C = { line: '#33e3c6', ang: '#ffc24a', dev: '#ff6e6e', soft: '#f6c7ab', white: '#ffffff', dim: '#c9d4e6', ref: '#9fb3cf' };
const r1 = (v) => (Math.round(v * 10) / 10).toFixed(1).replace('-', '−');
const ri = (v) => String(Math.round(v)).replace('-', '−');
const nice = (v) => (Math.abs(v - Math.round(v)) < 0.05 ? ri(v) : r1(v));
const CAM = {
  full: { k: 4.3, cz: -32, cy: -60 },
  skel: { k: 5.1, cz: -30, cy: -52 },
  vert: { k: 5.0, cz: -32, cy: -70 },
  teeth: { k: 12.5, cz: 8, cy: -88 },
  soft: { k: 7.0, cz: 8, cy: -88 },
  pair: { k: 3.5, cz: -19.7, cy: -40, dyA: 148.7, dyB: -35.6, clipA: [240, 885], clipB: [885, 1530] },
  tri: { k: 2.9, cz: -16, cy: -60, dy: [176.5, 0, -176.5], clip: [[240, 750], [750, 1260], [1260, 1770]] },
};
const foot = (p, a, b) => { const d = [b[0] - a[0], b[1] - a[1]], l = d[0] * d[0] + d[1] * d[1], t = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / l; return [a[0] + d[0] * t, a[1] + d[1] * t]; };

Object.assign(Film.prototype, {
  /** render one static composition: skulls [{P, y, clip}] with camera cam; draw(x, items) adds the overlay */
  renderComp(cam, skulls, draw, { alpha = 1 } = {}) {
    this.t = 1000;                                      // landmarks fully born
    this.state = { cam, skulls: skulls.map((s) => ({ z: 0, y: 0, role: 'k', ...s })), alpha };
    const st = this.state, r = this.renderer, c3 = this.camera, k = cam.k;
    c3.left = -W / 2 / k; c3.right = W / 2 / k; c3.top = H / 2 / k; c3.bottom = -H / 2 / k;
    c3.position.set(-1500, cam.cy, cam.cz); c3.lookAt(0, cam.cy, cam.cz); c3.updateProjectionMatrix();
    this.skulls.forEach((sk, j) => { const d = st.skulls[j]; if (!d) { sk.setVisible(false); return; } sk.set(d.P); sk.group.position.set(j * 30, d.y, d.z); sk.setVisible(true); });
    if (st.skulls.some((d) => d.clip)) {
      this.skulls.forEach((s) => s.setVisible(false)); r.setScissorTest(false); r.render(this.scene, c3); r.setScissorTest(true);
      st.skulls.forEach((d, j) => { this.skulls.forEach((s, i) => s.setVisible(i === j)); r.setScissor(0, H - d.clip[1], W, d.clip[1] - d.clip[0]); r.render(this.scene, c3); });
      r.setScissorTest(false);
    } else r.render(this.scene, c3);
    const x = this.ctx;
    x.globalAlpha = 1; x.drawImage(backgroundCanvas(), 0, 0); x.globalAlpha = alpha; x.drawImage(r.domElement, 0, 0); x.globalAlpha = 1;
    this.vignette(x);
    draw.call(this, x, st.skulls.map((d) => [d, this.cephOf(d.P)]));
    drawTopLabel(x, 1);
    return this.out;
  },
  // ---------------------------------------------------------------- Steiner drawing primitives
  title(x, s, sub, { y = 296, col = C.white, size = 84 } = {}) {
    this.text(x, s, 540, y, { size, weight: 800, color: col, spacing: 4, maxW: 1000 });
    if (sub) this.text(x, sub, 540, y + 80, { size: 40, weight: 700, color: C.white, spacing: 3, maxW: 1000 });
  },
  sn(x, d, c, o = {}) { this.plane(x, d, c.S, c.N, -0.08, 1.12, { color: C.line, width: 5, ...o }); },
  na(x, d, c, o = {}) { this.plane(x, d, c.N, c.A, -0.05, 1.7, { color: C.line, width: 5, ...o }); },
  nb(x, d, c, o = {}) { this.plane(x, d, c.N, c.B, -0.05, 1.32, { color: C.line, width: 5, ...o }); },
  axis(x, d, apex, tip, col = C.white, ext = 0.35) { this.plane(x, d, apex, tip, -ext, 1 + ext, { color: col, width: 4, glow: 0.3 }); },
  /** perpendicular distance from p to line a–b with a value tag */
  perp(x, d, p, a, b, str, { col = C.ang, dx = 26, dy = 0, align = 'left', size = 40 } = {}) {
    const f = foot(p, a, b), P = this.proj(d, p), Fp = this.proj(d, f);
    this.line(x, Fp, P, { color: col, width: 4.5 }); this.dot(x, P, { r: 6, color: col }); this.dot(x, Fp, { r: 4, color: col });
    if (str) this.text(x, str, (P[0] + Fp[0]) / 2 + dx, (P[1] + Fp[1]) / 2 + dy, { size, weight: 800, color: col, align });
  },
  /** angle between two lines (p1→p2 and q1→q2) drawn at their intersection with a value */
  lineAngle(x, d, p1, p2, q1, q2, str, { col = C.ang, radius = 60, lr = 1.9, size = 40, ldx = 0, ldy = 0, flipA = false, flipB = false } = {}) {
    const X = lineX(p1, [p2[0] - p1[0], p2[1] - p1[1]], q1, [q2[0] - q1[0], q2[1] - q1[1]]);
    const A = flipA ? [2 * X[0] - p2[0], 2 * X[1] - p2[1]] : p2, B = flipB ? [2 * X[0] - q2[0], 2 * X[1] - q2[1]] : q2;
    this.angle(x, d, X, A, B, str, { color: col, radius, lr, size, ldx, ldy });
  },
  vals(x, rows, { y = 1400, w = 1000 } = {}) { return this.panel(x, 540, y, rows.map(([t, c, s = 40, wgt = 800]) => ({ t, c, s, w: wgt, lh: s + 16 })), { w }); },
  incisorGhost(x, d, P, which, a = 0.6, col = C.white) {
    const c = this.cephOf(P), Pp = (q) => this.proj(d, q);
    this.polyline(x, (which === 'U' ? c.incU : c.incL).map(Pp), { color: col, width: 2.6, alpha: a, dash: [8, 7], close: true });
  },
  steinerSkeletal(x, d, c, { arcs = true } = {}) {
    this.sn(x, d, c); this.na(x, d, c); this.nb(x, d, c);
    for (const [p, n, dx, dy, al] of [[c.S, 'S', -14, -28, 'right'], [c.N, 'N', 18, -24, 'left'], [c.A, 'A', 22, -6, 'left'], [c.B, 'B', 22, 6, 'left']]) this.lm(x, d, p, n, { t0: 0, dx, dy, align: al, size: 40, r: 7 });
    if (!arcs) return;
    this.angle(x, d, c.N, c.S, c.A, `SNA ${nice(c.SNA)}°`, { color: C.ang, radius: 120, lr: 1.55, size: 40, ldx: -150, ldy: 40 });
    this.angle(x, d, c.N, c.S, c.B, '', { color: C.ang, radius: 200, lr: 1.2, size: 40 });
    const L = this.bisect(this.proj(d, c.N), this.proj(d, c.S), this.proj(d, c.B), 240);
    this.text(x, `SNB ${nice(c.SNB)}°`, L[0] - 120, L[1] + 70, { size: 40, weight: 800, color: C.ang });
  },
  /** Steiner chevron as on the lecture slide «Chevron's Diagram»: «<» — ANB at the top end, Pog–NB at the bottom end;
   *  upper arm: U1–NA mm outside (left), U1–NA angle inside (right); lower arm: L1–NB mm outside, L1–NB angle inside */
  chevron(x, cx, cy, v, { title = '', col = C.white, s = 1, hl = [] } = {}) {
    const P = (dx, dy) => [cx + dx * s, cy + dy * s];
    x.save(); x.strokeStyle = col; x.lineWidth = 5 * s; x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(...P(50, -150)); x.lineTo(...P(-100, 0)); x.lineTo(...P(50, 150)); x.stroke(); x.restore();
    const t = (key, dx, dy, c, sz = 42, al = 'center') => { const str = v[key]; if (str === '' || str == null) return;
      this.text(x, String(str), ...P(dx, dy), { size: sz * s, weight: 800, color: hl.includes(key) ? C.ang : c, align: al }); };
    t('anb', 60, -190, C.line, 46); t('pog', 60, 192, C.line, 46);
    t('u1mm', -60, -96, C.white, 42, 'right'); t('u1deg', 6, -40, C.dim, 34, 'left');
    t('l1mm', -60, 108, C.white, 42, 'right'); t('l1deg', 6, 52, C.dim, 34, 'left');
    if (title) this.text(x, title, cx - 20 * s, cy + 262 * s, { size: 34 * s, weight: 800, color: col, spacing: 2 });
  },
  /** one cell of the chart of compromises (slide 13): «>» — ANB above; angles left, mm right; ideal (2°) in red */
  chartCell(x, cx, cy, r, { s = 1, ideal = false, hl = false } = {}) {
    const col = ideal ? C.dev : hl ? C.line : '#ffffff', P = (dx, dy) => [cx + dx * s, cy + dy * s];
    x.save(); x.globalAlpha = 0.9; x.fillStyle = 'rgba(12,22,38,0.92)'; x.strokeStyle = hl || ideal ? col : 'rgba(255,255,255,0.35)'; x.lineWidth = hl || ideal ? 3 : 1.5;
    x.beginPath(); x.roundRect(...P(-90, -120), 180 * s, 240 * s, 14); x.fill(); x.stroke(); x.restore();
    x.save(); x.strokeStyle = col; x.lineWidth = 4 * s; x.lineCap = 'round'; x.beginPath(); x.moveTo(...P(-20, -60)); x.lineTo(...P(25, 0)); x.lineTo(...P(-20, 60)); x.stroke(); x.restore();
    const sg = (v) => String(v).replace('-', '−');
    this.text(x, `${sg(r[0])}°`, ...P(0, -92), { size: 36 * s, weight: 800, color: ideal ? C.dev : C.line, shadow: false });
    this.text(x, `${r[1]}°`, ...P(-34, -30), { size: 30 * s, weight: 700, color: col, shadow: false, align: 'right' });
    this.text(x, sg(r[2]), ...P(34, -30), { size: 30 * s, weight: 700, color: col, shadow: false, align: 'left' });
    this.text(x, `${r[3]}°`, ...P(-34, 34), { size: 30 * s, weight: 700, color: col, shadow: false, align: 'right' });
    this.text(x, sg(r[4]), ...P(30, 78), { size: 28 * s, weight: 700, color: col, shadow: false, align: 'center' });
  },

  key(name) { const f = KEYS[name]; if (!f) throw new Error('no key ' + name); return f.call(this); },
});

const pairSk = (A, B) => [{ P: A, y: CAM.pair.dyA, clip: CAM.pair.clipA }, { P: B, y: CAM.pair.dyB, clip: CAM.pair.clipB }];
const triSk = (Ps) => Ps.map((P, i) => ({ P, y: CAM.tri.dy[i], clip: CAM.tri.clip[i] }));

export const KEYS = {
  // ======================= PART 1 =======================
  P1_01() {   // triple hook: two skeletal patterns, compensated incisors
    return this.renderComp(CAM.pair, pairSk(ST.REF, ST.CASE1), function (x, items) {
      items.forEach(([d, c], j) => {
        this.soft(x, d, c, { fill: 0.16, edge: 0.65, clip: d.clip });
        this.na(x, d, c, { width: 4 }); this.nb(x, d, c, { width: 4 });
        this.axis(x, d, c.apexU, c.tipU, C.white, 0.15); this.axis(x, d, c.apexL, c.tipL, C.white, 0.15);
        const y0 = d.clip[0] + 100;
        this.text(x, `ANB ${nice(c.ANB)}°`, 1046, y0, { size: 54, weight: 800, color: j ? C.dev : C.line, align: 'right' });
        this.text(x, `L1–NB ${nice(c.L1NBdeg)}°`, 1046, y0 + 64, { size: 40, weight: 700, color: j ? C.dev : C.white, align: 'right' });
      });
      this.bigPill(x, 885, [['SKELETAL', C.line], [' OR ', C.dim], ['DENTAL?', C.ang]], { size: 60 });
      this.text(x, 'STEINER ANALYSIS', 540, 1590, { size: 60, weight: 800, spacing: 5 });
    });
  },
  P1_02() {   // S, N, A, B; SN, NA, NB; SNA / SNB / ANB
    return this.renderComp(CAM.skel, [{ P: ST.REF }], function (x, [[d, c]]) {
      this.soft(x, d, c, { fill: 0.08, edge: 0.4 }); this.tracing(x, d, c, 0.6);
      this.steinerSkeletal(x, d, c);
      this.title(x, 'SKELETAL', 'SNA · SNB · ANB');
      this.vals(x, [[`SNA ${nice(c.SNA)}°   ·   SNB ${nice(c.SNB)}°   ·   ANB ${nice(c.ANB)}°`, C.ang, 44], ['Steiner: 82° · 80° · 2°', C.dim, 34, 600]]);
    }, { alpha: 0.85 });
  },
  P1_03() {   // SNA 91° (maxilla forward) over the reference (dashed)
    return this.renderComp(CAM.skel, [{ P: ST.SNA91 }], function (x, [[d, c]]) {
      this.ghost(x, d, ST.REF, 0.6); this.tracing(x, d, c, 0.6);
      this.steinerSkeletal(x, d, c);
      this.title(x, 'SNA 91°', 'УВЕЛИЧЕННЫЙ УГОЛ', { col: C.dev });
      this.vals(x, [[`SNA ${nice(c.SNA)}°  ·  SNB ${nice(c.SNB)}°  ·  ANB ${nice(c.ANB)}°`, C.ang, 44], ['меняется положение верхней челюсти (пунктир — ориентир 82°)', C.dim, 32, 600]]);
    }, { alpha: 0.85 });
  },
  P1_04() {   // SNB 77° — mandible back
    return this.renderComp(CAM.skel, [{ P: ST.SNB77 }], function (x, [[d, c]]) {
      this.ghost(x, d, ST.REF, 0.6); this.tracing(x, d, c, 0.6);
      this.steinerSkeletal(x, d, c);
      this.title(x, 'SNB 77°', 'УМЕНЬШЕННЫЙ УГОЛ', { col: C.dev });
      this.vals(x, [[`SNA ${nice(c.SNA)}°  ·  SNB ${nice(c.SNB)}°  ·  ANB ${nice(c.ANB)}°`, C.ang, 44], ['ANB зависит и от основания черепа (S–N), и от ротации челюстей', C.dim, 32, 600]]);
    }, { alpha: 0.85 });
  },
  P1_05() {   // vertical: SN–OP, SN–GoGn (hyperdivergent state shown)
    return this.renderComp(CAM.vert, [{ P: ST.HYPER }], function (x, [[d, c]]) {
      this.ghost(x, d, ST.REF, 0.5); this.tracing(x, d, c, 0.6);
      this.sn(x, d, c);
      this.plane(x, d, c.m6, c.p4, -2.6, 3.4, { color: C.line, width: 4.5, dash: [14, 9] });
      this.plane(x, d, c.Go, c.Gn, -0.1, 1.15, { color: C.line, width: 5 });
      for (const [p, n, dx, dy, al] of [[c.S, 'S', -14, -28, 'right'], [c.N, 'N', 18, -24, 'left'], [c.Go, 'Go', -16, 34, 'right'], [c.Gn, 'Gn', 18, 30, 'left']]) this.lm(x, d, p, n, { t0: 0, dx, dy, align: al, size: 38, r: 7 });
      this.lineAngle(x, d, c.N, c.S, c.Gn, c.Go, `SN–GoGn ${nice(c.SNGoGn)}°`, { radius: 90, lr: 1.6, ldx: -40 });
      this.title(x, 'VERTICAL', 'SN–OP · SN–GoGn');
      this.vals(x, [[`SN–GoGn ${nice(c.SNGoGn)}°  ·  SN–OP ${nice(c.SNOP)}°`, C.ang, 44], ['гипердивергентный паттерн (пунктир — 32°) · не прогноз роста', C.dim, 32, 600],
        [`модель: эталон SN–OP ${nice(this.cephOf(ST.REF).SNOP)}° при ориентире 14° (анатомия не искажалась)`, C.dim, 28, 500]]);
    }, { alpha: 0.85 });
  },
  P1_06() {   // dental: U1–NA 22°/4 mm, L1–NB 25°/4 mm, interincisal 131°
    return this.renderComp(CAM.teeth, [{ P: ST.REF }], function (x, [[d, c]]) {
      this.tracing(x, d, c, 0.5);
      this.na(x, d, c); this.nb(x, d, c);
      this.axis(x, d, c.apexU, c.tipU); this.axis(x, d, c.apexL, c.tipL);
      this.lineAngle(x, d, c.apexU, c.tipU, c.N, c.A, `${nice(c.U1NAdeg)}°`, { radius: 70, lr: 1.9, ldx: -10 });
      this.lineAngle(x, d, c.apexL, c.tipL, c.N, c.B, `${nice(c.L1NBdeg)}°`, { radius: 70, lr: 1.9, ldx: -10, flipA: true, flipB: true });
      this.perp(x, d, c.U1f, c.N, c.A, `${nice(c.U1NAmm)} mm`, { dx: 30 });
      this.perp(x, d, c.L1fNB, c.N, c.B, `${nice(c.L1NBmm)} mm`, { dx: 30, dy: 36 });
      this.title(x, 'DENTAL', 'U1–NA · L1–NB');
      this.vals(x, [[`U1–NA ${nice(c.U1NAdeg)}° / ${nice(c.U1NAmm)} mm   ·   L1–NB ${nice(c.L1NBdeg)}° / ${nice(c.L1NBmm)} mm`, C.ang, 38], [`межрезцовый угол ${nice(c.II)}° (слайд: 130°, расчёт по округлённым: 131°)`, C.dim, 32, 600]]);
    }, { alpha: 0.75 });
  },
  P1_07() {   // example A: same 22°, −2 / 4 / 8 mm (bodily)
    return this.renderComp(CAM.teeth, [{ P: ST.U1_P8 }], function (x, [[d, c]]) {
      this.na(x, d, c);
      this.incisorGhost(x, d, ST.REF, 'U', 0.7); this.incisorGhost(x, d, ST.U1_M2, 'U', 0.7);
      this.axis(x, d, c.apexU, c.tipU);
      this.lineAngle(x, d, c.apexU, c.tipU, c.N, c.A, `${nice(c.U1NAdeg)}°`, { radius: 70, lr: 1.9 });
      this.perp(x, d, c.U1f, c.N, c.A, `${nice(c.U1NAmm)} mm`, { dx: 30 });
      this.title(x, 'INCLINATION ≠ POSITION', 'ОДИН НАКЛОН — РАЗНОЕ ПОЛОЖЕНИЕ', { size: 70 });
      this.vals(x, [['U1–NA 22°:   −2 mm  ·  4 mm  ·  8 mm', C.ang, 42], ['корпусное перемещение (пунктир — −2 и 4 мм; нижние резцы следуют)', C.dim, 30, 600]]);
    }, { alpha: 0.75 });
  },
  P1_08() {   // example B: same 4 mm, 40° / 22° / 3°
    return this.renderComp(CAM.teeth, [{ P: ST.U1_40 }], function (x, [[d, c]]) {
      this.na(x, d, c);
      this.incisorGhost(x, d, ST.REF, 'U', 0.7); this.incisorGhost(x, d, ST.U1_03, 'U', 0.7);
      this.axis(x, d, c.apexU, c.tipU, C.dev);
      this.lineAngle(x, d, c.apexU, c.tipU, c.N, c.A, `${nice(c.U1NAdeg)}°`, { radius: 70, lr: 1.9, col: C.dev });
      this.perp(x, d, c.U1f, c.N, c.A, `${nice(c.U1NAmm)} mm`, { dx: 30 });
      this.title(x, 'INCLINATION ≠ POSITION', 'ОДНО ПОЛОЖЕНИЕ — РАЗНЫЙ НАКЛОН', { size: 70 });
      this.vals(x, [['U1–NA 4 mm:   40°  ·  22°  ·  3°', C.ang, 42], ['изменение наклона (пунктир — 22° и 3°)', C.dim, 30, 600]]);
    }, { alpha: 0.75 });
  },
  P1_09() {   // Pog–NB vs L1–NB (Holdaway ratio)
    return this.renderComp(CAM.soft, [{ P: ST.REF }], function (x, [[d, c]]) {
      this.tracing(x, d, c, 0.5); this.nb(x, d, c);
      this.perp(x, d, c.L1fNB, c.N, c.B, `L1 ${nice(c.L1NBmm)} mm`, { dx: 30 });
      this.perp(x, d, c.Pog, c.N, c.B, `Pog ${nice(c.PogNB)} mm`, { dx: 30, col: C.line });
      this.title(x, 'Pog–NB', 'HOLDAWAY RATIO');
      this.vals(x, [[`L1–NB ${nice(c.L1NBmm)} mm  :  Pog–NB ${nice(c.PogNB)} mm`, C.ang, 42], ['1 : 1 — исторический ориентир, не обязательная цель лечения', C.dim, 32, 600]]);
    }, { alpha: 0.8 });
  },
  P1_10() {   // Steiner S-line
    return this.renderComp(CAM.soft, [{ P: ST.REF }], function (x, [[d, c]]) {
      this.soft(x, d, c, { fill: 0.42, edge: 1 });
      const s = c.soft, P = (q) => this.proj(d, q);
      this.plane(x, d, s.pgs, c.Spt, -0.12, 1.25, { color: C.line, width: 5, glow: 0.4 });
      this.dot(x, P(s.pgs), { r: 7, color: C.line }); this.dot(x, P(c.Spt), { r: 7, color: C.line });
      this.text(x, 'S-line', P(c.Spt)[0] + 30, P(c.Spt)[1] - 40, { size: 40, weight: 800, color: C.line, align: 'left' });
      this.perp(x, d, s.ls, s.pgs, c.Spt, '', { col: C.soft }); this.perp(x, d, s.li, s.pgs, c.Spt, '', { col: C.soft });
      this.title(x, 'STEINER S-LINE', 'Pog′ → середина «S» носа');
      this.vals(x, [[`верхняя губа ${r1(c.ULs)} mm  ·  нижняя ${r1(c.LLs)} mm`, C.soft, 40], ['BALANCED: губы касаются S-line  ·  ≠ Ricketts E-line (кончик носа)', C.dim, 30, 600]]);
    }, { alpha: 0.85 });
  },
  P1_11() {   // clinical example 1
    return this.renderComp(CAM.full, [{ P: ST.CASE1 }], function (x, [[d, c]]) {
      this.soft(x, d, c, { fill: 0.1, edge: 0.5 }); this.tracing(x, d, c, 0.6);
      this.sn(x, d, c, { width: 4 }); this.na(x, d, c, { width: 4 }); this.nb(x, d, c, { width: 4 });
      this.axis(x, d, c.apexU, c.tipU); this.axis(x, d, c.apexL, c.tipL, C.dev);
      this.title(x, 'CLINICAL CASE', 'КОМПЕНСАЦИЯ II КЛАССА');
      this.vals(x, [[`SNA ${nice(c.SNA)}°  ·  SNB ${nice(c.SNB)}°  ·  ANB ${nice(c.ANB)}°`, C.dev, 40],
        [`U1–NA ${nice(c.U1NAdeg)}°/${nice(c.U1NAmm)} mm  ·  L1–NB ${nice(c.L1NBdeg)}°/${nice(c.L1NBmm)} mm`, C.ang, 38],
        [`SN–GoGn ${nice(c.SNGoGn)}°  ·  Pog–NB ${nice(c.PogNB)} mm  ·  межрезц. ${nice(c.II)}° (слайд 104°)`, C.dim, 32, 600]], { y: 1340 });
    }, { alpha: 0.85 });
  },
  P1_12() {   // final question
    return this.renderComp(CAM.full, [{ P: ST.REF }], function (x) {
      this.text(x, '22° / 4 mm', 540, 700, { size: 100, weight: 800, color: C.ang });
      this.text(x, '25° / 4 mm', 540, 840, { size: 100, weight: 800, color: C.ang });
      this.bigPill(x, 1080, [['SAME TARGETS', null], [' FOR EVERY ', C.dim], ['PATIENT?', C.dev]], { size: 50 });
      this.text(x, 'PART 2 →', 540, 1240, { size: 54, weight: 800, color: C.line, spacing: 6 });
    }, { alpha: 0.15 });
  },
  // ======================= PART 2 =======================
  P2_01() {   // three patients (ANB 0 / 2 / 6) with the SAME standard incisor targets → misfit
    return this.renderComp(CAM.tri, triSk([ST.ANB0_STD, ST.REF, ST.ANB6_STD]), function (x, items) {
      items.forEach(([d, c], j) => {
        this.na(x, d, c, { width: 3.5 }); this.nb(x, d, c, { width: 3.5 });
        this.axis(x, d, c.apexU, c.tipU, C.white, 0.1); this.axis(x, d, c.apexL, c.tipL, C.white, 0.1);
        const y0 = d.clip[0] + 80, oj = c.tipDX;
        this.text(x, `ANB ${nice(c.ANB)}°`, 1046, y0, { size: 50, weight: 800, color: C.line, align: 'right' });
        this.text(x, '22°/4 · 25°/4', 1046, y0 + 60, { size: 36, weight: 700, color: C.ang, align: 'right' });
        this.text(x, oj < 0 ? 'crossbite' : oj > 5 ? `overjet ${nice(oj)} mm` : 'fits', 1046, y0 + 112, { size: 36, weight: 800, color: oj < 0 || oj > 5 ? C.dev : C.line, align: 'right' });
      });
      this.text(x, 'STOP USING THE SAME TARGETS', 540, 1830, { size: 50, weight: 800, color: C.dev, maxW: 1000 });
    });
  },
  P2_02() {   // chart of compromises, chevron cells exactly as on the lecture handout (slide 13); ideal 2° red
    return this.renderComp(CAM.full, [{ P: ST.REF }], function (x) {
      this.title(x, 'ACCEPTABLE COMPROMISE', 'ACCEPTABLE ARRANGEMENTS · STEINER', { size: 64 });
      CHART.forEach((r, i) => this.chartCell(x, 140 + (i % 5) * 200, 640 + Math.floor(i / 5) * 300, r, { ideal: r[0] === 2, hl: r[0] === 0 || r[0] === 6 }));
      this.text(x, 'IDEAL', 540, 470, { size: 34, weight: 800, color: C.dev, spacing: 4 });
      this.text(x, 'угол U1–NA · мм U1–NA', 540, 1180, { size: 32, weight: 600, color: C.dim });
      this.text(x, 'угол L1–NB · мм L1–NB', 540, 1226, { size: 32, weight: 600, color: C.dim });
      this.text(x, 'на 1° ANB: U1 −1° / −1 mm · L1 +1° / +0.25 mm', 540, 1300, { size: 34, weight: 700, color: C.ang });
    }, { alpha: 0.1 });
  },
  P2_03() {   // ANB 6°: standard vs acceptable-compromise incisors (ghost = standard)
    return this.renderComp(CAM.teeth, [{ P: ST.ANB6_AC }], function (x, [[d, c]]) {
      this.na(x, d, c); this.nb(x, d, c);
      this.incisorGhost(x, d, ST.ANB6_STD, 'U', 0.7, C.dev); this.incisorGhost(x, d, ST.ANB6_STD, 'L', 0.7, C.dev);
      this.axis(x, d, c.apexU, c.tipU); this.axis(x, d, c.apexL, c.tipL);
      this.perp(x, d, c.U1f, c.N, c.A, `${nice(c.U1NAmm)} mm`, { dx: 30 });
      this.perp(x, d, c.L1fNB, c.N, c.B, `${nice(c.L1NBmm)} mm`, { dx: 30, dy: 36 });
      this.title(x, 'ANB 6°', 'U1 18° / 0 mm · L1 29° / 5 mm');
      this.vals(x, [[`модель: U1–NA ${nice(c.U1NAdeg)}°/${nice(c.U1NAmm)} mm · L1–NB ${nice(c.L1NBdeg)}°/${nice(c.L1NBmm)} mm`, C.ang, 36], ['красный пунктир — стандарт 22°/4 и 25°/4 при том же скелете', C.dim, 30, 600]]);
    }, { alpha: 0.75 });
  },
  P2_04() {   // chevron sequence for patient 2 — algorithm of slide 12; estimates ANB 4.5° / Pog −1 mm are a PROPOSAL (approval pending)
    const r = chevrons({ anb: 4.5, u1mm: 12.5, u1deg: 35, l1mm: 15.5, l1deg: 43.5, pog: -1 }, { anbEnd: 4.5, pogEnd: -1 });
    const f = (v) => (Math.round(v * 10) / 10).toString().replace('-', '−');
    return this.renderComp(CAM.full, [{ P: ST.REF }], function (x) {
      this.title(x, 'CHEVRON DIAGRAM', 'алгоритм слайда лекции · оценки — на утверждение', { size: 64 });
      this.chevron(x, 300, 690, { anb: '4.5°', u1mm: '12.5', u1deg: '35°', l1mm: '15.5', l1deg: '43.5°', pog: '−1' }, { title: 'PROBLEM', s: 0.82 });
      this.chevron(x, 790, 690, { anb: `${f(r.anb.anb)}°`, u1mm: `B ${f(r.anb.u1mm)}`, l1mm: `C ${f(r.anb.l1mm)}` }, { title: 'ANB', s: 0.82, hl: ['anb'] });
      this.chevron(x, 300, 1170, { pog: `E ${f(r.pog.pog)}`, u1mm: `F ${f(r.pog.u1mm)}`, l1mm: `E ${f(r.pog.l1mm)}` }, { title: 'Pog', s: 0.82, hl: ['pog'] });
      this.chevron(x, 790, 1170, { anb: `${f(r.resolved.anb)}°`, u1mm: `G ${f(r.resolved.u1mm)}`, u1deg: `I ${f(r.resolved.u1deg)}°`, l1mm: `H ${f(r.resolved.l1mm)}`, l1deg: `J ${f(r.resolved.l1deg)}°`, pog: `${f(r.resolved.pog)}` }, { title: 'RESOLVED', s: 0.82, hl: ['u1mm', 'l1mm'] });
      this.text(x, 'F = E − (C − B)  ·  U1 = (B + F) / 2  ·  L1 = (C + E) / 2', 540, 1490, { size: 32, weight: 700, color: C.ang });
      this.text(x, 'расчётный ориентир, не результат лечения', 540, 1540, { size: 30, weight: 600, color: C.dim });
    }, { alpha: 0.1 });
  },
  P2_05() {   // clinical case 2 → problem diagram
    return this.renderComp(CAM.full, [{ P: ST.CASE2 }], function (x, [[d, c]]) {
      this.soft(x, d, c, { fill: 0.14, edge: 0.6 }); this.tracing(x, d, c, 0.6);
      this.na(x, d, c, { width: 4 }); this.nb(x, d, c, { width: 4 });
      this.axis(x, d, c.apexU, c.tipU, C.dev); this.axis(x, d, c.apexL, c.tipL, C.dev);
      this.title(x, 'ПАЦИЕНТКА, 18 ЛЕТ', 'БИМАКСИЛЛЯРНАЯ ПРОТРУЗИЯ', { size: 64 });
      this.vals(x, [[`SNA ${nice(c.SNA)}°  ·  SNB ${nice(c.SNB)}°  ·  ANB ${nice(c.ANB)}°`, C.line, 38],
        [`U1–NA ${nice(c.U1NAdeg)}°/${nice(c.U1NAmm)} mm  ·  L1–NB ${nice(c.L1NBdeg)}°/${nice(c.L1NBmm)} mm`, C.dev, 36],
        [`SN–GoGn ${nice(c.SNGoGn)}°  ·  Pog–NB ${nice(c.PogNB)} mm  ·  межрезц. ${nice(c.II)}°`, C.dim, 32, 600]], { y: 1340 });
    }, { alpha: 0.85 });
  },
  P2_07() {   // final typography
    return this.renderComp(CAM.full, [{ P: ST.REF }], function (x) {
      this.text(x, 'INDIVIDUAL TARGETS', 540, 720, { size: 76, weight: 800, color: C.ang });
      this.text(x, 'BIOLOGICAL LIMITS', 540, 860, { size: 76, weight: 800, color: C.line });
      this.text(x, 'DIAGNOSIS BEFORE MECHANICS', 540, 1000, { size: 62, weight: 800, color: '#ffffff' });
      drawLogo(x, 540, 1360, { scale: 0.7 });
    }, { alpha: 0.12 });
  },
};
