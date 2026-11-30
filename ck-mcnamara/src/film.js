// ============================================================================
//  McNamara analysis film renderer: Three.js (skull instances sharing one geometry)
//  + 2D overlay composited into one 1080×1920 canvas. Every landmark, line, angle and
//  number is measured on the deformed specimen (src/morph.js), never typed in.
//  V2 colour code (constant): reference planes blue · linear measurements turquoise ·
//  vertical parameters and rotation amber · demonstrated deviation from the chosen reference red
//  (never «pathology» by itself) · anatomical labels white · soft tissue warm.
// ============================================================================
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadSkullGeometry, createSkull } from './skull.js';
import { ceph, airway, dist } from './morph.js';
import { BRAND, backgroundCanvas, drawOutro, drawTopLabel } from './brand.js';
import { stateAt, sceneAt, T, ST, CAM, PAYOFF, OVERLAY, VERT_KEYS, U1_KEYS, L1_KEYS, V16_KEYS, MAX_KEYS, OUTRO_T0, DURATION, FPS, clamp01, smooth, easeOut, easeInOut, win, ramp, lerp, lineEnd } from './timeline.js';
import { LANG, VOICE_OUT, DURATION_OUT, warp, unwarp } from './lang.js';
import { tr } from './i18n.js';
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
    const d = st.skulls.find((s) => s.role === 'single');
    if (st.skulls.some((s) => s.role === 'A')) this.s01(x, t, st);
    if (d) {
      const c = this.cephOf(d.P);
      const fn = { '02': this.s02, '03': this.s03, '04': this.s04, '05': this.s05, '06': this.s06, '07': this.s07,
        '10': this.s10, '11': this.s11, '12': this.s12, '13': this.s13, '14': this.s14, '15': this.s15, '16': this.s16, '17': this.s17 }[sc];
      if (fn) fn.call(this, x, t, d, c, fade);
    }
    if (sc === '08' || sc === '09') this.s0809(x, t);
    if (sc === '18') this.s18(x, t);
    drawKeywords(this, x, t);
  }

  /** bottom information block (safe zone: above the Instagram caption area) */
  info(x, rows, alpha, y0 = 1388) { return this.panel(x, 540, y0, rows, { alpha, w: 1000 }); }
  H1(t, c) { return { t, c, s: 40, w: 700, lh: 52 }; }
  B1(t, c = '#ffffff') { return { t, c, s: 34, w: 600, lh: 46 }; }
  S1(t) { return { t, c: COL.dim, s: 32, w: 500, lh: 44 }; }
  /** arc of a rigid rotation about the condylar centre: points (film mm) between two angles */
  arcPts(o, R, a0, a1, n = 36) { const p = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; p.push([o[0] + R * Math.cos(a), o[1] + R * Math.sin(a)]); } return p; }

  // ---------------------------------------------------------------- 01 triple hook / 10 payoff: same Co–Gn, different profile
  s01(x, t, st) {
    const pay = t >= PAYOFF[0] - 0.01;
    const t0 = pay ? PAYOFF[0] : 0, t1 = pay ? PAYOFF[1] : 7.4;
    const out = 1 - smooth((t - (t1 - 0.35)) / 0.35);
    const inA = pay ? smooth((t - t0) / 0.3) : 1;
    const items = st.skulls.map((d) => [d, this.cephOf(d.P)]);
    const skin = pay ? 0.16 : lerp(0.85, 0.15, smooth((t - 0.25) / 1.5));     // hook: soft tissue fades to the skeleton
    const edge = pay ? 0.6 : lerp(0.95, 0.6, smooth((t - 0.25) / 1.5));
    const tL = pay ? t0 + 0.1 : 0.35, tP = pay ? t0 + 0.45 : 1.7;
    items.forEach(([d, c], j) => {
      this.soft(x, d, c, { fill: skin * out * inA, edge: edge * out * inA, clip: d.clip, depth: pay ? 48 : lerp(120, 48, smooth((t - 0.25) / 1.5)) });
      const P = (q) => this.proj(d, q);
      const g = win(t, tL - 0.1, t1 - 0.05, 0.35, 0.3) * out;
      this.line(x, P(c.Co), P(c.Gn), { color: COL.lin, width: 5, alpha: g, progress: pay ? 1 : smooth((t - tL) / 0.55), glow: 0.6 });
      this.dot(x, P(c.Co), { alpha: g, r: 5.5, color: COL.lin }); this.dot(x, P(c.Gn), { alpha: g, r: 5.5, color: COL.lin });
      const m = P([c.Co[0] + (c.Gn[0] - c.Co[0]) * 0.42, c.Co[1] + (c.Gn[1] - c.Co[1]) * 0.42]);
      this.text(x, `Co–Gn ${ri(c.CoGn)} мм`, m[0] - 40, m[1] - 40, { size: 42, weight: 700, color: COL.lin, alpha: g * smooth((t - tL - 0.3) / 0.35) });
      if (pay) {   // payoff: the vertical dimension explains the difference
        const h = win(t, t0 + 0.25, t1 - 0.05, 0.35, 0.3) * out;
        this.line(x, P(c.ANS), P(c.Me), { color: COL.ang, width: 4, alpha: h, dash: [12, 8] });
        this.text(x, `ANS–Me ${ri(c.LAFH)}`, P(c.ANS)[0] - 40, (P(c.ANS)[1] + P(c.Me)[1]) / 2 - 6, { size: 38, weight: 700, color: COL.ang, alpha: h, align: 'right' });
      }
      const ch = win(t, tP - 0.1, t1 - 0.05, 0.35, 0.3) * out;
      if (ch > 0) {
        this.nperp(x, d, c, { alpha: ch * 0.9, y0: 10, y1: c.Me[1] - 8, width: 3 });
        const pg = P(c.Pog), np = P([c.N[0], c.Pog[1]]);
        this.dot(x, pg, { alpha: ch, r: 7, color: COL.dev, born: tP });
        this.line(x, np, pg, { color: COL.dev, width: 4, alpha: ch });
        const lab = `Pog ${sg(c.PogNperp)} мм`;
        this.text(x, lab, Math.min(Math.max(np[0], pg[0]) + 20, 1000 - this.tw(lab, 40)), pg[1] - 4, { size: 40, weight: 700, color: COL.dev, alpha: ch, align: 'left' });
        if (!pay) {   // spoken descriptors, on the words
          const w0 = j === 0 ? T.pron : T.retro, wa = ch * smooth((t - w0 + 0.1) / 0.35);
          this.text(x, j === 0 ? 'выраженный подбородок' : 'ретрогнатия', 1000, pg[1] + 52, { size: 36, weight: 700, color: '#ffffff', alpha: wa, align: 'right' });
        }
      }
    });
    const eq = win(t, (pay ? t0 + 0.3 : 1.1), t1 - 0.15, 0.35, 0.3) * out;
    this.text(x, `${ri(items[0][1].CoGn)} мм = ${ri(items[1][1].CoGn)} мм`, 540, 893, { size: 50, weight: 700, color: COL.lin, alpha: eq });
  }

  // ---------------------------------------------------------------- 02 intro
  s02(x, t, d, c, fade) {
    const a = fade * win(t, 7.45, 10.65, 0.5, 0.3);
    this.soft(x, d, c, { fill: 0.14 * a, edge: 0.55 * a });
    const r = smooth((t - T.mcn + 0.4) / 0.5) * a;
    this.text(x, 'James A. McNamara Jr.', 540, 1400, { size: 44, weight: 700, alpha: r });
    this.text(x, 'A method of cephalometric evaluation', 540, 1458, { size: 34, weight: 600, color: COL.dim, alpha: r });
    this.text(x, 'Am J Orthod 1984; 86(6): 449–469', 540, 1506, { size: 32, weight: 500, color: COL.dim, alpha: r * 0.95 });
  }

  // ---------------------------------------------------------------- 03 soft tissue
  s03(x, t, d, c, fade) {
    const a = fade * win(t, 10.7, 20.4, 0.4, 0.3);
    const P = (q) => this.proj(d, q);
    const s = c.soft;
    this.soft(x, d, c, { fill: 0.24 * a, edge: 0.95 * a });
    const ext = (p, q, f) => [q[0] + (p[0] - q[0]) * f, q[1] + (p[1] - q[1]) * f];
    // nasolabial angle (Cm – Sn – Ls)
    const n = win(t, T.nasolab - 0.1, 20.3, 0.35, 0.3) * fade * (1 - 0.55 * smooth((t - T.dep3) / 0.4));
    if (n > 0) {
      const sn = P(s.sn), cm = P(s.cm), ls = P(s.ls);
      this.line(x, sn, ext(cm, sn, 1.35), { color: COL.soft, width: 3.5, alpha: n, progress: smooth((t - T.nasolab) / 0.4) });
      this.line(x, sn, ext(ls, sn, 1.6), { color: COL.soft, width: 3.5, alpha: n, progress: smooth((t - T.nasolab - 0.2) / 0.4) });
      this.arc(x, sn, cm, ls, { radius: 50, color: COL.soft, alpha: n, progress: smooth((t - T.nasolab - 0.4) / 0.5) });
      this.dot(x, sn, { r: 5, alpha: n, born: T.nasolab }); this.label(x, sn, 'Sn', null, { alpha: n * 0.95, dx: 16, dy: 28, size: 34 });
      this.text(x, `${ri(c.nasolabial)}°`, sn[0] + 100, sn[1] - 14, { size: 46, weight: 700, color: COL.soft, alpha: smooth((t - T.nasolab - 0.6) / 0.4) * n, align: 'left' });
    }
    this.info(x, [this.H1(`NASOLABIAL ANGLE  ·  модель ${ri(c.nasolabial)}°`, COL.soft), this.B1('учебные материалы: 102° ± 8°'), this.S1('McNamara 1984 цитирует ≈ 110° (Scheideman)')],
      fade * win(t, T.nasolab + 0.5, T.lip + 0.1, 0.3, 0.3));
    // cant of the upper lip (Sn – Ls to the vertical)
    const l = win(t, T.lip + 0.1, 20.3, 0.35, 0.3) * fade * (1 - 0.55 * smooth((t - T.dep3) / 0.4));
    if (l > 0) {
      const sn = P(s.sn), ls = P(s.ls), v = P([s.sn[0], s.ls[1] - 4]);
      this.line(x, sn, v, { color: COL.plane, width: 3, alpha: l * 0.9, dash: [8, 7] });
      this.arc(x, sn, v, ls, { radius: 76, color: COL.soft, alpha: l, progress: smooth((t - T.lip - 0.2) / 0.5) });
      this.text(x, `${ri(c.lipCant)}°`, ls[0] + 30, ls[1] + 40, { size: 44, weight: 700, color: COL.soft, alpha: l, align: 'left' });
    }
    this.info(x, [this.H1(`UPPER LIP CANT  ·  модель ${ri(c.lipCant)}°`, COL.soft), this.B1('учебные материалы: ♀ 14° ± 8°'), this.S1('в статье 1984 г. норматива нет — не норма McNamara')],
      fade * win(t, T.lip + 0.5, T.dep3 + 0.1, 0.3, 0.3));
    // not only the incisors: nose, lip thickness, lip position relative to the bony base
    const f = fade * win(t, T.dep3, 20.35, 0.35, 0.3);
    if (f > 0) {
      const ap = (t0) => f * smooth((t - t0) / 0.35);
      const u = P(c.U1f), ls = P(s.ls), prn = P(s.prn);
      this.dot(x, u, { r: 5, color: '#ffffff', alpha: ap(T.inc3), born: T.inc3 }); this.text(x, 'резцы', u[0] - 24, u[1] + 44, { size: 36, weight: 700, alpha: ap(T.inc3), align: 'right' });
      this.dot(x, prn, { r: 5, color: COL.soft, alpha: ap(T.nose3), born: T.nose3 }); this.text(x, 'форма носа', prn[0] - 26, prn[1] - 44, { size: 36, weight: 700, color: COL.soft, alpha: ap(T.nose3), align: 'right' });
      const th = Math.abs(s.ls[0] - c.U1f[0]);
      this.hdim(x, P([c.U1f[0], s.ls[1]])[0], ls[0], ls[1] - 6, `${r1(th)} мм`, { color: COL.lin, alpha: ap(T.thick3), size: 38, tick: 14 });
      this.text(x, 'толщина губы', Math.min((P([c.U1f[0], s.ls[1]])[0] + ls[0]) / 2, 1000 - 120), ls[1] + 46, { size: 34, weight: 600, color: COL.lin, alpha: ap(T.thick3) });
      const av = P([c.A[0], c.A[1]]), av2 = P([c.A[0], s.ls[1] - 26]);
      this.line(x, av, av2, { color: COL.plane, width: 3, alpha: ap(T.pos3) * 0.9, dash: [10, 8] });
      this.dot(x, av, { r: 5, color: COL.plane, alpha: ap(T.pos3), born: T.pos3 });
      this.text(x, 'губа ↔ точка A', av[0] - 24, av[1] - 30, { size: 34, weight: 600, color: COL.plane, alpha: ap(T.pos3), align: 'right' });
      this.info(x, [this.H1('Носогубный угол — это не только резцы', '#ffffff'), this.B1('форма носа  ·  толщина губы  ·  положение губы'), this.S1('губа оценивается относительно костного основания')],
        f * smooth((t - T.nose3 + 0.3) / 0.35));
    }
  }

  // ---------------------------------------------------------------- 04 FH + N-perp
  s04(x, t, d, c, fade) {
    const a = fade * win(t, 20.4, 26.45, 0.3, 0.3);
    const P = (q) => this.proj(d, q);
    this.soft(x, d, c, { fill: 0.08 * a, edge: 0.35 * a });
    const ap = (t0) => a * smooth((t - t0) / 0.35);
    this.dot(x, P(c.Po), { alpha: ap(T.po), born: T.po }); this.label(x, P(c.Po), 'Po', 'anatomical porion', { alpha: ap(T.po), dx: 4, dy: -40, align: 'left' });
    this.dot(x, P(c.Or), { alpha: ap(T.or), born: T.or }); this.label(x, P(c.Or), 'Or', 'orbitale', { alpha: ap(T.or), dx: -14, dy: 44, align: 'right' });
    this.fh(x, d, c, { alpha: a, progress: smooth((t - T.or - 0.15) / 0.7), ext: 34, width: 4 });
    this.dot(x, P(c.N), { alpha: ap(T.na), born: T.na }); this.label(x, P(c.N), 'N', 'nasion', { alpha: ap(T.na), dx: 20, dy: -30 });
    this.nperp(x, d, c, { alpha: a, progress: smooth((t - T.perp) / 0.8), glow: 0.4, width: 4 });
    this.rightAngle(x, d, c, { alpha: ap(T.perp + 0.6) });
    this.info(x, [this.H1('FH: anatomical porion – orbitale', COL.plane), this.B1('верхний край наружного слухового прохода'), this.S1('machine porion может отличаться ≈ на 1 см')],
      ap(T.or + 0.5) * (1 - smooth((t - T.perp - 0.3) / 0.3)));
    this.info(x, [this.H1('N-perp ⟂ FH  ·  ровно 90°', COL.plane), this.B1('через костный nasion, вниз вдоль лица')], ap(T.perp + 0.4));
  }

  // ---------------------------------------------------------------- 05 A – N perp (maxilla to cranial base)
  s05(x, t, d, c, fade) {
    const a = fade * win(t, 26.4, 35.45, 0.3, 0.3);
    const P = (q) => this.proj(d, q);
    this.soft(x, d, c, { fill: 0.06 * a, edge: 0.3 * a });
    this.fh(x, d, c, { alpha: a * 0.45, width: 2.5, ext: 40 });
    this.nperp(x, d, c, { alpha: a, y1: c.A[1] - 26, width: 4 });
    this.dot(x, P(c.N), { alpha: a * 0.8, r: 5 }); this.label(x, P(c.N), 'N', null, { alpha: a * 0.8, dx: 18, dy: -26, size: 34 });
    const ga = a * smooth((t - T.a5) / 0.35);
    this.dot(x, P(c.A), { alpha: ga, color: COL.lin, born: T.a5 });
    this.label(x, P(c.A), 'A', 'subspinale', { alpha: ga, dx: 22, dy: 40 });
    const m = a * smooth((t - T.line5 - 0.1) / 0.4);
    const pa = P(c.A), pn = P([c.N[0], c.A[1]]);
    const off = t > MAX_KEYS[0][0] && (c.ANperp < -1.5 || c.ANperp > 3.5);
    this.hdim(x, pn[0], pa[0], pa[1] - 56, `${sg(c.ANperp)} мм`, { color: off ? COL.dev : COL.lin, alpha: m });
    const sgn = a * smooth((t - T.plus5 + 0.2) / 0.4);
    this.text(x, '−  кзади', pn[0] - 30, pa[1] + 124, { size: 36, weight: 700, color: COL.dim, alpha: sgn * (t > T.minus5 - 0.1 ? 1 : 0.55), align: 'right' });
    this.text(x, 'кпереди  +', pn[0] + 30, pa[1] + 124, { size: 36, weight: 700, color: COL.dim, alpha: sgn * (t < T.minus5 - 0.1 ? 1 : 0.55), align: 'left' });
    let tag = 'нейтральное положение', col = COL.lin;
    if (t > MAX_KEYS[0][0] + 0.3) { if (c.ANperp > 3.5) { tag = 'верхняя челюсть кпереди'; col = COL.dev; } else if (c.ANperp < -1.5) { tag = 'верхняя челюсть кзади'; col = COL.dev; } }
    this.info(x, [this.H1(`A – N perp  ${sg(c.ANperp)} мм  ·  ${tag}`, col), this.B1('McNamara 1984: ≈ 0 мм смешанный прикус · ≈ +1 мм взрослые'), this.S1('кпереди «+», кзади «−» · не путать с положением резцов')],
      a * smooth((t - T.sag5) / 0.4));
  }

  // ---------------------------------------------------------------- 06 size ≠ position
  s06(x, t, d, c, fade) {
    const a = fade * win(t, 35.4, 38.25, 0.3, 0.3);
    const P = (q) => this.proj(d, q);
    this.nperp(x, d, c, { alpha: a * 0.7, y1: c.A[1] - 18, width: 3 });
    const p1 = a * smooth((t - T.size6) / 0.4) * (1 - 0.6 * smooth((t - T.pos6 + 0.05) / 0.4));
    const p2 = a * smooth((t - T.pos6) / 0.4);
    this.line(x, P(c.Co), P(c.A), { color: COL.lin, width: 4, alpha: p1, dash: [12, 9], progress: smooth((t - T.size6) / 0.5) });
    this.dot(x, P(c.Co), { alpha: p1, r: 5.5, color: COL.lin });
    const m = P([(c.Co[0] + c.A[0]) / 2, (c.Co[1] + c.A[1]) / 2]);
    this.text(x, 'РАЗМЕР', m[0], m[1] - 40, { size: 40, weight: 700, color: COL.lin, alpha: p1 });
    const pa = P(c.A), pn = P([c.N[0], c.A[1]]);
    this.hdim(x, pn[0], pa[0], pa[1] - 48, '', { color: COL.plane, alpha: p2 });
    this.text(x, 'ПОЛОЖЕНИЕ', pn[0] - 20, pa[1] - 96, { size: 40, weight: 700, color: COL.plane, alpha: p2, align: 'right' });
    this.dot(x, pa, { alpha: Math.max(p1, p2), r: 6, color: COL.lin });
  }

  // ---------------------------------------------------------------- 07 effective lengths + differential
  s07(x, t, d, c, fade) {
    const a = fade * win(t, 38.2, 48.15, 0.3, 0.35);
    if (a <= 0.003) return;
    const P = (q) => this.proj(d, q);
    const ap = (t0) => a * smooth((t - t0) / 0.35);
    this.dot(x, P(c.Co), { alpha: ap(T.co7), color: COL.lin, born: T.co7 }); this.label(x, P(c.Co), 'Co', 'condylion', { alpha: ap(T.co7), dx: -6, dy: -44, align: 'left' });
    this.dot(x, P(c.A), { alpha: ap(T.a7 - 0.1), color: COL.lin, born: T.a7 - 0.1 }); this.label(x, P(c.A), 'A', null, { alpha: ap(T.a7 - 0.1), dx: 20, dy: -12 });
    const pA = smooth((t - T.a7 + 0.1) / 0.7);
    const dimA = 1 - 0.45 * smooth((t - T.mand7) / 0.4) * (1 - smooth((t - T.sub8) / 0.4));
    this.line(x, P(c.Co), P(c.A), { color: COL.lin, width: 5, alpha: a * dimA, progress: pA, glow: 0.5 * (1 - smooth((t - T.mand7) / 0.5)) });
    const lA = ap(T.a7 + 0.5) * dimA;
    const mA = P([(c.Co[0] + c.A[0]) / 2, (c.Co[1] + c.A[1]) / 2]);
    this.text(x, `Co–A  ${ri(c.CoA)} мм`, mA[0] + 10, mA[1] - 46, { size: 44, weight: 700, color: COL.lin, alpha: lA });
    this.text(x, 'effective midfacial length', mA[0] + 10, mA[1] - 2, { size: 32, weight: 600, color: COL.dim, alpha: lA * (1 - smooth((t - T.sub8) / 0.4)) });
    this.dot(x, P(c.Gn), { alpha: ap(T.gn7 - 0.1), color: COL.lin, born: T.gn7 - 0.1 }); this.label(x, P(c.Gn), 'Gn', 'anatomical gnathion', { alpha: ap(T.gn7 - 0.1) * (1 - smooth((t - T.sub8) / 0.3)), dx: -20, dy: 46, align: 'right' });
    const pG = smooth((t - T.co7b) / 0.8);
    this.line(x, P(c.Co), P(c.Gn), { color: COL.lin, width: 5, alpha: a, progress: pG, glow: 0.5 * (1 - smooth((t - T.sub8) / 0.5)) });
    const lG = ap(T.gn7 + 0.35);
    const mG = P([c.Co[0] + (c.Gn[0] - c.Co[0]) * 0.55, c.Co[1] + (c.Gn[1] - c.Co[1]) * 0.55]);
    this.text(x, `Co–Gn  ${ri(c.CoGn)} мм`, mG[0] - 90, mG[1] + 40, { size: 44, weight: 700, color: COL.lin, alpha: lG });
    this.text(x, 'effective mandibular length', mG[0] - 90, mG[1] + 84, { size: 32, weight: 600, color: COL.dim, alpha: lG * (1 - smooth((t - T.sub8) / 0.4)) });
    this.info(x, [this.H1('Co–A — эффективная, а не анатомическая длина', COL.lin), this.B1('не длина тела верхней челюсти')], ap(T.a7 + 0.6) * (1 - smooth((t - T.co7b + 0.2) / 0.3)));
    const e = ap(T.sub8 + 0.2);
    if (e > 0) {
      this.text(x, `${ri(c.CoGn)} − ${ri(c.CoA)} = ${ri(c.diff)} мм`, 540, 1400, { size: 80, weight: 700, color: COL.lin, alpha: e });
      this.text(x, 'MAXILLOMANDIBULAR DIFFERENTIAL', 540, 1478, { size: 38, weight: 700, alpha: ap(T.sub8 + 0.6), spacing: 1 });
      this.text(x, 'соотношение размеров челюстей, не их положение', 540, 1528, { size: 32, weight: 600, color: COL.dim, alpha: ap(T.sub8 + 1.0) });
    }
  }

  // ---------------------------------------------------------------- 08 illustrative examples · 09 composite norms (2D)
  s0809(x, t) {
    const A8 = win(t, 48.15, 52.25, 0.4, 0.35), A9 = win(t, 52.2, 58.55, 0.35, 0.4);
    if (A8 > 0.003) {
      this.text(x, 'ИЛЛЮСТРАТИВНЫЕ ПРИМЕРЫ', 540, 300, { size: 58, weight: 700, alpha: A8 });
      this.text(x, 'учебные материалы · не нормы для возраста и пола', 540, 358, { size: 32, weight: 600, color: COL.dim, alpha: A8 });
      const cols = [250, 560, 740, 920], y0 = 450;
      ['', 'Co–A', 'Co–Gn', 'Δ'].forEach((h, j) => this.text(x, h, cols[j], y0, { size: 34, weight: 700, color: COL.lin, alpha: A8 }));
      this.line(x, [70, y0 + 32], [1010, y0 + 32], { color: COL.dim, width: 1.5, alpha: A8 * 0.6, under: false });
      EXAMPLES.forEach((e, i) => {
        const ga = A8 * smooth((t - 48.4 - i * 0.8) / 0.35), y = y0 + 92 + i * 76;
        this.text(x, e.label, 70, y, { size: 36, weight: 600, alpha: ga, align: 'left' });
        this.text(x, `${e.coA}`, cols[1], y, { size: 40, weight: 700, alpha: ga });
        this.text(x, `${e.coGn}`, cols[2], y, { size: 40, weight: 700, alpha: ga });
        this.text(x, `${e.diff}`, cols[3], y, { size: 44, weight: 700, color: COL.lin, alpha: ga });
      });
      // relationship graph: x = Co–Gn (effective mandibular length), y = Co–A (effective midfacial length); bars = Table V ranges
      const X0 = 190, X1 = 960, Y0 = 1250, Y1 = 790;
      const xs = (v) => X0 + (v - 93) / (145 - 93) * (X1 - X0), ys = (v) => Y0 - (v - 78) / (107 - 78) * (Y0 - Y1);
      x.save(); x.globalAlpha = A8 * 0.5; x.strokeStyle = 'rgba(201,212,230,0.35)'; x.lineWidth = 1;
      for (let v = 95; v <= 145; v += 10) { x.beginPath(); x.moveTo(xs(v), Y0); x.lineTo(xs(v), Y1); x.stroke(); }
      for (let v = 80; v <= 105; v += 5) { x.beginPath(); x.moveTo(X0, ys(v)); x.lineTo(X1, ys(v)); x.stroke(); }
      x.restore();
      this.line(x, [X0, Y0], [X1, Y0], { color: COL.dim, width: 2, alpha: A8, under: false });
      this.line(x, [X0, Y0], [X0, Y1], { color: COL.dim, width: 2, alpha: A8, under: false });
      for (let v = 95; v <= 145; v += 10) this.text(x, String(v), xs(v), Y0 + 32, { size: 32, weight: 600, color: COL.dim, alpha: A8 });
      for (let v = 80; v <= 105; v += 10) this.text(x, String(v), X0 - 16, ys(v), { size: 32, weight: 600, color: COL.dim, alpha: A8, align: 'right' });
      this.text(x, 'Co–Gn, мм', (X0 + X1) / 2, Y0 + 78, { size: 34, weight: 700, color: COL.lin, alpha: A8 });
      this.text(x, 'Co–A, мм', X0 + 8, Y1 - 34, { size: 34, weight: 700, color: COL.lin, alpha: A8, align: 'left' });
      TABLE_V.forEach((r) => this.line(x, [xs(r.coGn[0]), ys(r.coA)], [xs(r.coGn[1]), ys(r.coA)], { color: COL.lin, width: 10, alpha: A8 * 0.55, under: false }));
      this.polyline(x, TABLE_V.map((r) => [xs((r.coGn[0] + r.coGn[1]) / 2), ys(r.coA)]), { color: COL.lin, width: 3, alpha: A8 * 0.6 });
      EXAMPLES.forEach((e, i) => { const ga = A8 * smooth((t - 48.4 - i * 0.8) / 0.35); this.dot(x, [xs(e.coGn), ys(e.coA)], { r: 8, color: '#ffffff', alpha: ga, born: 48.4 + i * 0.8 }); });
      this.text(x, 'больше Co–A → больше ожидаемый Co–Gn', 540, 1400, { size: 36, weight: 700, alpha: A8 * smooth((t - 50.6) / 0.4) });
      this.text(x, 'Δ = Co–Gn − Co–A', 540, 1452, { size: 34, weight: 600, color: COL.dim, alpha: A8 * smooth((t - 50.8) / 0.4) });
    }
    if (A9 > 0.003) {
      this.text(x, 'COMPOSITE NORMS', 540, 300, { size: 62, weight: 700, alpha: A9 });
      this.text(x, 'McNamara 1984 · Table V · фрагмент', 540, 360, { size: 34, weight: 600, color: COL.dim, alpha: A9 });
      const cols = [230, 540, 850], y0 = 470;
      [['Co–A', COL.lin], ['ожид. Co–Gn', COL.lin], ['ANS–Me', COL.ang]].forEach(([s, col], j) => this.text(x, s, cols[j], y0, { size: 36, weight: 700, color: col, alpha: A9 }));
      this.line(x, [80, y0 + 36], [1000, y0 + 36], { color: COL.dim, width: 1.5, alpha: A9 * 0.6, under: false });
      const rows = [85, 95, 100].map((v) => TABLE_V.find((r) => r.coA === v));
      const hlT = [T.len9, T.lafh9, T.size9];
      let hi = -1; for (let i = 0; i < 3; i++) if (t >= hlT[i] - 0.15) hi = i;
      rows.forEach((r, i) => {
        const ga = A9 * smooth((t - 52.4 - i * 0.15) / 0.3), y = y0 + 110 + i * 104;
        const on = i === hi, k = on ? smooth((t - hlT[i] + 0.15) / 0.3) : 0;
        if (on) { x.save(); x.globalAlpha = ga * 0.22 * k; x.fillStyle = COL.lin; x.beginPath(); x.roundRect(80, y - 44, 920, 88, 18); x.fill(); x.globalAlpha = ga * 0.8 * k; x.strokeStyle = COL.lin; x.lineWidth = 2.5; x.stroke(); x.restore(); }
        const al = ga * (hi < 0 || on ? 1 : 0.55);
        this.text(x, `${r.coA} мм`, cols[0], y, { size: 52, weight: 700, alpha: al });
        this.text(x, `${r.coGn[0]}–${r.coGn[1]}`, cols[1], y, { size: 52, weight: 700, alpha: al, color: on ? COL.lin : '#ffffff' });
        this.text(x, `${r.lafh[0]}–${r.lafh[1]}`, cols[2], y, { size: 52, weight: 700, alpha: al, color: on ? COL.ang : '#ffffff' });
      });
      const s = A9 * smooth((t - T.size9) / 0.4);
      this.panel(x, 540, 900, [this.H1('Bolton  ·  Burlington  ·  Ann Arbor', '#ffffff'), this.B1('композитные нормы разных выборок', COL.dim),
        this.S1('значения с рентген-увеличением ≈ 8 %'), this.S1('полная таблица — в проекте (data/)')], { alpha: A9 * smooth((t - 53.6) / 0.4), w: 1000 });
      this.text(x, 'референс зависит от размера средней зоны лица', 540, 1180, { size: 36, weight: 700, color: COL.lin, alpha: s, maxW: 1000 });
    }
  }

  // ---------------------------------------------------------------- 10 vertical climax — A · B · C states of one mandible
  s10(x, t, d, c, fade) {
    const a = fade * win(t, 58.5, PAYOFF[0] + 0.05, 0.35, 0.25);
    if (a <= 0.003) return;
    const P = (q) => this.proj(d, q);
    const ref = this.cephOf(ST.REF), cA = this.cephOf(ST.V85), cC = this.cephOf(ST.V55);
    this.soft(x, d, c, { fill: 0.06 * a, edge: 0.3 * a });
    this.fh(x, d, c, { alpha: a * 0.5, width: 2.5, ext: 40 });
    this.nperp(x, d, c, { alpha: a * 0.95, y1: cA.Me[1] - 14, width: 4 });
    const rot = win(t, VERT_KEYS[0][0], OVERLAY[0] + 0.25, 0.3, 0.3);         // rotation demonstration
    const ov = win(t, OVERLAY[0], PAYOFF[0] + 0.05, 0.4, 0.2);                 // A · B · C superimposed
    const C0 = c.C0, ang = (p) => Math.atan2(p[1] - C0[1], p[0] - C0[0]), R = dist(ref.Pog, C0);
    // trajectory of the bone point that is pogonion in the reference: rigid rotation by Δrot about the condylar centre (film CW = −angle)
    const a0 = ang(ref.Pog), aOf = (P0) => a0 - (P0.rot - ST.REF.rot) * Math.PI / 180;
    // ghost of the reference mandible while the model rotates
    this.polyline(x, this.outline(d, ref), { color: '#ffffff', width: 2.5, alpha: a * rot * 0.5, dash: [8, 7] });
    // Pog trajectory: an arc about the condylar centre (rigid rotation)
    this.polyline(x, this.arcPts(C0, R, a0, aOf(d.P)).map(P), { color: COL.ang, width: 4, alpha: a * rot });
    // effective mandibular length — constant
    const g = a * smooth((t - T.same10) / 0.5) * (1 - ov);
    this.line(x, P(c.Co), P(c.Gn), { color: COL.lin, width: 5, alpha: g, glow: 0.35 });
    this.dot(x, P(c.Co), { alpha: g, r: 5.5, color: COL.lin }); this.dot(x, P(c.Gn), { alpha: g, r: 5.5, color: COL.lin });
    const lG = P([c.Co[0] + (c.Gn[0] - c.Co[0]) * 0.3, c.Co[1] + (c.Gn[1] - c.Co[1]) * 0.3]);
    this.text(x, `Co–Gn ${ri(c.CoGn)} мм`, lG[0] - 10, lG[1] + 56, { size: 42, weight: 700, color: COL.lin, alpha: g });
    // lower anterior face height — changes
    const h = a * smooth((t - T.inc10 + 0.3) / 0.4) * (1 - ov);
    this.line(x, P(c.ANS), P(c.Me), { color: COL.ang, width: 4.5, alpha: h, dash: [14, 8] });
    this.dot(x, P(c.ANS), { alpha: h, r: 5 }); this.dot(x, P(c.Me), { alpha: h, r: 5 });
    this.text(x, `ANS–Me ${ri(c.LAFH)} мм`, P(c.ANS)[0] - 40, (P(c.ANS)[1] + P(c.Me)[1]) / 2, { size: 40, weight: 700, color: COL.ang, alpha: h, align: 'right' });
    // condylar hinge + rotation sense
    const c0 = P(C0), dr = d.P.rot - ST.REF.rot;
    if (Math.abs(dr) > 0.4 && rot > 0) {
      const Rr = 56, a0 = -Math.PI * 0.15, a1 = a0 + (dr > 0 ? 1 : -1) * Math.min(1.4, Math.abs(dr) / 6);
      x.save(); x.globalAlpha = a * rot; x.strokeStyle = COL.ang; x.lineWidth = 4.5; x.beginPath(); x.arc(c0[0], c0[1], Rr, a0, a1, dr < 0); x.stroke(); x.restore();
      const tip = [c0[0] + Rr * Math.cos(a1), c0[1] + Rr * Math.sin(a1)], pre = [c0[0] + Rr * Math.cos(a1 - (a1 - a0) * 0.2), c0[1] + Rr * Math.sin(a1 - (a1 - a0) * 0.2)];
      this.arrowHead(x, tip, pre, { color: COL.ang, alpha: a * rot, size: 18 });
      this.text(x, dr > 0 ? 'по часовой' : 'против часовой', c0[0] + 20, c0[1] - 82, { size: 34, weight: 700, color: COL.ang, alpha: a * rot });
    }
    this.dot(x, c0, { r: 5, color: COL.ang, alpha: a * smooth((t - T.inc10) / 0.4) * (0.4 + 0.6 * rot) });
    // chin projection to N-perp (current state)
    const pc = a * smooth((t - T.inc10) / 0.4) * (1 - ov);
    const pg = P(c.Pog), np = P([c.N[0], c.Pog[1]]);
    const dv = Math.abs(c.PogNperp - ref.PogNperp) > 2;
    this.dot(x, pg, { r: 7, color: dv ? COL.dev : COL.lin, alpha: pc });
    this.line(x, np, pg, { color: dv ? COL.dev : COL.lin, width: 4, alpha: pc });
    const pl = `Pog ${sg(c.PogNperp)} мм`;
    this.text(x, pl, Math.min(Math.max(np[0], pg[0]) + 20, 1000 - this.tw(pl, 40)), pg[1] + 50, { size: 40, weight: 700, color: dv ? COL.dev : COL.lin, alpha: pc, align: 'left' });
    // rotation captions (one at a time)
    const dA = cA.PogNperp - ref.PogNperp, dC = cC.PogNperp - ref.PogNperp;
    this.info(x, [this.H1('Нижняя высота лица ↑  ·  поворот по часовой', COL.ang), this.B1(`подбородок вниз и назад: Pog ${sg(dA)} мм`, COL.dev), this.S1('жёсткий поворот вокруг головки мыщелка')],
      a * win(t, VERT_KEYS[1][0] - 0.6, VERT_KEYS[2][0] + 0.15, 0.3, 0.3));
    this.info(x, [this.H1('Нижняя высота лица ↓  ·  против часовой', COL.ang), this.B1(`подбородок вверх и вперёд: Pog ${sg(dC)} мм`, COL.dev), this.S1('Co–Gn, Co–A и основание черепа не меняются')],
      a * win(t, VERT_KEYS[3][0] - 0.6, OVERLAY[0] + 0.2, 0.3, 0.3));
    if (ov <= 0.003) return;
    // ---- overlay: A (ANS–Me 85) · B (reference 70) · C (ANS–Me 55)
    const sts = [[cA, 'A', COL.dev], [ref, 'B', COL.lin], [cC, 'C', COL.dev]];
    const o1 = a * ov;
    for (const [s, k] of [[cA, 'A'], [cC, 'C']]) this.polyline(x, this.outline(d, s), { color: '#ffffff', width: 3, alpha: o1 * 0.62, dash: k === 'A' ? [12, 8] : [4, 7] });
    this.polyline(x, this.arcPts(C0, R, aOf(ST.V85) - 0.03, aOf(ST.V55) + 0.03).map(P), { color: COL.ang, width: 4, alpha: o1 * 0.95 });
    for (const S0 of [ST.V85, ST.REF, ST.V55]) this.dot(x, P([C0[0] + R * Math.cos(aOf(S0)), C0[1] + R * Math.sin(aOf(S0))]), { r: 5, color: COL.ang, alpha: o1 });
    const lenA = o1 * smooth((t - T.not11 + 0.3) / 0.35), prA = o1 * smooth((t - T.chg11 + 0.1) / 0.35);
    sts.forEach(([s, k, col], i) => {
      const pm = P(s.Pog), pmN = P([s.N[0], s.Pog[1]]), me = P(s.Me);
      this.dot(x, pm, { r: 7, color: col, alpha: o1 });
      this.line(x, P(s.Co), P(s.Gn), { color: COL.lin, width: 3.5, alpha: lenA * (1 - 0.5 * prA) });
      this.line(x, pmN, pm, { color: col, width: 4, alpha: prA });
      const ty = pm[1] + (i === 0 ? 30 : i === 1 ? 2 : -26), tx = (s0) => Math.min(Math.max(pmN[0], pm[0]) + 22, 1000 - this.tw(s0, 38));
      const sl = `${k} · ANS–Me ${ri(s.LAFH)}`, tl = `${k}  Pog ${sg(s.PogNperp)} мм`;
      this.text(x, sl, tx(sl), ty, { size: 36, weight: 700, color: COL.ang, alpha: o1 * (1 - prA), align: 'left' });
      this.text(x, tl, tx(tl), ty, { size: 38, weight: 700, color: col, alpha: prA, align: 'left' });
    });
    const mG = P([c.Co[0] + (c.Gn[0] - c.Co[0]) * 0.3, c.Co[1] + (c.Gn[1] - c.Co[1]) * 0.3]);
    this.text(x, 'Co–Gn = 130 мм  ×3', mG[0] + 10, mG[1] + 70, { size: 42, weight: 700, color: COL.lin, alpha: lenA * (1 - 0.5 * prA) });
    this.info(x, [this.H1('A · B · C — одна и та же нижняя челюсть', '#ffffff'), this.B1('Co–Gn 130 · Co–A 100 · основание черепа — без изменений'), this.S1('геометрическая демонстрация, не прогноз лечения')],
      o1 * smooth((t - T.short11 + 0.2) / 0.4));
  }

  // ---------------------------------------------------------------- 11 LAFH · mandibular plane · facial axis
  s11(x, t, d, c, fade) {
    const a = fade * win(t, 75.2, 82.55, 0.35, 0.3);
    if (a <= 0.003) return;
    const P = (q) => this.proj(d, q);
    const act = (t0, t1) => a * (0.28 + 0.72 * win(t, t0, t1, 0.35, 0.35));
    const show = (t0) => smooth((t - t0) / 0.4);
    this.fh(x, d, c, { alpha: a * 0.7, width: 3, ext: 36 });
    // LAFH: ANS → Menton (not Gn, not Pog)
    const l1 = act(T.ans12, T.mp12 + 0.2) * show(T.ans12);
    this.line(x, P(c.ANS), P(c.Me), { color: COL.ang, width: 5, alpha: l1, progress: show(T.ans12) });
    this.dot(x, P(c.ANS), { alpha: l1, r: 5.5, born: T.ans12 }); this.label(x, P(c.ANS), 'ANS', null, { alpha: l1, dx: 20, dy: -20, size: 36 });
    this.dot(x, P(c.Me), { alpha: l1, r: 5.5, born: T.ans12 + 0.4 }); this.label(x, P(c.Me), 'Me', 'menton', { alpha: l1, dx: 18, dy: 36, size: 36 });
    this.text(x, `${ri(c.LAFH)} мм`, P(c.ANS)[0] + 34, (P(c.ANS)[1] + P(c.Me)[1]) / 2, { size: 46, weight: 700, color: COL.ang, alpha: l1, align: 'left' });
    // mandibular plane Go–Me to anatomical FH
    const l2 = act(T.mp12, T.axis12 + 0.1) * show(T.mp12);
    this.line(x, P(c.Go), P(c.Me), { color: COL.ang, width: 4, alpha: l2, extendA: 60, extendB: 40, progress: show(T.mp12) });
    this.dot(x, P(c.Go), { alpha: l2, r: 5.5, born: T.mp12 }); this.label(x, P(c.Go), 'Go', 'gonion', { alpha: l2, dx: -16, dy: 40, align: 'right', size: 36 });
    const X = [c.Go[0] - (c.Me[0] - c.Go[0]) / (c.Me[1] - c.Go[1]) * (c.Go[1] - c.Po[1]), c.Po[1]];
    if (P(X)[0] > 40) {
      this.arc(x, P(X), P([X[0] + 30, X[1]]), P(c.Me), { radius: 80, color: COL.ang, alpha: l2, progress: show(T.mp12 + 0.3) });
      this.text(x, `${r1(c.MPFH)}°`, P(X)[0] + 130, P(X)[1] + 46, { size: 44, weight: 700, color: COL.ang, alpha: l2, align: 'left' });
    } else this.text(x, `FH / Go–Me ${r1(c.MPFH)}°`, P(c.Go)[0] + 30, P(c.Go)[1] + 70, { size: 44, weight: 700, color: COL.ang, alpha: l2, align: 'left' });
    // facial axis: Ba–N and Pt → constructed Gn (≠ anatomical Gn)
    const l3 = a * show(T.axis12);
    this.line(x, P(c.Ba), P(c.N), { color: COL.plane, width: 3.5, alpha: l3, progress: show(T.axis12) });
    this.line(x, P(c.PTM), P(c.GnC), { color: COL.ang, width: 4.5, alpha: l3, progress: show(T.axis12 + 0.25), glow: 0.3 });
    this.line(x, P(c.N), P(c.GnC), { color: COL.dim, width: 2, alpha: l3 * 0.5, dash: [6, 7] });
    for (const [k, lab, dx, dy, al] of [['Ba', 'Ba', -16, 34, 'right'], ['PTM', 'Pt', 18, -24, 'left'], ['GnC', 'Gn constr.', 20, 40, 'left']]) {
      this.dot(x, P(c[k]), { alpha: l3, r: 5.5, born: T.axis12 }); this.label(x, P(c[k]), lab, null, { alpha: l3, dx, dy, align: al, size: 34 });
    }
    const fa = a * show(T.axis12 + 0.6);
    this.arc(x, P(c.XF), P(c.Ba), P(c.GnC), { radius: 60, color: COL.ang, alpha: fa });
    const q = this.bisect(P(c.XF), P(c.Ba), P(c.GnC), 116);
    this.text(x, `${r1(c.facialAxis)}°`, q[0], q[1], { size: 42, weight: 700, color: COL.ang, alpha: fa });
    const pr = (t0, t1, rows) => this.info(x, rows, a * win(t, t0, t1, 0.3, 0.3));
    pr(T.ans12 + 0.4, T.mp12, [this.H1(`ANS–Me  ${ri(c.LAFH)} мм  ·  Co–A ${ri(c.CoA)} мм`, COL.ang), this.B1('Table V: при Co–A 100 мм → ANS–Me 70–74 мм'), this.S1('оценивается относительно Co–A, а не возраста')]);
    pr(T.mp12 + 0.4, T.axis12, [this.H1(`FH / Go–Me  ${r1(c.MPFH)}°`, COL.ang), this.B1('McNamara 1984: ≈ 25° смешанный · ≈ 22° взрослые'), this.S1('с ростом постепенно уменьшается')]);
    pr(T.axis12 + 0.6, 82.55, [this.H1(`FACIAL AXIS  ${r1(c.facialAxis)}°  (угол)`, COL.ang), this.B1(`норма ≈ 90°  ·  отклонение ${sg(c.facialAxisDev)}°`), this.S1('Gn — построенный, не анатомический · «−» = вертикальный')]);
  }

  // ---------------------------------------------------------------- 12 Pog – N perp
  s12(x, t, d, c, fade) {
    const a = fade * win(t, 82.7, 90.75, 0.35, 0.3);
    if (a <= 0.003) return;
    const P = (q) => this.proj(d, q);
    this.soft(x, d, c, { fill: 0.05 * a, edge: 0.25 * a });
    this.fh(x, d, c, { alpha: a * 0.55, width: 2.5, ext: 36 });
    this.nperp(x, d, c, { alpha: a, y1: c.Me[1] - 14, glow: 0.3 * smooth((t - T.np13) / 0.4), width: 4 });
    const g = a * smooth((t - T.pog13) / 0.35);
    const pg = P(c.Pog), np = P([c.N[0], c.Pog[1]]);
    this.dot(x, pg, { alpha: g, color: COL.lin, born: T.pog13 }); this.label(x, pg, 'Pog', 'pogonion', { alpha: g, dx: -20, dy: 52, align: 'right' });
    this.hdim(x, np[0], pg[0], pg[1] - 44, `${sg(c.PogNperp)} мм`, { alpha: a * smooth((t - T.np13 + 0.1) / 0.4) });
    // do not diagnose micrognathia from Pog–N perp alone: relate to Co–Gn and ANS–Me
    const k = a * smooth((t - T.neg13 - 0.4) / 0.4);
    this.line(x, P(c.Co), P(c.Gn), { color: COL.lin, width: 3.5, alpha: k * 0.85 });
    this.text(x, `Co–Gn ${ri(c.CoGn)}`, P([c.Co[0] + (c.Gn[0] - c.Co[0]) * 0.35, 0])[0], P([0, c.Co[1] + (c.Gn[1] - c.Co[1]) * 0.35])[1] + 50, { size: 38, weight: 700, color: COL.lin, alpha: k });
    this.line(x, P(c.ANS), P(c.Me), { color: COL.ang, width: 3.5, alpha: k * 0.85, dash: [12, 8] });
    this.text(x, `ANS–Me ${ri(c.LAFH)}`, P(c.ANS)[0] - 30, (P(c.ANS)[1] + P(c.Me)[1]) / 2 - 30, { size: 38, weight: 700, color: COL.ang, alpha: k, align: 'right' });
    this.info(x, [this.H1(`Pog – N perp  ${sg(c.PogNperp)} мм`, COL.lin), this.B1('малые −8…−6 · средние −4…0 · большие −2…+2 мм'), this.S1('зависит от размера лица, возраста и вертикали')],
      a * win(t, T.np13 + 0.3, T.neg13 + 0.3, 0.4, 0.3));
    this.info(x, [this.H1('Отрицательное значение ≠ микрогнатия', '#ffffff'), this.B1('сопоставить с Co–Gn и ANS–Me'), this.S1('лицевые размеры — по McNamara 1984')], a * smooth((t - T.neg13 - 0.2) / 0.4));
  }

  // ---------------------------------------------------------------- 13 U1 – A perp
  s13(x, t, d, c, fade) {
    const a = fade * win(t, 90.9, 103.15, 0.35, 0.3);
    if (a <= 0.003) return;
    const P = (q) => this.proj(d, q);
    const jaw = smooth((t - T.tooth15 + 0.3) / 0.4);       // tooth ≠ jaw comparison
    const g = a * smooth((t - T.perp14) / 0.5);
    this.nperp(x, d, c, { alpha: a * (0.4 + 0.6 * jaw), y0: -40, y1: c.Pog[1] - 6, width: 3 + jaw });
    this.dot(x, P(c.A), { alpha: g, color: COL.lin, born: T.perp14 }); this.label(x, P(c.A), 'A', null, { alpha: g, dx: -18, dy: -16, align: 'right' });
    this.line(x, P([c.A[0], c.A[1] + 6]), P([c.A[0], c.tipU[1] - 8]), { color: COL.plane, width: 3.5, alpha: g, dash: [12, 8], progress: smooth((t - T.perp14) / 0.7) });
    this.text(x, 'A-perp ∥ N-perp', P(c.A)[0] - 20, P([0, (c.A[1] + c.tipU[1]) / 2 + 4])[1], { size: 34, weight: 700, color: COL.plane, alpha: g * 0.95, align: 'right' });
    const m = a * smooth((t - T.a14 + 0.1) / 0.4);
    const pu = P(c.U1f), pa = P([c.A[0], c.U1f[1]]);
    const off = c.U1A < 3.5 || c.U1A > 6.5;
    this.dot(x, pu, { alpha: m, r: 6, color: off ? COL.dev : COL.lin, born: T.a14 });
    this.hdim(x, pa[0], pu[0], pu[1], `${r1(c.U1A)} мм`, { color: off ? COL.dev : COL.lin, alpha: m, above: false });
    this.text(x, 'вестибулярная поверхность', pu[0] - 10, pu[1] - 56, { size: 32, weight: 600, color: COL.dim, alpha: m * (1 - jaw), align: 'right' });
    let tag = 'референсное положение', col = COL.lin;
    if (t > U1_KEYS[0][0]) { if (c.U1A > 6.5) { tag = 'резец кпереди'; col = COL.dev; } else if (c.U1A < 3.5) { tag = 'резец кзади'; col = COL.dev; } }
    this.info(x, [this.H1(`U1 – A perp  ${r1(c.U1A)} мм  ·  ${tag}`, col), this.B1('McNamara 1984: 4–6 мм, независимо от возраста'), this.S1('до вестибулярной поверхности, не до края и не угол')],
      a * smooth((t - T.val14) / 0.4) * (1 - jaw));
    if (jaw > 0.003) {   // jaw position (A – N perp) vs tooth position (U1 – A perp)
      const pn = P([c.N[0], c.A[1]]), pA = P(c.A);
      this.hdim(x, pn[0], pA[0], pA[1] - 48, `челюсть ${sg(c.ANperp)}`, { color: COL.plane, alpha: a * jaw, size: 38 });
      this.text(x, `зуб ${r1(c.U1A)}`, pu[0] + 24, pu[1] - 46, { size: 38, weight: 700, color: COL.lin, alpha: a * jaw, align: 'left' });
      this.info(x, [this.H1('Положение зуба ≠ положение челюсти', '#ffffff'), this.B1(`A–N perp ${sg(c.ANperp)} мм  ·  U1–A perp ${r1(c.U1A)} мм`), this.S1('вертикаль U1 — по губе в покое и улыбке')], a * smooth((t - T.diff15) / 0.4));
    }
  }

  // ---------------------------------------------------------------- 14 L1 – A-Pog
  s14(x, t, d, c, fade) {
    const a = fade * win(t, 103.3, 112.2, 0.35, 0.3);
    if (a <= 0.003) return;
    const P = (q) => this.proj(d, q);
    const g = a * smooth((t - T.apog16) / 0.5);
    this.dot(x, P(c.A), { alpha: g, color: COL.plane, born: T.apog16 }); this.label(x, P(c.A), 'A', null, { alpha: g, dx: -18, dy: -16, align: 'right' });
    this.dot(x, P(c.Pog), { alpha: g, color: COL.plane, born: T.apog16 + 0.3 }); this.label(x, P(c.Pog), 'Pog', null, { alpha: g, dx: 20, dy: 30 });
    this.line(x, P(c.A), P(c.Pog), { color: COL.plane, width: 4, alpha: g, extendA: 30, extendB: 30, progress: smooth((t - T.apog16) / 0.7) });
    // the reference line itself moves with the jaws (A–Pog of the A and C vertical states)
    const sh = a * win(t, T.shift16 - 0.1, 112.2, 0.4, 0.3);
    if (sh > 0) for (const [S, k] of [[this.cephOf(ST.V85), 'A'], [this.cephOf(ST.V55), 'C']]) {
      this.line(x, P(S.A), P(S.Pog), { color: '#ffffff', width: 3, alpha: sh * 0.75, dash: [10, 8], extendA: 30, extendB: 30 });
      const e = P([S.A[0] + (S.Pog[0] - S.A[0]) * 0.72, S.A[1] + (S.Pog[1] - S.A[1]) * 0.72]); this.text(x, `${k}: ANS–Me ${ri(S.LAFH)}`, e[0] + (k === 'A' ? -24 : 24), e[1], { size: 32, weight: 700, color: COL.ang, alpha: sh, align: k === 'A' ? 'right' : 'left' });
    }
    const m = a * smooth((t - T.apog16 - 0.6) / 0.4);
    const A = c.A, B = c.Pog, dv = [B[0] - A[0], B[1] - A[1]], L = Math.hypot(...dv), u = [dv[0] / L, dv[1] / L];
    const s = (c.L1f[0] - A[0]) * u[0] + (c.L1f[1] - A[1]) * u[1], foot = [A[0] + u[0] * s, A[1] + u[1] * s];
    const off = c.L1APog < 0.5 || c.L1APog > 3.5;
    const col = off ? COL.dev : COL.lin;
    this.line(x, P(foot), P(c.L1f), { color: col, width: 4, alpha: m });
    this.dot(x, P(c.L1f), { alpha: m, r: 6, color: col });
    this.text(x, `${sg(c.L1APog)} мм`, P(c.L1f)[0] + 28, P(c.L1f)[1] + 8, { size: 46, weight: 700, color: col, alpha: m, align: 'left' });
    const comp = t > L1_KEYS[0][0] && c.L1APog > 3.5;
    this.info(x, [this.H1(comp ? `L1 – A-Pog  ${sg(c.L1APog)} мм  ·  компенсация` : `L1 – A-Pog  ${sg(c.L1APog)} мм`, comp ? COL.dev : COL.lin), this.B1('McNamara 1984: +1…+3 мм'), this.S1('норматив — не критерий возможности перемещения')],
      a * smooth((t - T.val16) / 0.4) * (1 - smooth((t - T.shift16 + 0.1) / 0.3)));
    this.info(x, [this.H1('Референсная линия тоже смещается', '#ffffff'), this.B1('A–Pog меняется вместе с положением челюстей'), this.S1('оценивать вместе со скелетной схемой')], sh);
  }

  // ---------------------------------------------------------------- 15 vertical incisor position
  s15(x, t, d, c, fade) {
    const a = fade * win(t, 112.35, 119.95, 0.35, 0.3);
    if (a <= 0.003) return;
    const P = (q) => this.proj(d, q);
    const s = c.soft;
    const e = a * win(t, T.exp17 - 0.1, T.ob17 + 0.1, 0.35, 0.3);
    this.soft(x, d, c, { fill: 0.1 * Math.max(e, 0.4 * a), edge: 0.8 * Math.max(e, 0.35 * a) });
    if (e > 0) {
      const st = P(s.sto), tip = P(c.tipU);
      this.line(x, [tip[0] - 80, st[1]], [st[0] + 30, st[1]], { color: COL.soft, width: 3, alpha: e, dash: [8, 6] });
      this.line(x, [tip[0] - 80, tip[1]], [tip[0] + 24, tip[1]], { color: COL.ang, width: 3, alpha: e, dash: [8, 6] });
      this.line(x, [tip[0] - 70, st[1]], [tip[0] - 70, tip[1]], { color: COL.ang, width: 4, alpha: e });
      this.text(x, `${r1(c.exposure)} мм`, tip[0] - 88, (st[1] + tip[1]) / 2, { size: 44, weight: 700, color: COL.ang, alpha: e, align: 'right' });
      this.info(x, [this.H1(`Экспозиция U1  ${r1(c.exposure)} мм`, COL.ang), this.B1('≈ 2–3 мм ниже верхней губы в покое'), this.S1('клинический осмотр точнее ТРГ (McNamara 1984)')], e);
    }
    const o = a * win(t, T.ob17 - 0.1, 119.95, 0.35, 0.3);
    if (o > 0) {
      const tu = P(c.tipU), tl = P(c.tipL);
      this.line(x, [tl[0] + 40, tu[1]], [tu[0] + 80, tu[1]], { color: COL.ang, width: 3, alpha: o, dash: [7, 6] });
      this.line(x, [tl[0] - 60, tl[1]], [tu[0] + 80, tl[1]], { color: COL.ang, width: 3, alpha: o, dash: [7, 6] });
      this.line(x, [tu[0] + 70, tu[1]], [tu[0] + 70, tl[1]], { color: COL.ang, width: 4, alpha: o });
      this.text(x, `OB ${r1(c.overbite)} мм`, tu[0] + 90, (tu[1] + tl[1]) / 2, { size: 40, weight: 700, color: COL.ang, alpha: o, align: 'left' });
      const iu = win(t, V16_KEYS[1][0] - 0.3, V16_KEYS[3][0], 0.25, 0.25) * a, il = win(t, V16_KEYS[4][0] - 0.3, V16_KEYS[6][0], 0.25, 0.25) * a;
      if (iu > 0) { const p = P([c.tipU[0] + 4, c.tipU[1] + 14]); this.line(x, [p[0] + 44, p[1] + 64], [p[0] + 44, p[1] - 10], { color: COL.ang, width: 5, alpha: iu }); this.arrowHead(x, [p[0] + 44, p[1] - 24], [p[0] + 44, p[1] + 64], { color: COL.ang, alpha: iu, size: 18 }); this.text(x, 'интрузия U1', p[0] + 70, p[1] - 36, { size: 36, weight: 700, color: COL.ang, alpha: iu, align: 'left' }); }
      if (il > 0) { const p = P([c.tipL[0] - 6, c.tipL[1] - 16]); this.line(x, [p[0] - 76, p[1] - 74], [p[0] - 76, p[1] + 10], { color: COL.ang, width: 5, alpha: il }); this.arrowHead(x, [p[0] - 76, p[1] + 24], [p[0] - 76, p[1] - 74], { color: COL.ang, alpha: il, size: 18 }); this.text(x, 'интрузия L1', p[0] - 96, p[1] + 34, { size: 36, weight: 700, color: COL.ang, alpha: il, align: 'right' }); }
    }
    const f = a * smooth((t - T.op17) / 0.45);
    this.line(x, P(c.m6), P(c.p4), { color: COL.plane, width: 4, alpha: f, extendA: 40, extendB: 260, progress: smooth((t - T.op17) / 0.7) });
    {
      const fl = a * smooth((t - T.op17 - 0.5) / 0.4);
      const A = c.m6, dv = [c.p4[0] - A[0], c.p4[1] - A[1]], L = Math.hypot(...dv), u = [dv[0] / L, dv[1] / L];
      const s2 = (c.tipL[0] - A[0]) * u[0] + (c.tipL[1] - A[1]) * u[1], foot = [A[0] + u[0] * s2, A[1] + u[1] * s2];
      const dd = (c.tipL[1] - foot[1]) >= 0 ? Math.hypot(c.tipL[0] - foot[0], c.tipL[1] - foot[1]) : -Math.hypot(c.tipL[0] - foot[0], c.tipL[1] - foot[1]);
      this.line(x, P(foot), P(c.tipL), { color: COL.ang, width: 3.5, alpha: fl });
      this.dot(x, P(c.tipL), { r: 5.5, alpha: fl, color: COL.ang });
      this.text(x, `L1 ↔ FOP ${sg(dd)} мм`, P(c.tipL)[0] + 40, P(c.tipL)[1] + 120, { size: 38, weight: 700, color: COL.ang, alpha: fl * (1 - win(t, V16_KEYS[4][0] - 0.3, V16_KEYS[6][0], 0.25, 0.25)), align: 'left' });
    }
    this.info(x, [this.H1('Нет единого «целевого» положения L1', '#ffffff'), this.B1('FOP · исходный overbite · вертикаль зубных рядов'), this.S1('интрузия / экструзия — по ANS–Me относительно Co–A')],
      a * win(t, T.ob17 + 0.15, 119.95, 0.35, 0.3));
  }

  // ---------------------------------------------------------------- 16 airway — midsagittal soft-tissue section
  s16(x, t, d, c, fade) {
    const a = win(t, 120.1, 128.95, 0.45, 0.35);   // not × layer alpha: the skull is dimmed on purpose here
    if (a <= 0.003) return;
    const P = (q) => this.proj(d, q);
    const aw = this.airwayOf(c);
    const S = this.sectionOf(c, aw);
    const s0 = a * smooth((t - 120.4) / 0.7);
    const fillPoly = (pts, fill, fa, stroke = null, w = 2.5, sa = 1) => {
      const q = pts.map(P);
      x.save(); x.beginPath(); this.smoothPath(x, q.concat([q[0]])); x.closePath();
      x.globalAlpha = s0 * fa; x.fillStyle = fill; x.fill();
      if (stroke) { x.globalAlpha = s0 * sa; x.strokeStyle = stroke; x.lineWidth = w; x.stroke(); }
      x.restore();
    };
    // air spaces (nasal cavity → nasopharynx → oropharynx) — cool translucent tint
    fillPoly(S.nasal, '#7fc4ff', 0.2, 'rgba(160,210,255,0.7)', 2, 0.6);
    fillPoly(S.naso, '#7fc4ff', 0.3);
    fillPoly(S.oro, '#7fc4ff', 0.3);
    // soft tissues — muscle
    fillPoly(S.wallT, '#c9706a', 0.62, '#f0b0a6', 2.5, 0.9);
    fillPoly(S.tongue, '#d27a72', 0.66, '#f4b8ae', 2.5, 0.95);
    fillPoly(aw.velum, '#d9837a', 0.8, '#ffc4ba', 2.5, 1);
    // hard palate (bone, cut surface)
    fillPoly(S.palate, '#efe2c8', 0.9, '#ffffff', 2, 0.8);
    const lab = (txt, p, dx, dy, al = 'left', col = '#ffffff', at = 0) => this.text(x, txt, P(p)[0] + dx, P(p)[1] + dy, { size: 32, weight: 700, color: col, alpha: s0 * smooth((t - 120.6 - at) / 0.4), align: al });
    lab('полость носа', S.lNasal, 0, -18, 'center', '#cfe8ff', 0);
    lab('носоглотка', S.lNaso, 0, 0, 'right', '#cfe8ff', 0.15);
    lab('твёрдое нёбо', S.lPal, 40, -36, 'center', '#fff3dc', 0.3);
    lab('мягкое нёбо', aw.velum[8], 26, -16, 'left', '#ffd6cf', 0.45);
    lab('язычок', aw.velum[20], 18, 30, 'left', '#ffd6cf', 0.6);
    lab('язык', S.lTongue, 0, 0, 'center', '#ffd6cf', 0.75);
    lab('корень языка', aw.tongue[aw.tongue.length - 1], 18, 34, 'left', '#ffd6cf', 0.9);
    lab('ротоглотка', S.lOro, 0, 40, 'right', '#cfe8ff', 1.05);
    lab('задняя стенка', S.lWall, -18, -20, 'right', '#ffd6cf', 1.2); lab('глотки', S.lWall, -18, 20, 'right', '#ffd6cf', 1.2);
    // measurements (McNamara 1984)
    const u = a * smooth((t - T.up18) / 0.4) * (1 - 0.6 * smooth((t - T.lo18 - 1.0) / 0.3));
    if (u > 0) {
      this.line(x, P(aw.upP), P(aw.upQ), { color: COL.lin, width: 5, alpha: u, glow: 0.4 }); this.dot(x, P(aw.upP), { r: 6, alpha: u, color: COL.lin, born: T.up18 }); this.dot(x, P(aw.upQ), { r: 6, alpha: u, color: COL.lin, born: T.up18 });
      this.text(x, `${r1(aw.upper)} мм`, (P(aw.upP)[0] + P(aw.upQ)[0]) / 2, P(aw.upP)[1] - 44, { size: 46, weight: 700, color: COL.lin, alpha: u });
    }
    const l = a * smooth((t - T.lo18 - 1.0) / 0.4);
    if (l > 0 && aw.loP) {
      this.line(x, P(aw.loP), P(aw.loQ), { color: COL.lin, width: 5, alpha: l, glow: 0.4 }); this.dot(x, P(aw.loP), { r: 6, alpha: l, color: COL.lin, born: T.lo18 + 1 }); this.dot(x, P(aw.loQ), { r: 6, alpha: l, color: COL.lin, born: T.lo18 + 1 });
      this.text(x, `${r1(aw.lower)} мм`, P(aw.loP)[0] + 30, P(aw.loP)[1] + 52, { size: 46, weight: 700, color: COL.lin, alpha: l, align: 'left' });
      this.line(x, P(c.Go), P([c.Go[0] + (c.Me[0] - c.Go[0]) * 0.45, c.Go[1] + (c.Me[1] - c.Go[1]) * 0.45]), { color: '#ffffff', width: 2.5, alpha: l * 0.7, dash: [8, 7], extendA: 40 });
    }
    this.info(x, [this.H1(`Upper pharynx  ${r1(aw.upper)} мм`, COL.lin), this.B1('Ann Arbor, взрослые: в среднем ≈ 17,4 мм'), this.S1('≤ 5 мм — лишь индикатор; диагноз ставит ЛОР')], a * win(t, T.up18 + 0.3, T.lo18 + 1.0, 0.35, 0.3));
    this.info(x, [this.H1(`Lower pharynx  ${r1(aw.lower)} мм`, COL.lin), this.B1('McNamara 1984: в среднем 10–12 мм'), this.S1('> 15 мм — оценить положение языка и миндалины')], a * win(t, T.lo18 + 1.1, T.d2_18 + 0.2, 0.35, 0.3));
    this.info(x, [this.H1('Боковая ТРГ — 2D-проекция 3D-пространства', '#ffffff'), this.B1('апноэ и функцию дыхания по ней не диагностируют'), this.S1('нормы 10 / 15 мм — не универсальные границы')], a * smooth((t - T.d2_18 - 0.4) / 0.4));
  }
  airwayOf(c) { if (!c._aw) c._aw = airway(c); return c._aw; }
  /** schematic midsagittal soft-tissue section built on the measured landmarks / Z-Anatomy contours (film mm) */
  sectionOf(c, aw) {
    if (c._sec) return c._sec;
    const ANS = c.ANS, PNS = c.PNS, wall = aw.wall, tg = aw.tongue, vel = aw.velum;
    const nVel = vel.length / 2;                                 // first half = nasal (posterior) surface PNS → tip
    const velN = vel.slice(0, nVel), tip = vel[nVel - 1];
    const wallAt = (y) => { for (let i = 0; i < wall.length - 1; i++) if ((wall[i][1] - y) * (wall[i + 1][1] - y) <= 0) { const f = (y - wall[i][1]) / (wall[i + 1][1] - wall[i][1]); return [wall[i][0] + f * (wall[i + 1][0] - wall[i][0]), y]; } return wall[wall.length - 1]; };
    const wallSeg = (y0, y1) => wall.filter((p) => p[1] <= y0 && p[1] >= y1);
    const roof = [PNS[0] - 9, PNS[1] + 20], top = [wall[0][0] + 6, wall[0][1] + 7];
    const palate = [[ANS[0] - 1, ANS[1] + 1.5], [ANS[0] - 20, ANS[1] - 0.5], [PNS[0] + 14, PNS[1] + 3.5], [PNS[0], PNS[1] + 1.5], [PNS[0] + 2, PNS[1] - 3.5],
      [PNS[0] + 16, PNS[1] - 6.5], [ANS[0] - 22, ANS[1] - 8.5], [ANS[0] - 8, ANS[1] - 7], [ANS[0] - 2, ANS[1] - 3]];
    const nasal = [[ANS[0] - 2, ANS[1] + 3], [PNS[0] + 2, PNS[1] + 3.5], roof, [PNS[0] + 2, PNS[1] + 33], [PNS[0] + 24, PNS[1] + 38], [ANS[0] - 22, ANS[1] + 38], [ANS[0] - 6, ANS[1] + 31], [ANS[0] - 2, ANS[1] + 14]];
    const naso = [PNS, roof, top].concat(wallSeg(top[1], tip[1] - 1)).concat([wallAt(tip[1])]).concat(velN.slice().reverse());
    const tb = tg[tg.length - 1];
    const oro = [tip, wallAt(tip[1])].concat(wallSeg(tip[1], tb[1] - 4)).concat([wallAt(tb[1] - 4), [tb[0] - 1, tb[1] - 4]]).concat(tg.slice().reverse()).concat([[tip[0] + 5, tip[1] + 1]]);
    const wallT = wall.slice(1).concat(wall.slice(1).reverse().map((p, i) => [p[0] - 9 - 2 * Math.sin(i / 6), p[1]]));
    const tongue = tg.concat([[tb[0] + 8, tb[1] - 6], [-30, -112], [-14, -108], [0, -100], [4, -92], [6, -84], [2, -77], [-10, -72.5], [-26, -73], [-40, -78], [tg[0][0] + 3, tg[0][1] + 4]]);
    return (c._sec = {
      palate, nasal, naso, oro, wallT, tongue,
      lNasal: [(ANS[0] + PNS[0]) / 2, PNS[1] + 22], lNaso: [(PNS[0] + wall[2][0]) / 2 - 2, wall[2][1] - 4], lPal: [(ANS[0] + PNS[0]) / 2, (ANS[1] + PNS[1]) / 2 - 4],
      lTongue: [-22, -88], lOro: [wallAt(-108)[0] + 13, -108], lWall: [wall[16][0] - 11, wall[16][1]],
    });
  }

  // ---------------------------------------------------------------- 17 clinical conclusion on the complete model
  s17(x, t, d, c, fade) {
    const a = fade * win(t, 129.15, 141.75, 0.45, 0.35);
    if (a <= 0.003) return;
    const P = (q) => this.proj(d, q);
    const CAT = [
      [T.size19, 'РАЗМЕРЫ ЧЕЛЮСТЕЙ', 'Co–A · Co–Gn · differential', COL.lin],
      [T.pos19, 'ПРОСТРАНСТВЕННОЕ ПОЛОЖЕНИЕ', 'A и Pog относительно N-perp', COL.plane],
      [T.vert19, 'ВЕРТИКАЛЬНЫЕ ПРОПОРЦИИ', 'ANS–Me · FH / Go–Me · facial axis', COL.ang],
      [T.comp19, 'ЗУБОАЛЬВЕОЛЯРНАЯ КОМПЕНСАЦИЯ', 'U1–A perp · L1–A-Pog', '#ffffff'],
    ];
    const end = T.plan19 - 0.3;
    const k = (i) => a * win(t, CAT[i][0] - 0.15, (i < 3 ? CAT[i + 1][0] - 0.1 : end), 0.3, 0.3);
    this.soft(x, d, c, { fill: 0.1 * a, edge: 0.45 * a });
    CAT.forEach(([, h, sub, col], i) => {
      const g = k(i); if (g <= 0.003) return;
      this.text(x, h, 540, 296, { size: 56, weight: 700, color: col, alpha: g, maxW: 980 });
      this.text(x, sub, 540, 358, { size: 34, weight: 600, color: '#dfe6f1', alpha: g });
    });
    const g0 = k(0);
    if (g0 > 0) { this.line(x, P(c.Co), P(c.A), { color: COL.lin, width: 4.5, alpha: g0 }); this.line(x, P(c.Co), P(c.Gn), { color: COL.lin, width: 4.5, alpha: g0 }); for (const q of [c.Co, c.A, c.Gn]) this.dot(x, P(q), { r: 5.5, alpha: g0, color: COL.lin }); }
    const g1 = k(1);
    if (g1 > 0) { this.fh(x, d, c, { alpha: g1 * 0.8, width: 3 }); this.nperp(x, d, c, { alpha: g1, width: 4 }); for (const q of [c.A, c.Pog]) { const pq = P(q), pn = P([c.N[0], q[1]]); this.line(x, pn, pq, { color: COL.lin, width: 4, alpha: g1 }); this.dot(x, pq, { r: 5.5, alpha: g1, color: COL.lin }); } }
    const g2 = k(2);
    if (g2 > 0) { this.line(x, P(c.ANS), P(c.Me), { color: COL.ang, width: 4.5, alpha: g2 }); this.line(x, P(c.Go), P(c.Me), { color: COL.ang, width: 4, alpha: g2, extendA: 30 }); this.line(x, P(c.PTM), P(c.GnC), { color: COL.ang, width: 3.5, alpha: g2 * 0.8 }); }
    const g3 = k(3);
    if (g3 > 0) {
      this.line(x, P([c.A[0], c.A[1] + 4]), P([c.A[0], c.tipU[1] - 4]), { color: COL.plane, width: 3, alpha: g3, dash: [8, 6] });
      this.line(x, P(c.A), P(c.Pog), { color: COL.plane, width: 3, alpha: g3 });
      x.save(); x.globalAlpha = g3; x.strokeStyle = '#ffffff'; x.lineWidth = 3; const pc = P([(c.tipU[0] + c.tipL[0]) / 2 - 1, (c.tipU[1] + c.tipL[1]) / 2 + 2]);
      x.beginPath(); x.arc(pc[0], pc[1], 56, 0, Math.PI * 2); x.stroke(); x.restore();
    }
    const n = a * smooth((t - T.plan19 + 0.2) / 0.4);
    this.text(x, 'НОРМАТИВ ≠ ПЛАН ЛЕЧЕНИЯ', 540, 300, { size: 66, weight: 700, alpha: n, maxW: 1000 });
    this.info(x, [this.H1('сначала понимание, потом цифры', COL.lin), this.B1('нормы зависят от выборки, размера лица'), this.S1('и увеличения ТРГ (≈ 8 %): не смешивать с КЛКТ 1:1')], a * smooth((t - T.num19) / 0.4));
  }

  // ---------------------------------------------------------------- 18 question for the audience
  s18(x, t) {
    const q = win(t, 141.95, 146.3, 0.4, 0.3);
    if (q <= 0.003) return;
    this.text(x, 'КАКОЙ ТРГ-АНАЛИЗ', 540, 560, { size: 74, weight: 700, alpha: smooth((t - T.which20 + 0.15) / 0.4) * q });
    this.text(x, 'РАЗОБРАТЬ СЛЕДУЮЩИМ?', 540, 652, { size: 74, weight: 700, alpha: smooth((t - T.which20 - 0.1) / 0.4) * q, maxW: 1000 });
    ['STEINER?', 'RICKETTS?', 'JARABAK?', 'TWEED?'].forEach((s, i) => {
      const t0 = T.next20 + i * 0.3, ga = smooth((t - t0) / 0.35) * q, rise = (1 - easeOut((t - t0) / 0.5)) * 24;
      const cx = i % 2 ? 768 : 312, y = 850 + Math.floor(i / 2) * 140 + rise, w = 410, h = 100;
      x.save(); x.globalAlpha = ga * 0.92; x.fillStyle = 'rgba(18,32,52,0.92)'; x.strokeStyle = 'rgba(201,212,230,0.6)'; x.lineWidth = 2.5;
      x.beginPath(); x.roundRect(cx - w / 2, y - h / 2, w, h, 50); x.fill(); x.stroke(); x.restore();
      this.text(x, s, cx, y + 2, { size: 44, weight: 700, alpha: ga, spacing: 2 });
    });
    const n = smooth((t - T.next20 - 0.6) / 0.6) * q;
    this.text(x, 'Напишите в комментариях', 540, 1190, { size: 38, weight: 600, color: COL.dim, alpha: n });
    this.text(x, 'Череп: Z-Anatomy / BodyParts3D · CC BY-SA 4.0', 540, 1300, { size: 30, weight: 500, color: COL.dim, alpha: n * 0.7 });
    this.text(x, 'McNamara JA Jr. Am J Orthod 1984;86:449–469', 540, 1344, { size: 30, weight: 500, color: COL.dim, alpha: n * 0.7 });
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

  /** Reels cover: the two hook profiles (same Co–Gn 130 mm, different chin projection) + titles */
  renderCover() {
    this.renderTime(unwarp(5.6));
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
      this.dot(x, P(c.Co), { r: 7, color: COL.lin }); this.dot(x, P(c.Gn), { r: 7, color: COL.lin });
      const m = P([c.Co[0] + (c.Gn[0] - c.Co[0]) * 0.42, c.Co[1] + (c.Gn[1] - c.Co[1]) * 0.42]);
      const lab = `Co–Gn = ${ri(c.CoGn)} мм`, lw = this.tw(lab, 46, 700);
      x.save(); x.globalAlpha = 0.82; x.fillStyle = 'rgba(12,22,38,1)'; x.beginPath(); x.roundRect(m[0] - 40 - lw / 2 - 20, m[1] - 44 - 36, lw + 40, 72, 36); x.fill(); x.restore();
      this.text(x, lab, m[0] - 40, m[1] - 44, { size: 46, weight: 700, color: COL.lin });
      this.nperp(x, d, c, { alpha: 0.85, y0: 10, y1: c.Me[1] - 8, width: 3.5 });
      this.dot(x, P(c.Pog), { r: 9, color: COL.dev });
    }
    drawTopLabel(x, 1);
    this.text(x, 'McNAMARA', 540, 300, { size: 108, weight: 800, spacing: 6 });
    this.text(x, 'ОДИНАКОВАЯ ДЛИНА.', 540, 1560, { size: 80, weight: 700, color: '#ffffff' });
    this.text(x, 'РАЗНЫЕ ПРОФИЛИ.', 540, 1652, { size: 80, weight: 700, color: COL.dev });
    return this.out;
  }

  grab(type = 'image/jpeg', q = 0.95) { return this.out.toDataURL(type, q); }
}
