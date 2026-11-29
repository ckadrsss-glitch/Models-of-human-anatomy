// ============================================================================
//  McNamara analysis film renderer: Three.js (skull instances sharing one geometry)
//  + 2D overlay composited into one 1080×1920 canvas. Every landmark, line, angle and
//  number is measured on the deformed specimen (src/morph.js), never typed in.
//  Colour code (constant): reference planes cyan · linear measurements amber ·
//  angles violet · deviations restrained red · labels white · soft tissue warm.
// ============================================================================
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadSkullGeometry, createSkull } from './skull.js';
import { ceph, airway, dist } from './morph.js';
import { BRAND, backgroundCanvas, drawOutro, drawTopLabel } from './brand.js';
import { stateAt, sceneAt, T, ST, CAM, PAYOFF, VERT_KEYS, U1_KEYS, L1_KEYS, V16_KEYS, MAX_KEYS, OUTRO_T0, DURATION, FPS, clamp01, smooth, easeOut, easeInOut, win, ramp, lerp, lineEnd } from './timeline.js';
import { VOICE } from './voice.js';
import { drawKeywords, KCOL } from './kinetic.js';
import { TABLE_V, EXAMPLES } from './data.js';

const W = BRAND.width, H = BRAND.height;
const F = BRAND.font;
export const COL = {
  plane: KCOL.plane, lin: KCOL.lin, ang: KCOL.ang, dev: KCOL.dev, soft: KCOL.soft,
  white: '#ffffff', dim: '#c9d4e6', mark: '#f4f7fb', ok: '#7fe0b0',
};
const r1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
const ri = (x) => String(Math.round(x));
const sg = (x) => (x >= 0.05 ? '+' : x <= -0.05 ? '−' : '') + r1(Math.abs(x));      // signed, one decimal
const sgi = (x) => (Math.round(x) > 0 ? '+' : Math.round(x) < 0 ? '−' : '') + Math.abs(Math.round(x));

export class Film {
  constructor() {
    this.duration = DURATION; this.fps = FPS;
    this.out = document.createElement('canvas'); this.out.width = W; this.out.height = H;
    this.ctx = this.out.getContext('2d');
    this.subtitles = false;
    this._ceph = new Map();
  }

