// ============================================================================
//  Kim's analysis film renderer (ODI · APDI · CF): Three.js (skull instances sharing one geometry)
//  + 2D overlay composited into one 1080×1920 canvas. Every landmark, line, angle and number is
//  measured on the deformed specimen (src/morph.js), never typed in.
//  Colour code (constant): APDI blue · ODI amber · CF white · demonstrated deviation red ·
//  FH / reference lines light grey-blue · anatomical labels white.
// ============================================================================
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadSkullGeometry, createSkull } from './skull.js';
import { ceph } from './morph.js';
import { BRAND, backgroundCanvas, drawOutro, drawTopLabel } from './brand.js';
import { stateAt, sceneAt, T, ST, HOOK, CMP, SUM5, PAUSE5, OUTRO_T0, DURATION, FPS, clamp01, smooth, easeOut, easeInOut, win, lerp, lineEnd } from './timeline.js';
import { VOICE_OUT, DURATION_OUT, warp } from './lang.js';
import { drawKeywords, KCOL } from './kinetic.js';

const tr = (s) => s;
const W = BRAND.width, H = BRAND.height;
const F = BRAND.font;
export const COL = { plane: KCOL.ref, lin: KCOL.lin, ang: KCOL.odi, apdi: KCOL.apdi, odi: KCOL.odi, cf: KCOL.cf, dev: KCOL.dev, ref: KCOL.ref, soft: KCOL.soft, white: '#ffffff', dim: '#c9d4e6', mark: '#f4f7fb' };
const r1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
const ri = (x) => String(Math.round(x));
const sg1 = (x) => (Math.round(x * 10) < 0 ? '−' : '') + r1(Math.abs(x));      // minus sign, one decimal
const deg = (x) => `${sg1(x)}°`;
const degi = (x) => `${Math.round(x) < 0 ? '−' : ''}${Math.abs(Math.round(x))}°`;

