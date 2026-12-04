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
const CHART = [[-1, 25, 7, 22, 3.25], [0, 24, 6, 23, 3.5], [1, 23, 5, 24, 3.75], [2, 22, 4, 25, 4], [3, 21, 3, 26, 4.25], [4, 20, 2, 27, 4.5], [5, 19, 1, 28, 4.75], [6, 18, 0, 29, 5], [7, 17, -1, 30, 5.25], [8, 16, -2, 31, 5.5]];   // lecture handout (slide 13)

const W = BRAND.width, H = BRAND.height;
import { C, CAM, r1, ri, nice } from './style.js';
export { C, CAM, r1, ri, nice };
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
  axis(x, d, apex, tip, col = C.white, ext = 0.35, alpha = 1) { this.plane(x, d, apex, tip, -ext, 1 + ext, { color: col, width: 4, glow: 0.3, alpha }); },
  /** perpendicular distance from p to line a–b with a value tag */
  perp(x, d, p, a, b, str, { col = C.ang, dx = 26, dy = 0, align = 'left', size = 40, alpha = 1 } = {}) {
    if (alpha <= 0.003) return;
    const f = foot(p, a, b), P = this.proj(d, p), Fp = this.proj(d, f);
    this.line(x, Fp, P, { color: col, width: 4.5, alpha }); this.dot(x, P, { r: 6, color: col, alpha }); this.dot(x, Fp, { r: 4, color: col, alpha });
    if (str) this.text(x, str, (P[0] + Fp[0]) / 2 + dx, (P[1] + Fp[1]) / 2 + dy, { size, weight: 800, color: col, align, alpha });
  },
  /** angle between two lines (p1→p2 and q1→q2) drawn at their intersection with a value */
  lineAngle(x, d, p1, p2, q1, q2, str, { col = C.ang, radius = 60, lr = 1.9, size = 40, ldx = 0, ldy = 0, flipA = false, flipB = false, alpha = 1, progress = 1 } = {}) {
    if (alpha <= 0.003) return;
    const X = lineX(p1, [p2[0] - p1[0], p2[1] - p1[1]], q1, [q2[0] - q1[0], q2[1] - q1[1]]);
    const A = flipA ? [2 * X[0] - p2[0], 2 * X[1] - p2[1]] : p2, B = flipB ? [2 * X[0] - q2[0], 2 * X[1] - q2[1]] : q2;
    this.angle(x, d, X, A, B, str, { color: col, radius, lr, size, ldx, ldy, alpha, progress });
  },
  vals(x, rows, { y = 1400, w = 1000, alpha = 1 } = {}) { return this.panel(x, 540, y, rows.map(([t, c, s = 40, wgt = 800]) => ({ t, c, s, w: wgt, lh: s + 16 })), { w, alpha }); },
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

  /** overjet: incisal edge of U1 → labial surface of L1, horizontal (as measured in ceph().overjet) */
  ojMark(x, d, c, col = C.ang, alpha = 1) {
    if (alpha <= 0.003) return;
    const a = this.proj(d, c.tipU), b = this.proj(d, [c.tipU[0] - c.overjet, c.tipU[1]]);
    this.line(x, a, b, { color: col, width: 5, alpha }); this.dot(x, a, { r: 6, color: col, alpha }); this.dot(x, b, { r: 6, color: col, alpha });
  },
  /** right-hand tag column with a dark backing so values never sit on the face: rows [[text, color, size, alpha]] */
  tags(x, xr, y0, rows, { a = 1, gap = 10 } = {}) {
    if (a <= 0.003) return;
    const vis = rows.filter((r) => (r[3] ?? 1) > 0.003);
    if (!vis.length) return;
    const w = Math.max(...vis.map((r) => this.tw(r[0], r[2] ?? 40, 800))) + 44;
    let h = 18; vis.forEach((r) => (h += (r[2] ?? 40) + gap)); h += 8;
    const al = Math.max(...vis.map((r) => r[3] ?? 1)) * a;
    x.save(); x.globalAlpha = al * 0.86; x.fillStyle = 'rgba(10,18,32,0.9)'; x.strokeStyle = 'rgba(201,212,230,0.25)'; x.lineWidth = 1.5;
    x.beginPath(); x.roundRect(xr - w + 22, y0 - 4, w, h, 16); x.fill(); x.stroke(); x.restore();
    let y = y0 + 14;
    for (const [t, c, s = 40, ra = 1] of rows) { if (ra <= 0.003) continue; this.text(x, t, xr, y + s / 2, { size: s, weight: 800, color: c, align: 'right', alpha: a * ra, shadow: false }); y += s + gap; }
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
        ['Steiner: SN–OP 14° · SN–GoGn 32°', C.dim, 30, 600]]);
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
      this.vals(x, [[`U1–NA ${nice(c.U1NAdeg)}° / ${nice(c.U1NAmm)} mm   ·   L1–NB ${nice(c.L1NBdeg)}° / ${nice(c.L1NBmm)} mm`, C.ang, 38], [`межрезцовый угол ${nice(c.II)}°`, C.dim, 34, 600]]);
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
        [`SN–GoGn ${nice(c.SNGoGn)}°  ·  Pog–NB ${nice(c.PogNB)} mm  ·  межрезц. ${nice(c.II)}°`, C.dim, 32, 600]], { y: 1340 });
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
      this.vals(x, [[`U1–NA ${nice(c.U1NAdeg)}°/${nice(c.U1NAmm)} mm · L1–NB ${nice(c.L1NBdeg)}°/${nice(c.L1NBmm)} mm`, C.ang, 36], ['красный пунктир — стандарт 22°/4 и 25°/4 при том же скелете', C.dim, 30, 600]]);
    }, { alpha: 0.75 });
  },
  P2_04() {   // patient 2: present incisors vs the Acceptable Compromise orientation for ANB 4.5° (ghost); not a treatment result
    return this.renderComp(CAM.teeth, [{ P: ST.CASE2 }], function (x, [[d, c]]) {
      this.na(x, d, c); this.nb(x, d, c);
      this.incisorGhost(x, d, ST.CASE2_AC, 'U', 0.85, C.line); this.incisorGhost(x, d, ST.CASE2_AC, 'L', 0.85, C.line);
      this.axis(x, d, c.apexU, c.tipU, C.dev); this.axis(x, d, c.apexL, c.tipL, C.dev);
      this.perp(x, d, c.U1f, c.N, c.A, `${nice(c.U1NAmm)} mm`, { dx: 60, dy: -40, col: C.dev });
      this.perp(x, d, c.L1fNB, c.N, c.B, `${nice(c.L1NBmm)} mm`, { dx: 60, dy: 50, col: C.dev });
      this.title(x, 'ANB 4.5°', 'ориентир по таблице — бирюзовый контур', { size: 80 });
      this.vals(x, [[`сейчас: U1–NA ${nice(c.U1NAdeg)}°/${nice(c.U1NAmm)} mm · L1–NB ${nice(c.L1NBdeg)}°/${nice(c.L1NBmm)} mm`, C.dev, 34],
        ['таблица (ANB 4.5°): U1 19.5° / 1.5 mm · L1 27.5° / 4.6 mm', C.line, 34], ['ориентир, не результат лечения', C.dim, 30, 600]]);
    }, { alpha: 0.75 });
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
  // ======================= STANDALONE FILM (rework) — conditional patients A / B =======================
  S_01() {   // hook: two conditional patients, same overjet 7 mm
    return this.renderComp(CAM.pair, pairSk(ST.PA, ST.PB), function (x, items) {
      items.forEach(([d, c], j) => {
        this.soft(x, d, c, { fill: 0.16, edge: 0.65, clip: d.clip });
        this.axis(x, d, c.apexU, c.tipU, C.white, 0.12); this.axis(x, d, c.apexL, c.tipL, C.white, 0.12);
        this.ojMark(x, d, c);
        const y0 = d.clip[0] + 100;
        this.text(x, `ПАЦИЕНТ ${'AB'[j]}`, 1046, y0, { size: 48, weight: 800, color: C.white, align: 'right' });
        this.text(x, 'условный пример', 1046, y0 + 54, { size: 34, weight: 600, color: C.dim, align: 'right' });
        this.text(x, `OVERJET ${nice(c.overjet)} mm`, 1046, y0 + 120, { size: 46, weight: 800, color: C.ang, align: 'right' });
      });
      this.bigPill(x, 885, [['SAME OVERJET.', C.ang]], { size: 60 });
    });
  },
  S_02() {   // hook 2: different causes; title over the continuing animation
    return this.renderComp(CAM.pair, pairSk(ST.PA, ST.PB), function (x, items) {
      items.forEach(([d, c], j) => {
        this.soft(x, d, c, { fill: 0.12, edge: 0.5, clip: d.clip });
        this.sn(x, d, c, { width: 3.5 }); this.na(x, d, c, { width: 3.5 }); this.nb(x, d, c, { width: 3.5 });
        this.axis(x, d, c.apexU, c.tipU, j ? C.dev : C.white, 0.15); this.axis(x, d, c.apexL, c.tipL, C.white, 0.15);
        const y0 = d.clip[0] + 100;
        this.text(x, j ? 'ЗУБЫ' : 'ЧЕЛЮСТИ', 1046, y0, { size: 56, weight: 800, color: C.dev, align: 'right' });
        this.text(x, j ? `U1–NA ${nice(c.U1NAdeg)}° / ${nice(c.U1NAmm)} mm` : `ANB ${nice(c.ANB)}°`, 1046, y0 + 64, { size: 42, weight: 800, color: C.ang, align: 'right' });
      });
      this.bigPill(x, 885, [['DIFFERENT CAUSES.', C.dev]], { size: 60 });
      this.text(x, 'STEINER ANALYSIS', 540, 1640, { size: 72, weight: 800, spacing: 6 });
    });
  },
  S_03() {   // same ANB 2°, different jaw positions
    return this.renderComp(CAM.pair, pairSk(ST.ANB2_HI, ST.ANB2_LO), function (x, items) {
      items.forEach(([d, c], j) => {
        this.ghost(x, d, ST.REF, 0.45);
        this.sn(x, d, c, { width: 3.5 }); this.na(x, d, c, { width: 3.5 }); this.nb(x, d, c, { width: 3.5 });
        const y0 = d.clip[0] + 100;
        this.text(x, `SNA ${nice(c.SNA)}°`, 1046, y0, { size: 46, weight: 800, color: C.ang, align: 'right' });
        this.text(x, `SNB ${nice(c.SNB)}°`, 1046, y0 + 58, { size: 46, weight: 800, color: C.ang, align: 'right' });
        this.text(x, `ANB ${nice(c.ANB)}°`, 1046, y0 + 124, { size: 52, weight: 800, color: C.line, align: 'right' });
        this.text(x, j ? 'обе челюсти назад' : 'обе челюсти вперёд', 1046, y0 + 180, { size: 36, weight: 700, color: C.dim, align: 'right' });
      });
      this.bigPill(x, 885, [['SAME ANB.', C.line], [' DIFFERENT JAWS.', C.dev]], { size: 50 });
      this.text(x, 'ANB не интерпретируют изолированно', 540, 1620, { size: 44, weight: 800, color: C.white, maxW: 1000 });
    });
  },
  S_04() {   // vertical: hypo / normo / hyper with mandibular and occlusal planes
    return this.renderComp(CAM.tri, triSk([ST.HYPO2, ST.REF, ST.HYPER2]), function (x, items) {
      items.forEach(([d, c], j) => {
        this.sn(x, d, c, { width: 3.5 });
        this.plane(x, d, c.m6, c.p4, -2.6, 3.4, { color: C.line, width: 3.5, dash: [12, 8] });
        this.plane(x, d, c.Go, c.Gn, -0.1, 1.15, { color: j === 1 ? C.line : C.dev, width: 4 });
        const y0 = d.clip[0] + 80;
        this.text(x, ['ГИПОДИВЕРГЕНТНЫЙ', 'НОРМОДИВЕРГЕНТНЫЙ', 'ГИПЕРДИВЕРГЕНТНЫЙ'][j], 1046, y0, { size: 38, weight: 800, color: j === 1 ? C.line : C.dev, align: 'right' });
        this.text(x, `SN–GoGn ${nice(c.SNGoGn)}°`, 1046, y0 + 58, { size: 44, weight: 800, color: C.ang, align: 'right' });
        this.text(x, `SN–OP ${nice(c.SNOP)}°`, 1046, y0 + 112, { size: 40, weight: 700, color: C.ang, align: 'right' });
      });
    });
  },
  S_05() {   // dental hook 2: same angle, different position (bodily)
    return this.renderComp(CAM.teeth, [{ P: ST.U1_P8 }], function (x, [[d, c]]) {
      this.na(x, d, c);
      this.incisorGhost(x, d, ST.REF, 'U', 0.7);
      this.axis(x, d, c.apexU, c.tipU);
      this.lineAngle(x, d, c.apexU, c.tipU, c.N, c.A, `${nice(c.U1NAdeg)}°`, { radius: 70, lr: 1.9 });
      this.perp(x, d, c.U1f, c.N, c.A, `${nice(c.U1NAmm)} mm`, { dx: 30, col: C.dev });
      this.title(x, 'SAME ANGLE.', 'DIFFERENT POSITION.', { col: C.ang });
      this.vals(x, [['U1–NA 22°:  4 mm → 8 mm', C.ang, 44], ['корпусное перемещение — наклон тот же', C.dim, 34, 600]]);
    }, { alpha: 0.75 });
  },
  S_06() {   // clinical application: skeletal + vertical, A vs B
    return this.renderComp(CAM.pair, pairSk(ST.PA, ST.PB), function (x, items) {
      items.forEach(([d, c], j) => {
        this.sn(x, d, c, { width: 3.5 }); this.na(x, d, c, { width: 3.5 }); this.nb(x, d, c, { width: 3.5 });
        this.plane(x, d, c.Go, c.Gn, -0.1, 1.15, { color: j ? C.line : C.dev, width: 3.5 });
        const y0 = d.clip[0] + 100, bad = (v) => (v ? C.dev : C.line);
        this.text(x, `ПАЦИЕНТ ${'AB'[j]}`, 1046, y0, { size: 44, weight: 800, color: C.white, align: 'right' });
        this.text(x, `ANB ${nice(c.ANB)}°`, 1046, y0 + 62, { size: 50, weight: 800, color: bad(c.ANB > 4), align: 'right' });
        this.text(x, `SNB ${nice(c.SNB)}°`, 1046, y0 + 118, { size: 40, weight: 700, color: bad(c.SNB < 77), align: 'right' });
        this.text(x, `SN–GoGn ${nice(c.SNGoGn)}°`, 1046, y0 + 168, { size: 40, weight: 700, color: bad(c.SNGoGn > 36), align: 'right' });
      });
      this.bigPill(x, 885, [['SKELETON', C.line], [' · ', C.dim], ['VERTICAL', C.line]], { size: 50 });
    });
  },
  S_07() {   // clinical application: incisors, compensation, profile
    return this.renderComp(CAM.pair, pairSk(ST.PA, ST.PB), function (x, items) {
      items.forEach(([d, c], j) => {
        this.soft(x, d, c, { fill: 0.16, edge: 0.65, clip: d.clip });
        this.na(x, d, c, { width: 3.5 }); this.nb(x, d, c, { width: 3.5 });
        this.axis(x, d, c.apexU, c.tipU, j ? C.dev : C.white, 0.15); this.axis(x, d, c.apexL, c.tipL, j ? C.white : C.dev, 0.15);
        const y0 = d.clip[0] + 100;
        this.text(x, `U1–NA ${nice(c.U1NAdeg)}° / ${nice(c.U1NAmm)} mm`, 1046, y0, { size: 40, weight: 800, color: j ? C.dev : C.line, align: 'right' });
        this.text(x, `L1–NB ${nice(c.L1NBdeg)}° / ${nice(c.L1NBmm)} mm`, 1046, y0 + 56, { size: 40, weight: 800, color: j ? C.line : C.dev, align: 'right' });
        this.text(x, j ? 'проклинация U1' : 'компенсация L1', 1046, y0 + 112, { size: 38, weight: 800, color: C.ang, align: 'right' });
        this.text(x, `губы к S-line: ${r1(c.ULs)} / ${r1(c.LLs)} mm`, 1046, y0 + 164, { size: 34, weight: 700, color: C.soft, align: 'right' });
      });
      this.bigPill(x, 885, [['SAME OVERJET', C.ang], [' ≠ ', C.dim], ['SAME PLAN', C.dev]], { size: 50 });
    });
  },
  S_08() {   // final typography + logo
    return this.renderComp(CAM.full, [{ P: ST.REF }], function (x) {
      this.text(x, 'UNDERSTAND THE PATIENT.', 540, 760, { size: 70, weight: 800, color: C.line, maxW: 1000 });
      this.text(x, 'NOT JUST THE NUMBERS.', 540, 880, { size: 70, weight: 800, color: C.ang, maxW: 1000 });
      drawLogo(x, 540, 1300, { scale: 0.7 });
    }, { alpha: 0.12 });
  },
};