  async init() {
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.setSize(W, H, false);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.8;
    const sc = this.scene = new THREE.Scene();
    const bg = new THREE.CanvasTexture(backgroundCanvas()); bg.colorSpace = THREE.SRGBColorSpace;
    sc.background = bg;
    const pm = new THREE.PMREMGenerator(r);
    sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    sc.environmentIntensity = 0.36;
    const key = new THREE.DirectionalLight(0xfff1e0, 2.5); key.position.set(-230, 260, 120); sc.add(key);
    const fill = new THREE.DirectionalLight(0xc8dcff, 0.35); fill.position.set(-200, -140, -60); sc.add(fill);
    const rim = new THREE.DirectionalLight(0x9fc7ff, 1.9); rim.position.set(160, 200, -260); sc.add(rim);
    const front = new THREE.DirectionalLight(0xbcd6ff, 0.8); front.position.set(120, 60, 300); sc.add(front);
    const top = new THREE.DirectionalLight(0xffffff, 0.3); top.position.set(0, 300, 40); sc.add(top);
    sc.add(new THREE.HemisphereLight(0xdfe8ff, 0x1a1410, 0.15));
    this.camera = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 1, 4000);
    this.camera.position.set(-1500, 0, 0); this.camera.up.set(0, 1, 0); this.camera.lookAt(0, 0, 0);
    this.geometry = await loadSkullGeometry('assets/skull');
    this.skulls = [];
    for (let i = 0; i < 2; i++) { const s = createSkull(this.geometry); sc.add(s.group); this.skulls.push(s); }
    await Promise.all([
      document.fonts.load(`700 60px ${F}`), document.fonts.load(`600 30px ${F}`), document.fonts.load(`500 30px ${F}`),
      document.fonts.load(`400 24px ${F}`), document.fonts.load('500 28px Inter'), document.fonts.load(`700 60px ${F}`, 'ДЛИНА'),
      document.fonts.load(`500 27px ${F}`, 'мягкие'),
    ]);
    this.renderTime(0); this.renderTime(40); this.renderTime(90);
  }

  cephOf(P) {
    const key = Object.values(P).map((v) => v.toFixed(4)).join('|');
    let c = this._ceph.get(key);
    if (!c) { c = ceph(P); if (this._ceph.size > 3000) this._ceph.clear(); this._ceph.set(key, c); }
    return c;
  }

  renderFrame(i) { return this.renderTime(i / FPS); }

  renderTime(t) {
    t = Math.min(Math.max(t, 0), DURATION - 1e-6);
    this.t = t;
    const st = this.state = stateAt(t);
    const { k, cz, cy } = st.cam;
    const cam = this.camera;
    cam.left = -W / 2 / k; cam.right = W / 2 / k; cam.top = H / 2 / k; cam.bottom = -H / 2 / k;
    cam.position.set(-1500, cy, cz); cam.lookAt(0, cy, cz); cam.updateProjectionMatrix();
    const r = this.renderer;
    this.skulls.forEach((sk, j) => {
      const d = st.skulls[j];
      if (!d) { sk.setVisible(false); return; }
      sk.set(d.P); sk.group.position.set(j * 30, d.y, d.z); sk.setVisible(true);
    });
    if (st.skulls.some((d) => d.clip)) {
      // stacked layout: each skull is rendered only inside its own band (cropped faces, no overlap)
      const vis = this.skulls.map((s) => s.group.visible);
      this.skulls.forEach((s) => s.setVisible(false));
      r.setScissorTest(false); r.render(this.scene, cam);
      r.setScissorTest(true);
      st.skulls.forEach((d, j) => {
        this.skulls.forEach((s, i) => s.setVisible(i === j && vis[i]));
        r.setScissor(0, H - d.clip[1], W, d.clip[1] - d.clip[0]);
        r.render(this.scene, cam);
      });
      r.setScissorTest(false);
    } else r.render(this.scene, cam);
    const x = this.ctx;
    x.globalAlpha = 1;
    if (st.alpha < 1) { x.drawImage(backgroundCanvas(), 0, 0); x.globalAlpha = st.alpha; }
    x.drawImage(r.domElement, 0, 0);
    x.globalAlpha = 1;
    this.vignette(x);
    this.drawOverlay(x, t, st);
    if (this.subtitles) this.drawSubtitle(x);
    drawTopLabel(x, 1);
    if (t >= OUTRO_T0) drawOutro(x, t - OUTRO_T0);
    return this.out;
  }

  /** quiet bands behind the title / keyword zone and the lower caption zone (legibility on bone) */
  vignette(x) {
    x.save();
    let g = x.createLinearGradient(0, 120, 0, 430);
    g.addColorStop(0, 'rgba(14,22,36,0.86)'); g.addColorStop(1, 'rgba(14,22,36,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, 430);
    g = x.createLinearGradient(0, 1430, 0, 1760);
    g.addColorStop(0, 'rgba(11,18,30,0)'); g.addColorStop(1, 'rgba(11,18,30,0.8)');
    x.fillStyle = g; x.fillRect(0, 1430, W, H - 1430);
    x.restore();
  }

  // ------------------------------------------------------------------ helpers
  proj(d, p) { const { k, cz, cy } = this.state.cam; return [W / 2 + (d.z + p[0] - cz) * k, H / 2 - (d.y + p[1] - cy) * k]; }

  text(x, str, px, py, { size = 40, weight = 700, color = '#fff', alpha = 1, spacing = 0, align = 'center', baseline = 'middle', shadow = true, maxW = 0 } = {}) {
    if (alpha <= 0.003) return;
    x.save();
    x.globalAlpha = Math.min(1, alpha); x.fillStyle = color;
    x.font = `${weight} ${size}px ${F}`; x.textAlign = align; x.textBaseline = baseline;
    if (shadow) { x.shadowColor = 'rgba(0,6,18,0.92)'; x.shadowBlur = 14; }
    if ('letterSpacing' in x) x.letterSpacing = `${spacing}px`;
    if (maxW) { const w = x.measureText(str).width; if (w > maxW) { const f = maxW / w; x.font = `${weight} ${Math.floor(size * f)}px ${F}`; } }
    x.fillText(str, align === 'center' ? px + spacing / 2 : (align === 'right' ? px + spacing : px), py);
    x.restore();
  }
  tw(str, size, weight = 700, spacing = 0) { const x = this.ctx; x.save(); x.font = `${weight} ${size}px ${F}`; if ('letterSpacing' in x) x.letterSpacing = `${spacing}px`; const w = x.measureText(str).width; x.restore(); return w; }

  line(x, a, b, { color = '#fff', width = 3, alpha = 1, dash = null, extendA = 0, extendB = 0, progress = 1, under = true, glow = 0 } = {}) {
    if (alpha <= 0.003 || progress <= 0) return;
    const dx = b[0] - a[0], dy = b[1] - a[1], Lh = Math.hypot(dx, dy) || 1, ux = dx / Lh, uy = dy / Lh;
    const A = [a[0] - ux * extendA, a[1] - uy * extendA], Bf = [b[0] + ux * extendB, b[1] + uy * extendB];
    const B = [A[0] + (Bf[0] - A[0]) * progress, A[1] + (Bf[1] - A[1]) * progress];
    x.save(); x.lineCap = 'round';
    if (dash) x.setLineDash(dash);
    if (under) { x.globalAlpha = alpha * 0.55; x.strokeStyle = 'rgba(0,8,22,1)'; x.lineWidth = width + 4; x.beginPath(); x.moveTo(...A); x.lineTo(...B); x.stroke(); }
    if (glow > 0) { x.globalAlpha = alpha * 0.3 * glow; x.strokeStyle = color; x.lineWidth = width + 8; x.shadowColor = color; x.shadowBlur = 14; x.beginPath(); x.moveTo(...A); x.lineTo(...B); x.stroke(); x.shadowBlur = 0; }
    x.globalAlpha = alpha; x.strokeStyle = color; x.lineWidth = width;
    x.beginPath(); x.moveTo(...A); x.lineTo(...B); x.stroke(); x.restore();
  }

  dot(x, p, { r = 5.5, color = COL.mark, alpha = 1, ring = '#ffffff' } = {}) {
    if (alpha <= 0.003) return;
    const pop = 1 + 0.5 * Math.max(0, 1 - alpha) * alpha * 4;
    x.save(); x.globalAlpha = alpha;
    x.fillStyle = 'rgba(0,8,22,0.6)'; x.beginPath(); x.arc(p[0], p[1], (r + 6) * pop, 0, Math.PI * 2); x.fill();
    x.fillStyle = color; x.beginPath(); x.arc(p[0], p[1], r * pop, 0, Math.PI * 2); x.fill();
    x.strokeStyle = ring; x.globalAlpha = alpha * 0.85; x.lineWidth = 2; x.beginPath(); x.arc(p[0], p[1], (r + 3.5) * pop, 0, Math.PI * 2); x.stroke();
    x.restore();
  }

  label(x, p, abbr, name, { alpha = 1, dx = 16, dy = -18, align = 'left', size = 28, color = '#fff' } = {}) {
    if (alpha <= 0.003) return;
    const tx = p[0] + dx, ty = p[1] + dy;
    if (!name) { this.text(x, abbr, tx, ty, { size, weight: 700, alpha, align, color }); return; }
    const wa = this.tw(abbr + ' ', size, 700), wn = this.tw(name, size * 0.78, 500);
    const x0 = align === 'left' ? tx : tx - wa - wn;
    this.text(x, abbr, x0, ty, { size, weight: 700, alpha, align: 'left', color });
    this.text(x, name, x0 + wa, ty + 1, { size: size * 0.78, weight: 500, alpha: alpha * 0.92, align: 'left', color: COL.dim });
  }

  arc(x, o, a, b, { radius = 46, color = '#fff', alpha = 1, progress = 1, width = 3.5, fill = 0.18 } = {}) {
    if (alpha <= 0.003 || progress <= 0) return;
    const a1 = Math.atan2(a[1] - o[1], a[0] - o[0]);
    let d = Math.atan2(b[1] - o[1], b[0] - o[0]) - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    const a2 = a1 + d * progress;
    x.save(); x.lineCap = 'round';
    x.globalAlpha = alpha * fill; x.fillStyle = color; x.beginPath(); x.moveTo(...o); x.arc(o[0], o[1], radius, a1, a2, d < 0); x.closePath(); x.fill();
    x.globalAlpha = alpha * 0.55; x.strokeStyle = 'rgba(0,8,22,1)'; x.lineWidth = width + 3; x.beginPath(); x.arc(o[0], o[1], radius, a1, a2, d < 0); x.stroke();
    x.globalAlpha = alpha; x.strokeStyle = color; x.lineWidth = width; x.beginPath(); x.arc(o[0], o[1], radius, a1, a2, d < 0); x.stroke();
    x.restore();
  }
  bisect(o, a, b, r) {
    const u = [a[0] - o[0], a[1] - o[1]], v = [b[0] - o[0], b[1] - o[1]];
    const lu = Math.hypot(...u), lv = Math.hypot(...v);
    const m = [u[0] / lu + v[0] / lv, u[1] / lu + v[1] / lv], lm = Math.hypot(...m) || 1;
    return [o[0] + m[0] / lm * r, o[1] + m[1] / lm * r];
  }
  arrowHead(x, tip, from, { color = '#fff', alpha = 1, size = 16 } = {}) {
    if (alpha <= 0.003) return;
    const a = Math.atan2(tip[1] - from[1], tip[0] - from[0]);
    x.save(); x.globalAlpha = alpha; x.fillStyle = color; x.beginPath(); x.moveTo(...tip);
    x.lineTo(tip[0] - size * Math.cos(a - 0.45), tip[1] - size * Math.sin(a - 0.45));
    x.lineTo(tip[0] - size * Math.cos(a + 0.45), tip[1] - size * Math.sin(a + 0.45)); x.closePath(); x.fill(); x.restore();
  }
  polyline(x, pts, { color = '#fff', width = 2.5, alpha = 1, dash = null, close = false, fill = null, fillA = 0 } = {}) {
    if (alpha <= 0.003 || pts.length < 2) return;
    x.save(); x.lineJoin = 'round'; x.lineCap = 'round';
    x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); if (close) x.closePath();
    if (fill) { x.globalAlpha = alpha * fillA; x.fillStyle = fill; x.fill(); }
    if (dash) x.setLineDash(dash);
    x.globalAlpha = alpha; x.strokeStyle = color; x.lineWidth = width; x.stroke(); x.restore();
  }
  /** horizontal dimension between screen x-positions xa → xb at height y (ticks + arrows + value) */
  hdim(x, xa, xb, y, str, { color = COL.lin, alpha = 1, above = true, size = 30, tick = 16 } = {}) {
    if (alpha <= 0.003) return;
    this.line(x, [xa, y], [xb, y], { color, width: 3, alpha });
    this.line(x, [xa, y - tick], [xa, y + tick], { color, width: 2.5, alpha });
    this.line(x, [xb, y - tick], [xb, y + tick], { color, width: 2.5, alpha });
    if (Math.abs(xb - xa) > 30) { this.arrowHead(x, [xb, y], [xa, y], { color, alpha, size: 12 }); this.arrowHead(x, [xa, y], [xb, y], { color, alpha, size: 12 }); }
    if (str) this.text(x, str, (xa + xb) / 2, y + (above ? -30 : 32), { size, weight: 700, color, alpha });
  }
  /** rounded caption panel: rows [{t, c, s, w}] centred at (cx, y0) */
  panel(x, cx, y0, rows, { alpha = 1, w = 900, lh = 42, pad = 18, bg = 'rgba(12,22,38,0.78)', border = 'rgba(201,212,230,0.25)' } = {}) {
    if (alpha <= 0.003) return;
    const h = rows.reduce((s, r) => s + (r.lh ?? lh), 0) + pad * 2 - 6;
    x.save(); x.globalAlpha = alpha; x.fillStyle = bg; x.strokeStyle = border; x.lineWidth = 1.5;
    x.beginPath(); x.roundRect(cx - w / 2, y0, w, h, 18); x.fill(); x.stroke(); x.restore();
    let y = y0 + pad;
    for (const r of rows) {
      const l = r.lh ?? lh;
      this.text(x, r.t, r.align === 'left' ? cx - w / 2 + 28 : cx, y + l / 2 - 2, { size: Math.max(23, r.s ?? 28), weight: r.w ?? 600, color: r.c ?? '#fff', alpha: alpha * (r.a ?? 1), align: r.align ?? 'center', maxW: w - 40, shadow: false });
      y += l;
    }
    return h;
  }
  /** smooth closed/open path through points (Catmull-Rom → Bézier) */
  smoothPath(x, pts) {
    x.moveTo(...pts[0]);
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      x.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
    }
  }
  /** semi-transparent soft-tissue profile (procedural, attached to the bony/dental landmarks) */
  soft(x, d, c, { fill = 0.16, edge = 0.6, clip = null, depth = 48 } = {}) {
    if (fill <= 0.003 && edge <= 0.003) return;
    const P = (q) => this.proj(d, q);
    const pts = c.soft.pts.map(P);
    const k = this.state.cam.k;
    const last = pts[pts.length - 1], first = pts[0];
    const zmax = Math.max(...pts.map((p) => p[0]));
    x.save();
    if (clip) { x.beginPath(); x.rect(0, clip[0], W, clip[1] - clip[0]); x.clip(); }
    if (fill > 0.003) {
      x.beginPath(); this.smoothPath(x, pts);
      x.lineTo(last[0] - 260 * k, last[1]); x.lineTo(last[0] - 260 * k, first[1]); x.closePath();
      // fade with distance behind the profile (≈ soft-tissue thickness), so the skeleton reads through
      const g = x.createLinearGradient(zmax - 20 * k, 0, zmax - (20 + depth) * k, 0);
      g.addColorStop(0, `rgba(240,196,172,${fill})`); g.addColorStop(0.6, `rgba(232,186,160,${fill * 0.7})`); g.addColorStop(1, 'rgba(225,180,155,0)');
      x.fillStyle = g; x.fill();
    }
    if (edge > 0.003) {
      x.beginPath(); this.smoothPath(x, pts);
      x.globalAlpha = edge * 0.5; x.strokeStyle = 'rgba(0,8,22,1)'; x.lineWidth = 6; x.stroke();
      x.globalAlpha = edge; x.strokeStyle = COL.soft; x.lineWidth = 3; x.stroke();
    }
    x.restore();
  }
  /** mandibular outline (condyle → posterior border → lower border → chin) from the warped contours */
  outline(d, c) {
    return c.post.filter((p) => p[1] >= c.Go[1]).concat(c.inf.filter((p) => p[0] >= c.Go[0])).map((p) => this.proj(d, p));
  }
  /** Nasion perpendicular (cyan) */
  nperp(x, d, c, { alpha = 1, progress = 1, y0 = 18, y1 = null, width = 3.5, glow = 0 } = {}) {
    const P = (q) => this.proj(d, q);
    this.line(x, P([c.N[0], c.N[1] + y0]), P([c.N[0], y1 ?? c.Me[1] - 12]), { color: COL.plane, width, alpha, progress, glow });
  }
  fh(x, d, c, { alpha = 1, progress = 1, width = 3.5, ext = 30 } = {}) {
    const P = (q) => this.proj(d, q);
    this.line(x, P([c.Po[0] - 12, c.Po[1]]), P([c.N[0] + ext, c.Po[1]]), { color: COL.plane, width, alpha, progress });
  }
  rightAngle(x, d, c, { alpha = 1, s = 7 } = {}) {
    const P = (q) => this.proj(d, q);
    const o = [c.N[0], c.Po[1]];
    this.polyline(x, [P([o[0] - s, o[1]]), P([o[0] - s, o[1] - s]), P([o[0], o[1] - s])], { color: COL.plane, width: 2.5, alpha });
    const q = P([o[0] - s - 4, o[1] - s - 4]);
    this.text(x, '90°', q[0] - 26, q[1] + 8, { size: 28, weight: 700, color: COL.plane, alpha });
  }

  // ------------------------------------------------------------------ overlay dispatch
  drawOverlay(x, t, st) {
    const fade = st.alpha;
    const sc = sceneAt(t).id;
    const d = st.skulls.find((s) => s.role === 'single');
    if (st.skulls.some((s) => s.role === 'A')) this.s01(x, t, st);
    if (d) {
      const c = this.cephOf(d.P);
      const fn = { '02': this.s02, '03': this.s03, '04': this.s04, '05': this.s05, '06': this.s06, '07': this.s07, '08': this.s07,
        '10': this.s10, '11': this.s11, '12': this.s12, '13': this.s13, '14': this.s14, '15': this.s15, '16': this.s16, '17': this.s17 }[sc];
      if (fn) fn.call(this, x, t, d, c, fade);
    }
    if (sc === '08' || sc === '09') this.s0809(x, t);
    if (sc === '18') this.s18(x, t);
    drawKeywords(this, x, t);
  }

  // ---------------------------------------------------------------- 01 hook / 10 payoff: same Co–Gn, different profile
  s01(x, t, st) {
    const pay = t >= PAYOFF[0] - 0.01;
    const t0 = pay ? PAYOFF[0] : 0, t1 = pay ? PAYOFF[1] : 5.7;
    const out = 1 - smooth((t - (t1 - 0.35)) / 0.35);
    const inA = pay ? smooth((t - t0) / 0.3) : 1;
    const items = st.skulls.map((d) => [d, this.cephOf(d.P)]);
    const skin = pay ? 0.16 : lerp(0.92, 0.14, smooth((t - 0.6) / 2.2));     // hook: soft tissue fades to the skeleton
    const edge = pay ? 0.6 : lerp(0.95, 0.55, smooth((t - 0.6) / 2.2));
    const tSame = pay ? t0 + 0.1 : T.same, tDiff = pay ? t0 + 0.5 : T.diff;
    for (const [d, c] of items) {
      this.soft(x, d, c, { fill: skin * out * inA, edge: edge * out * inA, clip: d.clip, depth: pay ? 48 : lerp(150, 48, smooth((t - 0.6) / 2.2)) });
      const P = (q) => this.proj(d, q);
      const g = win(t, tSame - 0.1, t1 - 0.05, 0.4, 0.3) * out;
      this.line(x, P(c.Co), P(c.Gn), { color: COL.lin, width: 4.5, alpha: g, progress: pay ? 1 : smooth((t - T.same + 0.1) / 0.6), glow: 0.5 });
      this.dot(x, P(c.Co), { alpha: g, r: 4.5 }); this.dot(x, P(c.Gn), { alpha: g, r: 4.5 });
      const m = P([(c.Co[0] + c.Gn[0]) / 2, (c.Co[1] + c.Gn[1]) / 2]);
      this.text(x, `Co–Gn ${ri(c.CoGn)} mm`, m[0] - 30, m[1] - 34, { size: 30, weight: 700, color: COL.lin, alpha: g * (pay ? 1 : smooth((t - T.same - 0.3) / 0.4)) });
      if (pay) {   // payoff: the vertical dimension explains the difference
        const h = win(t, t0 + 0.25, t1 - 0.05, 0.35, 0.3) * out;
        this.line(x, P(c.ANS), P(c.Me), { color: COL.lin, width: 3.5, alpha: h, dash: [12, 8] });
        this.text(x, `ANS–Me ${ri(c.LAFH)}`, P(c.ANS)[0] + 34, (P(c.ANS)[1] + P(c.Me)[1]) / 2 - 10, { size: 28, weight: 700, color: COL.lin, alpha: h, align: 'left' });
      }
      const ch = win(t, tDiff - 0.1, t1 - 0.05, 0.35, 0.3) * out;
      if (ch > 0) {
        this.nperp(x, d, c, { alpha: ch * 0.85, y0: 10, y1: c.Me[1] - 8, width: 2.5 });
        const pg = P(c.Pog), np = P([c.N[0], c.Pog[1]]);
        this.dot(x, pg, { alpha: ch, r: 6, color: COL.dev });
        this.line(x, np, pg, { color: COL.dev, width: 3, alpha: ch });
        if (pay) this.text(x, `Pog ${sg(c.PogNperp)} mm`, Math.max(np[0], pg[0]) + 18, pg[1] - 2, { size: 30, weight: 700, color: COL.dev, alpha: ch, align: 'left' });
      }
    }
    const eq = win(t, tSame + 0.5, t1 - 0.15, 0.35, 0.3) * out;
    this.text(x, `${ri(items[0][1].CoGn)} mm = ${ri(items[1][1].CoGn)} mm`, 540, 893, { size: 38, weight: 700, color: COL.lin, alpha: eq });
    if (pay) {
      const n = win(t, t0 + 0.6, t1 - 0.05, 0.35, 0.3) * out;
      this.text(x, 'ANS–Me ↓ → относительная прогнатия  ·  ANS–Me ↑ → относительная ретрогнатия', 540, 1616, { size: 23, weight: 600, color: COL.dim, alpha: n, maxW: 980 });
    }
  }

  // ---------------------------------------------------------------- 02 intro
  s02(x, t, d, c, fade) {
    const a = fade * win(t, 5.75, 8.85, 0.5, 0.3);
    this.soft(x, d, c, { fill: 0.14 * a, edge: 0.55 * a });
    const r = smooth((t - T.mcn - 0.4) / 0.5) * a;
    this.text(x, 'James A. McNamara Jr.', 540, 1500, { size: 34, weight: 700, alpha: r });
    this.text(x, 'A method of cephalometric evaluation', 540, 1548, { size: 26, weight: 500, color: COL.dim, alpha: r });
    this.text(x, 'Am J Orthod 1984; 86(6): 449–469', 540, 1588, { size: 24, weight: 500, color: COL.dim, alpha: r * 0.9 });
  }

  // ---------------------------------------------------------------- 03 soft tissue
  s03(x, t, d, c, fade) {
    const a = fade * win(t, 8.9, 15.4, 0.4, 0.3);
    const P = (q) => this.proj(d, q);
    const s = c.soft;
    this.soft(x, d, c, { fill: 0.2 * a, edge: 0.9 * a });
    const n = win(t, T.nasolab - 0.1, 15.35, 0.35, 0.3) * fade;
    if (n > 0) {
      const sn = P(s.sn), cm = P(s.cm), ls = P(s.ls);
      const ext = (p, q, f) => [q[0] + (p[0] - q[0]) * f, q[1] + (p[1] - q[1]) * f];
      this.line(x, sn, ext(cm, sn, 1.35), { color: COL.ang, width: 3, alpha: n, progress: smooth((t - T.nasolab) / 0.4) });
      this.line(x, sn, ext(ls, sn, 1.6), { color: COL.ang, width: 3, alpha: n, progress: smooth((t - T.nasolab - 0.2) / 0.4) });
      this.arc(x, sn, cm, ls, { radius: 46, color: COL.ang, alpha: n, progress: smooth((t - T.nasolab - 0.4) / 0.5) });
      this.dot(x, sn, { r: 4.5, alpha: n });
      this.label(x, sn, 'Sn', null, { alpha: n * 0.9, dx: 14, dy: 22, size: 24 });
      const vA = smooth((t - T.nasolab - 0.6) / 0.4) * n;
      this.text(x, `${ri(c.nasolabial)}°`, sn[0] + 96, sn[1] - 10, { size: 36, weight: 700, color: COL.ang, alpha: vA, align: 'left' });
      this.panel(x, 540, 1452, [
        { t: 'NASOLABIAL ANGLE', c: COL.ang, s: 30, w: 700 },
        { t: `модель ${ri(c.nasolabial)}°  ·  ориентир 102° ± 8°`, s: 26, w: 600 },
        { t: 'лекционный ориентир · McNamara 1984 цитирует ≈ 110°', c: COL.dim, s: 21, w: 500, lh: 34 },
      ], { alpha: vA * (1 - smooth((t - 13.35) / 0.3)), w: 860 });
    }
    const l = win(t, T.lip + 0.1, 15.35, 0.35, 0.3) * fade;
    if (l > 0) {
      const sn = P(s.sn), ls = P(s.ls), v = P([s.sn[0], s.ls[1] - 4]);
      this.line(x, sn, v, { color: COL.plane, width: 2.5, alpha: l * 0.9, dash: [8, 7] });
      this.arc(x, sn, v, ls, { radius: 70, color: COL.ang, alpha: l, progress: smooth((t - T.lip - 0.2) / 0.5) });
      this.text(x, `${ri(c.lipCant)}°`, ls[0] + 26, ls[1] + 34, { size: 34, weight: 700, color: COL.ang, alpha: l, align: 'left' });
      this.panel(x, 540, 1452, [
        { t: 'UPPER LIP CANT', c: COL.ang, s: 30, w: 700, _: 0 },
        { t: `модель ${ri(c.lipCant)}°  ·  ♀ 14° ± 8° (лекция)`, s: 26, w: 600 },
        { t: 'исторический / лекционный ориентир — нет в статье 1984 г.', c: COL.dim, s: 21, w: 500, lh: 34 },
      ], { alpha: l * smooth((t - 13.45) / 0.3), w: 860 });
    }
  }

  // ---------------------------------------------------------------- 04 FH + N-perp
  s04(x, t, d, c, fade) {
    const a = fade * win(t, 15.4, 21.65, 0.3, 0.3);
    const P = (q) => this.proj(d, q);
    this.soft(x, d, c, { fill: 0.08 * a, edge: 0.35 * a });
    const ap = (t0) => a * smooth((t - t0) / 0.35);
    this.dot(x, P(c.Po), { alpha: ap(T.po) }); this.label(x, P(c.Po), 'Po', 'anatomic porion', { alpha: ap(T.po), dx: -14, dy: -30, align: 'right' });
    this.dot(x, P(c.Or), { alpha: ap(T.or) }); this.label(x, P(c.Or), 'Or', 'orbitale', { alpha: ap(T.or), dx: -12, dy: 34, align: 'right' });
    this.fh(x, d, c, { alpha: a, progress: smooth((t - T.or - 0.15) / 0.7), ext: 34 });
    this.dot(x, P(c.N), { alpha: ap(T.na) }); this.label(x, P(c.N), 'N', 'nasion', { alpha: ap(T.na), dx: 18, dy: -26 });
    this.nperp(x, d, c, { alpha: a, progress: smooth((t - T.perp) / 0.8), glow: 0.4 });
    this.rightAngle(x, d, c, { alpha: ap(T.perp + 0.6) });
    const n = ap(T.or + 0.6) * (1 - smooth((t - T.na + 0.1) / 0.3));
    this.text(x, 'анатомический порион: верхний край наружного слухового прохода', 540, 1500, { size: 24, weight: 500, color: COL.dim, alpha: n, maxW: 960 });
    this.text(x, '(machine porion может отличаться ≈ на 1 см)', 540, 1540, { size: 22, weight: 500, color: COL.dim, alpha: n * 0.85 });
  }

  // ---------------------------------------------------------------- 05 A – N perp
  s05(x, t, d, c, fade) {
    const a = fade * win(t, 21.6, 29.75, 0.3, 0.3);
    const P = (q) => this.proj(d, q);
    this.soft(x, d, c, { fill: 0.06 * a, edge: 0.3 * a });
    this.fh(x, d, c, { alpha: a * 0.6, width: 2.5, ext: 40 });
    this.nperp(x, d, c, { alpha: a, y1: c.A[1] - 24 });
    this.dot(x, P(c.N), { alpha: a * 0.8, r: 4.5 }); this.label(x, P(c.N), 'N', null, { alpha: a * 0.8, dx: 16, dy: -22, size: 26 });
    const ga = a * smooth((t - T.a5) / 0.35);
    this.dot(x, P(c.A), { alpha: ga, color: COL.lin });
    this.label(x, P(c.A), 'A', 'point A', { alpha: ga, dx: 18, dy: 30 });
    const m = a * smooth((t - T.line5 - 0.1) / 0.4);
    const pa = P(c.A), pn = P([c.N[0], c.A[1]]);
    const col = Math.abs(c.ANperp - 1) > 2.5 ? COL.dev : COL.lin;
    this.hdim(x, pn[0], pa[0], pa[1] - 48, `${sg(c.ANperp)} mm`, { color: col, alpha: m, size: 32 });
    // sign convention
    const sgn = a * smooth((t - T.sag5) / 0.4);
    this.text(x, '← −  ·  кзади      кпереди  ·  + →', pn[0], pa[1] + 84, { size: 22, weight: 600, color: COL.dim, alpha: sgn * 0.9 });
    const ref = a * smooth((t - T.max5) / 0.4);
    let tag = null;
    if (t > MAX_KEYS[0][0]) tag = c.ANperp < -1.5 ? ['RETRUSIVE MAXILLA', COL.dev] : c.ANperp > 3.5 ? ['PROTRUSIVE MAXILLA', COL.dev] : null;
    this.panel(x, 540, 1452, [
      { t: tag ? tag[0] : 'A – N PERP', c: tag ? tag[1] : COL.lin, s: 30, w: 700 },
      { t: 'McNamara 1984:  0 mm смешанный прикус  ·  +1 mm взрослые', s: 25, w: 600 },
      { t: 'кпереди «+», кзади «−» · расстояние по горизонтали (∥ FH)', c: COL.dim, s: 21, w: 500, lh: 34 },
    ], { alpha: ref, w: 900 });
  }

  // ---------------------------------------------------------------- 06 position ≠ size
  s06(x, t, d, c, fade) {
    const a = fade * win(t, 29.7, 32.95, 0.3, 0.3);
    const P = (q) => this.proj(d, q);
    this.nperp(x, d, c, { alpha: a * 0.7, y1: c.A[1] - 18, width: 2.5 });
    const p1 = a * smooth((t - T.pos6) / 0.4) * (1 - smooth((t - T.size6 + 0.05) / 0.4) * 0.6);
    const p2 = a * smooth((t - T.size6) / 0.4);
    // position: A relative to N-perp
    const pa = P(c.A), pn = P([c.N[0], c.A[1]]);
    this.hdim(x, pn[0], pa[0], pa[1] - 40, 'ПОЛОЖЕНИЕ', { color: COL.plane, alpha: p1, size: 24 });
    this.dot(x, pa, { alpha: Math.max(p1, p2), r: 5, color: COL.lin });
    // size: Co–A preview (dashed)
    this.line(x, P(c.Co), P(c.A), { color: COL.lin, width: 3, alpha: p2, dash: [12, 9], progress: smooth((t - T.size6) / 0.6) });
    this.dot(x, P(c.Co), { alpha: p2, r: 5, color: COL.lin });
    const m = P([(c.Co[0] + c.A[0]) / 2, (c.Co[1] + c.A[1]) / 2]);
    this.text(x, 'РАЗМЕР', m[0], m[1] - 30, { size: 26, weight: 700, color: COL.lin, alpha: p2 });
  }

  // ---------------------------------------------------------------- 07 effective lengths + differential
  s07(x, t, d, c, fade) {
    const a = fade * win(t, 32.9, 45.1, 0.3, 0.35);
    if (a <= 0.003) return;
    const P = (q) => this.proj(d, q);
    const ap = (t0) => a * smooth((t - t0) / 0.35);
    this.dot(x, P(c.Co), { alpha: ap(T.co7), color: COL.lin }); this.label(x, P(c.Co), 'Co', 'condylion', { alpha: ap(T.co7), dx: -14, dy: -30, align: 'right' });
    this.dot(x, P(c.A), { alpha: ap(T.a7 - 0.1), color: COL.lin }); this.label(x, P(c.A), 'A', null, { alpha: ap(T.a7 - 0.1), dx: 18, dy: -10 });
    const pA = smooth((t - T.a7 + 0.1) / 0.7);
    const dimA = 1 - 0.5 * smooth((t - T.mand7) / 0.4) * (1 - smooth((t - T.sub8) / 0.4));
    this.line(x, P(c.Co), P(c.A), { color: COL.lin, width: 4.5, alpha: a * dimA, progress: pA, glow: 0.5 * (1 - smooth((t - T.mand7) / 0.5)) });
    const lA = ap(T.a7 + 0.5) * dimA;
    const mA = P([(c.Co[0] + c.A[0]) / 2, (c.Co[1] + c.A[1]) / 2]);
    this.text(x, `Co–A  ${ri(c.CoA)} mm`, mA[0], mA[1] - 36, { size: 34, weight: 700, color: COL.lin, alpha: lA });
    this.text(x, 'эффективная длина средней зоны лица', mA[0], mA[1] - 2, { size: 22, weight: 500, color: COL.dim, alpha: lA * (1 - smooth((t - T.sub8) / 0.4)) });
    this.dot(x, P(c.Gn), { alpha: ap(T.gn7 - 0.1), color: COL.lin }); this.label(x, P(c.Gn), 'Gn', 'anatomic gnathion', { alpha: ap(T.gn7 - 0.1), dx: 18, dy: 30 });
    const pG = smooth((t - T.co7b) / 0.8);
    this.line(x, P(c.Co), P(c.Gn), { color: COL.lin, width: 4.5, alpha: a, progress: pG, glow: 0.5 * (1 - smooth((t - T.sub8) / 0.5)) });
    const lG = ap(T.gn7 + 0.35);
    const mG = P([(c.Co[0] + c.Gn[0]) * 0.45 + 0.1 * c.Gn[0], (c.Co[1] + c.Gn[1]) * 0.45 + 0.1 * c.Gn[1]]);
    this.text(x, `Co–Gn  ${ri(c.CoGn)} mm`, mG[0] - 70, mG[1] + 26, { size: 34, weight: 700, color: COL.lin, alpha: lG });
    this.text(x, 'эффективная длина нижней челюсти', mG[0] - 70, mG[1] + 60, { size: 22, weight: 500, color: COL.dim, alpha: lG * (1 - smooth((t - T.sub8) / 0.4)) });
    // differential
    const e = ap(T.sub8 + 0.2);
    if (e > 0) {
      this.text(x, `${ri(c.CoGn)}  −  ${ri(c.CoA)}  =  ${ri(c.diff)} mm`, 540, 1494, { size: 50, weight: 700, color: COL.lin, alpha: e });
      this.text(x, 'MAXILLOMANDIBULAR DIFFERENTIAL', 540, 1556, { size: 28, weight: 700, alpha: ap(T.prop8 - 0.1), spacing: 2 });
      this.text(x, 'соотношение размеров челюстей, а не их положение', 540, 1596, { size: 24, weight: 500, color: COL.dim, alpha: ap(T.prop8 + 0.3) });
    }
  }

  // ---------------------------------------------------------------- 08 differential chart · 09 composite norms (2D)
  s0809(x, t) {
    const A8 = win(t, 44.85, 49.05, 0.45, 0.35), A9 = win(t, 49.0, 53.05, 0.35, 0.4);
    if (A8 > 0.003) {
      this.text(x, 'MAXILLOMANDIBULAR DIFFERENTIAL', 540, 300, { size: 44, weight: 700, alpha: A8 });
      this.text(x, 'не возрастные и не половые «целевые» значения', 540, 352, { size: 25, weight: 500, color: COL.dim, alpha: A8 });
      // chart: Co–A (x) vs Co–Gn (y), range bars from Table V
      // lecture relationship graph: x = effective mandibular length Co–Gn, y = effective midfacial length Co–A
      const X0 = 170, X1 = 960, Y0 = 1200, Y1 = 470;           // plot box (px)
      const xs = (v) => X0 + (v - 93) / (145 - 93) * (X1 - X0), ys = (v) => Y0 - (v - 78) / (107 - 78) * (Y0 - Y1);
      x.save(); x.globalAlpha = A8 * 0.5; x.strokeStyle = 'rgba(201,212,230,0.35)'; x.lineWidth = 1;
      for (let v = 95; v <= 145; v += 10) { x.beginPath(); x.moveTo(xs(v), Y0); x.lineTo(xs(v), Y1); x.stroke(); }
      for (let v = 80; v <= 105; v += 5) { x.beginPath(); x.moveTo(X0, ys(v)); x.lineTo(X1, ys(v)); x.stroke(); }
      x.restore();
      this.line(x, [X0, Y0], [X1, Y0], { color: COL.dim, width: 2, alpha: A8, under: false });
      this.line(x, [X0, Y0], [X0, Y1], { color: COL.dim, width: 2, alpha: A8, under: false });
      for (let v = 95; v <= 145; v += 10) this.text(x, String(v), xs(v), Y0 + 30, { size: 22, weight: 600, color: COL.dim, alpha: A8 });
      for (let v = 80; v <= 105; v += 5) this.text(x, String(v), X0 - 14, ys(v), { size: 22, weight: 600, color: COL.dim, alpha: A8, align: 'right' });
      this.text(x, 'Co–Gn, mm · эффективная длина нижней челюсти', (X0 + X1) / 2, Y0 + 66, { size: 24, weight: 700, color: COL.lin, alpha: A8 });
      this.text(x, 'Co–A, mm', X0 + 6, Y1 - 34, { size: 26, weight: 700, color: COL.lin, alpha: A8, align: 'left' });
      const draw = smooth((t - 45.2) / 1.2);
      const pts = TABLE_V.map((r) => [xs((r.coGn[0] + r.coGn[1]) / 2), ys(r.coA)]);
      const n = Math.max(1, Math.floor(draw * (pts.length - 1) * 100) / 100);
      const vis = []; for (let i = 0; i < pts.length; i++) { if (i <= n) vis.push(pts[i]); else { const f = n - Math.floor(n); vis.push([lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f)]); break; } }
      this.polyline(x, vis, { color: COL.lin, width: 3, alpha: A8 * 0.75 });
      TABLE_V.forEach((r, i) => {
        const ga = A8 * smooth((t - 45.2 - i * 0.2) / 0.3);
        this.line(x, [xs(r.coGn[0]), ys(r.coA)], [xs(r.coGn[1]), ys(r.coA)], { color: COL.lin, width: 9, alpha: ga, under: false });
      });
      EXAMPLES.forEach((e, i) => {
        const t0 = 46.4 + i * 0.75, ga = A8 * smooth((t - t0) / 0.35);
        const p = [xs(e.coGn), ys(e.coA)];
        this.dot(x, p, { r: 7, color: '#ffffff', alpha: ga });
        this.text(x, `${e.coGn} / ${e.coA}`, p[0] - 16, p[1] - 30, { size: 26, weight: 700, alpha: ga, align: 'right' });
        const cx = 210 + i * 330;
        this.panel(x, cx, 1330, [
          { t: `Co–A ${e.coA} · Co–Gn ${e.coGn}`, s: 24, w: 700 },
          { t: `Δ ${e.diff} mm`, c: COL.lin, s: 34, w: 700 },
          { t: e.label, c: COL.dim, s: 20, w: 500, lh: 30 },
        ], { alpha: ga, w: 300 });
      });
      this.text(x, 'лекционные примеры · 1984: 85 → 105–108 · 94 → 120–123 · 100 → 130–133 мм', 540, 1500, { size: 20, weight: 500, color: COL.dim, alpha: A8 * smooth((t - 48.0) / 0.4), maxW: 980 });
    }
    if (A9 > 0.003) {
      this.text(x, 'КОМПОЗИТНЫЕ НОРМАТИВЫ', 540, 300, { size: 50, weight: 700, alpha: A9 });
      this.text(x, 'composite norms · выбранные строки', 540, 350, { size: 25, weight: 500, color: COL.dim, alpha: A9 });
      const cols = [200, 470, 760], y0 = 440;
      [['Co–A', COL.lin], ['Co–Gn', COL.lin], ['ANS–Me', COL.lin]].forEach(([s, col], j) => this.text(x, s, cols[j], y0, { size: 30, weight: 700, color: col, alpha: A9 }));
      this.line(x, [110, y0 + 30], [970, y0 + 30], { color: COL.dim, width: 1.5, alpha: A9 * 0.6, under: false });
      TABLE_V.forEach((r, i) => {
        const ga = A9 * smooth((t - 49.3 - i * 0.12) / 0.3), y = y0 + 80 + i * 66;
        const hl = r.coA === 100;
        if (hl) { x.save(); x.globalAlpha = ga * 0.16; x.fillStyle = COL.lin; x.beginPath(); x.roundRect(110, y - 30, 860, 60, 12); x.fill(); x.restore(); }
        this.text(x, `${r.coA}`, cols[0], y, { size: 32, weight: hl ? 700 : 600, alpha: ga });
        this.text(x, `${r.coGn[0]}–${r.coGn[1]}`, cols[1], y, { size: 32, weight: hl ? 700 : 600, alpha: ga });
        this.text(x, `${r.lafh[0]}–${r.lafh[1]}`, cols[2], y, { size: 32, weight: hl ? 700 : 600, alpha: ga });
      });
      const s = A9 * smooth((t - 50.3) / 0.4);
      this.panel(x, 540, 900, [
        { t: 'Источники композитных норм (McNamara 1984)', s: 26, w: 700 },
        { t: 'Bolton standards · 6–18 лет', c: COL.dim, s: 24, w: 600 },
        { t: 'Burlington Growth Centre · 6–20 лет', c: COL.dim, s: 24, w: 600 },
        { t: 'Ann Arbor · 111 взрослых без лечения', c: COL.dim, s: 24, w: 600 },
      ], { alpha: s, w: 860 });
      const nn = A9 * smooth((t - 51.0) / 0.4);
      this.panel(x, 540, 1140, [
        { t: 'В статье 1984 г. — 6 строк (Co–A 80 … 105 мм).', s: 23, w: 600 },
        { t: 'Промежуточные строки 26-строчной лекционной таблицы —', c: COL.dim, s: 21, w: 500, lh: 34 },
        { t: 'только лекционный материал (в статье их нет).', c: COL.dim, s: 21, w: 500, lh: 34 },
        { t: 'Все значения включают ≈ 8 % рентгенологического увеличения.', c: COL.dim, s: 21, w: 500, lh: 34 },
        { t: 'Нормы связаны с размером лица, а не только с возрастом и полом.', c: COL.dim, s: 21, w: 500, lh: 34 },
      ], { alpha: nn, w: 900 });
    }
  }

  // ---------------------------------------------------------------- 10 vertical climax
  s10(x, t, d, c, fade) {
    const a = fade * win(t, 53.0, PAYOFF[0] + 0.05, 0.35, 0.25);
    if (a <= 0.003) return;
    const P = (q) => this.proj(d, q);
    const ref = this.cephOf(ST.REF);
    this.soft(x, d, c, { fill: 0.07 * a, edge: 0.35 * a });
    // FH + N-perp
    this.fh(x, d, c, { alpha: a * 0.55, width: 2.5, ext: 40 });
    this.nperp(x, d, c, { alpha: a * 0.9, y1: c.Me[1] - 14 });
    // ghost reference mandible while rotated
    const morph = win(t, VERT_KEYS[0][0], PAYOFF[0] + 0.05, 0.3, 0.2);
    this.polyline(x, this.outline(d, ref), { color: '#ffffff', width: 2, alpha: a * morph * 0.55, dash: [7, 7] });
    // effective length — constant
    const g = a * smooth((t - T.same10) / 0.5);
    this.line(x, P(c.Co), P(c.Gn), { color: COL.lin, width: 4.5, alpha: g, glow: 0.35 });
    this.dot(x, P(c.Co), { alpha: g, r: 4.5, color: COL.lin }); this.dot(x, P(c.Gn), { alpha: g, r: 4.5, color: COL.lin });
    const mG = P([(c.Co[0] + c.Gn[0]) / 2, (c.Co[1] + c.Gn[1]) / 2]);
    const lG = P([c.Co[0] + (c.Gn[0] - c.Co[0]) * 0.32, c.Co[1] + (c.Gn[1] - c.Co[1]) * 0.32]);
    this.text(x, `Co–Gn ${ri(c.CoGn)} mm`, lG[0] - 20, lG[1] + 44, { size: 32, weight: 700, color: COL.lin, alpha: g });
    // lower anterior face height — changes
    const h = a * smooth((t - T.inc10 + 0.3) / 0.4);
    this.line(x, P(c.ANS), P(c.Me), { color: COL.lin, width: 4, alpha: h, dash: [14, 8] });
    this.dot(x, P(c.ANS), { alpha: h, r: 4.5 }); this.dot(x, P(c.Me), { alpha: h, r: 4.5 });
    this.text(x, `ANS–Me ${ri(c.LAFH)} mm`, Math.max(P(c.ANS)[0], P(c.Me)[0]) + 26, P(c.ANS)[1] + 70, { size: 30, weight: 700, color: COL.lin, alpha: h, align: 'left' });
    // condylar hinge + rotation sense
    const rotA = a * morph;
    const c0 = P(c.C0), dr = c.rotDelta = (d.P.rot - ST.REF.rot);
    if (Math.abs(dr) > 0.4) {
      const R = 46, a0 = -Math.PI * 0.15, a1 = a0 + (dr > 0 ? 1 : -1) * Math.min(1.4, Math.abs(dr) / 6);
      x.save(); x.globalAlpha = rotA; x.strokeStyle = COL.ang; x.lineWidth = 3.5; x.beginPath(); x.arc(c0[0], c0[1], R, a0, a1, dr < 0); x.stroke(); x.restore();
      const tip = [c0[0] + R * Math.cos(a1), c0[1] + R * Math.sin(a1)], pre = [c0[0] + R * Math.cos(a1 - (a1 - a0) * 0.2), c0[1] + R * Math.sin(a1 - (a1 - a0) * 0.2)];
      this.arrowHead(x, tip, pre, { color: COL.ang, alpha: rotA, size: 15 });
      this.text(x, dr > 0 ? 'по часовой' : 'против часовой', c0[0], c0[1] - 64, { size: 22, weight: 600, color: COL.ang, alpha: rotA });
    }
    this.dot(x, c0, { r: 4, color: COL.ang, alpha: a * smooth((t - T.inc10) / 0.4) });
    // chin projection to N-perp
    const pc = a * smooth((t - T.inc10) / 0.4);
    const pg = P(c.Pog), np = P([c.N[0], c.Pog[1]]);
    const dev = Math.abs(c.PogNperp - ref.PogNperp) > 2;
    this.dot(x, pg, { r: 6, color: dev ? COL.dev : COL.lin, alpha: pc });
    this.line(x, np, pg, { color: dev ? COL.dev : COL.lin, width: 3.5, alpha: pc });
    this.text(x, `Pog ${sg(c.PogNperp)} mm`, Math.min(Math.max(np[0], pg[0]) + 18, 1050 - this.tw(`Pog ${sg(c.PogNperp)} mm`, 30)), pg[1] + 40, { size: 30, weight: 700, color: dev ? COL.dev : COL.lin, alpha: pc, align: 'left' });
    // captions
    const cap = (tt, t0, t1, col) => this.text(x, tt, 540, 1508, { size: 32, weight: 700, color: col, alpha: a * win(t, t0, t1, 0.3, 0.3) });
    cap(`ANS–Me ↑  →  Pog кзади ${sg(c.PogNperp - ref.PogNperp)} mm · ретрогнатия`, VERT_KEYS[1][0] - 0.2, VERT_KEYS[2][0] + 0.2, COL.dev);
    cap(`ANS–Me ↓  →  Pog кпереди ${sg(c.PogNperp - ref.PogNperp)} mm · прогнатия`, VERT_KEYS[3][0] - 0.2, PAYOFF[0], COL.plane);
    // effective midfacial length (unchanged) — LAFH is read relative to Co–A
    const ca = a * smooth((t - T.same10 - 0.3) / 0.5);
    this.line(x, P(c.Co), P(c.A), { color: COL.lin, width: 3, alpha: ca * 0.75, dash: [10, 8] });
    this.text(x, `Co–A ${ri(c.CoA)}`, P(c.A)[0] - 40, P(c.A)[1] - 40, { size: 26, weight: 700, color: COL.lin, alpha: ca * 0.9, align: 'right' });
    const n = a * win(t, VERT_KEYS[0][0] + 0.2, PAYOFF[0] + 0.05, 0.4, 0.2);
    this.text(x, 'жёсткий поворот той же нижней челюсти вокруг центра мыщелка', 540, 1556, { size: 22, weight: 500, color: COL.dim, alpha: n });
    this.text(x, 'McNamara 1984: ±15 мм ANS–Me → подбородок ≈ 13–15 мм', 540, 1592, { size: 22, weight: 500, color: COL.dim, alpha: n * 0.9 });
  }

  // ---------------------------------------------------------------- 11 LAFH · mandibular plane · facial axis
  s11(x, t, d, c, fade) {
    const a = fade * win(t, 64.2, 71.65, 0.35, 0.3);
    if (a <= 0.003) return;
    const P = (q) => this.proj(d, q);
    const act = (t0, t1) => a * (0.3 + 0.7 * win(t, t0, t1, 0.35, 0.35));
    const show = (t0) => smooth((t - t0) / 0.4);
    this.fh(x, d, c, { alpha: a * 0.7, width: 2.5, ext: 36 });
    // LAFH
    const l1 = act(T.ans11, T.mp11 + 0.2) * show(T.ans11);
    this.line(x, P(c.ANS), P(c.Me), { color: COL.lin, width: 4, alpha: l1, progress: show(T.ans11) });
    this.dot(x, P(c.ANS), { alpha: l1, r: 4.5 }); this.label(x, P(c.ANS), 'ANS', null, { alpha: l1, dx: 16, dy: -16, size: 24 });
    this.dot(x, P(c.Me), { alpha: l1, r: 4.5 }); this.label(x, P(c.Me), 'Me', null, { alpha: l1, dx: 14, dy: 26, size: 24 });
    this.text(x, `${ri(c.LAFH)} mm`, P(c.ANS)[0] + 60, (P(c.ANS)[1] + P(c.Me)[1]) / 2, { size: 32, weight: 700, color: COL.lin, alpha: l1, align: 'left' });
    // mandibular plane Go–Me to FH
    const l2 = act(T.mp11, T.axis11 + 0.1) * show(T.mp11);
    this.line(x, P(c.Go), P(c.Me), { color: COL.ang, width: 3.5, alpha: l2, extendA: 60, extendB: 40, progress: show(T.mp11) });
    this.dot(x, P(c.Go), { alpha: l2, r: 4.5 }); this.label(x, P(c.Go), 'Go', null, { alpha: l2, dx: -14, dy: 28, align: 'right', size: 24 });
    const X = [c.Go[0] - (c.Me[0] - c.Go[0]) / (c.Me[1] - c.Go[1]) * (c.Go[1] - c.Po[1]), c.Po[1]];
    const onScreen = P(X)[0] > 40;
    if (onScreen) {
      this.arc(x, P(X), P([X[0] + 30, X[1]]), P(c.Me), { radius: 70, color: COL.ang, alpha: l2, progress: show(T.mp11 + 0.3) });
      this.text(x, `${r1(c.MPFH)}°`, P(X)[0] + 120, P(X)[1] + 40, { size: 32, weight: 700, color: COL.ang, alpha: l2, align: 'left' });
    } else this.text(x, `MP–FH ${r1(c.MPFH)}°`, P(c.Go)[0] + 30, P(c.Go)[1] + 60, { size: 32, weight: 700, color: COL.ang, alpha: l2, align: 'left' });
    // facial axis: Ba–N and PTM → constructed Gn
    const l3 = a * show(T.axis11);
    this.line(x, P(c.Ba), P(c.N), { color: COL.plane, width: 3, alpha: l3, progress: show(T.axis11) });
    this.line(x, P(c.PTM), P(c.GnC), { color: COL.ang, width: 3.5, alpha: l3, progress: show(T.axis11 + 0.25), glow: 0.3 });
    this.line(x, P(c.N), P(c.GnC), { color: COL.dim, width: 2, alpha: l3 * 0.5, dash: [6, 7] });
    for (const [k, lab, dx, dy, al] of [['Ba', 'Ba', -14, 26, 'right'], ['PTM', 'PTM', 14, -20, 'left'], ['GnC', 'Gn (constr.)', 16, 30, 'left']]) {
      this.dot(x, P(c[k]), { alpha: l3, r: 4.5 }); this.label(x, P(c[k]), lab, null, { alpha: l3, dx, dy, align: al, size: 24 });
    }
    const fa = a * show(T.axis11 + 0.6);
    this.arc(x, P(c.XF), P(c.Ba), P(c.GnC), { radius: 54, color: COL.ang, alpha: fa });
    const q = this.bisect(P(c.XF), P(c.Ba), P(c.GnC), 100);
    this.text(x, `${r1(c.facialAxis)}°`, q[0], q[1], { size: 30, weight: 700, color: COL.ang, alpha: fa });
    // reference panel (one at a time)
    const pr = (t0, t1, rows) => this.panel(x, 540, 1452, rows, { alpha: a * win(t, t0, t1, 0.3, 0.3), w: 920 });
    pr(T.ans11 + 0.4, T.mp11, [
      { t: `ANS–Me  ${ri(c.LAFH)} mm  ·  Co–A ${ri(c.CoA)} mm`, c: COL.lin, s: 29, w: 700 },
      { t: '1984 (Table V): Co–A 100 → ANS–Me 70–74 мм', s: 24, w: 600 },
      { t: 'лекция: смешанный 59–63 · ♀ 65–67 · ♂ 70–74 мм', c: COL.dim, s: 21, w: 500, lh: 34 },
    ]);
    pr(T.mp11 + 0.4, T.axis11, [
      { t: `MANDIBULAR PLANE – FH  ${r1(c.MPFH)}°`, c: COL.ang, s: 29, w: 700 },
      { t: 'Go–Me к анатомической FH · ≈ 25° смешанный · ≈ 22° взрослые', s: 23, w: 600 },
      { t: 'уменьшается ≈ на 1° за 3–4 года роста (McNamara 1984)', c: COL.dim, s: 21, w: 500, lh: 34 },
    ]);
    pr(T.axis11 + 0.6, 71.65, [
      { t: `FACIAL AXIS  ${r1(c.facialAxis)}°  →  ${sg(c.facialAxisDev)}°`, c: COL.ang, s: 29, w: 700 },
      { t: 'Ba–N / PTM – constructed Gn · норма 90° = 0°', s: 24, w: 600 },
      { t: '< 90° (отрицательное) — вертикальный тип · не путать формы записи', c: COL.dim, s: 21, w: 500, lh: 34 },
    ]);
  }

  // ---------------------------------------------------------------- 12 Pog – N perp
  s12(x, t, d, c, fade) {
    const a = fade * win(t, 71.6, 76.25, 0.35, 0.3);
    if (a <= 0.003) return;
    const P = (q) => this.proj(d, q);
    this.soft(x, d, c, { fill: 0.05 * a, edge: 0.25 * a });
    this.fh(x, d, c, { alpha: a * 0.6, width: 2.5, ext: 36 });
    this.nperp(x, d, c, { alpha: a, y1: c.Me[1] - 14, glow: 0.3 * smooth((t - T.np12) / 0.4) });
    const g = a * smooth((t - T.pog12) / 0.35);
    const pg = P(c.Pog), np = P([c.N[0], c.Pog[1]]);
    this.dot(x, pg, { alpha: g, color: COL.lin }); this.label(x, pg, 'Pog', 'pogonion', { alpha: g, dx: 20, dy: 34 });
    this.hdim(x, np[0], pg[0], pg[1] - 36, `${sg(c.PogNperp)} mm`, { alpha: a * smooth((t - T.np12 + 0.1) / 0.4), size: 32 });
    const r = a * smooth((t - T.np12 + 0.3) / 0.4);
    this.panel(x, 540, 1440, [
      { t: 'Pog – N perp  ·  McNamara 1984', c: COL.lin, s: 29, w: 700 },
      { t: 'малое лицо (лекция: 9 лет)  −8 … −6 мм', s: 24, w: 600, a: 0.7 },
      { t: 'среднее (лекция: ♀ взрослые)  −4 … 0 мм', s: 24, w: 600, a: 0.7 },
      { t: `большое (лекция: ♂ взрослые)  −2 … +2 мм  ←  ${sg(c.PogNperp)}`, c: COL.lin, s: 24, w: 700 },
      { t: 'зависит от размера и конфигурации лица, не только от возраста и пола', c: COL.dim, s: 20, w: 500, lh: 32 },
      { t: `Co–Gn ${ri(c.CoGn)} мм — длина;  Pog–N perp — проекция подбородка`, c: COL.dim, s: 20, w: 500, lh: 32 },
    ], { alpha: r, w: 900, lh: 38 });
  }

  // ---------------------------------------------------------------- 13 U1 – A vertical
  s13(x, t, d, c, fade) {
    const a = fade * win(t, 76.2, 87.65, 0.35, 0.3);
    if (a <= 0.003) return;
    const P = (q) => this.proj(d, q);
    const g = a * smooth((t - T.perp14) / 0.5);
    this.nperp(x, d, c, { alpha: a * 0.45, y0: -40, y1: c.Pog[1] - 6, width: 2.5 });
    this.dot(x, P(c.A), { alpha: a * smooth((t - T.perp14) / 0.4), color: COL.lin }); this.label(x, P(c.A), 'A', null, { alpha: a * smooth((t - T.perp14) / 0.4), dx: -16, dy: -10, align: 'right' });
    this.line(x, P([c.A[0], c.A[1] + 6]), P([c.A[0], c.tipU[1] - 8]), { color: COL.plane, width: 3, alpha: g, dash: [12, 8], progress: smooth((t - T.perp14) / 0.7) });
    this.text(x, '∥ N-perp', P(c.A)[0] - 14, P([0, c.tipU[1] - 4])[1], { size: 22, weight: 600, color: COL.plane, alpha: g * 0.9, align: 'right' });
    const m = a * smooth((t - T.a14 + 0.1) / 0.4);
    const pu = P(c.U1f), pa = P([c.A[0], c.U1f[1]]);
    const off = c.U1A < 3.5 || c.U1A > 6.5;
    this.dot(x, pu, { alpha: m, r: 5, color: off ? COL.dev : COL.lin });
    this.hdim(x, pa[0], pu[0], pu[1], `${r1(c.U1A)} mm`, { color: off ? COL.dev : COL.lin, alpha: m, size: 34, above: false });
    const r = a * smooth((t - T.val14) / 0.4);
    let tag = null;
    if (t > U1_KEYS[0][0]) tag = c.U1A < 3.5 ? 'RETRUSIVE' : c.U1A > 6.5 ? 'PROTRUSIVE' : null;
    this.panel(x, 540, 1452, [
      { t: tag ? `U1 ${tag}  ·  ${r1(c.U1A)} mm` : 'U1 – A vertical', c: tag ? COL.dev : COL.lin, s: 30, w: 700 },
      { t: 'McNamara 1984: 4–6 мм (независимо от возраста)', s: 25, w: 600 },
      { t: 'лекционный ориентир: 4–5 мм · иллюстративные положения', c: COL.dim, s: 21, w: 500, lh: 34 },
    ], { alpha: r, w: 900 });
  }

  // ---------------------------------------------------------------- 14 L1 – A-Pog
  s14(x, t, d, c, fade) {
    const a = fade * win(t, 87.6, 93.85, 0.35, 0.3);
    if (a <= 0.003) return;
    const P = (q) => this.proj(d, q);
    const g = a * smooth((t - T.apog15) / 0.5);
    this.dot(x, P(c.A), { alpha: g, color: COL.plane }); this.label(x, P(c.A), 'A', null, { alpha: g, dx: -16, dy: -10, align: 'right' });
    this.dot(x, P(c.Pog), { alpha: g, color: COL.plane }); this.label(x, P(c.Pog), 'Pog', null, { alpha: g, dx: 18, dy: 26 });
    this.line(x, P(c.A), P(c.Pog), { color: COL.plane, width: 3.5, alpha: g, extendA: 30, extendB: 30, progress: smooth((t - T.apog15) / 0.7) });
    const m = a * smooth((t - T.apog15 - 0.6) / 0.4);
    // perpendicular from the labial surface to A–Pog
    const A = c.A, B = c.Pog, dv = [B[0] - A[0], B[1] - A[1]], L = Math.hypot(...dv), u = [dv[0] / L, dv[1] / L];
    const s = (c.L1f[0] - A[0]) * u[0] + (c.L1f[1] - A[1]) * u[1], foot = [A[0] + u[0] * s, A[1] + u[1] * s];
    const off = c.L1APog < 0.5 || c.L1APog > 3.5;
    const col = off ? COL.dev : COL.lin;
    this.line(x, P(foot), P(c.L1f), { color: col, width: 3.5, alpha: m });
    this.dot(x, P(c.L1f), { alpha: m, r: 5, color: col });
    this.text(x, `${sg(c.L1APog)} mm`, P(c.L1f)[0] + 26, P(c.L1f)[1] + 6, { size: 34, weight: 700, color: col, alpha: m, align: 'left' });
    const r = a * smooth((t - T.val15) / 0.4);
    const comp = t > L1_KEYS[0][0] && c.L1APog > 3.5;
    this.panel(x, 540, 1452, [
      { t: comp ? `L1 ПРОКЛИНИРОВАН  ·  ${sg(c.L1APog)} mm` : 'L1 – A-Pog', c: comp ? COL.dev : COL.lin, s: 30, w: 700 },
      { t: 'McNamara 1984: +1 … +3 мм кпереди от линии A–Pog', s: 25, w: 600 },
      { t: 'наклон резцов может компенсировать скелетное несоответствие', c: COL.dim, s: 21, w: 500, lh: 34 },
    ], { alpha: r, w: 900 });
  }

  // ---------------------------------------------------------------- 15 vertical incisor position
  s15(x, t, d, c, fade) {
    const a = fade * win(t, 93.8, 101.65, 0.35, 0.3);
    if (a <= 0.003) return;
    const P = (q) => this.proj(d, q);
    const s = c.soft;
    // exposure: stomion vs upper incisal edge
    const e = a * win(t, T.exp16 - 0.1, T.ob16 + 0.1, 0.35, 0.3);
    this.soft(x, d, c, { fill: 0.1 * Math.max(e, 0.4 * a), edge: 0.8 * Math.max(e, 0.35 * a) });
    if (e > 0) {
      const st = P(s.sto), tip = P(c.tipU);
      this.line(x, [tip[0] - 70, st[1]], [st[0] + 30, st[1]], { color: COL.soft, width: 2.5, alpha: e, dash: [8, 6] });
      this.line(x, [tip[0] - 70, tip[1]], [tip[0] + 24, tip[1]], { color: COL.lin, width: 2.5, alpha: e, dash: [8, 6] });
      this.line(x, [tip[0] - 60, st[1]], [tip[0] - 60, tip[1]], { color: COL.lin, width: 3, alpha: e });
      this.text(x, `${r1(c.exposure)} mm`, tip[0] - 76, (st[1] + tip[1]) / 2, { size: 32, weight: 700, color: COL.lin, alpha: e, align: 'right' });
      this.panel(x, 540, 1452, [
        { t: `ЭКСПОЗИЦИЯ U1  ${r1(c.exposure)} mm`, c: COL.lin, s: 30, w: 700 },
        { t: 'режущий край ≈ 2–3 мм ниже верхней губы в покое', s: 25, w: 600 },
        { t: 'клиническое обследование точнее, чем ТРГ (McNamara 1984)', c: COL.dim, s: 21, w: 500, lh: 34 },
      ], { alpha: e, w: 900 });
    }
    // overbite + intrusion illustrations
    const o = a * win(t, T.ob16 - 0.1, 101.65, 0.35, 0.3);
    if (o > 0) {
      const tu = P(c.tipU), tl = P(c.tipL);
      this.line(x, [tl[0] + 40, tu[1]], [tu[0] + 70, tu[1]], { color: COL.lin, width: 2.5, alpha: o, dash: [7, 6] });
      this.line(x, [tl[0] - 60, tl[1]], [tu[0] + 70, tl[1]], { color: COL.lin, width: 2.5, alpha: o, dash: [7, 6] });
      this.line(x, [tu[0] + 60, tu[1]], [tu[0] + 60, tl[1]], { color: COL.lin, width: 3, alpha: o });
      this.text(x, `OB ${r1(c.overbite)} mm`, tu[0] + 78, (tu[1] + tl[1]) / 2, { size: 30, weight: 700, color: COL.lin, alpha: o, align: 'left' });
      const iu = win(t, V16_KEYS[1][0] - 0.3, V16_KEYS[3][0], 0.25, 0.25) * a, il = win(t, V16_KEYS[4][0] - 0.3, V16_KEYS[6][0], 0.25, 0.25) * a;
      if (iu > 0) { const p = P([c.tipU[0] + 4, c.tipU[1] + 14]); this.line(x, [p[0] + 40, p[1] + 60], [p[0] + 40, p[1] - 10], { color: COL.ang, width: 4, alpha: iu }); this.arrowHead(x, [p[0] + 40, p[1] - 22], [p[0] + 40, p[1] + 60], { color: COL.ang, alpha: iu }); this.text(x, 'интрузия U1', p[0] + 62, p[1] - 30, { size: 26, weight: 700, color: COL.ang, alpha: iu, align: 'left' }); }
      if (il > 0) { const p = P([c.tipL[0] - 6, c.tipL[1] - 16]); this.line(x, [p[0] - 70, p[1] - 70], [p[0] - 70, p[1] + 10], { color: COL.ang, width: 4, alpha: il }); this.arrowHead(x, [p[0] - 70, p[1] + 22], [p[0] - 70, p[1] - 70], { color: COL.ang, alpha: il }); this.text(x, 'интрузия L1', p[0] - 90, p[1] + 30, { size: 26, weight: 700, color: COL.ang, alpha: il, align: 'right' }); }
    }
    // functional occlusal plane
    const f = a * smooth((t - T.op16) / 0.45);
    this.line(x, P(c.m6), P(c.p4), { color: COL.plane, width: 3.5, alpha: f, extendA: 40, extendB: 260, progress: smooth((t - T.op16) / 0.7) });
    {   // lower incisal edge relative to the functional occlusal plane (signed, + above the plane)
      const fl = a * smooth((t - T.op16 - 0.5) / 0.4);
      const A = c.m6, dv = [c.p4[0] - A[0], c.p4[1] - A[1]], L = Math.hypot(...dv), u = [dv[0] / L, dv[1] / L];
      const s2 = (c.tipL[0] - A[0]) * u[0] + (c.tipL[1] - A[1]) * u[1], foot = [A[0] + u[0] * s2, A[1] + u[1] * s2];
      const dd = (c.tipL[1] - foot[1]) >= 0 ? Math.hypot(c.tipL[0] - foot[0], c.tipL[1] - foot[1]) : -Math.hypot(c.tipL[0] - foot[0], c.tipL[1] - foot[1]);
      this.line(x, P(foot), P(c.tipL), { color: COL.lin, width: 3, alpha: fl });
      this.dot(x, P(c.tipL), { r: 4.5, alpha: fl, color: COL.lin });
      this.text(x, `L1 ↔ FOP ${sg(dd)} mm`, P(c.tipL)[0] + 40, P(c.tipL)[1] + 110, { size: 28, weight: 700, color: COL.lin, alpha: fl * (1 - win(t, V16_KEYS[4][0] - 0.3, V16_KEYS[6][0], 0.25, 0.25)), align: 'left' });
    }
    const r = a * win(t, T.ob16 + 0.15, 101.65, 0.35, 0.3);
    this.panel(x, 540, 1452, [
      { t: 'Нет единого «целевого» положения L1', c: COL.white, s: 27, w: 700 },
      { t: 'интрузия / экструзия — по ANS–Me относительно Co–A', s: 24, w: 600 },
      { t: 'решение не принимается только по ТРГ', c: COL.dim, s: 21, w: 500, lh: 34 },
    ], { alpha: r, w: 900 });
  }

  // ---------------------------------------------------------------- 16 airway
  s16(x, t, d, c, fade) {
    const a = fade * win(t, 101.6, 108.25, 0.4, 0.3);
    if (a <= 0.003) return;
    const P = (q) => this.proj(d, q);
    const aw = this.airwayOf(c);
    const s0 = a * smooth((t - T.air17 + 0.2) / 0.6);
    this.polyline(x, aw.wall.map(P), { color: '#e9eef6', width: 3, alpha: s0 * 0.9 });
    this.polyline(x, aw.velum.map(P), { color: '#f2b3a8', width: 2.5, alpha: s0, close: true, fill: '#e98f86', fillA: 0.32 });
    this.polyline(x, aw.tongue.map(P), { color: '#f2b3a8', width: 2.5, alpha: s0 * 0.9 });
    this.text(x, 'мягкое нёбо', P(aw.velum[6])[0] + 30, P(aw.velum[6])[1] - 34, { size: 22, weight: 600, color: '#f6c9c0', alpha: s0, align: 'left' });
    this.text(x, 'корень языка', P(aw.tongue[aw.tongue.length - 1])[0] + 24, P(aw.tongue[aw.tongue.length - 1])[1] + 10, { size: 22, weight: 600, color: '#f6c9c0', alpha: s0, align: 'left' });
    this.text(x, 'задняя стенка глотки', P(aw.wall[2])[0] - 16, P(aw.wall[2])[1], { size: 22, weight: 600, color: '#e9eef6', alpha: s0, align: 'right' });
    const u = a * smooth((t - T.up17) / 0.4);
    if (u > 0) {
      this.line(x, P(aw.upP), P(aw.upQ), { color: COL.lin, width: 4, alpha: u }); this.dot(x, P(aw.upP), { r: 4.5, alpha: u, color: COL.lin }); this.dot(x, P(aw.upQ), { r: 4.5, alpha: u, color: COL.lin });
      this.text(x, `${r1(aw.upper)} mm`, (P(aw.upP)[0] + P(aw.upQ)[0]) / 2, P(aw.upP)[1] - 34, { size: 32, weight: 700, color: COL.lin, alpha: u });
    }
    const l = a * smooth((t - T.lo17) / 0.4);
    if (l > 0 && aw.loP) {
      this.line(x, P(aw.loP), P(aw.loQ), { color: COL.lin, width: 4, alpha: l }); this.dot(x, P(aw.loP), { r: 4.5, alpha: l, color: COL.lin }); this.dot(x, P(aw.loQ), { r: 4.5, alpha: l, color: COL.lin });
      this.text(x, `${r1(aw.lower)} mm`, (P(aw.loP)[0] + P(aw.loQ)[0]) / 2, P(aw.loP)[1] + 40, { size: 32, weight: 700, color: COL.lin, alpha: l });
    }
    const p1 = a * win(t, T.up17 + 0.3, 106.0, 0.35, 0.3);
    this.panel(x, 540, 1400, [
      { t: `верхняя глотка ${r1(aw.upper)} мм · нижняя ${r1(aw.lower)} мм`, c: COL.lin, s: 27, w: 700 },
      { t: 'верхняя: 15–20 мм (истор.) · Ann Arbor ≈ 17 мм · ≤ 5 мм — повод к ЛОР', s: 21, w: 600, lh: 36 },
      { t: 'лекция «> 10 мм» — не универсальный порог', c: COL.dim, s: 20, w: 500, lh: 32 },
      { t: 'нижняя: 11–14 мм · > 15 мм — язык кпереди / увеличенные миндалины?', s: 21, w: 600, lh: 36 },
    ], { alpha: p1, w: 960 });
    const disc = a * smooth((t - 105.9) / 0.4);
    this.panel(x, 540, 1440, [
      { t: 'ТРГ не диагностирует апноэ сна', c: COL.dev, s: 32, w: 700 },
      { t: '2D-проекция 3D-пространства · только ориентир · нужна оценка ЛОР', c: COL.dim, s: 22, w: 500, lh: 36 },
    ], { alpha: disc, w: 920 });
  }
  airwayOf(c) { if (!c._aw) c._aw = airway(c); return c._aw; }

  // ---------------------------------------------------------------- 17 diagnostic summary on the complete model
  s17(x, t, d, c, fade) {
    const a = fade * win(t, 108.45, 115.55, 0.45, 0.35);
    if (a <= 0.003) return;
    const P = (q) => this.proj(d, q);
    const CAT = [
      ['01', 'SOFT TISSUE', 'мягкие ткани', COL.soft],
      ['02', 'SKELETAL POSITION', 'положение челюстей · N-perp', COL.plane],
      ['03', 'SKELETAL PROPORTIONS', 'Co–A · Co–Gn · ANS–Me', COL.lin],
      ['04', 'DENTITION', 'U1–A perp · L1–A-Pog', COL.white],
      ['05', 'AIRWAY', 'глоточные пространства', COL.plane],
    ];
    const T0 = 108.6, DT = 1.12;
    const k = (i) => a * win(t, T0 + i * DT, T0 + (i + 1) * DT + (i === 4 ? 1.6 : 0.1), 0.3, 0.3);   // one category at a time
    this.soft(x, d, c, { fill: 0.1 * a, edge: (0.3 + 0.6 * k(0)) * a });
    CAT.forEach(([n, h, sub, col], i) => {
      const g = k(i);
      if (g <= 0.003) return;
      this.text(x, `${n} — ${h}`, 540, 300, { size: 46, weight: 700, color: col, alpha: g, maxW: 980 });
      this.text(x, sub, 540, 352, { size: 26, weight: 500, color: '#d3dcea', alpha: g });
    });
    // 01 soft tissue: nasolabial construction
    const s = c.soft, g0 = k(0);
    if (g0 > 0) { this.line(x, P(s.sn), P(s.cm), { color: COL.ang, width: 3, alpha: g0, extendB: 10 }); this.line(x, P(s.sn), P(s.ls), { color: COL.ang, width: 3, alpha: g0, extendB: 10 }); }
    // 02 skeletal position: FH, N-perp, A and Pog to N-perp
    const g1 = k(1);
    if (g1 > 0) {
      this.fh(x, d, c, { alpha: g1 * 0.8, width: 2.5 }); this.nperp(x, d, c, { alpha: g1 });
      for (const q of [c.A, c.Pog]) { const pq = P(q), pn = P([c.N[0], q[1]]); this.line(x, pn, pq, { color: COL.lin, width: 3, alpha: g1 }); this.dot(x, pq, { r: 4.5, alpha: g1, color: COL.lin }); }
    }
    // 03 skeletal proportions
    const g2 = k(2);
    if (g2 > 0) {
      this.line(x, P(c.Co), P(c.A), { color: COL.lin, width: 3.5, alpha: g2 }); this.line(x, P(c.Co), P(c.Gn), { color: COL.lin, width: 3.5, alpha: g2 });
      this.line(x, P(c.ANS), P(c.Me), { color: COL.lin, width: 3, alpha: g2, dash: [10, 7] });
      for (const q of [c.Co, c.A, c.Gn, c.ANS, c.Me]) this.dot(x, P(q), { r: 4, alpha: g2 });
    }
    // 04 dentition
    const g3 = k(3);
    if (g3 > 0) {
      this.line(x, P([c.A[0], c.A[1] + 4]), P([c.A[0], c.tipU[1] - 4]), { color: COL.plane, width: 2.5, alpha: g3, dash: [8, 6] });
      this.line(x, P(c.A), P(c.Pog), { color: COL.plane, width: 2.5, alpha: g3 });
      x.save(); x.globalAlpha = g3; x.strokeStyle = COL.white; x.lineWidth = 2.5; const pc = P([(c.tipU[0] + c.tipL[0]) / 2 - 1, (c.tipU[1] + c.tipL[1]) / 2 + 2]);
      x.beginPath(); x.arc(pc[0], pc[1], 52, 0, Math.PI * 2); x.stroke(); x.restore();
    }
    // 05 airway
    const g4 = k(4);
    if (g4 > 0) {
      const aw = this.airwayOf(c);
      this.polyline(x, aw.wall.map(P), { color: '#e9eef6', width: 2.5, alpha: g4 * 0.9 });
      this.polyline(x, aw.velum.map(P), { color: '#f2b3a8', width: 2, alpha: g4, close: true, fill: '#e98f86', fillA: 0.3 });
      this.polyline(x, aw.tongue.map(P), { color: '#f2b3a8', width: 2, alpha: g4 * 0.9 });
      this.line(x, P(aw.upP), P(aw.upQ), { color: COL.lin, width: 3, alpha: g4 }); if (aw.loP) this.line(x, P(aw.loP), P(aw.loQ), { color: COL.lin, width: 3, alpha: g4 });
    }
    const n = a * smooth((t - T.plan18 - 0.1) / 0.4);
    this.text(x, 'Нормативы зависят от популяции, размера лица и калибровки ТРГ;', 540, 1562, { size: 22, weight: 500, color: COL.dim, alpha: n, maxW: 980 });
    this.text(x, 'в статье 1984 г. — с увеличением ≈ 8 %: не смешивать с КЛКТ 1:1', 540, 1598, { size: 22, weight: 500, color: COL.dim, alpha: n, maxW: 980 });
  }

  // ---------------------------------------------------------------- 18 question for the audience
  s18(x, t) {
    const q = win(t, 115.65, 120.8, 0.4, 0.3);
    if (q <= 0.003) return;
    this.text(x, 'А КАКОЙ АНАЛИЗ ТРГ', 540, 560, { size: 58, weight: 700, alpha: smooth((t - T.which19 + 0.1) / 0.4) * q });
    this.text(x, 'ВЫ ИСПОЛЬЗУЕТЕ ЧАЩЕ?', 540, 636, { size: 58, weight: 700, alpha: smooth((t - T.which19 - 0.15) / 0.4) * q });
    ['McNAMARA?', 'STEINER?', 'JARABAK?', 'RICKETTS?'].forEach((s, i) => {
      const t0 = T.trg19 + i * 0.4, ga = smooth((t - t0) / 0.35) * q, rise = (1 - easeOut((t - t0) / 0.5)) * 24;
      const cx = i % 2 ? 768 : 312, y = 820 + Math.floor(i / 2) * 130 + rise, w = 400, h = 92;
      x.save(); x.globalAlpha = ga * 0.92; x.fillStyle = 'rgba(15,28,46,0.92)'; x.strokeStyle = i === 0 ? COL.lin : 'rgba(201,212,230,0.55)'; x.lineWidth = 2.5;
      x.beginPath(); x.roundRect(cx - w / 2, y - h / 2, w, h, 46); x.fill(); x.stroke(); x.restore();
      this.text(x, s, cx, y + 2, { size: 40, weight: 700, alpha: ga, color: i === 0 ? COL.lin : '#ffffff', spacing: 2 });
    });
    const n = smooth((t - T.use19) / 0.6) * q;
    this.text(x, 'Напишите в комментариях', 540, 1150, { size: 30, weight: 600, color: COL.dim, alpha: n });
    this.text(x, 'Череп: Z-Anatomy / BodyParts3D © DBCLS · CC BY-SA 4.0', 540, 1290, { size: 19, weight: 400, color: COL.dim, alpha: n * 0.6 });
    this.text(x, 'McNamara JA Jr. Am J Orthod 1984;86(6):449–469', 540, 1322, { size: 19, weight: 400, color: COL.dim, alpha: n * 0.6 });
  }

  // ---------------------------------------------------------------- optional subtitles (off in the exports)
  drawSubtitle(x) {
    const t = this.t;
    for (const v of VOICE) {
      if (t < v.start || t > v.start + v.dur + 0.2) continue;
      const a = Math.min(smooth((t - v.start) / 0.2), smooth((v.start + v.dur + 0.2 - t) / 0.2));
      x.save(); x.font = `600 30px ${F}`;
      const words = v.text.split(' '), lines = []; let cur = '';
      for (const w of words) { const s = cur ? cur + ' ' + w : w; if (x.measureText(s).width > 880 && cur) { lines.push(cur); cur = w; } else cur = s; }
      lines.push(cur);
      const lh = 42, y0 = 1760 - lines.length * lh;
      x.globalAlpha = a * 0.6; x.fillStyle = '#000';
      const wmax = Math.max(...lines.map((l) => x.measureText(l).width));
      x.beginPath(); x.roundRect(540 - wmax / 2 - 20, y0 - 12, wmax + 40, lines.length * lh + 18, 12); x.fill(); x.restore();
      lines.forEach((l, i) => this.text(x, l, 540, y0 + i * lh + lh / 2 - 2, { size: 30, weight: 600, alpha: a, shadow: false }));
    }
  }

  /** Reels cover: the two hook profiles (same Co–Gn 130 mm, different chin projection) + titles */
  renderCover() {
    this.renderTime(5.0);                       // hook layout, soft tissue faded, Co–Gn shown
    const x = this.ctx;
    x.drawImage(backgroundCanvas(), 0, 0);
    const st = this.state, cam = this.camera, r = this.renderer;
    this.skulls.forEach((s) => s.setVisible(false)); r.render(this.scene, cam); r.setScissorTest(true);
    st.skulls.forEach((d, j) => { this.skulls.forEach((s, i) => s.setVisible(i === j)); r.setScissor(0, H - d.clip[1], W, d.clip[1] - d.clip[0]); r.render(this.scene, cam); });
    r.setScissorTest(false);
    x.drawImage(r.domElement, 0, 0); this.vignette(x);
    for (const d of st.skulls) {
      const c = this.cephOf(d.P), P = (q) => this.proj(d, q);
      this.soft(x, d, c, { fill: 0.2, edge: 0.75, clip: d.clip });
      this.line(x, P(c.Co), P(c.Gn), { color: COL.lin, width: 6, glow: 0.6 });
      this.dot(x, P(c.Co), { r: 6 }); this.dot(x, P(c.Gn), { r: 6 });
      const m = P([(c.Co[0] + c.Gn[0]) / 2, (c.Co[1] + c.Gn[1]) / 2]);
      const lab = `Co–Gn = ${ri(c.CoGn)} mm`, lw = this.tw(lab, 40, 700);
      x.save(); x.globalAlpha = 0.82; x.fillStyle = 'rgba(10,18,32,1)'; x.beginPath(); x.roundRect(m[0] - 40 - lw / 2 - 18, m[1] - 40 - 32, lw + 36, 64, 32); x.fill(); x.restore();
      this.text(x, lab, m[0] - 40, m[1] - 40, { size: 40, weight: 700, color: COL.lin });
      this.nperp(x, d, c, { alpha: 0.8, y0: 10, y1: c.Me[1] - 8, width: 3 });
      this.dot(x, P(c.Pog), { r: 8, color: COL.dev });
    }
    drawTopLabel(x, 1);
    this.text(x, 'McNAMARA', 540, 300, { size: 104, weight: 800, spacing: 6 });
    this.text(x, 'ОДИНАКОВАЯ ДЛИНА.', 540, 1585, { size: 60, weight: 700, color: '#ffffff' });
    this.text(x, 'РАЗНЫЙ ПРОФИЛЬ.', 540, 1665, { size: 60, weight: 700, color: COL.lin });
    return this.out;
  }

  grab(type = 'image/jpeg', q = 0.95) { return this.out.toDataURL(type, q); }
}