export class Film {
  constructor() {
    this.duration = DURATION_OUT; this.fps = FPS;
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
      document.fonts.load(`400 24px ${F}`), document.fonts.load('500 28px Inter'), document.fonts.load(`700 60px ${F}`, 'ПОКАЗАТЕЛЯ'),
      document.fonts.load(`500 27px ${F}`, 'мягкие'),
    ]);
    this.renderTime(0); this.renderTime(20); this.renderTime(40);
  }

  cephOf(P) {
    const key = Object.values(P).map((v) => v.toFixed(4)).join('|');
    let c = this._ceph.get(key);
    if (!c) { c = ceph(P); if (this._ceph.size > 3000) this._ceph.clear(); this._ceph.set(key, c); }
    return c;
  }

  renderFrame(i) { return this.renderTime(i / FPS); }

  renderTime(tOut) {
    tOut = Math.min(Math.max(tOut, 0), DURATION_OUT - 1e-6);
    this.tOut = tOut;
    const t = Math.min(warp(tOut), DURATION - 1e-6);   // language layer: output clock → animation clock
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
    let g = x.createLinearGradient(0, 150, 0, 450);
    g.addColorStop(0, 'rgba(20,32,52,0.86)'); g.addColorStop(1, 'rgba(20,32,52,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, 450);
    g = x.createLinearGradient(0, 1300, 0, 1640);
    g.addColorStop(0, 'rgba(15,25,42,0)'); g.addColorStop(1, 'rgba(15,25,42,0.82)');
    x.fillStyle = g; x.fillRect(0, 1300, W, H - 1300);
    x.restore();
  }

  // ------------------------------------------------------------------ helpers
  proj(d, p) { const { k, cz, cy } = this.state.cam; return [W / 2 + (d.z + p[0] - cz) * k, H / 2 - (d.y + p[1] - cy) * k]; }

  text(x, str, px, py, { size = 40, weight = 700, color = '#fff', alpha = 1, spacing = 0, align = 'center', baseline = 'middle', shadow = true, maxW = 0 } = {}) {
    if (alpha <= 0.003) return;
    str = tr(str); if (!str) return;
    x.save();
    x.globalAlpha = Math.min(1, alpha); x.fillStyle = color;
    x.font = `${weight} ${size}px ${F}`; x.textAlign = align; x.textBaseline = baseline;
    if (shadow) { x.shadowColor = 'rgba(0,6,18,0.92)'; x.shadowBlur = 14; }
    if ('letterSpacing' in x) x.letterSpacing = `${spacing}px`;
    if (maxW) { const w = x.measureText(str).width; if (w > maxW) { const f = maxW / w; x.font = `${weight} ${Math.floor(size * f)}px ${F}`; } }
    x.fillText(str, align === 'center' ? px + spacing / 2 : (align === 'right' ? px + spacing : px), py);
    x.restore();
  }
  tw(str, size, weight = 700, spacing = 0) { str = tr(str); const x = this.ctx; x.save(); x.font = `${weight} ${size}px ${F}`; if ('letterSpacing' in x) x.letterSpacing = `${spacing}px`; const w = x.measureText(str).width; x.restore(); return w; }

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

  dot(x, p, { r = 6, color = COL.mark, alpha = 1, ring = '#ffffff', born = null } = {}) {
    if (alpha <= 0.003) return;
    if (born !== null && this.t >= born && this.t < born + 1.2) {   // short local glow when the landmark appears
      const gI = Math.exp(-(this.t - born) * 3.2) * alpha, R0 = r + 30;
      const gg = x.createRadialGradient(p[0], p[1], 0, p[0], p[1], R0);
      gg.addColorStop(0, color); gg.addColorStop(1, 'rgba(255,255,255,0)');
      x.save(); x.globalAlpha = 0.75 * gI; x.fillStyle = gg; x.beginPath(); x.arc(p[0], p[1], R0, 0, Math.PI * 2); x.fill(); x.restore();
    }
    const pop = 1 + 0.5 * Math.max(0, 1 - alpha) * alpha * 4;
    x.save(); x.globalAlpha = alpha;
    x.fillStyle = 'rgba(0,8,22,0.6)'; x.beginPath(); x.arc(p[0], p[1], (r + 6) * pop, 0, Math.PI * 2); x.fill();
    x.fillStyle = color; x.beginPath(); x.arc(p[0], p[1], r * pop, 0, Math.PI * 2); x.fill();
    x.strokeStyle = ring; x.globalAlpha = alpha * 0.85; x.lineWidth = 2; x.beginPath(); x.arc(p[0], p[1], (r + 3.5) * pop, 0, Math.PI * 2); x.stroke();
    x.restore();
  }

  label(x, p, abbr, name, { alpha = 1, dx = 18, dy = -22, align = 'left', size = 38, color = '#fff' } = {}) {
    if (alpha <= 0.003) return;
    const tx = p[0] + dx, ty = p[1] + dy;
    if (!name) { this.text(x, abbr, tx, ty, { size, weight: 700, alpha, align, color }); return; }
    const wa = this.tw(abbr + ' ', size, 700), wn = this.tw(name, Math.max(32, size * 0.84), 500);
    const x0 = align === 'left' ? tx : tx - wa - wn;
    this.text(x, abbr, x0, ty, { size, weight: 700, alpha, align: 'left', color });
    this.text(x, name, x0 + wa, ty + 1, { size: Math.max(32, size * 0.84), weight: 600, alpha: alpha * 0.92, align: 'left', color: COL.dim });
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
  hdim(x, xa, xb, y, str, { color = COL.lin, alpha = 1, above = true, size = 44, tick = 18 } = {}) {
    if (alpha <= 0.003) return;
    this.line(x, [xa, y], [xb, y], { color, width: 4, alpha });
    this.line(x, [xa, y - tick], [xa, y + tick], { color, width: 2.5, alpha });
    this.line(x, [xb, y - tick], [xb, y + tick], { color, width: 2.5, alpha });
    if (Math.abs(xb - xa) > 30) { this.arrowHead(x, [xb, y], [xa, y], { color, alpha, size: 12 }); this.arrowHead(x, [xa, y], [xb, y], { color, alpha, size: 12 }); }
    if (str) this.text(x, str, (xa + xb) / 2, y + (above ? -38 : 40), { size, weight: 700, color, alpha });
  }
  /** rounded caption panel: rows [{t, c, s, w}] centred at (cx, y0) */
  panel(x, cx, y0, rows, { alpha = 1, w = 1000, lh = 46, pad = 16, bg = 'rgba(14,25,43,0.84)', border = 'rgba(201,212,230,0.28)' } = {}) {
    if (alpha <= 0.003) return;
    const h = rows.reduce((s, r) => s + (r.lh ?? lh), 0) + pad * 2 - 6;
    x.save(); x.globalAlpha = alpha; x.fillStyle = bg; x.strokeStyle = border; x.lineWidth = 1.5;
    x.beginPath(); x.roundRect(cx - w / 2, y0, w, h, 18); x.fill(); x.stroke(); x.restore();
    let y = y0 + pad;
    for (const r of rows) {
      const l = r.lh ?? lh;
      this.text(x, r.t, r.align === 'left' ? cx - w / 2 + 28 : cx, y + l / 2 - 2, { size: Math.max(32, r.s ?? 34), weight: r.w ?? 600, color: r.c ?? '#fff', alpha: alpha * (r.a ?? 1), align: r.align ?? 'center', maxW: w - 40, shadow: false });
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
    this.text(x, '90°', q[0] - 36, q[1] + 10, { size: 40, weight: 700, color: COL.plane, alpha });
  }

  // ------------------------------------------------------------------ overlay dispatch
  drawOverlay(x, t, st) {
    const fade = st.alpha;
    const sc = sceneAt(t).id;
    if (st.skulls.some((s) => s.role === 'A')) this.sPair(x, t, st);
    const d = st.skulls.find((s) => s.role === 'single');
    if (d) {
      const c = this.cephOf(d.P);
      if (t < T.sec3 + 0.3) this.s02(x, t, d, c, fade);
      if (t > T.sec3 - 0.3 && t < 27.2) this.s03(x, t, d, c, fade);
    }
    if (t > 26.6 && t < CMP[0] + 0.3) this.s04(x, t);
    if (t > CMP[1] - 0.3) this.s06(x, t);
    drawKeywords(this, x, t);
  }

  // ------------------------------------------------------------------ geometry helpers (film mm → screen)
  /** infinite line through p, q (film mm) drawn between parameters u0 … u1 (in units of |pq|, 0 = p, 1 = q) */
  seg(d, p, q, u0, u1) { const P = (u) => this.proj(d, [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]); return [P(u0), P(u1)]; }
  plane(x, d, p, q, u0, u1, o = {}) { const [a, b] = this.seg(d, p, q, u0, u1); this.line(x, a, b, o); }
  lm(x, d, p, name, { t0, alpha = 1, dx = 16, dy = -22, align = 'left', size = 32, color = '#ffffff', r = 5.5 } = {}) {
    const a = alpha * smooth((this.t - t0) / 0.25);
    if (a <= 0.003) return;
    const q = this.proj(d, p);
    this.dot(x, q, { r, alpha: a, color, born: t0 });
    if (name) this.text(x, name, q[0] + dx, q[1] + dy, { size, weight: 700, alpha: a * 0.96, align, color: '#ffffff' });
  }
  /** angle arc at vertex o (film mm) from ray o→a to ray o→b with a value label on the bisector */
  angle(x, d, o, a, b, str, { color, alpha = 1, radius = 62, progress = 1, lr = 1.9, size = 40, ldx = 0, ldy = 0 } = {}) {
    if (alpha <= 0.003) return;
    const O = this.proj(d, o), A = this.proj(d, a), B = this.proj(d, b);
    this.arc(x, O, A, B, { radius, color, alpha, progress, width: 4, fill: 0.2 });
    if (str) { const L = this.bisect(O, A, B, radius * lr); this.text(x, str, L[0] + ldx, L[1] + ldy, { size, weight: 700, color, alpha: alpha * smooth((progress - 0.5) / 0.5) }); }
  }
  /** cephalometric tracing of the warped bone: mandible outline, anterior maxilla, incisors (white, thin) */
  tracing(x, d, c, a) {
    if (a <= 0.003) return;
    const P = (q) => this.proj(d, q);
    this.polyline(x, this.outline(d, c), { color: '#ffffff', width: 2.2, alpha: a * 0.55 });
    this.polyline(x, c.ant.map(P), { color: '#ffffff', width: 2.2, alpha: a * 0.55 });
    this.polyline(x, c.maxa.map(P), { color: '#ffffff', width: 2.2, alpha: a * 0.55 });
    this.polyline(x, c.incU.map(P), { color: '#ffffff', width: 1.8, alpha: a * 0.45, close: true });
    this.polyline(x, c.incL.map(P), { color: '#ffffff', width: 1.8, alpha: a * 0.45, close: true });
  }
  /** rounded pill with a label (chips, tags) */
  pill(x, cx, cy, str, { color = '#fff', size = 44, alpha = 1, padX = 30, h = 0, bg = 'rgba(12,22,38,0.88)', border = null, glow = 0, align = 'center' } = {}) {
    if (alpha <= 0.003) return;
    const w = this.tw(str, size, 700, 3) + padX * 2, hh = h || size * 1.65;
    const x0 = align === 'center' ? cx - w / 2 : align === 'right' ? cx - w : cx;
    x.save(); x.globalAlpha = alpha; x.fillStyle = bg; x.beginPath(); x.roundRect(x0, cy - hh / 2, w, hh, hh / 2); x.fill();
    if (glow > 0) { x.shadowColor = border || color; x.shadowBlur = 26 * glow; }
    x.strokeStyle = border || color; x.globalAlpha = alpha * (0.55 + 0.45 * glow); x.lineWidth = 2.5 + 2 * glow; x.stroke(); x.restore();
    this.text(x, str, x0 + w / 2, cy + 2, { size, weight: 700, color, alpha, spacing: 3, shadow: false });
    return w;
  }
  /** index scale: soft mean ± SD band (not a hard limit), labelled tendencies left/right, live marker */
  scale(x, y, { lo, hi, mean, sd, value, color, left, right, mid, alpha = 1, markA = 1, title, note = '' }) {
    if (alpha <= 0.003) return;
    const X0 = 130, X1 = 950, X = (v) => X0 + (X1 - X0) * clamp01((v - lo) / (hi - lo));
    x.save(); x.globalAlpha = alpha * 0.9; x.fillStyle = 'rgba(12,22,38,0.86)'; x.strokeStyle = 'rgba(201,212,230,0.25)'; x.lineWidth = 1.5;
    x.beginPath(); x.roundRect(60, y - 92, 960, note ? 222 : 196, 22); x.fill(); x.stroke();
    // soft band: mean ± SD, fading edges (± SD is not an absolute boundary)
    const g = x.createLinearGradient(X(mean - 2 * sd), 0, X(mean + 2 * sd), 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.25, color); g.addColorStop(0.75, color); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.globalAlpha = alpha * 0.32; x.fillStyle = g; x.fillRect(X(mean - 2 * sd), y - 12, X(mean + 2 * sd) - X(mean - 2 * sd), 24);
    x.globalAlpha = alpha; x.fillStyle = 'rgba(201,212,230,0.55)'; x.fillRect(X0, y - 2, X1 - X0, 4);
    x.fillStyle = '#ffffff'; x.fillRect(X(mean) - 1.5, y - 20, 3, 40);
    x.restore();
    this.text(x, title, 540, y - 58, { size: 32, weight: 700, color, alpha, shadow: false });
    this.text(x, left, X0, y + 52, { size: 30, weight: 700, color: COL.dev, alpha, align: 'left', shadow: false });
    this.text(x, right, X1, y + 52, { size: 30, weight: 700, color: COL.dev, alpha, align: 'right', shadow: false });
    this.text(x, mid, 540, y + 52, { size: 30, weight: 600, color: '#ffffff', alpha: alpha * 0.92, shadow: false });
    if (note) this.text(x, note, 540, y + 98, { size: 28, weight: 500, color: COL.dim, alpha, shadow: false });
    if (markA > 0.003 && value != null) {
      const mx = X(value);
      x.save(); x.globalAlpha = alpha * markA; x.fillStyle = color; x.beginPath(); x.moveTo(mx, y - 6); x.lineTo(mx - 13, y - 30); x.lineTo(mx + 13, y - 30); x.closePath(); x.fill(); x.restore();
    }
  }

  // ---------------------------------------------------------------- 01 triple hook · 05 same CF ≠ same pattern
  sPair(x, t, st) {
    const hook = t < HOOK[1];
    const out = hook ? 1 - smooth((t - (HOOK[1] - 0.3)) / 0.3) : 1 - smooth((t - (CMP[1] - 0.3)) / 0.3);
    const inA = hook ? 1 : smooth((t - CMP[0]) / 0.3);
    const L = hook ? smooth((t - 0.45) / 0.6) : smooth((t - (CMP[0] + 0.3)) / 0.5);   // planes draw
    const names = ['PATIENT A', 'PATIENT B'];
    st.skulls.forEach((d, j) => {
      const c = this.cephOf(d.P), P = (q) => this.proj(d, q), a = out * inA;
      this.soft(x, d, c, { fill: 0.15 * a, edge: 0.6 * a, clip: d.clip });
      // FH (reference), A–B plane (APDI blue), mandibular plane (ODI amber), A–B ∠ MP
      this.plane(x, d, c.Po, c.Or, -0.05, 1.32, { color: COL.ref, width: 2.5, alpha: a * 0.7 * L, progress: L });
      this.plane(x, d, c.A, c.B, -0.35, (c.XAB_MP[1] - c.A[1]) / (c.B[1] - c.A[1]) + 0.08, { color: COL.apdi, width: 4.5, alpha: a, progress: L, glow: 0.5 });
      this.plane(x, d, c.Go, c.Me, -0.08, (c.XAB_MP[0] - c.Go[0]) / (c.Me[0] - c.Go[0]) + 0.12, { color: COL.odi, width: 4.5, alpha: a, progress: L, glow: 0.5 });
      this.lm(x, d, c.A, 'A', { t0: hook ? 0.6 : CMP[0] + 0.4, alpha: a, dx: 14, dy: -6, size: 30 });
      this.lm(x, d, c.B, 'B', { t0: hook ? 0.75 : CMP[0] + 0.5, alpha: a, dx: 14, dy: 8, size: 30 });
      const ang = hook ? a * smooth((t - 1.2) / 0.6) : a * smooth((t - (CMP[0] + 0.7)) / 0.5);
      this.angle(x, d, c.XAB_MP, c.A, c.Go, hook ? '' : degi(c.ABMP), { color: COL.odi, alpha: ang, radius: 40, lr: 2.25, size: 34, progress: ang });
      if (hook) return;
      // ---- 05 values column (right of each face)
      const y0 = d.clip[0] + (j === 0 ? 70 : 118), xr = 1040;
      const v = smooth((t - (CMP[0] + 0.35)) / 0.4) * out;
      this.text(x, names[j], xr, y0, { size: 38, weight: 800, color: '#ffffff', alpha: v, align: 'right', spacing: 3 });
      this.text(x, `ODI ${degi(c.ODI)}`, xr, y0 + 64, { size: 46, weight: 700, color: COL.odi, alpha: v, align: 'right' });
      this.text(x, `APDI ${degi(c.APDI)}`, xr, y0 + 122, { size: 46, weight: 700, color: COL.apdi, alpha: v, align: 'right' });
      // ODI + APDI → CF: both counters reach 155° at the same moment
      const s = smooth((t - SUM5[0]) / 0.25) * out, u = easeInOut((t - SUM5[0] - 0.15) / (SUM5[1] - SUM5[0] - 0.25));
      if (s > 0.003) {
        this.line(x, [xr - 270, y0 + 160], [xr, y0 + 160], { color: '#ffffff', width: 2.5, alpha: s * 0.7, under: false });
        const cf = Math.round(lerp(c.ODI, c.CF, u));
        this.text(x, `= ${degi(c.ODI)} + ${degi(c.APDI)}`, xr, y0 + 256, { size: 30, weight: 600, color: COL.dim, alpha: s * 0.95, align: 'right' });
        const hit = Math.exp(-Math.max(0, t - SUM5[1] + 0.1) * 3) * (t > SUM5[1] - 0.1 ? 1 : 0);
        this.text(x, `CF ${cf}°`, xr, y0 + 210, { size: 58 + 6 * hit, weight: 800, color: COL.cf, alpha: s, align: 'right' });
      }
      // tendency tags on the spoken words
      const tags = j === 0 ? [['CLASS II TENDENCY', T.ii5], ['DEEP-BITE TENDENCY', T.deep5]] : [['CLASS III TENDENCY', T.iii5], ['OPEN-BITE TENDENCY', T.open5]];
      tags.forEach(([str, t0], k) => this.pill(x, 60, d.clip[1] - 128 + k * 62, str, { color: COL.dev, size: 30, alpha: out * smooth((t - t0 + 0.05) / 0.3), align: 'left', padX: 20 }));
    });
    if (hook) {   // three indices between the two faces — visible from the first frame
      const a = out, pulse = (t0) => Math.exp(-Math.max(0, t - t0) * 2.2) * (t >= t0 ? 1 : 0);
      [['APDI', COL.apdi, 300, 1.0], ['ODI', COL.odi, 540, 1.35], ['CF', COL.cf, 780, 1.7]].forEach(([s, col, cx, t0]) =>
        this.pill(x, cx, 893, s, { color: col, size: 50, alpha: a, glow: 0.25 + 0.75 * pulse(t0), padX: 34 }));
      return;
    }
    // ---- 05 reveal between the faces
    const r = smooth((t - T.diff5 + 0.05) / 0.35) * out;
    if (r > 0.003) {
      x.save(); x.globalAlpha = r * 0.9; x.fillStyle = 'rgba(10,18,32,0.92)'; x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 2;
      x.beginPath(); x.roundRect(40, 893 - 56, 1000, 112, 56); x.fill(); x.stroke(); x.restore();
      const e = easeOut((t - T.diff5) / 0.5), sz = Math.round(lerp(54, 60, e));
      const p1 = 'SAME CF ', p2 = '≠', p3 = ' SAME PATTERN';
      const w1 = this.tw(p1, sz, 800, 2), w2 = this.tw(p2, sz, 800, 2), w3 = this.tw(p3, sz, 800, 2), x0 = 540 - (w1 + w2 + w3) / 2;
      this.text(x, p1, x0, 895, { size: sz, weight: 800, align: 'left', alpha: r, spacing: 2 });
      this.text(x, p2, x0 + w1, 895, { size: sz, weight: 800, align: 'left', alpha: r, spacing: 2, color: COL.dev });
      this.text(x, p3, x0 + w1 + w2, 895, { size: sz, weight: 800, align: 'left', alpha: r, spacing: 2 });
    }
    this.text(x, 'Условные учебные модели — не клинические случаи', 540, 1548, { size: 30, weight: 600, color: COL.dim, alpha: out * smooth((t - CMP[0] - 0.6) / 0.4) });
  }

  // ---------------------------------------------------------------- 02 APDI (Kim & Vietas 1978)
  s02(x, t, d, c, fade) {
    const P = (q) => this.proj(d, q);
    const A = fade * win(t, HOOK[1] + 0.25, T.sec3 + 0.3, 0.35, 0.35);
    if (A <= 0.003) return;
    this.soft(x, d, c, { fill: 0.1 * A, edge: 0.45 * A });
    const g = (t0, dur = 0.4) => A * smooth((t - t0) / dur), p = (t0, dur = 0.45) => easeInOut((t - t0) / dur);
    this.tracing(x, d, c, A * smooth((t - 5.9) / 0.8));
    // FH
    this.lm(x, d, c.Po, 'Po', { t0: 6.0, alpha: A, dx: 6, dy: -28, align: 'left' });
    this.lm(x, d, c.Or, 'Or', { t0: 6.2, alpha: A, dx: -12, dy: -26, align: 'right' });
    this.plane(x, d, c.Po, c.Or, -0.06, 1.38, { color: COL.ref, width: 3, alpha: g(6.35), progress: p(6.35) });
    this.text(x, 'FH', P(c.Po)[0] + 10, P(c.Po)[1] + 34, { size: 32, weight: 700, color: COL.ref, alpha: g(6.6), align: 'left' });
    // facial plane N–Pog
    this.lm(x, d, c.N, 'N', { t0: 6.75, alpha: A, dx: 16, dy: -20 });
    this.lm(x, d, c.Pog, 'Pog', { t0: 6.95, alpha: A, dx: 18, dy: 18 });
    this.plane(x, d, c.N, c.Pog, -0.06, 1.1, { color: COL.apdi, width: 3, alpha: g(7.1) * 0.9, progress: p(7.1) });
    // A–B plane
    this.lm(x, d, c.A, 'A', { t0: 7.45, alpha: A, dx: 18, dy: -4 });
    this.lm(x, d, c.B, 'B', { t0: 7.6, alpha: A, dx: 18, dy: 4 });
    this.plane(x, d, c.A, c.B, -0.55, 1.45, { color: COL.apdi, width: 4.5, alpha: g(7.75), progress: p(7.75), glow: 0.5 });
    // palatal plane ANS–PNS
    this.lm(x, d, c.ANS, 'ANS', { t0: 8.05, alpha: A, dx: 16, dy: -22 });
    this.lm(x, d, c.PNS, 'PNS', { t0: 8.2, alpha: A, dx: -12, dy: -22, align: 'right' });
    this.plane(x, d, c.PNS, c.ANS, -0.08, 1.12, { color: COL.apdi, width: 3, alpha: g(8.35) * 0.85, progress: p(8.35), dash: [12, 8] });
    // three signed components → APDI
    const fa = g(T.helps), ab = g(T.sag2 - 0.1), pp = g(T.jaws2 - 0.3);
    this.angle(x, d, c.XNP_FH, [c.XNP_FH[0] - 30, c.XNP_FH[1]], c.Pog, deg(c.FA), { color: COL.apdi, alpha: fa, radius: 54, progress: p(T.helps, 0.5), lr: 2.3, ldx: -34, ldy: 10 });
    this.angle(x, d, c.XAB_NP, c.Pog, c.B, deg(c.ABNP), { color: COL.apdi, alpha: ab, radius: 120, progress: p(T.sag2 - 0.1, 0.5), lr: 1.0, ldx: -86, ldy: 0 });
    { const m = P([(c.ANS[0] + c.PNS[0]) / 2, c.PNS[1]]);
      this.pill(x, m[0], m[1] + 36, `PP ∥ FH · ${deg(c.PPapdi)}`, { color: COL.apdi, size: 28, alpha: pp, padX: 16 }); }
    // live formula
    const f = A * smooth((t - (T.jaws2 - 0.1)) / 0.35);
    if (f > 0.003) {
      this.panel(x, 540, 1404, [
        { t: 'APDI = FH∠N-Pog + (±AB∠N-Pog) + (±PP∠FH)', c: COL.dim, s: 30, w: 600, lh: 44 },
        { t: `${deg(c.FA)} + (${deg(c.ABNP)}) + ${deg(c.PPapdi)} = ${deg(c.APDI)}`, c: COL.apdi, s: 42, w: 700, lh: 56 },
      ], { alpha: f * (1 - smooth((t - (T.below - 0.15)) / 0.3)), w: 1000 });
    }
    // three sagittal patterns: live value on a soft mean ± SD scale
    const s = A * smooth((t - (T.below - 0.1)) / 0.35);
    if (s > 0.003) {
      this.scale(x, 1452, { lo: 66, hi: 97, mean: 81.4, sd: 3.79, value: c.APDI, color: COL.apdi, title: `APDI ${deg(c.APDI)}   ·   Kim & Vietas: 81.4° ± 3.79°`,
        left: '◂ CLASS II', right: 'CLASS III ▸', mid: 'CLASS I', alpha: s, note: 'скелетная тенденция ≠ молярный класс по Энглю' });
      const lab = c.APDI < 78.5 ? ['CLASS II — LOWER APDI', COL.dev] : c.APDI > 84.5 ? ['CLASS III — HIGHER APDI', COL.dev] : ['CLASS I — REFERENCE APDI', '#ffffff'];
      const la = s * (t > T.second - 0.2 ? 1 : 0);
      this.pill(x, 540, 520, lab[0], { color: lab[1], size: 40, alpha: la, padX: 30 });
    }
  }

  // ---------------------------------------------------------------- 03 ODI (Kim 1974)
  s03(x, t, d, c, fade) {
    const P = (q) => this.proj(d, q);
    const A = fade * win(t, T.sec3 - 0.2, 26.75, 0.35, 0.35);
    if (A <= 0.003) return;
    this.soft(x, d, c, { fill: 0.1 * A, edge: 0.45 * A });
    const g = (t0, dur = 0.4) => A * smooth((t - t0) / dur), p = (t0, dur = 0.45) => easeInOut((t - t0) / dur);
    this.tracing(x, d, c, A);
    // kept from APDI: FH, A–B plane, palatal plane (the facial plane and its angles are removed)
    this.plane(x, d, c.Po, c.Or, -0.06, 1.38, { color: COL.ref, width: 3, alpha: A });
    this.text(x, 'FH', P(c.Po)[0] + 10, P(c.Po)[1] + 34, { size: 32, weight: 700, color: COL.ref, alpha: A, align: 'left' });
    const xab = (c.XAB_MP[1] - c.A[1]) / (c.B[1] - c.A[1]);
    this.plane(x, d, c.A, c.B, -0.55, xab + 0.1, { color: COL.apdi, width: 4.5, alpha: A, glow: 0.4 });
    this.lm(x, d, c.A, 'A', { t0: -1, alpha: A, dx: 18, dy: -4 }); this.lm(x, d, c.B, 'B', { t0: -1, alpha: A, dx: 18, dy: 4 });
    this.plane(x, d, c.PNS, c.ANS, -0.08, 1.12, { color: COL.odi, width: 3, alpha: A * 0.85, dash: [12, 8] });
    this.lm(x, d, c.ANS, 'ANS', { t0: -1, alpha: A * 0.9, dx: 16, dy: -22 }); this.lm(x, d, c.PNS, 'PNS', { t0: -1, alpha: A * 0.9, dx: -12, dy: -22, align: 'right' });
    // mandibular plane Go–Me
    this.lm(x, d, c.Go, 'Go', { t0: T.odi + 0.1, alpha: A, dx: -14, dy: 30, align: 'right' });
    this.lm(x, d, c.Me, 'Me', { t0: T.odi + 0.3, alpha: A, dx: -10, dy: 36, align: 'right' });
    const xmp = (c.XAB_MP[0] - c.Go[0]) / (c.Me[0] - c.Go[0]);
    this.plane(x, d, c.Go, c.Me, -0.12, xmp + 0.14, { color: COL.odi, width: 4.5, alpha: g(T.odi + 0.5), progress: p(T.odi + 0.5), glow: 0.5 });
    this.text(x, 'MP', P(c.Go)[0] - 20, P(c.Go)[1] - 30, { size: 32, weight: 700, color: COL.odi, alpha: g(T.odi + 0.8), align: 'right' });
    // two components → ODI
    const am = g(T.shows3 - 0.1), pp = g(T.vert3 + 0.3);
    this.angle(x, d, c.XAB_MP, c.A, c.Go, deg(c.ABMP), { color: COL.odi, alpha: am, radius: 66, progress: p(T.shows3 - 0.1, 0.5), lr: 2.1, ldx: -30, ldy: -6 });
    { const m = P([(c.ANS[0] + c.PNS[0]) / 2, c.PNS[1]]);
      this.pill(x, m[0], m[1] + 36, `PP ∥ FH · ${deg(c.PPodi)}`, { color: COL.odi, size: 28, alpha: pp, padX: 16 }); }
    const f = A * smooth((t - (T.tend3 - 0.2)) / 0.35);
    if (f > 0.003) {
      this.panel(x, 540, 1404, [
        { t: 'ODI = AB∠MP + (±PP∠FH)', c: COL.dim, s: 30, w: 600, lh: 44 },
        { t: `${deg(c.ABMP)} + ${deg(c.PPodi)} = ${deg(c.ODI)}`, c: COL.odi, s: 42, w: 700, lh: 56 },
      ], { alpha: f * (1 - smooth((t - (T.low3 - 0.05)) / 0.3)), w: 1000 });
    }
    const s = A * smooth((t - T.low3) / 0.35);
    if (s > 0.003) {
      this.scale(x, 1452, { lo: 56, hi: 93, mean: 74.5, sd: 6.07, value: c.ODI, color: COL.odi, title: `ODI ${deg(c.ODI)}   ·   Kim: 74.5° ± 6.07°`,
        left: '◂ OPEN BITE', right: 'DEEP BITE ▸', mid: 'INTERMEDIATE', alpha: s, note: 'скелетная тенденция — не мм перекрытия и не диагноз' });
      const lab = c.ODI < 69.5 ? ['LOW ODI — OPEN-BITE TENDENCY', COL.dev] : c.ODI > 79.5 ? ['HIGH ODI — DEEP-BITE TENDENCY', COL.dev] : ['AVERAGE ODI — INTERMEDIATE PATTERN', '#ffffff'];
      this.pill(x, 540, 520, lab[0], { color: lab[1], size: 36, alpha: s * (t > T.open3 - 0.2 ? 1 : 0), padX: 26 });
    }
  }

  // ---------------------------------------------------------------- 04 combination factor
  s04(x, t) {
    const out = 1 - smooth((t - (CMP[0] - 0.25)) / 0.3);
    const a0 = smooth((t - (T.int4 - 0.2)) / 0.4) * out;
    if (a0 <= 0.003) return;
    const m = easeInOut((t - T.add4) / 0.8);                               // chips travel to the centre
    const hiO = Math.exp(-Math.max(0, t - T.odi4) * 2.5) * (t >= T.odi4 ? 1 : 0), hiA = Math.exp(-Math.max(0, t - T.apdi4) * 2.5) * (t >= T.apdi4 ? 1 : 0);
    const yC = lerp(1000, 820, m);
    const xO = lerp(270, 330, m), xA = lerp(810, 750, m);
    this.pill(x, xO, yC, 'ODI  74.5°', { color: COL.odi, size: 50, alpha: a0, glow: 0.2 + 0.8 * hiO });
    this.pill(x, xA, yC, 'APDI  81.4°', { color: COL.apdi, size: 50, alpha: a0, glow: 0.2 + 0.8 * hiA });
    this.text(x, '+', 540, yC + 2, { size: 64, weight: 700, alpha: a0 * m });
    this.text(x, 'Kim · средние значения при нормальной окклюзии', 540, yC + 82, { size: 30, weight: 600, color: COL.dim, alpha: a0 * (1 - m * 0.0) });
    // CF = ODI + APDI
    const f = smooth((t - T.get4 + 0.1) / 0.35) * out;
    this.text(x, 'CF = ODI + APDI', 540, 640, { size: 76, weight: 800, color: COL.cf, alpha: f, spacing: 2 });
    const sm = smooth((t - T.comb4 - 0.2) / 0.35) * out, u = easeOut((t - T.comb4 - 0.2) / 0.9);
    this.text(x, `74.5° + 81.4° = ${r1(lerp(0, 155.9, u))}°`, 540, 1010, { size: 66, weight: 800, color: COL.cf, alpha: sm });
    this.text(x, 'reference mean sum', 540, 1076, { size: 32, weight: 600, color: COL.dim, alpha: sm });
    // clinical guide values from the lecture material — not universal limits, not an extraction indication on their own
    const g = smooth((t - (T.cf4 - 0.25)) / 0.35) * out;
    if (g > 0.003) {
      [['< 150°', 'низкий', 220], ['150–155°', 'промежуточный', 540], ['> 155°', 'высокий', 860]].forEach(([v, n, cx], k) => {
        const a = g * smooth((t - (T.cf4 - 0.25) - k * 0.12) / 0.3);
        x.save(); x.globalAlpha = a * 0.92; x.fillStyle = 'rgba(12,22,38,0.9)'; x.strokeStyle = 'rgba(255,255,255,0.4)'; x.lineWidth = 2;
        x.beginPath(); x.roundRect(cx - 150, 1170, 300, 150, 20); x.fill(); x.stroke(); x.restore();
        this.text(x, v, cx, 1222, { size: 46, weight: 800, color: COL.cf, alpha: a, shadow: false });
        this.text(x, n, cx, 1280, { size: 32, weight: 600, color: COL.dim, alpha: a, shadow: false });
      });
      this.text(x, 'Clinical lecture reference', 540, 1370, { size: 32, weight: 700, color: '#ffffff', alpha: g });
      this.text(x, 'ориентиры лекции — не универсальные границы', 540, 1420, { size: 30, weight: 600, color: COL.dim, alpha: g });
      this.text(x, 'и не самостоятельное показание к удалению', 540, 1462, { size: 30, weight: 600, color: COL.dim, alpha: g });
    }
  }

  // ---------------------------------------------------------------- 06 clinical takeaway (cheat sheet)
  s06(x, t) {
    const out = t < OUTRO_T0 ? 1 : 1;
    const a0 = smooth((t - (CMP[1] - 0.1)) / 0.4) * out;
    if (a0 <= 0.003) return;
    this.text(x, 'KIM’S ANALYSIS', 540, 316, { size: 76, weight: 800, alpha: a0, spacing: 5 });
    const cards = [
      { y: 400, col: COL.apdi, h: 'APDI — SAGITTAL PATTERN', v: '81.4° ± 3.79°', l1: '↓  Class II tendency', l2: '↑  Class III tendency', hl: [[T.comp6, 1.0], [T.apdi6, 1.6]] },
      { y: 700, col: COL.odi, h: 'ODI — VERTICAL PATTERN', v: '74.5° ± 6.07°', l1: '↓  Open-bite tendency', l2: '↑  Deep-bite tendency', hl: [[T.comp6, 1.0], [T.odi6, 1.6]] },
      { y: 1000, col: COL.cf, h: 'CF — COMBINATION FACTOR', v: 'ODI + APDI', l1: 'Reference mean sum: 155.9°', l2: '', hl: [[T.cf6, 1.0], [T.cf6b, 1.6]] },
    ];
    cards.forEach((k, i) => {
      const a = smooth((t - (CMP[1] + 0.1 + i * 0.22)) / 0.35) * out;
      if (a <= 0.003) return;
      const hl = Math.max(...k.hl.map(([t0, dur]) => win(t, t0 - 0.05, t0 + dur, 0.15, 0.4)));
      x.save(); x.globalAlpha = a * 0.94; x.fillStyle = 'rgba(12,22,38,0.92)';
      x.beginPath(); x.roundRect(60, k.y, 960, 270, 24); x.fill();
      x.strokeStyle = k.col; x.globalAlpha = a * (0.35 + 0.65 * hl); x.lineWidth = 2 + 3 * hl;
      if (hl > 0.01) { x.shadowColor = k.col; x.shadowBlur = 24 * hl; }
      x.stroke(); x.restore();
      x.save(); x.globalAlpha = a; x.fillStyle = k.col; x.fillRect(60, k.y + 24, 8, 222); x.restore();
      this.text(x, k.h, 104, k.y + 52, { size: 40, weight: 800, color: k.col, alpha: a, align: 'left', shadow: false, maxW: 900 });
      this.text(x, k.v, 104, k.y + 122, { size: 60, weight: 800, color: '#ffffff', alpha: a, align: 'left', shadow: false });
      if (k.l2) {
        this.text(x, k.l1, 104, k.y + 200, { size: 36, weight: 600, color: '#e6ecf5', alpha: a, align: 'left', shadow: false });
        this.text(x, k.l2, 560, k.y + 200, { size: 36, weight: 600, color: '#e6ecf5', alpha: a, align: 'left', shadow: false });
      } else this.text(x, k.l1, 104, k.y + 200, { size: 38, weight: 700, color: '#e6ecf5', alpha: a, align: 'left', shadow: false });
    });
    const f = smooth((t - (CMP[1] + 0.9)) / 0.4) * out;
    this.text(x, 'Interpret together with comprehensive', 540, 1338, { size: 34, weight: 600, color: '#ffffff', alpha: f });
    this.text(x, 'clinical and cephalometric findings.', 540, 1384, { size: 34, weight: 600, color: '#ffffff', alpha: f });
    this.text(x, 'Kim 1974 · Kim & Vietas 1978 · нормы различаются между популяциями', 540, 1442, { size: 28, weight: 500, color: COL.dim, alpha: f, maxW: 980 });
    const dx = smooth((t - T.dx6 + 0.25) / 0.3);
    this.text(x, 'СНАЧАЛА ДИАГНОСТИКА', 540, 1540, { size: 50, weight: 800, color: '#ffffff', alpha: dx, spacing: 3 });
  }

  // ---------------------------------------------------------------- optional subtitles (off in the exports)
  drawSubtitle(x) {
    const t = this.tOut;
    for (const v of VOICE_OUT) {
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

  /** Reels cover: the two teaching models with the same CF + title */
  renderCover() {
    this.renderTime(CMP[0] + 6.0);
    const x = this.ctx;
    x.drawImage(backgroundCanvas(), 0, 0);
    const st = this.state, cam = this.camera, r = this.renderer;
    this.skulls.forEach((s) => s.setVisible(false)); r.render(this.scene, cam); r.setScissorTest(true);
    st.skulls.forEach((d, j) => { this.skulls.forEach((s, i) => s.setVisible(i === j)); r.setScissor(0, H - d.clip[1], W, d.clip[1] - d.clip[0]); r.render(this.scene, cam); });
    r.setScissorTest(false);
    x.drawImage(r.domElement, 0, 0); this.vignette(x);
    st.skulls.forEach((d, j) => {
      const c = this.cephOf(d.P);
      this.soft(x, d, c, { fill: 0.18, edge: 0.7, clip: d.clip });
      this.plane(x, d, c.Po, c.Or, -0.05, 1.32, { color: COL.ref, width: 2.5, alpha: 0.7 });
      this.plane(x, d, c.A, c.B, -0.35, (c.XAB_MP[1] - c.A[1]) / (c.B[1] - c.A[1]) + 0.08, { color: COL.apdi, width: 5, glow: 0.5 });
      this.plane(x, d, c.Go, c.Me, -0.08, (c.XAB_MP[0] - c.Go[0]) / (c.Me[0] - c.Go[0]) + 0.12, { color: COL.odi, width: 5, glow: 0.5 });
      const y0 = d.clip[0] + 90;
      this.text(x, `ODI ${degi(c.ODI)}`, 1040, y0, { size: 50, weight: 700, color: COL.odi, align: 'right' });
      this.text(x, `APDI ${degi(c.APDI)}`, 1040, y0 + 64, { size: 50, weight: 700, color: COL.apdi, align: 'right' });
      this.text(x, `CF ${degi(c.CF)}`, 1040, y0 + 140, { size: 64, weight: 800, color: COL.cf, align: 'right' });
    });
    drawTopLabel(x, 1);
    this.text(x, 'KIM’S ANALYSIS', 540, 296, { size: 92, weight: 800, spacing: 5 });
    x.save(); x.globalAlpha = 0.92; x.fillStyle = 'rgba(10,18,32,0.94)'; x.beginPath(); x.roundRect(40, 837, 1000, 112, 56); x.fill(); x.restore();
    this.text(x, 'SAME CF ≠ SAME PATTERN', 540, 895, { size: 60, weight: 800, spacing: 2 });
    this.text(x, 'ODI · APDI · CF', 540, 1570, { size: 70, weight: 800, spacing: 6 });
    return this.out;
  }

  grab(type = 'image/jpeg', q = 0.95) { return this.out.toDataURL(type, q); }
}
