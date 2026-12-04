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
import { ceph, lineX } from './morph.js';
import { BRAND, backgroundCanvas, drawLogo, drawTopLabel } from './brand.js';
import { stateAt, sceneAt, T, ST, S1, S2, S3, S4, S5, S6, S7A, S7B, S7C, S8, APDI_LABELS, ODI_LABELS, OUTRO_T0, DURATION, FPS, clamp01, smooth, easeOut, easeInOut, win, lerp, lineEnd } from './timeline.js';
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
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.9;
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
    for (let i = 0; i < 3; i++) { const s = createSkull(this.geometry); sc.add(s.group); this.skulls.push(s); }
    await Promise.all([
      document.fonts.load(`700 60px ${F}`), document.fonts.load(`600 30px ${F}`), document.fonts.load(`500 30px ${F}`),
      document.fonts.load(`400 24px ${F}`), document.fonts.load('500 28px Inter'), document.fonts.load(`700 60px ${F}`, 'ПОКАЗАТЕЛЯ'),
      document.fonts.load(`500 27px ${F}`, 'мягкие'),
    ]);
    // warm-up happens on the first keyframe (Steiner keyframe mode)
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
    const { k, cz, cy } = st.cam, yaw = (st.cam.yaw || 0) * Math.PI / 180;
    const cam = this.camera;
    cam.left = -W / 2 / k; cam.right = W / 2 / k; cam.top = H / 2 / k; cam.bottom = -H / 2 / k;
    cam.position.set(-1500 * Math.cos(yaw), cy, cz + 1500 * Math.sin(yaw)); cam.lookAt(0, cy, cz); cam.updateProjectionMatrix();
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
    if (t >= OUTRO_T0) this.outro(x, t - OUTRO_T0);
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
    if (st.skulls.some((s) => s.role === 'A')) this.sPair(x, t, st);
    const f = st.skulls.find((s) => s.role === 'FA' || s.role === 'FB');
    if (f) this.sFocus(x, t, f, this.cephOf(f.P), fade);
    const d = st.skulls.find((s) => s.role === 'single');
    if (d) {
      const c = this.cephOf(d.P);
      if (t >= S2[0] && t < S2[1]) this.s02(x, t);
      if (t >= S3[0] - 0.05 && t < S3[1] + 0.05) this.s03(x, t, d, c, 1);
      if (t >= S4[0] - 0.05 && t < S4[1] + 0.3) this.s04(x, t, d, c, 1);
    }
    if (t > S5[0] - 0.2 && t < S5[1] + 0.05) this.s05(x, t);
    if (t > S8[0] - 0.2) this.s08(x, t);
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

  // ---------------------------------------------------------------- shared pieces
  /** live readout column of one patient (right edge) */
  values(x, c, xr, y0, { a = 1, cfA = 1, idxA = 1, cfGlow = 0, odiGlow = 0, apdiGlow = 0, cfDim = 0 } = {}) {
    this.text(x, `ODI ${degi(c.ODI)}`, xr, y0, { size: 50 + 6 * odiGlow, weight: 800, color: COL.odi, alpha: a * idxA, align: 'right' });
    this.text(x, `APDI ${degi(c.APDI)}`, xr, y0 + 62, { size: 50 + 6 * apdiGlow, weight: 800, color: COL.apdi, alpha: a * idxA, align: 'right' });
    this.line(x, [xr - 250, y0 + 104], [xr, y0 + 104], { color: '#ffffff', width: 2.5, alpha: a * cfA * 0.7 * (1 - cfDim * 0.6), under: false });
    if (cfGlow > 0.01) { x.save(); x.globalAlpha = a * cfA * 0.35 * cfGlow; x.fillStyle = '#ffffff'; x.shadowColor = '#ffffff'; x.shadowBlur = 40; x.beginPath(); x.roundRect(xr - 262, y0 + 116, 270, 84, 22); x.fill(); x.restore(); }
    this.text(x, `CF ${degi(c.CF)}`, xr, y0 + 158, { size: 66 + 6 * cfGlow, weight: 800, color: COL.cf, alpha: a * cfA * (1 - cfDim * 0.65), align: 'right' });
  }
  /** A–B plane, mandibular plane and the AB∠MP angle of one model */
  abmp(x, d, c, { a = 1, L = 1, arcA = 1, label = true, width = 6, glow = 0.5, radius = 46, size = 38 } = {}) {
    this.plane(x, d, c.A, c.B, -0.35, (c.XAB_MP[1] - c.A[1]) / (c.B[1] - c.A[1]) + 0.08, { color: COL.apdi, width, alpha: a, progress: L, glow });
    this.plane(x, d, c.Go, c.Me, -0.08, (c.XAB_MP[0] - c.Go[0]) / (c.Me[0] - c.Go[0]) + 0.12, { color: COL.odi, width, alpha: a, progress: L, glow });
    if (arcA > 0.003) this.angle(x, d, c.XAB_MP, c.A, c.Go, label ? degi(c.ABMP) : '', { color: COL.odi, alpha: a * arcA, radius, lr: 2.25, size, progress: arcA });
  }
  bigPill(x, y, parts, { a = 1, size = 58, bg = 'rgba(10,18,32,0.94)' } = {}) {
    if (a <= 0.003) return;
    const ws = parts.map(([s]) => this.tw(s, size, 800, 2)), tot = ws.reduce((p, q) => p + q, 0);
    x.save(); x.globalAlpha = a * 0.95; x.fillStyle = bg; x.strokeStyle = 'rgba(255,255,255,0.4)'; x.lineWidth = 2;
    x.beginPath(); x.roundRect(540 - Math.max(tot, 600) / 2 - 44, y - 58, Math.max(tot, 600) + 88, 116, 58); x.fill(); x.stroke(); x.restore();
    let xx = 540 - tot / 2;
    parts.forEach(([s, col], i) => { this.text(x, s, xx, y + 2, { size, weight: 800, align: 'left', alpha: a, spacing: 2, color: col || '#ffffff' }); xx += ws[i]; });
  }
  ghost(x, d, P, a) {                        // dashed reference tracing (where the bone was)
    if (a <= 0.003) return;
    const c = this.cephOf(P), Pp = (q) => this.proj(d, q);
    this.polyline(x, this.outline(d, c), { color: '#ffffff', width: 2.2, alpha: a, dash: [9, 8] });
    this.polyline(x, c.ant.map(Pp), { color: '#ffffff', width: 2.2, alpha: a, dash: [9, 8] });
    this.polyline(x, c.maxa.map(Pp), { color: '#ffffff', width: 2.2, alpha: a, dash: [9, 8] });
  }

  // ---------------------------------------------------------------- 01 triple hook · 06 second hook · 07C each index separately
  sPair(x, t, st) {
    const ph = t < S1[1] ? 1 : t < S6[1] ? 6 : 7;
    const [t0, t1] = ph === 1 ? S1 : ph === 6 ? S6 : S7C;
    const out = 1 - smooth((t - (t1 - 0.2)) / 0.2), inA = ph === 1 ? 1 : smooth((t - t0) / 0.18);
    const tags = [[['CLASS II TENDENCY', COL.apdi], ['DEEP-BITE TENDENCY', COL.odi]], [['CLASS III TENDENCY', COL.apdi], ['OPEN-BITE TENDENCY', COL.odi]]];
    st.skulls.forEach((d, j) => {
      const c = this.cephOf(d.P), a = out * inA;
      this.soft(x, d, c, { fill: 0.14 * a, edge: 0.6 * a, clip: d.clip });
      this.plane(x, d, c.Po, c.Or, -0.05, 1.32, { color: COL.ref, width: 3, alpha: a * 0.65 });
      // planes: hook → after «Но»; second hook → from the start; comparison → always
      const L = ph === 1 ? smooth((t - T.but1 + 0.1) / 0.45) : 1;
      this.abmp(x, d, c, { a, L, arcA: ph === 1 ? smooth((t - T.diff1) / 0.45) : 1, radius: 44, size: 36 });
      const xr = 1046, y0 = d.clip[0] + (j === 0 ? 96 : 150);
      this.text(x, j === 0 ? 'PATIENT A' : 'PATIENT B', xr, y0 - 62, { size: 34, weight: 800, color: '#ffffff', alpha: a * 0.92, align: 'right', spacing: 3 });
      let o = { a };
      if (ph === 1) o = { a, idxA: lerp(0.35, 1, smooth((t - T.but1) / 0.3)), cfGlow: win(t, 0, T.but1 + 0.2, 0.01, 0.4) };
      if (ph === 6) o = { a, idxA: lerp(0.35, 1, smooth((t - T.not6) / 0.3)), cfGlow: win(t, T.same6 - 0.1, T.not6 + 0.3, 0.2, 0.3) };
      if (ph === 7) {
        const fo = win(t, T.each7 - 0.05, T.each7 + 0.75, 0.15, 0.3), fa = win(t, T.each7 + 0.45, T.sep7 + 0.2, 0.15, 0.3);
        o = { a, odiGlow: fo, apdiGlow: fa, cfDim: smooth((t - T.sep7) / 0.3) };
        tags[j].forEach(([s, col], k) => this.pill(x, 60, d.clip[1] - 132 + k * 60, s, { color: col, size: 28, alpha: a, align: 'left', padX: 18 }));
      }
      this.values(x, c, xr, y0, o);
    });
    if (ph === 1) {
      const sw = smooth((t - T.diff1 + 0.1) / 0.3) * out;
      this.bigPill(x, 885, [['155°', COL.cf], [' = ', COL.dim], ['155°', COL.cf]], { a: (1 - sw) * out, size: 62 });
      this.bigPill(x, 885, [['SAME CF ', null], ['≠', COL.dev], [' SAME PATTERN', null]], { a: sw, size: 58 });
      this.text(x, 'ПОЧЕМУ?', 540, 1578, { size: 64, weight: 800, alpha: out * smooth((t - T.why1 + 0.05) / 0.25), spacing: 4 });
    } else if (ph === 6) {
      const eq = win(t, T.same6 - 0.05, T.not6 + 0.05, 0.25, 0.15), sw = smooth((t - T.not6) / 0.3) * out;
      this.bigPill(x, 885, [['155°', COL.cf], [' = ', COL.dim], ['155°', COL.cf]], { a: eq * out, size: 62 });
      this.bigPill(x, 885, [['SAME CF ', null], ['≠', COL.dev], [' SAME PATTERN', null]], { a: sw, size: 58 });
      this.text(x, 'Условные учебные модели — не клинические случаи', 540, 1572, { size: 30, weight: 600, color: COL.dim, alpha: out * inA });
    } else {
      this.bigPill(x, 885, [['ODI', COL.odi], ['  ·  ', COL.dim], ['APDI', COL.apdi], ['  →  ', COL.dim], ['ОТДЕЛЬНО', null]], { a: out * smooth((t - T.each7 + 0.1) / 0.3), size: 52 });
      this.text(x, 'Условные учебные модели — не клинические случаи', 540, 1572, { size: 30, weight: 600, color: COL.dim, alpha: out * inA });
    }
  }

  // ---------------------------------------------------------------- 02 context: hero model in orbit + three indices
  s02(x, t) {
    const out = 1 - smooth((t - (S2[1] - 0.25)) / 0.25);
    const items = [['APDI', COL.apdi, 'сагитталь', 285], ['ODI', COL.odi, 'вертикаль', 540], ['CF', COL.cf, 'сочетание', 795]];
    items.forEach(([s, col, sub, cx], k) => {
      const t0 = T.three2 - 0.1 + k * 0.17, a = smooth((t - t0) / 0.3) * out, e = easeOut((t - t0) / 0.45);
      this.pill(x, cx, 1430 + 24 * (1 - e), s, { color: col, size: 70, alpha: a, glow: 0.35 + 0.65 * Math.exp(-Math.max(0, t - t0) * 2.5), padX: 34 });
      this.text(x, sub, cx, 1520, { size: 34, weight: 700, color: '#e6ecf5', alpha: a * smooth((t - t0 - 0.2) / 0.3) });
    });
  }

  // ---------------------------------------------------------------- 03 APDI (Kim & Vietas 1978): sagittal — wide build, then push-in on the jaws
  s03(x, t, d, c, fade) {
    const P = (q) => this.proj(d, q);
    const A = fade * win(t, S3[0] + 0.05, S3[1], 0.25, 0.2);
    if (A <= 0.003) return;
    const g = (t0, dur = 0.3) => A * smooth((t - t0) / dur), p = (t0, dur = 0.35) => easeInOut((t - t0) / dur);
    const narrow = smooth((t - (T.low3 - 0.1)) / 0.6);
    this.soft(x, d, c, { fill: 0.1 * A, edge: 0.5 * A });
    this.tracing(x, d, c, A * smooth((t - 8.0) / 0.5));
    this.ghost(x, d, ST.REF, A * 0.5 * narrow * (t > T.ii3 - 0.4 ? 1 : 0));
    const wide = A * (1 - 0.75 * narrow);
    this.lm(x, d, c.Po, 'Po', { t0: 7.95, alpha: wide, dx: 6, dy: -28, align: 'left', size: 34 });
    this.lm(x, d, c.Or, 'Or', { t0: 8.1, alpha: wide, dx: -12, dy: -26, align: 'right', size: 34 });
    this.plane(x, d, c.Po, c.Or, -0.06, 1.38, { color: COL.ref, width: 4, alpha: g(8.2) * (1 - 0.4 * narrow), progress: p(8.2) });
    this.lm(x, d, c.N, 'N', { t0: 8.4, alpha: wide, dx: 16, dy: -20, size: 34 });
    this.lm(x, d, c.Pog, 'Pog', { t0: 8.55, alpha: A, dx: 20, dy: 18, size: 34 });
    this.plane(x, d, c.N, c.Pog, -0.06, 1.1, { color: COL.apdi, width: 3.5, alpha: g(8.65) * 0.85, progress: p(8.65) });
    this.lm(x, d, c.A, 'A', { t0: 8.85, alpha: A, dx: 20, dy: -4, size: 36 });
    this.lm(x, d, c.B, 'B', { t0: 8.98, alpha: A, dx: 20, dy: 4, size: 36 });
    this.plane(x, d, c.A, c.B, -0.55, 1.45, { color: COL.apdi, width: 6.5, alpha: g(9.1), progress: p(9.1), glow: 0.6 });
    this.lm(x, d, c.ANS, 'ANS', { t0: 9.3, alpha: wide, dx: 16, dy: -24, size: 32 });
    this.lm(x, d, c.PNS, 'PNS', { t0: 9.42, alpha: wide, dx: -12, dy: -24, align: 'right', size: 32 });
    this.plane(x, d, c.PNS, c.ANS, -0.08, 1.12, { color: COL.apdi, width: 3.5, alpha: g(9.5) * 0.85 * (1 - 0.6 * narrow), progress: p(9.5), dash: [12, 8] });
    const comp = A * (1 - narrow);
    this.angle(x, d, c.XNP_FH, [c.XNP_FH[0] - 30, c.XNP_FH[1]], c.Pog, deg(c.FA), { color: COL.apdi, alpha: comp * smooth((t - T.sag3 + 0.2) / 0.3), radius: 58, progress: p(T.sag3 - 0.2, 0.45), lr: 2.3, ldx: -34, ldy: 10, size: 40 });
    this.angle(x, d, c.XAB_NP, c.Pog, c.B, deg(c.ABNP), { color: COL.apdi, alpha: comp * smooth((t - T.sag3 - 0.25) / 0.3), radius: 124, progress: p(T.sag3 + 0.25, 0.45), lr: 1.0, ldx: -90, size: 40 });
    { const m = P([(c.ANS[0] + c.PNS[0]) / 2, c.PNS[1]]);
      this.pill(x, m[0], m[1] + 38, `PP ∥ FH · ${deg(c.PPapdi)}`, { color: COL.apdi, size: 30, alpha: comp * smooth((t - T.sag3 - 0.6) / 0.3), padX: 16 }); }
    const f = A * win(t, T.pat3 - 0.15, T.low3 + 0.25, 0.3, 0.3);
    this.panel(x, 540, 1404, [
      { t: 'APDI = FH∠N-Pog + (±AB∠N-Pog) + (±PP∠FH)', c: COL.dim, s: 32, w: 600, lh: 46 },
      { t: `${deg(c.FA)} + (${deg(c.ABNP)}) + ${deg(c.PPapdi)} = ${deg(c.APDI)}`, c: COL.apdi, s: 46, w: 800, lh: 60 },
    ], { alpha: f, w: 1000 });
    // push-in: the A–B relation (vertical through A, horizontal gap to B)
    if (narrow > 0.01) {
      const av = P(c.A), bv = P(c.B), vtop = P([c.A[0], c.A[1] + 8]), vbot = P([c.A[0], c.B[1] - 10]);
      this.line(x, vtop, vbot, { color: '#ffffff', width: 2.5, alpha: A * narrow * 0.75, dash: [10, 8] });
      const gap = bv[0] - vbot[0];
      if (Math.abs(gap) > 6) this.line(x, [vbot[0], bv[1]], [bv[0], bv[1]], { color: COL.dev, width: 5, alpha: A * narrow });
      const lab = APDI_LABELS.filter(([tt]) => t >= tt).pop()[1];
      const txt = { REF: ['CLASS I · REFERENCE', '#ffffff'], II: ['CLASS II TENDENCY', COL.dev], I: ['CLASS I · REFERENCE', '#ffffff'], III: ['CLASS III TENDENCY', COL.dev] }[lab];
      const lt = APDI_LABELS.filter(([tt]) => t >= tt).pop()[0];
      this.pill(x, 540, 478, txt[0], { color: txt[1], size: 44, alpha: A * narrow * smooth((t - lt) / 0.2), padX: 30 });
      this.text(x, `APDI ${deg(c.APDI)}`, 540, 572, { size: 70, weight: 800, color: COL.apdi, alpha: A * narrow });
      this.scale(x, 1452, { lo: 66, hi: 97, mean: 81.4, sd: 3.79, value: c.APDI, color: COL.apdi, title: 'Kim & Vietas 1978:  81.4° ± 3.79°',
        left: '◂ CLASS II', right: 'CLASS III ▸', mid: 'CLASS I', alpha: A * narrow, note: 'условные скелетные конфигурации · тенденция ≠ класс по Энглю' });
    }
  }

  // ---------------------------------------------------------------- 04 ODI (Kim 1974): vertical — lower-face composition, FH/MP wedge, ANS–Me
  s04(x, t, d, c, fade) {
    const P = (q) => this.proj(d, q);
    const A = fade * win(t, S4[0] + 0.05, S4[1] + 0.25, 0.25, 0.35);
    if (A <= 0.003) return;
    const g = (t0, dur = 0.3) => A * smooth((t - t0) / dur), p = (t0, dur = 0.4) => easeInOut((t - t0) / dur);
    this.soft(x, d, c, { fill: 0.1 * A, edge: 0.5 * A });
    this.tracing(x, d, c, A);
    this.ghost(x, d, ST.REF, A * 0.5 * (t > T.open4 - 0.6 ? 1 : 0));
    // FH and the FH/MP divergence wedge (amber), the vertical signature
    const fhY = c.Po[1], xm = (c.XAB_MP[0] - c.Go[0]) / (c.Me[0] - c.Go[0]) + 0.12;
    const X = lineX(c.Go, [c.Me[0] - c.Go[0], c.Me[1] - c.Go[1]], [0, fhY], [1, 0]);
    const tip = [c.Go[0] + (c.Me[0] - c.Go[0]) * xm, c.Go[1] + (c.Me[1] - c.Go[1]) * xm];
    const wa = g(T.vert4) * 0.9;
    if (wa > 0.003) this.polyline(x, [P(X), P([tip[0], fhY]), P(tip)], { color: COL.odi, width: 0, alpha: wa, close: true, fill: COL.odi, fillA: 0.12 });
    this.plane(x, d, c.Po, c.Or, -0.06, 1.38, { color: COL.ref, width: 4, alpha: A });
    this.text(x, 'FH', P(c.Po)[0] + 14, P(c.Po)[1] - 26, { size: 34, weight: 700, color: COL.ref, alpha: A, align: 'left' });
    this.plane(x, d, c.PNS, c.ANS, -0.08, 1.12, { color: COL.odi, width: 3.5, alpha: A * 0.85, dash: [12, 8] });
    this.plane(x, d, c.A, c.B, -0.55, (c.XAB_MP[1] - c.A[1]) / (c.B[1] - c.A[1]) + 0.1, { color: COL.apdi, width: 5, alpha: A, glow: 0.4 });
    this.lm(x, d, c.A, 'A', { t0: -1, alpha: A, dx: 20, dy: -4, size: 34 }); this.lm(x, d, c.B, 'B', { t0: -1, alpha: A, dx: 20, dy: 4, size: 34 });
    this.lm(x, d, c.Go, 'Go', { t0: T.odi4 + 0.1, alpha: A, dx: -14, dy: 34, align: 'right', size: 34 });
    this.lm(x, d, c.Me, 'Me', { t0: T.odi4 + 0.25, alpha: A, dx: -12, dy: 40, align: 'right', size: 34 });
    this.plane(x, d, c.Go, c.Me, -0.15, xm, { color: COL.odi, width: 6.5, alpha: g(T.odi4 + 0.35), progress: p(T.odi4 + 0.35), glow: 0.6 });
    this.angle(x, d, c.XAB_MP, c.A, c.Go, deg(c.ABMP), { color: COL.odi, alpha: g(T.vert4 + 0.2), radius: 74, progress: p(T.vert4 + 0.2, 0.45), lr: 2.0, ldx: -34, ldy: -8, size: 44 });
    { const m = P([(c.ANS[0] + c.PNS[0]) / 2, c.PNS[1]]);
      this.pill(x, m[0], m[1] + 38, `PP ∥ FH · ${deg(c.PPodi)}`, { color: COL.odi, size: 30, alpha: g(T.pat4), padX: 16 }); }
    // lower anterior face height bracket ANS–Me (vertical relation of the jaws, not the incisors)
    const bx = Math.min(P(c.ANS)[0], P(c.Me)[0]) + 150, ya = P(c.ANS)[1], yb = P(c.Me)[1], ba = g(T.pat4 + 0.1);
    if (ba > 0.003) {
      this.line(x, [bx, ya], [bx, yb], { color: COL.odi, width: 4, alpha: ba, dash: [10, 8] });
      this.line(x, [bx - 14, ya], [bx + 14, ya], { color: COL.odi, width: 4, alpha: ba }); this.line(x, [bx - 14, yb], [bx + 14, yb], { color: COL.odi, width: 4, alpha: ba });
      this.text(x, 'ANS–Me', bx + 22, (ya + yb) / 2, { size: 32, weight: 700, color: COL.odi, alpha: ba, align: 'left' });
    }
    const f = A * win(t, T.pat4 - 0.1, T.low4 + 0.25, 0.3, 0.3);
    this.panel(x, 540, 1404, [
      { t: 'ODI = AB∠MP + (±PP∠FH)', c: COL.dim, s: 32, w: 600, lh: 46 },
      { t: `${deg(c.ABMP)} + ${deg(c.PPodi)} = ${deg(c.ODI)}`, c: COL.odi, s: 46, w: 800, lh: 60 },
    ], { alpha: f, w: 1000 });
    const s = A * smooth((t - T.low4) / 0.3);
    const lab = ODI_LABELS.filter(([tt]) => t >= tt).pop();
    const txt = { INT: ['INTERMEDIATE', '#ffffff'], OPEN: ['OPEN-BITE TENDENCY', COL.dev], DEEP: ['DEEP-BITE TENDENCY', COL.dev] }[lab[1]];
    this.pill(x, 540, 478, txt[0], { color: txt[1], size: 44, alpha: A * smooth((t - Math.max(lab[0], T.pat4 - 0.1)) / 0.2), padX: 30 });
    this.text(x, `ODI ${deg(c.ODI)}`, 540, 572, { size: 70, weight: 800, color: COL.odi, alpha: A * smooth((t - T.pat4) / 0.3) * (1 - 0.0) });
    this.scale(x, 1452, { lo: 56, hi: 93, mean: 74.5, sd: 6.07, value: c.ODI, color: COL.odi, title: 'Kim 1974:  74.5° ± 6.07°',
      left: '◂ OPEN BITE', right: 'DEEP BITE ▸', mid: 'INTERMEDIATE', alpha: s, note: 'скелетная тенденция — не мм перекрытия и не диагноз' });
  }

  // ---------------------------------------------------------------- 05 combination factor
  s05(x, t) {
    const out = 1 - smooth((t - (S5[1] - 0.2)) / 0.2);
    const a0 = smooth((t - (T.sum5 - 0.15)) / 0.3) * out;
    if (a0 <= 0.003) return;
    const m = easeInOut((t - T.two5) / 0.7);
    const yC = lerp(1010, 880, m), xO = lerp(250, 320, m), xA = lerp(830, 760, m);
    this.pill(x, xO, yC, 'ODI  74.5°', { color: COL.odi, size: 56, alpha: a0, glow: 0.3 + 0.7 * win(t, T.sum5, T.two5 + 0.5, 0.1, 0.3) });
    this.pill(x, xA, yC, 'APDI  81.4°', { color: COL.apdi, size: 56, alpha: a0, glow: 0.3 + 0.7 * win(t, T.sum5 + 0.15, T.two5 + 0.6, 0.1, 0.3) });
    this.text(x, '+', 540, yC + 2, { size: 72, weight: 800, alpha: a0 * m });
    const f = smooth((t - T.forms5 + 0.1) / 0.3) * out;
    this.text(x, 'CF = ODI + APDI', 540, 690, { size: 88, weight: 800, color: COL.cf, alpha: f, spacing: 2 });
    const sm = smooth((t - T.comb5 + 0.05) / 0.3) * out, u = easeOut((t - T.comb5) / 0.8);
    this.text(x, `74.5° + 81.4° = ${r1(lerp(74.5, 155.9, u))}°`, 540, 1086, { size: 70, weight: 800, color: COL.cf, alpha: sm });
    this.text(x, 'сумма референсных средних (Kim; Kim & Vietas)', 540, 1160, { size: 34, weight: 600, color: '#e6ecf5', alpha: sm });
    this.text(x, 'не самостоятельный критерий удаления или выбора механики', 540, 1214, { size: 30, weight: 500, color: COL.dim, alpha: sm });
  }

  // ---------------------------------------------------------------- 07 A / B clinical reveal (one patient, full frame)
  sFocus(x, t, d, c, fade) {
    const P = (q) => this.proj(d, q);
    const isA = d.role === 'FA', [t0, t1] = isA ? S7A : S7B;
    const A = fade * win(t, t0, t1, 0.18, 0.18);
    if (A <= 0.003) return;
    this.soft(x, d, c, { fill: 0.12 * A, edge: 0.6 * A });
    this.tracing(x, d, c, A * 0.8);
    this.plane(x, d, c.Po, c.Or, -0.06, 1.38, { color: COL.ref, width: 4, alpha: A * 0.8 });
    this.plane(x, d, c.N, c.Pog, -0.06, 1.1, { color: COL.apdi, width: 3, alpha: A * 0.6 });
    this.abmp(x, d, c, { a: A, L: smooth((t - t0 - 0.1) / 0.4), arcA: smooth((t - t0 - 0.35) / 0.4), radius: 70, size: 44, width: 7 });
    this.lm(x, d, c.A, 'A', { t0: t0 + 0.1, alpha: A, dx: 20, dy: -4, size: 36 }); this.lm(x, d, c.B, 'B', { t0: t0 + 0.15, alpha: A, dx: 20, dy: 4, size: 36 });
    // sagittal relation of A and B (the anatomy behind APDI)
    const vtop = P([c.A[0], c.A[1] + 8]), vbot = P([c.A[0], c.B[1] - 10]), bv = P(c.B);
    const ha = A * smooth((t - (isA ? T.ii7 : T.iii7) + 0.2) / 0.3);
    this.line(x, vtop, vbot, { color: '#ffffff', width: 2.5, alpha: ha * 0.75, dash: [10, 8] });
    if (Math.abs(bv[0] - vbot[0]) > 6) this.line(x, [vbot[0], bv[1]], [bv[0], bv[1]], { color: COL.dev, width: 5, alpha: ha });
    this.text(x, isA ? 'PATIENT A' : 'PATIENT B', 540, 300, { size: 76, weight: 800, alpha: A, spacing: 4 });
    const vy = 396, items = [[`ODI ${degi(c.ODI)}`, COL.odi], [`APDI ${degi(c.APDI)}`, COL.apdi], [`CF ${degi(c.CF)}`, COL.cf]];
    const ws = items.map(([s]) => this.tw(s, 46, 800, 1)), gapw = 46, tot = ws.reduce((p, q) => p + q, 0) + gapw * 2;
    let xx = 540 - tot / 2;
    items.forEach(([s, col], i) => { this.text(x, s, xx, vy, { size: 46, weight: 800, color: col, alpha: A, align: 'left', spacing: 1 }); xx += ws[i] + gapw; });
    const tg = isA ? [['CLASS II TENDENCY', COL.apdi, T.ii7], ['DEEP-BITE TENDENCY', COL.odi, T.deep7]] : [['CLASS III TENDENCY', COL.apdi, T.iii7], ['OPEN-BITE TENDENCY', COL.odi, T.open7]];
    tg.forEach(([s, col, tt], k) => this.pill(x, 540, 1432 + k * 86, s, { color: col, size: 48, alpha: A * smooth((t - tt + 0.08) / 0.22), padX: 32, glow: Math.exp(-Math.max(0, t - tt) * 2.5) * (t >= tt ? 1 : 0) }));
    this.text(x, 'условная учебная модель', 540, 470, { size: 30, weight: 600, color: COL.dim, alpha: A });
  }

  // ---------------------------------------------------------------- 08 compact takeaway table
  s08(x, t) {
    const a0 = smooth((t - (S8[0] - 0.05)) / 0.3);
    if (a0 <= 0.003) return;
    x.save(); x.globalAlpha = a0 * 0.95; x.fillStyle = 'rgba(12,22,38,0.94)'; x.strokeStyle = 'rgba(255,255,255,0.28)'; x.lineWidth = 2;
    x.beginPath(); x.roundRect(60, 330, 960, 1020, 30); x.fill(); x.stroke(); x.restore();
    this.text(x, 'KIM’S ANALYSIS', 540, 420, { size: 78, weight: 800, alpha: a0, spacing: 5, shadow: false });
    const rows = [[COL.apdi, 'APDI — Sagittal pattern', '81.4° ± 3.79°', 'Kim & Vietas 1978'], [COL.odi, 'ODI — Vertical pattern', '74.5° ± 6.07°', 'Kim 1974'], [COL.cf, 'CF — Combination Factor', 'ODI + APDI', 'Reference mean sum: 155.9°']];
    rows.forEach(([col, h, v, sub], i) => {
      const y = 520 + i * 250, a = a0 * smooth((t - (S8[0] + 0.08 + i * 0.12)) / 0.25);
      x.save(); x.globalAlpha = a; x.fillStyle = col; x.fillRect(104, y + 10, 8, 196); x.restore();
      this.text(x, h, 140, y + 44, { size: 44, weight: 800, color: col, alpha: a, align: 'left', shadow: false, maxW: 840 });
      this.text(x, v, 140, y + 118, { size: 70, weight: 800, color: '#ffffff', alpha: a, align: 'left', shadow: false });
      this.text(x, sub, 140, y + 182, { size: 34, weight: 600, color: '#dfe6f1', alpha: a, align: 'left', shadow: false });
    });
    const f = a0 * smooth((t - (S8[0] + 0.5)) / 0.3);
    this.text(x, 'Interpret together with comprehensive', 540, 1410, { size: 36, weight: 600, alpha: f });
    this.text(x, 'clinical and cephalometric findings.', 540, 1458, { size: 36, weight: 600, alpha: f });
    this.text(x, 'нормы различаются между популяциями', 540, 1514, { size: 30, weight: 500, color: COL.dim, alpha: f });
  }

  /** 1-second brand outro: content dissolves over the unchanged background, CK circle, BIOMECHANICS */
  outro(x, u) {
    if (u <= 0) return;
    const ease = (v) => smooth(v);
    x.save(); x.globalAlpha = ease(u / 0.25); x.drawImage(backgroundCanvas(), 0, 0); x.restore();
    drawLogo(x, W / 2, H * 0.455, { circleA: ease((u - 0.12) / 0.3), wordA: ease((u - 0.32) / 0.3) });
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

  /** Reels cover: the hook frame (same CF, different pattern) */
  renderCover() {
    this.renderTime(T.why1 - 0.25);
    const x = this.ctx;
    this.text(x, 'KIM’S ANALYSIS · ODI · APDI · CF', 540, 1582, { size: 50, weight: 800, spacing: 3, maxW: 1000 });
    return this.out;
  }

  grab(type = 'image/jpeg', q = 0.95) { return this.out.toDataURL(type, q); }
}
