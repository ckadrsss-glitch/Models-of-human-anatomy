// ============================================================================
//  Film renderer — «CK BIOMECHANICS · FIRST vs SECOND PREMOLAR EXTRACTIONS» (1080×1920, 61 s)
//  Three.js scene (Z-Anatomy dentition and skull, steel appliance) rendered into panels + 2D overlay
//  (vectors, trajectories, kinetic typography, guide card, brand) composited into one canvas.
// ============================================================================
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BRAND, backgroundCanvas, drawOutro } from './brand.js';
import { DURATION, ANIM_DURATION, FPS, OUTRO_T0, SC, WD, GUIDE, GUIDE_LEN, FAC, KIMT, KLEN, toAnim, V2, clamp01, smooth, smoother, lerp, ramp, win, easeOutBack } from './timeline.js';
import { MODELS, poseAt, stageOf, applyPose, plan, distribution, V, tooth } from './model.js';
import { SKULL_POSES, skullToothPose, KIM_STATES, kimToothPose } from './skullpose.js';
import { CONTOURS } from './contours.js';
import { loadDentition, Dentition, COL } from './dentition.js';
import { loadSkullGeometry, createSkull } from './skull.js';
import { ceph, PATTERNS, warp2 } from './morph.js';

const W = BRAND.width, H = BRAND.height;
const F = 'Montserrat, system-ui, sans-serif';
const DEG = Math.PI / 180;
const TOP = { text: 'CK BIOMECHANICS', font: '500 28px Inter, "Helvetica Neue", Arial, sans-serif', color: '#eef2f7', baseline: 212.5, spacing: 10.4 };
const V_DOLI = PATTERNS.find((p) => p.key === 'vertical').v;

// panel rectangles (output px)
const PANEL = {
  top: { x: 0, y: 290, w: W, h: 650 },
  bot: { x: 0, y: 950, w: W, h: 650 },
  occU: { x: 0, y: 440, w: W, h: 540 },
  occL: { x: 0, y: 1000, w: W, h: 540 },
  full: { x: 0, y: 0, w: W, h: H },
};

// ------------------------------------------------------------------ helpers
const hexA = (hex, a) => { const c = new THREE.Color(hex); return `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`; };

export class Film {
  constructor() {
    this.duration = DURATION; this.fps = FPS;
    this.out = document.createElement('canvas'); this.out.width = W; this.out.height = H;
    this.ctx = this.out.getContext('2d');
  }

  async init() {
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(1); r.setSize(W, H, false);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.setClearColor(0x000000, 0);
    r.autoClear = false;
    const sc = this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r);
    sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    sc.environmentIntensity = 0.7;
    // cameras: perspective (dental panels), orthographic (skull)
    this.cams = {};
    for (const k of ['top', 'bot', 'occU', 'occL', 'full']) this.cams[k] = new THREE.PerspectiveCamera(22, PANEL[k].w / PANEL[k].h, 5, 3000);
    this.ortho = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 1, 5000);
    for (const c of [...Object.values(this.cams), this.ortho]) {
      sc.add(c);
      const lights = new THREE.Group(); c.add(lights);
      const add = (col, i, p) => { const L = new THREE.DirectionalLight(col, i); L.position.set(...p); L.target = c; lights.add(L); };
      add(0xfff3e6, 3.0, [-120, 200, 220]);    // key
      add(0xdfe8ff, 1.1, [220, -40, 160]);     // fill
      add(0x8fe4ff, 3.2, [140, 160, -260]);    // rim
      add(0x8fc4ff, 1.8, [-200, -40, -220]);   // rim 2
      add(0xffffff, 0.9, [0, 40, 300]);        // front
      c.userData.lights = lights;
    }
    sc.add(new THREE.HemisphereLight(0xdfe8ff, 0x1a1410, 0.25));

    this.dd = await loadDentition('assets/dentition');
    this.dent = {
      A: new Dentition(this.dd), B: new Dentition(this.dd),
      O: new Dentition(this.dd),
      S: new Dentition(this.dd, { warp: true, brackets: false, ghosts: true }),
    };
    for (const d of Object.values(this.dent)) { sc.add(d.root); d.root.visible = false; }
    const skullGeo = await loadSkullGeometry('assets/skull');
    this.skull = createSkull(skullGeo); sc.add(this.skull.group); this.skull.group.visible = false;
    this.skull.mats.forEach((m) => { m.depthWrite = true; });
    await Promise.all([
      document.fonts.load(`800 60px ${F}`), document.fonts.load(`700 60px ${F}`), document.fonts.load(`600 30px ${F}`),
      document.fonts.load(`500 30px ${F}`), document.fonts.load('500 28px Inter'),
    ]);
    this._ceph = new Map();
    for (const t of [0.5, 8, 15, 23, 27, 31, 38, 45, 52, 58, 64]) this.renderTime(t);   // compile programs once
  }

  cephOf(v) { const k = v.toFixed(4); if (!this._ceph.has(k)) this._ceph.set(k, ceph(v)); return this._ceph.get(k); }

  // ------------------------------------------------------------------ frame
  renderFrame(i) { return this.renderTime(i / FPS); }
  grab(type = 'image/jpeg', q = 0.95) { return this.out.toDataURL(type, q); }

  /** tOut = output (video) time → animation time through the narration warp */
  renderTime(tOut) {
    tOut = Math.min(Math.max(tOut, 0), DURATION - 1e-6);
    let t = Math.min(Math.max(toAnim(tOut), 0), ANIM_DURATION - 1e-6);
    this.t = t;
    const x = this.ctx;
    x.globalAlpha = 1; x.drawImage(backgroundCanvas(), 0, 0);
    this.renderer.setScissorTest(false);
    this.renderer.clear();
    this.panels = {};
    if (t < SC.principle[1]) this.sceneDual(t, x);
    else if (t < SC.guide[1]) this.sceneGuide(t, x);
    else if (t < SC.factors[1]) this.sceneSkull(t, x);
    else if (t < SC.kim[1]) this.sceneKim(t, x);
    else if (t < SC.resolve[1]) this.sceneDual(t, x);
    else if (SC.ask && t >= SC.ask[0]) this.sceneAsk(t, x);
    else this.sceneSheet(t, x);
    this.drawTop(x, 1 - ramp(t, OUTRO_T0, OUTRO_T0 + 0.6));
    if (t >= OUTRO_T0) drawOutro(x, t - OUTRO_T0);
    return this.out;
  }

  // ------------------------------------------------------------------ 3D panel rendering
  /** render the given dentitions into rect with camera cam; returns a projector */
  renderPanel(key, cam, rect, objects, { clear = true } = {}) {
    const r = this.renderer, sc = this.scene;
    for (const d of Object.values(this.dent)) d.root.visible = false;
    this.skull.group.visible = false;
    for (const o of objects) o.visible = true;
    for (const c of [...Object.values(this.cams), this.ortho]) c.userData.lights.visible = c === cam;
    sc.updateMatrixWorld();
    const y = H - rect.y - rect.h;
    r.setViewport(rect.x, y, rect.w, rect.h); r.setScissor(rect.x, y, rect.w, rect.h); r.setScissorTest(true);
    if (clear) r.clear();
    r.render(sc, cam);
    r.setScissorTest(false);
    const proj = (p) => { const v = new THREE.Vector3(...p).project(cam); return [rect.x + (v.x + 1) / 2 * rect.w, rect.y + (1 - v.y) / 2 * rect.h, v.z]; };
    this.panels[key] = { cam, rect, proj };
    return proj;
  }
  composite(x, alpha = 1) {
    if (alpha <= 0.002) return;
    x.save(); x.globalAlpha = alpha; x.drawImage(this.renderer.domElement, 0, 0); x.restore();
  }
  lookCam(cam, target, az, el, dist, roll = 0) {
    const dir = [Math.sin(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), Math.cos(az * DEG) * Math.cos(el * DEG)];
    cam.position.set(target[0] + dir[0] * dist, target[1] + dir[1] * dist, target[2] + dir[2] * dist);
    cam.up.set(0, 1, 0);
    cam.lookAt(target[0], target[1], target[2]);
    if (roll) cam.rotateZ(roll * DEG);
    cam.updateProjectionMatrix();
  }

  // ================================================================== scenes 01 / 02 / 06 — two lateral models
  sceneDual(t, x) {
    const A = this.dent.A, B = this.dent.B;
    const inHook = t < SC.hook[1], inPrin = t >= SC.principle[0] && t < SC.principle[1], inRes = t >= SC.resolve[0];
    // treatment progress / extraction per model
    let uA = 0, uB = 0, eA = 0, eB = 0, gA = 0, gB = 0, redA = 1, redB = 1, dimA = 0, dimB = 0;
    if (inHook) { redA = redB = 0.75 + 0.25 * Math.sin(t * 5); }
    // V2 hook: neutral models first ("same crowding · same extractions?"), the different premolars light up on "not necessarily"
    if (inHook && V2) { const rv = ramp(t, WD.hNot - 0.05, WD.hNot + 0.2); redA = redB = rv * (0.8 + 0.2 * Math.sin(t * 6)); }
    if (inPrin) {
      eA = ramp(t, 5.5, 6.3); uA = smoother((t - 6.3) / 2.6); gA = ramp(t, 6.4, 6.9);
      eB = ramp(t, 9.45, 10.2); uB = smoother((t - 10.2) / 2.7); gB = ramp(t, 10.3, 10.8);
      redA = 1 - eA; redB = 1 - eB;
      dimB = 0.8 * (1 - ramp(t, 8.9, 9.4)); dimA = 0.8 * ramp(t, 8.9, 9.4) * (1 - ramp(t, 12.9, 13.4));
    }
    if (inRes) {
      // resolution: both models again from the same start — removal, then closure side by side
      eA = eB = ramp(t, SC.resolve[0] + 0.6, SC.resolve[0] + 1.3); redA = redB = 1 - eA;
      uA = uB = smoother((t - (SC.resolve[0] + 1.4)) / 3.4); gA = gB = ramp(t, SC.resolve[0] + 1.5, SC.resolve[0] + 2.0);
    }
    const open = 3.2;
    const camT = [-11, -73.5, 70.5];
    let zoom = inHook ? lerp(1.06, 1.0, smooth(t / 5)) : 1.0;
    let az = inHook ? -50 + 4 * smooth(t / 5) : -46;
    if (inHook && V2) {
      // dynamic camera: push-out + orbit on the opening line, punch-in on "not necessarily", settle on the question
      zoom = lerp(1.22, 1.03, smoother(t / WD.hNot)) - 0.05 * Math.exp(-(((t - WD.hNot - 0.12) / 0.22) ** 2)) - 0.03 * ramp(t, WD.hWhich, SC.hook[1]);
      az = lerp(-60, -47, smoother(t / WD.hNot)) + 1.5 * ramp(t, WD.hNot, SC.hook[1]);
    }
    const dist = 182 * zoom;
    this.lookCam(this.cams.top, camT, az, 6, dist);
    this.lookCam(this.cams.bot, camT, az, 6, dist);
    A.set({ model: MODELS.m4, u: uA, ext: eA, red: redA, ghost: gA * 0.85, open, dim: dimA });
    B.set({ model: MODELS.m5, u: uB, ext: eB, red: redB, ghost: gB * 0.85, open, dim: dimB });
    const pA = this.renderPanel('top', this.cams.top, PANEL.top, [A.root]);
    const pB = this.renderPanel('bot', this.cams.bot, PANEL.bot, [B.root], { clear: false });
    // fade the 3D in at the very start? (first frame must be strong → no fade); fade out into the guide / sheet
    let a3 = 1;
    if (t > SC.principle[1] - 0.25 && t < SC.principle[1]) a3 = 1 - ramp(t, SC.principle[1] - 0.25, SC.principle[1]);
    if (inRes) a3 = ramp(t, SC.resolve[0], SC.resolve[0] + 0.3) * (1 - ramp(t, SC.resolve[1] - 0.45, SC.resolve[1]));
    this.composite(x, a3);
    this.dualOverlay(t, x, { A, B, pA, pB, uA, uB, gA, gB, eA, eB, a3, inHook, inPrin, inRes });
  }

  /** vectors / trajectories / labels for one lateral model */
  modelMarks(x, d, proj, model, u, g, alpha, { showVec = 1, retrCol = COL.blue, mesCol = COL.green, mini = false } = {}) {
    if (alpha < 0.01) return;
    const up = plan(1, model.U, model.fU), lo = plan(4, model.L, model.fL);
    const tipW = (f, uu) => { const st = stageOf(uu); return d.worldAt ? null : null; };
    const pt = (f, p) => proj(d.world(f, p));
    const st0 = stageOf(0);
    // initial positions (for trajectories): pose at u=0
    const initW = (f, p) => {
      const t = tooth(f); const P0 = poseAt(f, model, 0, 0);
      const q = applyPose(P0, p); const grp = t.upper ? d.upper : d.lower;
      const v = new THREE.Vector3(...q).applyMatrix4(grp.matrixWorld); return proj([v.x, v.y, v.z]);
    };
    // trajectories: incisal edge of 11 / 41 and mesial cusp area of 16 / 46 (right side)
    const T = [['11', 'tip', retrCol], ['41', 'tip', retrCol], ['16', 'fa', mesCol], ['46', 'fa', mesCol], ['13', 'tip', retrCol], ['43', 'tip', retrCol]];
    for (const [f, k, col] of T) {
      const tt = tooth(f), p = tt[k];
      const a = initW(f, p), b = pt(f, p);
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 3) continue;
      this.dashed(x, a, b, col, alpha * g, 3);
      this.dot(x, a, col, alpha * g * 0.9, 5);
    }
    // force vectors (planned): retraction on the canine bracket, mesialisation on the molar tube
    if (showVec > 0.01) {
      const aV = alpha * showVec;
      const vec = (f, dir, len, col, off = [0, 0, 0]) => {
        const tt = tooth(f), base = V.add(V.add(tt.fa, V.mul(tt.bz, 3.2)), off);
        const p0 = pt(f, base), p1 = pt(f, V.add(base, V.mul(dir, len)));
        this.arrow(x, p0, p1, { color: col, width: 6, alpha: aV, head: 22 });
      };
      const sR = (m) => Math.max(0.6, m);
      const dU = V.hor(tooth('14').tangent), dL = V.hor(tooth('44').tangent);
      const mU = V.mul(V.hor(tooth('16').tangent), -1), mL = V.mul(V.hor(tooth('46').tangent), -1);
      // arrow length ∝ the planned movement (min. a short "control" stub)
      vec('13', dU, 2.2 + 1.9 * up.R, retrCol, [0, 1.0, 0]);
      vec('43', dL, 2.2 + 1.9 * lo.R, retrCol, [0, -1.0, 0]);
      vec('16', mU, 2.2 + 1.9 * Math.max(0, up.M), mesCol, [0, 1.6, 0]);
      vec('46', mL, 2.2 + 1.9 * Math.max(0, lo.M), mesCol, [0, -1.6, 0]);
    }
  }

  dualOverlay(t, x, s) {
    const { A, B, pA, pB, a3 } = s;
    // model badges
    const badge = (rect, label, sub, col, a, y = 0) => {
      if (a < 0.01) return;
      const bx = 56, by = rect.y + 40 + y;
      x.save(); x.globalAlpha = a;
      this.text(x, label, bx, by + 34, { size: 76, weight: 800, color: col, align: 'left', shadow: true });
      this.text(x, sub, bx + 4, by + 92, { size: 27, weight: 600, color: '#dfe6ef', align: 'left', spacing: 2 });
      x.restore();
    };
    const aB = a3 * (s.inHook && V2 ? ramp(t, WD.hNot - 0.05, WD.hNot + 0.2) : 1);
    badge(PANEL.top, '4s', '14 · 24 · 34 · 44', COL.red, aB * (s.inPrin ? 1 - 0.5 * ramp(t, 8.9, 9.4) * (1 - ramp(t, 12.9, 13.4)) : 1));
    badge(PANEL.bot, '5s', '15 · 25 · 35 · 45', COL.red, aB * (s.inPrin ? 0.5 + 0.5 * ramp(t, 8.9, 9.4) : 1));
    // FDI tags on the visible extraction teeth (right side)
    const tag = (proj, d, f, a) => {
      if (a < 0.01) return; const p = proj(d.world(f, tooth(f).tip));
      const lift = f[0] === '1' ? 46 : -46;
      this.pill(x, f, p[0], p[1] - lift, { color: COL.red, alpha: a, size: 26 });
    };
    if (s.inHook || s.inPrin) {
      const tA = s.inHook && V2 ? ramp(t, WD.hNot, WD.hNot + 0.25) : 1;
      tag(pA, A, '14', a3 * (1 - s.eA) * tA); tag(pA, A, '44', a3 * (1 - s.eA) * tA);
      tag(pB, B, '15', a3 * (1 - s.eB) * tA); tag(pB, B, '45', a3 * (1 - s.eB) * tA);
    }
    if (s.inHook && V2) this.hookV2(t, x, s);
    if (s.inHook && !V2) {
      // planned closure paths preview: visual conflict
      const p = ramp(t, 0.15, 0.7);
      this.modelMarks(x, A, pA, MODELS.m4, 0, 0, a3 * p, { showVec: p });
      this.modelMarks(x, B, pB, MODELS.m5, 0, 0, a3 * p, { showVec: p });
      // kinetic: 4s vs 5s · SAME CROWDING · DIFFERENT GOALS
      // first frame readable without sound: "4s vs 5s?" is on screen from frame 0; each word pops on its narration word
      const yC = (PANEL.top.y + PANEL.top.h + PANEL.bot.y) / 2;
      const pulse = (tw) => 1 - 0.85 * Math.exp(-(((t - tw) / 0.18) ** 2)) * (t > tw - 0.3 ? 1 : 0);
      this.kinetic(x, '4s', W / 2 - 170, yC, { size: 112, color: COL.red, a: 1, pop: pulse(WD.fours + 0.1) });
      this.kinetic(x, 'vs', W / 2 - 20, yC + 6, { size: 60, color: '#ffffff', a: 1, pop: 1 });
      this.kinetic(x, '5s?', W / 2 + 150, yC, { size: 112, color: COL.red, a: 1, pop: pulse(WD.fives + 0.1) });
      const aS = win(t, WD.same - 0.08, SC.hook[1] + 0.2, 0.2, 0.3);
      this.kineticBar(x, 'SAME CROWDING', W / 2, PANEL.top.y + 6, { a: aS, color: '#ffffff', size: 44, pop: ramp(t, WD.same - 0.08, WD.same + 0.25) });
      const aD = win(t, WD.different - 0.08, SC.hook[1] + 0.2, 0.2, 0.3);
      this.kineticBar(x, 'DIFFERENT GOALS', W / 2, PANEL.bot.y + PANEL.bot.h + 18, { a: aD, color: COL.amberText || '#ffffff', size: 44, pop: ramp(t, WD.different - 0.08, WD.different + 0.25), accent: true });
      // same-crowding caliper hint on both models (deficit label)
      const cA = win(t, WD.deficit - 0.1, SC.hook[1], 0.25, 0.3);
      if (cA > 0.01) for (const R of [PANEL.top, PANEL.bot]) {
        this.pill(x, 'DEFICIT −4 mm / arch', W - 190, R.y + 64, { color: '#ffffff', alpha: cA * 0.95, size: 22, bg: 'rgba(20,24,30,0.78)' });
      }
    }
    if (s.inPrin) {
      // top model: 4s, retraction with reinforced posterior anchorage
      const vA = ramp(t, 6.2, 6.6) * (1 - 0.6 * ramp(t, 8.9, 9.4)) * (1 - ramp(t, 13.2, 13.6));
      const vB = ramp(t, 10.1, 10.5) * (1 - ramp(t, 13.2, 13.6));
      this.modelMarks(x, A, pA, MODELS.m4, s.uA, s.gA, a3 * (1 - 0.55 * ramp(t, 8.9, 9.4)), { showVec: vA });
      this.modelMarks(x, B, pB, MODELS.m5, s.uB, s.gB, a3 * ramp(t, 9.3, 9.7), { showVec: vB });
      // anchorage indicators
      const anc = (proj, d, f, label, col, a, lx, ly, align) => {
        if (a < 0.01) return; const tt = tooth(f); const p = proj(d.world(f, V.add(tt.fa, V.mul(tt.bz, 2.5))));
        this.line(x, [lx + (align === 'left' ? 0 : 0), ly - 18], p, '#ffffff', a * 0.7, 2, [4, 5]);
        this.dot(x, p, '#ffffff', a, 5);
        this.lockIcon(x, lx + (align === 'left' ? 12 : -12), ly - 40, col, a);
        this.text(x, label, lx + (align === 'left' ? 34 : -34), ly - 38, { size: 22, weight: 800, color: col, align, alpha: a, spacing: 1.5 });
      };
      anc(pA, A, '16', 'MAX POSTERIOR ANCHORAGE', '#ffffff', a3 * ramp(t, 6.0, 6.5) * (1 - 0.5 * ramp(t, 8.9, 9.4)), 70, PANEL.top.y + PANEL.top.h - 6, 'left');
      anc(pB, B, '11', 'INCISOR POSITION CONTROL', '#ffffff', a3 * ramp(t, 9.9, 10.4), W - 70, PANEL.bot.y + PANEL.bot.h - 6, 'right');
      // captions
      this.caption(x, '4s', 'ANTERIOR RETRACTION', COL.blue, PANEL.top.y + 26, win(t, WD.retr - 0.1, SC.principle[1], 0.25, 0.3) * (1 - 0.45 * ramp(t, 8.9, 9.4)), ramp(t, WD.retr - 0.1, WD.retr + 0.3), 650);
      this.caption(x, '5s', 'POSTERIOR MESIALIZATION', COL.green, PANEL.bot.y + 26, win(t, WD.mes - 0.1, SC.principle[1], 0.25, 0.3), ramp(t, WD.mes - 0.1, WD.mes + 0.3), 640);
      // note: the direction follows the anchorage plan, not only the extracted tooth
      const aN = win(t, 12.3, SC.principle[1], 0.35, 0.25);
      this.text(x, 'Distribution depends on anchorage & mechanics — not on the extracted tooth alone', W / 2, 1650, { size: 23, weight: 600, color: '#d7dee8', alpha: aN });
    }
    if (s.inRes) {
      const aM = ramp(t, SC.resolve[0] + 1.3, SC.resolve[0] + 1.8) * (1 - ramp(t, SC.resolve[1] - 0.45, SC.resolve[1]));
      this.modelMarks(x, A, pA, MODELS.m4, s.uA, s.gA, aM, { showVec: aM });
      this.modelMarks(x, B, pB, MODELS.m5, s.uB, s.gB, aM, { showVec: aM });
      // space distribution bars
      const aBar = ramp(t, WD.space - 0.9, WD.space - 0.4) * (1 - ramp(t, SC.resolve[1] - 0.45, SC.resolve[1]));
      this.distBar(x, MODELS.m4, PANEL.top.y + 30, aBar);
      this.distBar(x, MODELS.m5, PANEL.bot.y + 30, aBar);
      // kinetic words
      const yC = (PANEL.top.y + PANEL.top.h + PANEL.bot.y) / 2;
      const k1 = win(t, WD.notJust - 0.1, WD.how + 0.2, 0.2, 0.25);
      this.kinetic(x, 'NOT JUST EXTRACTION', W / 2, yC, { size: 58, color: '#ffffff', a: k1, pop: ramp(t, WD.notJust - 0.1, WD.notJust + 0.25), plate: true });
      const k2 = win(t, WD.space - 0.6, WD.biomech - 0.15, 0.2, 0.25);
      this.kinetic(x, 'SPACE DISTRIBUTION', W / 2, yC, { size: 62, color: '#ffffff', a: k2, pop: ramp(t, WD.space - 0.6, WD.space - 0.3), plate: true, accent: true });
      const k3 = win(t, WD.biomech - 0.1, SC.resolve[1], 0.2, 0.4);
      this.kinetic(x, 'BIOMECHANICS', W / 2, yC, { size: 92, color: '#ffffff', a: k3, pop: ramp(t, WD.biomech - 0.1, WD.biomech + 0.25), plate: true, glowCol: BRAND.colors.accent });
    }
  }

  /** HOOK OPTIMIZATION V2: false belief → result first → prediction */
  hookV2(t, x, s) {
    const { A, B, pA, pB, a3 } = s;
    const yC = (PANEL.top.y + PANEL.top.h + PANEL.bot.y) / 2;
    // contrast: the different planned closure paths appear with the answer "not necessarily"
    const p = ramp(t, WD.hNot + 0.05, WD.hNot + 0.45);
    this.modelMarks(x, A, pA, MODELS.m4, 0, 0, a3 * p, { showVec: p });
    this.modelMarks(x, B, pB, MODELS.m5, 0, 0, a3 * p, { showVec: p });
    // same crowding on both models (identical initial anatomy in the model)
    const cA = win(t, WD.hCrowd - 0.15, WD.hNot + 0.1, 0.2, 0.25);
    this.pill(x, 'DEFICIT −4 mm / arch', W - 190, PANEL.top.y + 64, { color: '#ffffff', alpha: cA * 0.95, size: 22, bg: 'rgba(20,24,30,0.78)' });
    this.pill(x, 'DEFICIT −4 mm / arch', W - 190, PANEL.bot.y + PANEL.bot.h - 40, { color: '#ffffff', alpha: cA * 0.95, size: 22, bg: 'rgba(20,24,30,0.78)' });
    // beat 1 — false belief (visible from the very first frame)
    const out1 = 1 - ramp(t, WD.hNot - 0.12, WD.hNot + 0.02);
    this.kinetic(x, 'SAME CROWDING.', W / 2, yC - 52, { size: 66, color: '#ffffff', a: out1, pop: ramp(t, -0.3, 0.15), plate: true });
    this.kinetic(x, 'SAME EXTRACTIONS?', W / 2, yC + 52, { size: 66, color: '#ffffff', a: ramp(t, WD.hSame2 - 0.08, WD.hSame2 + 0.1) * out1, pop: ramp(t, WD.hSame2 - 0.08, WD.hSame2 + 0.25), plate: true });
    // beat 2 — result first: the contrast
    const a2 = win(t, WD.hNot - 0.04, WD.hWhich + 0.02, 0.1, 0.14);
    if (a2 > 0.01) {
      const fl = Math.exp(-(((t - WD.hNot) / 0.12) ** 2));
      x.save(); x.globalAlpha = 0.18 * fl; x.fillStyle = COL.red; x.fillRect(0, 0, W, H); x.restore();
    }
    this.kinetic(x, 'NOT NECESSARILY.', W / 2, yC, { size: 84, color: COL.red, a: a2, pop: ramp(t, WD.hNot - 0.04, WD.hNot + 0.22), plate: true, accent: true });
    // beat 3 — prediction: the viewer decides
    const a3b = ramp(t, WD.hWhich - 0.05, WD.hWhich + 0.12) * (1 - ramp(t, SC.hook[1] - 0.12, SC.hook[1]));
    this.kinetic(x, 'WHICH WOULD', W / 2, yC - 50, { size: 70, color: '#ffffff', a: a3b, pop: ramp(t, WD.hWhich - 0.05, WD.hWhich + 0.25), plate: true });
    this.kinetic(x, 'YOU EXTRACT?', W / 2, yC + 50, { size: 70, color: BRAND.colors.accent, a: a3b, pop: ramp(t, WD.hWhich + 0.1, WD.hWhich + 0.4), plate: true });
    // A / B choice markers next to the model badges (pulse while the question stands)
    const pu = 1 + 0.08 * Math.sin((t - WD.hWhich) * 9) * a3b;
    for (const [R, lab] of [[PANEL.top, 'A'], [PANEL.bot, 'B']]) {
      x.save(); x.translate(250, R.y + 74); x.scale(pu, pu);
      this.pill(x, lab, 0, 0, { color: BRAND.colors.accent, alpha: a3b, size: 30 });
      x.restore();
    }
  }

  distBar(x, model, y, a) {
    if (a < 0.01) return;
    const d = distribution(model);
    const R = (d.upper.R + d.lower.R) / 2, M = (d.upper.M + d.lower.M) / 2, tot = R + M;
    const x0 = 430, w = 590, h = 22, wr = w * R / tot;
    x.save(); x.globalAlpha = a;
    this.text(x, 'SPACE', x0 - 18, y + h / 2, { size: 22, weight: 700, color: '#dfe6ef', align: 'right', spacing: 2 });
    x.fillStyle = 'rgba(10,12,16,0.65)'; this.rr(x, x0 - 4, y - 4, w + 8, h + 8, 8); x.fill();
    x.fillStyle = COL.blue; this.rr(x, x0, y, Math.max(6, wr - 2), h, 5); x.fill();
    x.fillStyle = COL.green; this.rr(x, x0 + wr + 2, y, Math.max(6, w - wr - 2), h, 5); x.fill();
    this.text(x, `${Math.round(R / tot * 100)}% retraction`, x0 + 8, y + h + 24, { size: 21, weight: 700, color: COL.blue, align: 'left' });
    this.text(x, `${Math.round(M / tot * 100)}% mesialization`, x0 + w - 6, y + h + 24, { size: 21, weight: 700, color: COL.green, align: 'right' });
    x.restore();
  }

  // ================================================================== scene 03 — clinical extraction guide (occlusal)
  sceneGuide(t, x) {
    const i = Math.min(3, Math.floor((t - SC.guide[0]) / GUIDE_LEN));
    const G = GUIDE[i], m = MODELS[G.key];
    const lt = t - G.t0;                        // local time 0 … 3
    const ext = ramp(lt, 0.35, 0.8), u = smoother((lt - 0.85) / 1.75), gh = ramp(lt, 0.9, 1.2), vec = ramp(lt, 0.75, 1.05);
    const red = 1 - ext;
    const O = this.dent.O;
    O.set({ model: m, u, ext, red, ghost: gh * 0.9, open: 0 });
    // upper arch: from below (occlusal), anterior up on screen; lower arch: from above, mirrored → patient's right on screen left
    O.lower.scale.set(-1, 1, 1);
    const enter = ramp(t, SC.guide[0], SC.guide[0] + 0.35);
    const camU = this.cams.occU, camL = this.cams.occL;
    const zU = 71, zL = 66;
    camU.position.set(0, -72 - 250, zU); camU.up.set(0, 0, 1); camU.lookAt(0, -72, zU); camU.fov = 13.2; camU.updateProjectionMatrix();
    camL.position.set(0, -76 + 250, zL); camL.up.set(0, 0, 1); camL.lookAt(0, -76, zL); camL.fov = 13.2; camL.updateProjectionMatrix();
    // upper panel: only upper teeth; lower panel: only lower teeth
    O.lower.visible = false; O.upper.visible = true;
    const pU = this.renderPanel('occU', camU, PANEL.occU, [O.root]);
    O.lower.visible = true; O.upper.visible = false;
    const pL = this.renderPanel('occL', camL, PANEL.occL, [O.root], { clear: false });
    O.upper.visible = true;
    const swap = Math.min(ramp(lt, -0.01, 0.12), 1 - ramp(lt, GUIDE_LEN - 0.1, GUIDE_LEN + 0.01));
    const aIn = (i === 0 ? enter : 1) * (i === 3 ? 1 - ramp(t, SC.guide[1] - 0.3, SC.guide[1]) : 1);
    this.composite(x, aIn * (i === 0 ? 1 : Math.max(0.0, swap)));
    this.guideOverlay(x, t, lt, i, G, m, { O, pU, pL, ext, u, gh, vec, a: aIn });
  }

  guideOverlay(x, t, lt, i, G, m, s) {
    const { O, pU, pL, a } = s;
    const sw = Math.min(ramp(lt, 0, 0.15), 1 - ramp(lt, GUIDE_LEN - 0.12, GUIDE_LEN)) * a;
    // title: pattern + clinical goal
    const pop = ramp(t, G.word - 0.12, G.word + 0.2);
    const tA = win(lt, 0.0, GUIDE_LEN, 0.15, 0.12) * a;
    const [u4, l4] = G.key === 'g44' ? ['4', '4'] : G.key === 'g45' ? ['4', '5'] : G.key === 'g54' ? ['5', '4'] : ['5', '5'];
    x.save();
    const yT = 300;
    this.text(x, m.title, W / 2, yT, { size: 46, weight: 800, color: '#ffffff', alpha: tA, spacing: 2 });
    // pattern "4/5" big, colours: 4 = retraction (blue), 5 = mesialisation (green)
    const sc = 1 + 0.25 * (1 - easeOutBack(pop));
    x.globalAlpha = tA * (0.35 + 0.65 * pop);
    x.translate(W / 2, yT + 78); x.scale(sc, sc);
    x.font = `800 84px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.shadowColor = 'rgba(0,0,0,0.7)'; x.shadowBlur = 16;
    const cU = u4 === '4' ? COL.blue : COL.green, cL = l4 === '4' ? COL.blue : COL.green;
    x.fillStyle = cU; x.fillText(u4, -52, 0); x.fillStyle = '#ffffff'; x.fillText('/', 0, 0); x.fillStyle = cL; x.fillText(l4, 52, 0);
    x.restore();
    // class badge
    this.pill(x, `CLASS ${m.cls}`, W / 2 + 230, yT + 80, { color: '#ffffff', alpha: tA * 0.95, size: 24, bg: 'rgba(20,24,30,0.8)' });
    // arch labels and movement labels at the sides
    const up = plan(1, m.U, m.fU), lo = plan(4, m.L, m.fL);
    const lab = (proj, rect, arch, E, pl, isUp) => {
      const yy = rect.y + rect.h * 0.80;
      this.text(x, arch, 56, yy - 40, { size: 26, weight: 800, color: '#ffffff', align: 'left', alpha: sw, spacing: 3 });
      this.text(x, `${E}s`, 56, yy + 10, { size: 54, weight: 800, color: COL.red, align: 'left', alpha: sw });
      const dom = pl.R > pl.M;
      const txt = dom ? 'RETRACTION' : 'MESIALIZATION', col = dom ? COL.blue : COL.green;
      // inside the palate / lingual area of the arch
      const pc = proj(this.dent.O.root.localToWorld(new THREE.Vector3(0, isUp ? -66 : -78, 63)).toArray());
      this.text(x, txt, pc[0], pc[1] - 30, { size: 23, weight: 800, color: col, alpha: sw * s.vec, spacing: 1 });
      this.text(x, dom ? 'anterior segment' : 'posterior segment', pc[0], pc[1] - 2, { size: 18, weight: 600, color: '#d7dee8', alpha: sw * s.vec });
      // mini distribution bar
      const tot = pl.R + pl.M, bw = 170, bx = pc[0] - bw / 2, by = pc[1] + 20;
      x.save(); x.globalAlpha = sw * s.vec;
      x.fillStyle = 'rgba(10,12,16,0.6)'; this.rr(x, bx - 3, by - 3, bw + 6, 18, 6); x.fill();
      x.fillStyle = COL.blue; this.rr(x, bx, by, Math.max(4, bw * pl.R / tot - 1), 12, 4); x.fill();
      x.fillStyle = COL.green; this.rr(x, bx + bw * pl.R / tot + 1, by, Math.max(4, bw * pl.M / tot - 1), 12, 4); x.fill();
      x.restore();
    };
    lab(pU, PANEL.occU, 'UPPER', m.U, up, true);
    lab(pL, PANEL.occL, 'LOWER', m.L, lo, false);
    // extraction tags (FDI) on all four teeth
    const ex = [`1${m.U}`, `2${m.U}`, `3${m.L}`, `4${m.L}`];
    for (const f of ex) {
      const isUp = f[0] === '1' || f[0] === '2';
      const proj = isUp ? pU : pL;
      const tt = tooth(f), p = proj(O.world(f, tt.fa));
      const out = V.hor(tt.facial);
      const p2 = proj(O.world(f, V.add(tt.fa, V.mul(out, 9))));
      this.pill(x, f, p2[0], p2[1], { color: COL.red, alpha: sw * (1 - 0.6 * ramp(lt, 1.6, 2.2)), size: 24 });
    }
    // extraction space (red ring) while it closes
    for (const f of ex) {
      const isUp = f[0] === '1' || f[0] === '2';
      const proj = isUp ? pU : pL, tt = tooth(f);
      const aa = sw * ramp(lt, 0.6, 0.85) * (1 - ramp(lt, 1.4, 2.5));
      if (aa < 0.01) continue;
      const p = proj(O.world(f, tt.tip));
      x.save(); x.globalAlpha = aa; x.strokeStyle = COL.red; x.lineWidth = 3; x.setLineDash([7, 6]);
      x.beginPath(); x.arc(p[0], p[1], 26, 0, Math.PI * 2); x.stroke(); x.restore();
    }
    // vectors (planned) and trajectories
    const vA = sw * s.vec;
    for (const [proj, quads, pl, isUp] of [[pU, ['1', '2'], up, true], [pL, ['3', '4'], lo, false]]) {
      for (const q of quads) {
        const can = tooth(`${q}3`), mol = tooth(`${q}6`), inc = tooth(`${q}1`);
        const dD = V.hor(tooth(`${q}${isUp ? m.U : m.L}`).tangent);
        const mD = V.mul(V.hor(mol.tangent), -1);
        const base = (tt, k = 4.0) => V.add(tt.fa, V.mul(V.hor(tt.facial), k));
        const b0 = proj(O.world(can.fdi, base(can))), b1 = proj(O.world(can.fdi, V.add(base(can), V.mul(dD, 2 + 2.2 * pl.R))));
        this.arrow(x, b0, b1, { color: COL.blue, width: 6, alpha: vA, head: 20 });
        const m0 = proj(O.world(mol.fdi, base(mol))), m1 = proj(O.world(mol.fdi, V.add(base(mol), V.mul(mD, 2 + 2.2 * Math.max(0, pl.M)))));
        this.arrow(x, m0, m1, { color: COL.green, width: 6, alpha: vA, head: 20 });
        // trajectories of incisal edge and molar
        for (const [tt, col] of [[inc, COL.blue], [mol, COL.green]]) {
          const P0 = poseAt(tt.fdi, m, 0, 0);
          const grp = isUp ? O.upper : O.lower;
          const w0 = new THREE.Vector3(...applyPose(P0, tt.tip)).applyMatrix4(grp.matrixWorld);
          const a0 = proj([w0.x, w0.y, w0.z]), a1 = proj(O.world(tt.fdi, tt.tip));
          if (Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) > 3) { this.dashed(x, a0, a1, col, sw * s.gh, 3); this.dot(x, a0, col, sw * s.gh, 4.5); }
        }
      }
    }
    // final position marker
    const fA = sw * ramp(lt, 2.55, 2.75);
    this.pill(x, 'PLANNED END POSITION', W / 2, PANEL.occL.y + PANEL.occL.h + 18, { color: '#ffffff', alpha: fA, size: 21, bg: 'rgba(20,24,30,0.8)' });
    // persistent disclaimer
    const dA = a * ramp(t, SC.guide[0], SC.guide[0] + 0.4);
    this.text(x, 'CLINICAL GUIDE · NOT A MANDATORY PROTOCOL', W / 2, 1625, { size: 22, weight: 700, color: '#c9d2de', alpha: dA, spacing: 2 });
    // legend
    this.legend(x, 1665, dA);
  }

  legend(x, y, a) {
    if (a < 0.01) return;
    const items = [['EXTRACTION', COL.red], ['RETRACTION', COL.blue], ['MESIALIZATION', COL.green]];
    x.save(); x.globalAlpha = a; x.font = `700 19px ${F}`;
    if ('letterSpacing' in x) x.letterSpacing = '1.5px';
    const widths = items.map(([s]) => x.measureText(s).width + 40);
    let px = W / 2 - widths.reduce((p, c) => p + c, 0) / 2;
    items.forEach(([s, c], k) => {
      x.fillStyle = c; x.beginPath(); x.arc(px + 8, y, 7, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#dfe6ef'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(s, px + 22, y + 1);
      px += widths[k];
    });
    x.restore();
  }

  // ================================================================== scenes 04 / 05 — lateral skull & profile
  sceneSkull(t, x) {
    const S = this.dent.S, sk = this.skull;
    // which sub-state
    let st = null, u = 0, v = 0, k = 4.2, cz = 62, cy = -40, boneA = 1, show = { profile: 1 };
    const inMid = t < SC.midhook[1];
    if (inMid) {
      const lt = t - SC.midhook[0];
      // abrupt change of view: snap-zoom from close to full lateral skull
      k = lerp(9.0, 4.4, smooth(lt / 0.55)); cz = lerp(88, 64, smooth(lt / 0.55)); cy = lerp(-72, -38, smooth(lt / 0.55));
      st = null;
    } else if (t < FAC.A[1]) {
      st = SKULL_POSES.lips; const lt = t - FAC.A[0];
      u = smoother((t - (WD.lips + 0.8)) / 1.7);
      k = lerp(4.4, 7.4, smooth(lt / 0.7)); cz = lerp(64, 84, smooth(lt / 0.7)); cy = lerp(-38, -62, smooth(lt / 0.7));
    } else if (t < FAC.B[1]) {
      st = SKULL_POSES.vert; const lt = t - FAC.B[0];
      v = V_DOLI * ramp(t, FAC.B[0], FAC.B[0] + 0.8);
      u = smoother((t - (WD.molars + 0.8)) / 2.2);
      k = lerp(7.4, 6.0, smooth(lt / 0.7)); cz = lerp(84, 66, smooth(lt / 0.7)); cy = lerp(-62, -66, smooth(lt / 0.7));
    } else {
      st = SKULL_POSES.impa; const lt = t - FAC.C[0];
      v = V_DOLI * (1 - ramp(t, FAC.C[0], FAC.C[0] + 0.6));
      u = smoother((t - (WD.retrLow + 0.1)) / 2.0);
      k = lerp(6.0, 8.2, smooth(lt / 0.7)); cz = lerp(66, 70, smooth(lt / 0.7)); cy = lerp(-66, -82, smooth(lt / 0.7));
    }
    this.skCam = { k, cz, cy };
    const cam = this.ortho;
    cam.left = -W / 2 / k; cam.right = W / 2 / k; cam.top = H / 2 / k; cam.bottom = -H / 2 / k;
    cam.position.set(-1500, cy, cz); cam.up.set(0, 1, 0); cam.lookAt(0, cy, cz); cam.updateProjectionMatrix();
    sk.set(v, 0);
    sk.uniforms.uBoneA.value = boneA;
    // red highlight from the start of the sub-scene, removal right after the key word
    const sub0 = st === SKULL_POSES.lips ? FAC.A[0] : st === SKULL_POSES.vert ? FAC.B[0] : FAC.C[0];
    const key = st === SKULL_POSES.lips ? WD.lips : st === SKULL_POSES.vert ? WD.molars : WD.impa;
    const extF = st ? ramp(t, key + 0.35, key + 0.95) : 0;
    const redGlow = st ? ramp(t, sub0 + 0.1, sub0 + 0.4) * (0.8 + 0.2 * Math.sin(t * 6)) * (1 - extF) : 0;
    S.set({
      poseFn: (tt) => st ? skullToothPose(tt, st, u) : { q: [0, 0, 0, 1], p: tt.cr, t: [0, 0, 0] },
      poseFn0: (tt) => st ? skullToothPose(tt, st, 0) : null,
      hide: st ? new Set(st.hide) : null, redSet: st ? new Set(st.red) : new Set(),
      ext: extF, red: redGlow, ghost: st ? ramp(t, (st === SKULL_POSES.impa ? WD.retrLow : key) + 0.5, (st === SKULL_POSES.impa ? WD.retrLow : key) + 0.9) * 0.9 : 0,
      v, brackets: 0, dim: 0.22,
    });
    // ghosts in the skull view must not be warped differently: they use the plain ghost material (no warp) → only at v ≈ 0
    for (const f in S.teeth) if (S.teeth[f].ghost && Math.abs(v) > 0.02) S.teeth[f].ghost.visible = false;
    this.renderPanel('skull', cam, PANEL.full, [sk.group, S.root]);
    const a3 = ramp(t, SC.midhook[0], SC.midhook[0] + 0.22) * (1 - ramp(t, SC.factors[1] - 0.3, SC.factors[1]));
    this.composite(x, a3);
    this.ensureShade();
    if (!this._shade) { const c = document.createElement('canvas'); c.width = W; c.height = 470; const g = c.getContext('2d').createLinearGradient(0, 0, 0, 470);
      g.addColorStop(0, 'rgba(11,13,16,0.92)'); g.addColorStop(0.6, 'rgba(11,13,16,0.6)'); g.addColorStop(1, 'rgba(11,13,16,0)'); const cx = c.getContext('2d'); cx.fillStyle = g; cx.fillRect(0, 0, W, 470); this._shade = c; }
    x.save(); x.globalAlpha = a3; x.drawImage(this._shade, 0, 0); x.restore();
    this.skullOverlay(x, t, { st, u, v, a: a3 });
  }

  ensureShade() {
    if (this._shade) return;
    const c = document.createElement('canvas'); c.width = W; c.height = 470; const g = c.getContext('2d').createLinearGradient(0, 0, 0, 470);
    g.addColorStop(0, 'rgba(11,13,16,0.92)'); g.addColorStop(0.6, 'rgba(11,13,16,0.6)'); g.addColorStop(1, 'rgba(11,13,16,0)');
    const cx = c.getContext('2d'); cx.fillStyle = g; cx.fillRect(0, 0, W, 470); this._shade = c;
  }
  sk(p) { const { k, cz, cy } = this.skCam; return [W / 2 + (p[0] - cz) * k, H / 2 - (p[1] - cy) * k]; }

  /** illustrative soft-tissue profile (z, y in mm), lips adjustable */
  profilePts(ul = 0, ll = 0, v = 0, r = 0, M = 0, C = 0) {
    // [z, y, lip weight: 1 = upper lip, 2 = lower lip]
    const P = [
      [93, 18], [91.5, 4], [95, -8], [101, -19], [108, -29], [112, -34], [110.5, -38.5], [104, -43.5], [100, -47],
      [101, -52, 1, 0.45], [105, -58, 1, 0.85], [108, -63.5, 1, 1], [106.5, -69, 1, 0.9], [103, -72.5, 3, 1],
      [105.5, -76, 2, 0.9], [107, -81.5, 2, 1], [104.5, -87.5, 2, 0.6], [98.5, -93, 2, 0.15], [99.5, -99], [100.5, -105], [98, -111], [92, -116], [80, -119], [66, -120],
    ].map(([z, y, k, wgt]) => [z + (k === 1 ? ul * wgt : k === 2 ? ll * wgt : k === 3 ? (ul + ll) / 2 : 0), y]);
    if (Math.abs(v) < 1e-4 && !r && !M && !C) return P;
    // the soft tissue of the lower face follows the mandibular morphology (same warp as the bone)
    return P.map((p) => (p[1] < -72 ? (() => { const b = [p[0] - 10, p[1]]; const q = warp2(b, 1, v, r, b, M, C); return [q[0] + 10, q[1]]; })() : p));
  }
  drawProfile(x, pts, { a = 1, fill = true, dash = false, col = 'rgba(255,214,196,0.95)' } = {}) {
    if (a < 0.01) return;
    const S = pts.map((p) => this.sk(p));
    x.save(); x.globalAlpha = a;
    const path = () => {      // Catmull-Rom through the points
      x.beginPath(); x.moveTo(S[0][0], S[0][1]);
      for (let i = 0; i < S.length - 1; i++) {
        const p0 = S[Math.max(0, i - 1)], p1 = S[i], p2 = S[i + 1], p3 = S[Math.min(S.length - 1, i + 2)];
        x.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
      }
    };
    if (fill) {
      path(); x.lineTo(S[S.length - 1][0] - 420, S[S.length - 1][1]); x.lineTo(S[0][0] - 420, S[0][1]); x.closePath();
      const g = x.createLinearGradient(S[5][0], 0, S[5][0] - 400, 0);
      g.addColorStop(0, 'rgba(240,200,178,0.30)'); g.addColorStop(0.5, 'rgba(240,200,178,0.12)'); g.addColorStop(1, 'rgba(240,200,178,0.0)');
      x.fillStyle = g; x.fill();
    }
    path(); x.lineWidth = dash ? 3 : 4.5; x.strokeStyle = col; if (dash) x.setLineDash([10, 8]);
    x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = dash ? 0 : 8; x.stroke();
    x.restore();
  }

  skullOverlay(x, t, s) {
    const a = s.a;
    const inMid = t < SC.midhook[1];
    // ------------------------------------------------ soft tissue profile
    let ul = 0, ll = 0;
    if (s.st === SKULL_POSES.lips) { ul = -1.8 * s.u; ll = -2.0 * s.u; }
    const prof = this.profilePts(ul, ll, s.v);
    const profA = a * (inMid ? ramp(t, SC.midhook[0] + 0.2, SC.midhook[0] + 0.7) : 1);
    if (s.st === SKULL_POSES.lips && s.u > 0.02) this.drawProfile(x, this.profilePts(0, 0, 0), { a: a * 0.8, fill: false, dash: true, col: 'rgba(255,214,196,0.6)' });
    this.drawProfile(x, prof, { a: profA });
    if (inMid) {
      if (V2) {
        // V2 mid-video hook: "But what if the real deciding factor isn't crowding?" → LOOK BEYOND CROWDING.
        const aT1 = ramp(t, WD.mReal - 0.12, WD.mReal + 0.1), aT2 = ramp(t, WD.mCrowd - 0.12, WD.mCrowd + 0.1);
        this.kinetic(x, 'LOOK BEYOND', W / 2, 400, { size: 96, color: '#ffffff', a: aT1 * a, pop: ramp(t, WD.mReal - 0.12, WD.mReal + 0.22), plate: true });
        this.kinetic(x, 'CROWDING.', W / 2, 520, { size: 96, color: COL.amber, a: aT2 * a, pop: ramp(t, WD.mCrowd - 0.12, WD.mCrowd + 0.3), plate: true });
      } else {
      const aT = ramp(t, WD.notAll - 0.15, WD.notAll + 0.1);
      this.kinetic(x, 'CLASS IS', W / 2, 400, { size: 96, color: '#ffffff', a: aT * a, pop: ramp(t, WD.notAll - 0.15, WD.notAll + 0.2), plate: true });
      this.kinetic(x, 'NOT ENOUGH', W / 2, 520, { size: 96, color: COL.amber, a: aT * a, pop: ramp(t, WD.notAll, WD.notAll + 0.35), plate: true });
      }
      const aQ = ramp(t, SC.midhook[0] + 0.3, SC.midhook[0] + 0.8) * a;
      this.text(x, 'PROFILE  ·  VERTICAL  ·  INCISORS', W / 2, 1600, { size: 26, weight: 700, color: '#dfe6ef', alpha: aQ, spacing: 3 });
      return;
    }
    // ------------------------------------------------ headers for the factors
    const head = (label, sub, col, t0, t1) => {
      const aa = win(t, t0, t1, 0.25, 0.25) * a;
      this.text(x, label, W / 2, 300, { size: 48, weight: 800, color: col, alpha: aa, spacing: 2 });
      if (sub) this.text(x, sub, W / 2, 352, { size: 24, weight: 600, color: '#dfe6ef', alpha: aa });
    };
    if (s.st === SKULL_POSES.lips) {
      head('A · SOFT TISSUE PROFILE', 'Lip protrusion', '#ffffff', FAC.A[0], FAC.A[1]);
      // E-line (Ricketts): pronasale → soft pogonion
      const eA = ramp(t, FAC.A[0] + 0.3, FAC.A[0] + 0.8) * a;
      const pn = this.sk([112, -34]), pg = this.sk([100.5, -105]);
      this.line(x, [pn[0] + (pn[0] - pg[0]) * 0.08, pn[1] + (pn[1] - pg[1]) * 0.08], [pg[0] - (pn[0] - pg[0]) * 0.1, pg[1] - (pn[1] - pg[1]) * 0.1], '#ffffff', eA * 0.85, 2.5, [12, 8]);
      this.text(x, 'E-line', pg[0] + 36, pg[1] + 30, { size: 22, weight: 700, color: '#ffffff', alpha: eA * 0.9, align: 'left' });
      // retraction vectors on the incisors
      const vA = ramp(t, WD.lips + 0.35, WD.lips + 0.7) * a;
      const ui = this.sk([97, -68]), li = this.sk([92, -78]);
      this.arrow(x, [ui[0] + 30, ui[1]], [ui[0] - 34, ui[1]], { color: COL.blue, width: 6, alpha: vA, head: 22 });
      this.arrow(x, [li[0] + 30, li[1] + 8], [li[0] - 34, li[1] + 8], { color: COL.blue, width: 6, alpha: vA, head: 22 });
      // lip change arrows (smaller)
      const lA = ramp(t, WD.lips + 1.2, WD.lips + 1.7) * a;
      const ulp = this.sk([108.6 + ul, -63]), llp = this.sk([107.6 + ll, -83]);
      this.text(x, 'lips follow partially · individual response', W / 2, 1530, { size: 24, weight: 600, color: '#ffd9c6', alpha: lA });
      this.pill(x, '14 · 24 · 34 · 44', W / 2, 1460, { color: COL.red, alpha: a * win(t, WD.lips - 0.2, FAC.A[1], 0.25, 0.25), size: 26 });
      const cA = win(t, WD.cons4 - 0.1, FAC.A[1], 0.2, 0.25) * a;
      this.caption(x, '→', 'CONSIDER 4s', COL.blue, 1600, cA, ramp(t, WD.cons4 - 0.1, WD.cons4 + 0.25));
    }
    if (s.st === SKULL_POSES.vert) {
      head('B · VERTICAL CONTROL', 'Dolichofacial (high-angle) pattern', COL.amber, FAC.B[0], FAC.B[1]);
      const c = this.cephOf(s.v);
      const mA = ramp(t, FAC.B[0] + 0.4, FAC.B[0] + 0.9) * a;
      // mandibular plane Go–Me (extended)
      const go = this.sk(c.Go), me = this.sk(c.Me);
      const dx = me[0] - go[0], dy = me[1] - go[1];
      this.line(x, [go[0] - dx * 0.25, go[1] - dy * 0.25], [me[0] + dx * 0.22, me[1] + dy * 0.22], COL.amber, mA, 3.5);
      this.text(x, 'MANDIBULAR PLANE', go[0] + dx * 0.25, go[1] + dy * 0.25 + 34, { size: 21, weight: 700, color: COL.amber, alpha: mA, align: 'left' });
      // LAFH bracket (ANS level → Me), unchanged
      const ans = this.sk([92, -46]), mey = this.sk([0, c.Me[1]]);
      const bxp = this.sk([118, 0])[0];
      const hA = ramp(t, WD.vert - 0.4, WD.vert) * a;
      this.bracketV(x, bxp, ans[1], mey[1], COL.amber, hA);
      this.text(x, 'LAFH', bxp + 18, (ans[1] + mey[1]) / 2 - 16, { size: 22, weight: 800, color: COL.amber, alpha: hA, align: 'left' });
      this.text(x, 'no automatic', bxp + 18, (ans[1] + mey[1]) / 2 + 12, { size: 18, weight: 600, color: '#ffe2b8', alpha: hA, align: 'left' });
      this.text(x, 'reduction', bxp + 18, (ans[1] + mey[1]) / 2 + 34, { size: 18, weight: 600, color: '#ffe2b8', alpha: hA, align: 'left' });
      // molar mesialisation vectors (green) + vertical control markers (amber)
      const vA = ramp(t, WD.molars, WD.molars + 0.35) * a;
      const S = this.dent.S;
      for (const f of ['16', '46']) {
        const tt = tooth(f), up = f[0] === '1';
        const pw = (p) => { const w = S.world(f, p); const q = this.warpSk(w, up ? 2 : 3, s.v); return this.sk([q[2], q[1]]); };
        const c0 = pw(V.add(tt.tip, [0, up ? 2 : -2, 0]));
        this.arrow(x, [c0[0] - 10, c0[1] + (up ? -60 : 60)], [c0[0] + 60, c0[1] + (up ? -60 : 60)], { color: COL.green, width: 6, alpha: vA, head: 20 });
        // vertical "hold" markers: short amber bars above/below the molar with a level line
        const yb = c0[1] + (up ? -98 : 98);
        const hA2 = ramp(t, WD.vert - 0.3, WD.vert + 0.1) * a;
        this.line(x, [c0[0] - 80, c0[1]], [c0[0] + 120, c0[1]], COL.amber, hA2 * 0.9, 2.5, [8, 6]);
        if (up) this.text(x, 'molar level held (vertical controlled)', W / 2, 1400, { size: 22, weight: 700, color: COL.amber, alpha: hA2 });
      }
      this.pill(x, '15 · 25 · 35 · 45', W / 2, 1460, { color: COL.red, alpha: a * win(t, WD.molars - 0.4, FAC.B[1], 0.25, 0.25), size: 26 });
      this.text(x, 'vertical control = separate mechanics', W / 2, 1530, { size: 24, weight: 600, color: '#ffe2b8', alpha: ramp(t, WD.vert, WD.vert + 0.4) * a * (1 - ramp(t, FAC.B[1] - 0.25, FAC.B[1])) });
      const cA = win(t, WD.cons5 - 0.1, FAC.B[1], 0.2, 0.25) * a;
      this.caption(x, '→', 'CONSIDER 5s', COL.green, 1600, cA, ramp(t, WD.cons5 - 0.1, WD.cons5 + 0.25));
    }
    if (s.st === SKULL_POSES.impa) {
      head('C · IMPA', 'Lower incisor to mandibular plane', '#ffffff', FAC.C[0], FAC.C[1]);
      const c = this.cephOf(0);
      const mA = ramp(t, FAC.C[0] + 0.35, FAC.C[0] + 0.8) * a;
      const S = this.dent.S, tt = tooth('41');
      const tip = S.world('41', tt.tip), apex = S.world('41', tt.apex);
      const T2 = [tip[2], tip[1]], A2 = [apex[2], apex[1]];
      // mandibular plane (Go–Me) and the incisor axis
      const go = c.Go, me = c.Me;
      const X = lineX(A2, [T2[0] - A2[0], T2[1] - A2[1]], go, [me[0] - go[0], me[1] - go[1]]);
      const P = (p) => this.sk(p);
      const sgo = P(go), sme = P(me);
      this.line(x, [sgo[0] - (sme[0] - sgo[0]) * 0.05, sgo[1] - (sme[1] - sgo[1]) * 0.05], [sme[0] + (sme[0] - sgo[0]) * 0.15, sme[1] + (sme[1] - sgo[1]) * 0.15], '#ffffff', mA, 3.5);
      this.text(x, 'MP (Go–Me)', sgo[0] + 40, sgo[1] + 36, { size: 21, weight: 700, color: '#ffffff', alpha: mA, align: 'left' });
      const ext = [T2[0] + (T2[0] - A2[0]) * 0.25, T2[1] + (T2[1] - A2[1]) * 0.25];
      this.line(x, P(X), P(ext), COL.blue, mA, 3.5);
      // IMPA arc (between the incisor axis and the plane, posterior side)
      const sx = P(X), se = P(ext), sg = P(go);
      const a1 = Math.atan2(se[1] - sx[1], se[0] - sx[0]), a2 = Math.atan2(sg[1] - sx[1], sg[0] - sx[0]);
      let d = a1 - a2; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      const aA = ramp(t, WD.impa - 0.2, WD.impa + 0.2) * a;
      x.save(); x.globalAlpha = aA; x.strokeStyle = COL.amber; x.lineWidth = 5; x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = 6;
      x.beginPath(); x.arc(sx[0], sx[1], 82, a2, a2 + d, d < 0); x.stroke(); x.restore();
      const mid = a2 + d / 2;
      const impaDeg = Math.abs(d) / DEG;
      this.text(x, s.u < 0.5 ? 'IMPA ↑' : 'IMPA', sx[0] + Math.cos(mid) * 140, sx[1] + Math.sin(mid) * 140, { size: 34, weight: 800, color: COL.amber, alpha: aA });
      this.impa = impaDeg;
      // retraction vector
      const vA = ramp(t, WD.retrLow - 0.1, WD.retrLow + 0.3) * a * (1 - 0.6 * ramp(t, WD.retrLow + 1.5, WD.retrLow + 2.0));
      const pt = P(T2);
      this.arrow(x, [pt[0] + 46, pt[1] + 30], [pt[0] - 40, pt[1] + 30], { color: COL.blue, width: 6, alpha: vA, head: 22 });

      this.pill(x, '34 · 44', W / 2, 1460, { color: COL.red, alpha: a * win(t, WD.impa, FAC.C[1], 0.25, 0.25), size: 26 });
      this.text(x, 'no universal IMPA threshold', W / 2, 1530, { size: 24, weight: 600, color: '#dfe6ef', alpha: ramp(t, WD.impa + 0.5, WD.impa + 1.0) * a * (1 - ramp(t, FAC.C[1] - 0.3, FAC.C[1])) });
      const cA = win(t, WD.lower4 - 0.1, FAC.C[1], 0.2, 0.3) * a;
      this.caption(x, '→', 'OFTEN LOWER 4s', COL.blue, 1600, cA, ramp(t, WD.lower4 - 0.1, WD.lower4 + 0.25));
    }
  }
  warpSk(w, part, v) { if (Math.abs(v) < 1e-4) return w; const q = warp2([w[2], w[1]], part, v); return [w[0], q[1], q[0]]; }

  // ================================================================== scene 05D — Kim's analysis · Class III (two cases)
  sceneKim(t, x) {
    const S = this.dent.S, sk = this.skull;
    const inC1 = t < KIMT.c1[1], inFin = t >= KIMT.c2[1];
    const key = inC1 ? 'c1' : 'c2', st = KIM_STATES[key];
    const u = inC1 ? smoother((t - (WD.k1extr + 0.35)) / 2.6) : smoother((t - (WD.k2skel - 0.1)) / 2.4);
    const k = inC1 ? 5.5 : 5.1, cz = inC1 ? 68 : 66, cy = inC1 ? -58 : -64;
    this.skCam = { k, cz, cy };
    const cam = this.ortho;
    cam.left = -W / 2 / k; cam.right = W / 2 / k; cam.top = H / 2 / k; cam.bottom = -H / 2 / k;
    cam.position.set(-1500, cy, cz); cam.up.set(0, 1, 0); cam.lookAt(0, cy, cz); cam.updateProjectionMatrix();
    sk.set(st.v, st.r, st.M, st.C);
    sk.uniforms.uBoneA.value = 1;
    const ext = inC1 ? ramp(t, WD.k1extr + 0.25, WD.k1extr + 0.85) : 0;
    const red = inC1 ? ramp(t, WD.k1extr - 0.45, WD.k1extr - 0.1) * (1 - ext) * (0.8 + 0.2 * Math.sin(t * 6)) : 0;
    S.set({ poseFn: (tt) => kimToothPose(tt, key, u), hide: new Set(st.hide), redSet: new Set(st.red), ext, red, ghost: 0,
      v: st.v, r: st.r, M: st.M, C: st.C, brackets: 0, dim: 0.22 });
    for (const f in S.teeth) if (S.teeth[f].ghost) S.teeth[f].ghost.visible = false;
    this.renderPanel('skull', cam, PANEL.full, [sk.group, S.root]);
    this.ensureShade();
    // dips: from 05C, between the cases; the closing card dims the skull
    const dip = (a, b) => 1 - Math.min(ramp(t, a - 0.25, a), 1 - ramp(t, b, b + 0.25));
    let a3 = ramp(t, KIMT.c1[0], KIMT.c1[0] + 0.25) * dip(KIMT.c1[1], KIMT.c1[1]);
    if (inFin) a3 = lerp(1, 0.28, ramp(t, KIMT.fin[0], KIMT.fin[0] + 0.5));
    a3 *= 1 - ramp(t, SC.kim[1] - 0.3, SC.kim[1]);
    this.composite(x, a3);
    x.save(); x.globalAlpha = Math.min(1, a3 * 1.2); x.drawImage(this._shade, 0, 0); x.restore();
    this.kimOverlay(x, t, { key, st, u, a: a3, inC1, inFin });
  }

  /** skull-frame tooth point after pose + warp → screen */
  kimPt(f, p, st) {
    const w = this.dent.S.world(f, p), part = tooth(f).upper ? 2 : 3;
    const q = warp2([w[2], w[1]], part, st.v, st.r, [w[2], w[1]], st.M, st.C);
    return this.sk(q);
  }

  /** drawn arrow glyph: dir '↑' | '↓' | '↕' */
  glyph(x, dir, cx, cy, s, col, a = 1) {
    if (a < 0.01) return;
    x.save(); x.globalAlpha = Math.min(1, a); x.fillStyle = col; x.strokeStyle = col; x.lineWidth = s * 0.16; x.lineCap = 'round';
    const head = (y, up) => { x.beginPath(); x.moveTo(cx, y); x.lineTo(cx - s * 0.32, y + (up ? 1 : -1) * s * 0.36); x.lineTo(cx + s * 0.32, y + (up ? 1 : -1) * s * 0.36); x.closePath(); x.fill(); };
    const top = cy - s * 0.5, bot = cy + s * 0.5;
    x.beginPath(); x.moveTo(cx, dir === '↓' ? top : top + s * 0.3); x.lineTo(cx, dir === '↑' ? bot : bot - s * 0.3); x.stroke();
    if (dir !== '↓') head(top, true);
    if (dir !== '↑') head(bot, false);
    x.restore();
  }
  chip(x, label, arrow, col, px, py, a, sub = null) {
    if (a < 0.01) return;
    x.save(); x.globalAlpha = Math.min(1, a);
    x.font = `800 30px ${F}`; x.textBaseline = 'middle'; x.textAlign = 'left';
    const w1 = x.measureText(label).width + 14, w2 = 26;
    const w = w1 + w2 + 40, h = 58;
    x.fillStyle = 'rgba(14,16,20,0.82)'; this.rr(x, px - w / 2, py - h / 2, w, h, 16); x.fill();
    x.strokeStyle = col; x.lineWidth = 2.5; this.rr(x, px - w / 2, py - h / 2, w, h, 16); x.stroke();
    x.fillStyle = '#ffffff'; x.fillText(label, px - w / 2 + 20, py + 1);
    x.restore();
    this.glyph(x, arrow, px - w / 2 + 20 + w1 + 12, py, 32, col, a);
    if (sub) this.text(x, sub, px, py + 46, { size: 18, weight: 600, color: '#cfd6e0', alpha: a });
  }

  kimOverlay(x, t, s) {
    const { st, a } = s;
    const cS = this.cephOf2(st);
    if (!s.inFin) {
      // soft-tissue profile follows the Class III morphology; case 1 risk: lower lip retrudes (dashed = before)
      const ll = s.inC1 ? -2.2 * s.u : 0;
      if (s.inC1 && s.u > 0.02) this.drawProfile(x, this.profilePts(0, 0, st.v, st.r, st.M, st.C), { a: a * 0.8, fill: false, dash: true, col: 'rgba(255,214,196,0.6)' });
      this.drawProfile(x, this.profilePts(0, ll, st.v, st.r, st.M, st.C), { a });
      // mandibular plane
      const go = this.sk(cS.Go), me = this.sk(cS.Me), dx = me[0] - go[0], dy = me[1] - go[1];
      this.line(x, [go[0] - dx * 0.2, go[1] - dy * 0.2], [me[0] + dx * 0.18, me[1] + dy * 0.18], s.inC1 ? '#ffffff' : COL.amber, a * 0.75, 3);
    }
    const hdr = (l1, t0, t1) => {
      const aa = win(t, t0, t1, 0.25, 0.25) * a;
      this.text(x, "KIM'S ANALYSIS · CLASS III", W / 2, 272, { size: 22, weight: 700, color: BRAND.colors.accent, alpha: aa, spacing: 3 });
      this.text(x, l1, W / 2, 318, { size: 40, weight: 800, color: '#ffffff', alpha: aa, spacing: 1 });
      this.text(x, 'one part of the diagnosis · not a standalone criterion', W / 2, 360, { size: 20, weight: 600, color: '#cfd6e0', alpha: aa });
    };
    if (s.inC1) {
      hdr('CASE 1 · CLASS III + HORIZONTAL', KIMT.c1[0] + 0.1, KIMT.c1[1]);
      const ca = (tw) => win(t, tw, KIMT.c1[1], 0.2, 0.25) * a;
      this.chip(x, 'ODI', '↑', COL.amber, W / 2 - 250, 440, ca(WD.k1class - 0.1));
      this.chip(x, 'APDI', '↑', '#ffffff', W / 2, 440, ca(WD.k1class + 0.15));
      this.chip(x, 'CF', '↑', BRAND.colors.accent, W / 2 + 250, 440, ca(WD.k1class + 0.4));
      // prominent chin
      const pg = this.sk(this.profilePts(0, 0, st.v, st.r, st.M, st.C)[19]);
      const cA = ca(WD.k1hor + 0.2);
      this.arrow(x, [pg[0] + 150, pg[1] + 40], [pg[0] + 26, pg[1] + 6], { color: '#ffffff', width: 4, alpha: cA, head: 16 });
      this.text(x, 'PROMINENT', pg[0] + 160, pg[1] + 30, { size: 20, weight: 800, color: '#ffffff', alpha: cA, align: 'left' });
      this.text(x, 'CHIN', pg[0] + 160, pg[1] + 54, { size: 20, weight: 800, color: '#ffffff', alpha: cA, align: 'left' });
      // the extraction in question (34 / 44) and the risks it would add
      this.pill(x, 'IF 34 · 44 ARE EXTRACTED', W / 2, 1300, { color: COL.red, alpha: win(t, WD.k1extr - 0.4, KIMT.c1[1], 0.2, 0.25) * a, size: 22 });
      const ui = this.kimPt('11', tooth('11').tip, st), li = this.kimPt('41', tooth('41').tip, st);
      const oA = ca(WD.k1depth - 0.1);
      const bx = Math.max(ui[0], li[0]) + 34;
      this.bracketV(x, bx, ui[1] - 26, li[1] + 6, COL.amber, oA);
      this.text(x, 'OVERBITE ↑', bx + 16, (ui[1] + li[1]) / 2 - 10, { size: 22, weight: 800, color: COL.amber, alpha: oA, align: 'left' });
      const rA = ca(WD.k1extr + 0.6) * (1 - 0.5 * ramp(t, WD.k1depth, WD.k1depth + 0.4));
      this.arrow(x, [li[0] + 30, li[1] + 46], [li[0] - 36, li[1] + 46], { color: COL.blue, width: 5, alpha: rA, head: 18 });
      this.kinetic(x, 'EXTRACTION — CAUTION', W / 2, 1395, { size: 56, color: COL.amber, a: ca(WD.k1caution - 0.08), pop: ramp(t, WD.k1caution - 0.08, WD.k1caution + 0.25), plate: true });
      const item = (txt, col, y, tw) => this.text(x, txt, W / 2, y, { size: 24, weight: 700, color: col, alpha: ca(tw) });
      item('Profile: lips retrude · chin looks more prominent', '#ffd9c6', 1470, WD.k1profile - 0.1);
      item('Excessive incisor retraction · bite deepening', COL.amber, 1508, WD.k1depth - 0.1);
      item('Check the limits of compensation', '#ffffff', 1546, WD.k1limits - 0.1);
    } else if (!s.inFin) {
      hdr('CASE 2 · SEVERE CLASS III + VERTICAL', KIMT.c2[0] + 0.1, KIMT.c2[1]);
      const ca = (tw) => win(t, tw, KIMT.c2[1], 0.2, 0.25) * a;
      this.chip(x, 'ODI', '↓', COL.amber, W / 2 - 250, 440, ca(KIMT.c2[0] + 0.3));
      this.chip(x, 'APDI', '↑', '#ffffff', W / 2, 440, ca(KIMT.c2[0] + 0.55));
      this.chip(x, 'CF', '↕', BRAND.colors.accent, W / 2 + 250, 440, ca(KIMT.c2[0] + 0.8), 'variable');
      // long lower face
      const ans = this.sk([92, -46]), mey = this.sk([0, cS.Me[1]]), bxp = this.sk([119, 0])[0];
      const hA = ca(WD.k2vert - 0.1);
      this.bracketV(x, bxp, ans[1], mey[1], COL.amber, hA);
      this.text(x, 'LAFH ↑', bxp + 16, (ans[1] + mey[1]) / 2, { size: 24, weight: 800, color: COL.amber, alpha: hA, align: 'left' });
      // sagittal discrepancy: lower incisors ahead of the upper incisors (reverse overjet)
      const ui = this.kimPt('11', tooth('11').tip, st), li = this.kimPt('41', tooth('41').tip, st);
      const dA = ca(WD.k2severe - 0.1);
      const yy = (ui[1] + li[1]) / 2 + 70;
      this.line(x, [ui[0], ui[1]], [ui[0], yy + 10], COL.red, dA * 0.7, 2, [4, 4]);
      this.line(x, [li[0], li[1]], [li[0], yy + 10], COL.red, dA * 0.7, 2, [4, 4]);
      this.arrow(x, [(ui[0] + li[0]) / 2, yy], [Math.min(ui[0], li[0]) - 2, yy], { color: COL.red, width: 4, alpha: dA, head: 14 });
      this.arrow(x, [(ui[0] + li[0]) / 2, yy], [Math.max(ui[0], li[0]) + 2, yy], { color: COL.red, width: 4, alpha: dA, head: 14 });
      const lp = [250, yy - 40];
      this.line(x, [lp[0] + 120, lp[1]], [Math.min(ui[0], li[0]) - 6, yy], COL.red, dA * 0.8, 2, [4, 5]);
      this.pill(x, 'SAGITTAL DISCREPANCY', lp[0], lp[1], { color: COL.red, alpha: dA, size: 20 });
      // limit of orthodontic (dental) compensation
      const gA = ca(WD.k2skel - 0.2);
      const gx = 240, gw = 600, gy = 1490, lim = 0.58, fill = 0.32 + 0.6 * s.u;
      x.save(); x.globalAlpha = gA;
      x.fillStyle = 'rgba(14,16,20,0.8)'; this.rr(x, gx - 6, gy - 6, gw + 12, 30, 9); x.fill();
      x.fillStyle = COL.green; this.rr(x, gx, gy, Math.min(fill, lim) * gw, 18, 5); x.fill();
      if (fill > lim) { x.fillStyle = COL.red; this.rr(x, gx + lim * gw, gy, (fill - lim) * gw, 18, 5); x.fill(); }
      x.fillStyle = '#ffffff'; x.fillRect(gx + lim * gw - 2, gy - 14, 4, 46);
      x.restore();
      this.text(x, 'DENTAL COMPENSATION', gx, gy - 28, { size: 20, weight: 800, color: '#ffffff', alpha: gA, align: 'left' });
      this.text(x, 'LIMIT', gx + lim * gw, gy + 46, { size: 19, weight: 800, color: '#ffffff', alpha: gA });
      // surgical option (outline of a mandibular set-back) — to be evaluated, not a prescription
      const sA = ca(WD.k2surg - 0.35);
      if (sA > 0.01) {
        const Mt = 1.2;
        const cont = CONTOURS.mandible.post.concat(CONTOURS.mandible.inf.slice().reverse()).filter((p, i) => i % 2 === 0);
        const pts = cont.map((p) => this.sk(warp2(p, 1, st.v, st.r, p, Mt, st.C)));
        x.save(); x.globalAlpha = sA * 0.85; x.strokeStyle = '#ffffff'; x.lineWidth = 3; x.setLineDash([9, 7]);
        x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.stroke(); x.restore();
        const me0 = this.sk(cS.Me);
        this.arrow(x, [me0[0] + 10, me0[1] + 40], [me0[0] - 34, me0[1] + 40], { color: '#ffffff', width: 4, alpha: sA, head: 16 });
        this.text(x, 'SURGICAL OPTION — EVALUATE', W / 2, 1585, { size: 21, weight: 800, color: '#ffffff', alpha: sA, spacing: 1 });
      }
      const kA = ca(WD.k2surg - 0.1), pop = ramp(t, WD.k2surg - 0.1, WD.k2surg + 0.25);
      this.kinetic(x, 'CONSIDER', W / 2, 1300, { size: 54, color: '#ffffff', a: kA, pop, plate: true });
      this.kinetic(x, 'ORTHOGNATHIC SURGERY', W / 2, 1378, { size: 54, color: COL.red, a: kA, pop: ramp(t, WD.k2surg + 0.05, WD.k2surg + 0.4), plate: true });
    } else {
      // closing card: CF is a sum — read every indicator
      const aC = ramp(t, KIMT.fin[0], KIMT.fin[0] + 0.4) * (1 - ramp(t, SC.kim[1] - 0.3, SC.kim[1]));
      const y0 = 420, cx = 90, cw = W - 180, ch = 640;
      x.save(); x.globalAlpha = aC;
      x.fillStyle = 'rgba(30,34,41,0.94)'; this.rr(x, cx, y0, cw, ch, 30); x.fill();
      x.strokeStyle = 'rgba(255,255,255,0.10)'; x.lineWidth = 2; this.rr(x, cx, y0, cw, ch, 30); x.stroke(); x.restore();
      this.text(x, "KIM'S ANALYSIS", W / 2, y0 + 70, { size: 46, weight: 800, color: '#ffffff', alpha: aC, spacing: 3 });
      this.text(x, 'CF = ODI + APDI', W / 2, y0 + 122, { size: 26, weight: 700, color: BRAND.colors.accent, alpha: aC, spacing: 2 });
      const cols = [W / 2 + 40, W / 2 + 190, W / 2 + 330];
      const hi = ramp(t, WD.k3each - 0.1, WD.k3each + 0.25), lo = ramp(t, WD.k3only - 0.1, WD.k3only + 0.25);
      const colA = [aC * (0.75 + 0.25 * hi), aC * (0.75 + 0.25 * hi), aC * (1 - 0.55 * lo * (1 - 0.6 * hi))];
      ['ODI', 'APDI', 'CF'].forEach((h, i) => this.text(x, h, cols[i], y0 + 200, { size: 28, weight: 800, color: i === 0 ? COL.amber : i === 2 ? BRAND.colors.accent : '#ffffff', alpha: colA[i] }));
      const rows = [['CASE 1', 'Class III + horizontal', ['↑', '↑', '↑']], ['CASE 2', 'severe Class III + vertical', ['↓', '↑', '↕']]];
      rows.forEach(([c, d, arr], r) => {
        const yy = y0 + 300 + r * 130;
        this.text(x, c, cx + 50, yy - 14, { size: 30, weight: 800, color: '#ffffff', alpha: aC, align: 'left' });
        this.text(x, d, cx + 50, yy + 22, { size: 21, weight: 600, color: '#cfd6e0', alpha: aC, align: 'left' });
        arr.forEach((s2, i) => this.glyph(x, s2, cols[i], yy, 50, i === 0 ? COL.amber : i === 2 ? BRAND.colors.accent : '#ffffff', colA[i]));
      });
      // highlight the separate indicators
      if (hi > 0.01) {
        x.save(); x.globalAlpha = aC * hi; x.strokeStyle = BRAND.colors.accent; x.lineWidth = 3;
        for (const c of cols.slice(0, 2)) { this.rr(x, c - 62, y0 + 165, 124, 400, 18); x.stroke(); }
        x.restore();
      }
      this.text(x, 'variable', cols[2], y0 + 300 + 130 + 44, { size: 18, weight: 600, color: '#cfd6e0', alpha: aC });
      this.kinetic(x, 'NOT ONLY CF', W / 2, 1180, { size: 58, color: '#ffffff', a: win(t, WD.k3only - 0.1, SC.kim[1], 0.2, 0.3), pop: ramp(t, WD.k3only - 0.1, WD.k3only + 0.25), plate: true });
      this.kinetic(x, 'EACH INDICATOR', W / 2, 1290, { size: 62, color: BRAND.colors.accent, a: win(t, WD.k3each - 0.1, SC.kim[1], 0.2, 0.3), pop: ramp(t, WD.k3each - 0.1, WD.k3each + 0.25), plate: true });
      this.text(x, "Kim's analysis is one part of the diagnosis —", W / 2, 1400, { size: 22, weight: 600, color: '#dfe6ef', alpha: aC });
      this.text(x, 'not a standalone criterion for extraction or surgery.', W / 2, 1432, { size: 22, weight: 600, color: '#dfe6ef', alpha: aC });
    }
  }
  cephOf2(st) { const k = [st.v, st.r, st.M, st.C].map((v) => v.toFixed(3)).join('|'); this._ceph2 = this._ceph2 || new Map(); if (!this._ceph2.has(k)) this._ceph2.set(k, ceph(st.v, st.r, st.M, st.C)); return this._ceph2.get(k); }

  // ================================================================== V2 — closing clinical question (before the brand outro)
  sceneAsk(t, x) {
    const a = ramp(t, SC.ask[0], SC.ask[0] + 0.3);
    const p1 = ramp(t, WD.qFirst - 0.1, WD.qFirst + 0.25), p2 = ramp(t, WD.qWhat - 0.1, WD.qWhat + 0.25);
    this.kinetic(x, 'FIRST OR SECOND', W / 2, 720, { size: 74, color: '#ffffff', a: a * ramp(t, WD.qFirst - 0.12, WD.qFirst + 0.05), pop: p1, plate: true });
    this.kinetic(x, 'PREMOLARS?', W / 2, 830, { size: 74, color: '#ffffff', a: a * ramp(t, WD.qFirst + 0.1, WD.qFirst + 0.3), pop: ramp(t, WD.qFirst + 0.1, WD.qFirst + 0.4), plate: true });
    const cA = a * ramp(t, WD.qFirst + 0.3, WD.qFirst + 0.6);
    this.pill(x, '4s', W / 2 - 110, 960, { color: COL.red, alpha: cA, size: 44 });
    this.text(x, 'or', W / 2, 962, { size: 34, weight: 700, color: '#dfe6ef', alpha: cA });
    this.pill(x, '5s', W / 2 + 110, 960, { color: COL.red, alpha: cA, size: 44 });
    this.kinetic(x, 'WHAT DRIVES YOUR DECISION?', W / 2, 1110, { size: 54, color: BRAND.colors.accent, a: a * ramp(t, WD.qWhat - 0.12, WD.qWhat + 0.05), pop: p2, plate: true, accent: true });
  }

  // ================================================================== scene 07 — saveable guide card
  sceneSheet(t, x) {
    const a = ramp(t, SC.sheet[0], SC.sheet[0] + 0.45) * (V2 ? 1 - ramp(t, SC.sheet[1] - 0.3, SC.sheet[1]) : 1);
    if (a < 0.01) return;
    const y0 = 300, cx = 70, cw = W - 140;
    x.save(); x.globalAlpha = a;
    // card
    const g = x.createLinearGradient(0, y0, 0, y0 + 1280);
    g.addColorStop(0, 'rgba(46,52,62,0.92)'); g.addColorStop(1, 'rgba(26,30,36,0.92)');
    x.fillStyle = g; this.rr(x, cx, y0, cw, 1290, 34); x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.10)'; x.lineWidth = 2; this.rr(x, cx, y0, cw, 1290, 34); x.stroke();
    x.restore();
    const row = (k) => ramp(t, SC.sheet[0] + 0.2 + k * 0.1, SC.sheet[0] + 0.5 + k * 0.1) * a;
    this.text(x, 'EXTRACTION', W / 2, y0 + 92, { size: 60, weight: 800, color: '#ffffff', alpha: row(0), spacing: 3 });
    this.text(x, 'CLINICAL GUIDE', W / 2, y0 + 160, { size: 44, weight: 700, color: BRAND.colors.accent, alpha: row(0), spacing: 6 });
    // table
    const tx0 = cx + 60, tx1 = cx + cw - 60, ty = y0 + 250;
    this.text(x, 'CLINICAL GOAL', tx0, ty, { size: 22, weight: 700, color: '#aeb8c6', alpha: row(1), align: 'left', spacing: 2 });
    this.text(x, 'PATTERN', tx1, ty, { size: 22, weight: 700, color: '#aeb8c6', alpha: row(1), align: 'right', spacing: 2 });
    const rows = [['Bimaxillary protrusion', '4', '4'], ['Class II camouflage', '4', '5'], ['Class III camouflage', '5', '4'], ['Minimal anterior retraction', '5', '5']];
    rows.forEach(([goal, u, l], k) => {
      const yy = ty + 66 + k * 92, al = row(2 + k);
      x.save(); x.globalAlpha = al * 0.9; x.strokeStyle = 'rgba(255,255,255,0.10)'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(tx0, yy - 44); x.lineTo(tx1, yy - 44); x.stroke(); x.restore();
      this.text(x, goal, tx0, yy, { size: 36, weight: 600, color: '#ffffff', alpha: al, align: 'left' });
      x.save(); x.globalAlpha = al; x.font = `800 50px ${F}`; x.textBaseline = 'middle'; x.textAlign = 'right';
      x.fillStyle = l === '4' ? COL.blue : COL.green; x.fillText(l, tx1, yy + 2);
      const wl = x.measureText(l).width; x.fillStyle = '#ffffff'; x.fillText('/', tx1 - wl - 4, yy + 2);
      const ws = x.measureText('/').width; x.fillStyle = u === '4' ? COL.blue : COL.green; x.fillText(u, tx1 - wl - ws - 8, yy + 2);
      x.restore();
    });
    // additional cues
    const cy0 = ty + 66 + 4 * 92 + 20;
    x.save(); x.globalAlpha = row(6) * 0.9; x.strokeStyle = 'rgba(255,255,255,0.10)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(tx0, cy0 - 30); x.lineTo(tx1, cy0 - 30); x.stroke(); x.restore();
    this.text(x, 'ADDITIONAL CUES', tx0, cy0 + 14, { size: 22, weight: 700, color: '#aeb8c6', alpha: row(6), align: 'left', spacing: 2 });
    const cues = [['Profile retraction', 'Consider 4s', COL.blue], ['Molar mesialization + vertical control', 'Consider 5s', COL.green], ['High IMPA + planned retraction', 'Consider lower 4s', COL.blue]];
    cues.forEach(([a1, b1, col], k) => {
      const yy = cy0 + 78 + k * 78, al = row(7 + k);
      this.text(x, a1, tx0, yy, { size: 29, weight: 600, color: '#ffffff', alpha: al, align: 'left' });
      this.text(x, '→ ' + b1, tx1, yy, { size: 29, weight: 800, color: col, alpha: al, align: 'right' });
    });
    // Class III (Kim's analysis as one part of the diagnosis)
    const ky = cy0 + 78 + 3 * 78 + 4;
    x.save(); x.globalAlpha = row(9) * 0.9; x.strokeStyle = 'rgba(255,255,255,0.10)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(tx0, ky - 26); x.lineTo(tx1, ky - 26); x.stroke(); x.restore();
    this.text(x, "SKELETAL CLASS III · KIM'S ANALYSIS AS PART OF DIAGNOSIS", tx0, ky + 14, { size: 20, weight: 700, color: '#aeb8c6', alpha: row(9), align: 'left', spacing: 1 });
    [['Class III + horizontal pattern', 'Extraction: caution', COL.amber], ['Severe Class III + vertical', 'Consider surgery', COL.red]].forEach(([a1, b1, col], k) => {
      const yy = ky + 72 + k * 70, al = row(10 + k);
      this.text(x, a1, tx0, yy, { size: 29, weight: 600, color: '#ffffff', alpha: al, align: 'left' });
      this.text(x, '→ ' + b1, tx1, yy, { size: 29, weight: 800, color: col, alpha: al, align: 'right' });
    });
    this.text(x, 'Clinical guide, not a universal protocol.', W / 2, y0 + 1235, { size: 27, weight: 600, color: '#dfe6ef', alpha: row(12) });
    this.text(x, 'SAVE  ·  SHARE', W / 2, y0 + 1330, { size: 22, weight: 700, color: '#aeb8c6', alpha: row(13) * (1 - ramp(t, OUTRO_T0, OUTRO_T0 + 0.3)), spacing: 4 });
  }

  // ================================================================== 2D primitives
  drawTop(x, a) {
    if (a <= 0.003) return;
    x.save(); x.font = TOP.font; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    if ('letterSpacing' in x) x.letterSpacing = `${TOP.spacing}px`;
    x.globalAlpha = a; x.shadowColor = 'rgba(0,0,0,0.8)'; x.shadowBlur = 10; x.fillStyle = TOP.color; x.fillText(TOP.text, W / 2 + TOP.spacing / 2, TOP.baseline); x.restore();
  }
  text(x, str, px, py, { size = 40, weight = 700, color = '#fff', alpha = 1, spacing = 0, align = 'center', baseline = 'middle', shadow = true } = {}) {
    if (alpha <= 0.003 || !str) return;
    x.save(); x.globalAlpha = Math.min(1, alpha); x.fillStyle = color;
    x.font = `${weight} ${size}px ${F}`; x.textAlign = align; x.textBaseline = baseline;
    if ('letterSpacing' in x) x.letterSpacing = `${spacing}px`;
    if (shadow) { x.shadowColor = 'rgba(0,0,0,0.85)'; x.shadowBlur = 12; }
    x.fillText(str, px + (align === 'center' ? spacing / 2 : 0), py);
    x.restore();
  }
  kinetic(x, str, px, py, { size = 80, color = '#fff', a = 1, pop = 1, plate = false, accent = false, glowCol = null } = {}) {
    if (a <= 0.003) return;
    const sc = 1 + 0.22 * (1 - easeOutBack(pop));
    x.save(); x.globalAlpha = Math.min(1, a); x.translate(px, py); x.scale(sc, sc);
    x.font = `800 ${size}px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    if ('letterSpacing' in x) x.letterSpacing = `${Math.round(size * 0.04)}px`;
    if (plate) {
      const wdt = x.measureText(str).width + size * 0.7, h = size * 1.25;
      x.fillStyle = 'rgba(14,16,20,0.72)'; this.rr(x, -wdt / 2, -h / 2, wdt, h, h * 0.22); x.fill();
      if (accent) { x.fillStyle = BRAND.colors.accent; this.rr(x, -wdt / 2, h / 2 - 5, wdt, 5, 2); x.fill(); }
    }
    if (glowCol) { x.shadowColor = glowCol; x.shadowBlur = 28; } else { x.shadowColor = 'rgba(0,0,0,0.85)'; x.shadowBlur = 16; }
    x.fillStyle = color; x.fillText(str, size * 0.02, 2);
    x.restore();
  }
  kineticBar(x, str, px, py, o) { this.kinetic(x, str, px, py, { ...o, plate: true }); }
  caption(x, pre, str, col, y, a, pop, cx = W / 2) {
    if (a <= 0.003) return;
    const sc = 1 + 0.18 * (1 - easeOutBack(pop));
    x.save(); x.globalAlpha = Math.min(1, a); x.translate(cx, y); x.scale(sc, sc);
    x.font = `800 46px ${F}`; x.textBaseline = 'middle';
    if ('letterSpacing' in x) x.letterSpacing = '2px';
    const w1 = x.measureText(pre + '  ').width, w2 = x.measureText(str).width, tot = w1 + w2, h = 70;
    x.fillStyle = 'rgba(14,16,20,0.78)'; this.rr(x, -tot / 2 - 28, -h / 2, tot + 56, h, 18); x.fill();
    x.fillStyle = col; this.rr(x, -tot / 2 - 28, -h / 2, 8, h, 4); x.fill();
    x.textAlign = 'left'; x.fillStyle = '#ffffff'; x.fillText(pre + '  ', -tot / 2, 2);
    x.fillStyle = col; x.fillText(str, -tot / 2 + w1, 2);
    x.restore();
  }
  pill(x, str, px, py, { color = '#fff', alpha = 1, size = 24, bg = 'rgba(14,16,20,0.78)' } = {}) {
    if (alpha <= 0.003) return;
    x.save(); x.globalAlpha = Math.min(1, alpha);
    x.font = `800 ${size}px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    if ('letterSpacing' in x) x.letterSpacing = '1px';
    const w = x.measureText(str).width + size * 1.1, h = size * 1.55;
    x.fillStyle = bg; this.rr(x, px - w / 2, py - h / 2, w, h, h / 2); x.fill();
    x.strokeStyle = color; x.lineWidth = 2.5; this.rr(x, px - w / 2, py - h / 2, w, h, h / 2); x.stroke();
    x.fillStyle = color; x.fillText(str, px + 0.5, py + 1);
    x.restore();
  }
  rr(x, px, py, w, h, r) {
    x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r);
    x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath();
  }
  arrow(x, a, b, { color = COL.blue, width = 6, alpha = 1, head = 24, progress = 1 } = {}) {
    if (alpha <= 0.003 || progress <= 0.001) return;
    const B = [a[0] + (b[0] - a[0]) * progress, a[1] + (b[1] - a[1]) * progress];
    const ang = Math.atan2(B[1] - a[1], B[0] - a[0]);
    const hl = Math.min(head, Math.hypot(B[0] - a[0], B[1] - a[1]) * 0.6);
    const Sx = [B[0] - Math.cos(ang) * hl * 0.7, B[1] - Math.sin(ang) * hl * 0.7];
    x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
    const pass = (w, c, al, blur) => {
      x.globalAlpha = Math.min(1, al); x.strokeStyle = c; x.fillStyle = c; x.lineWidth = w; x.shadowColor = c; x.shadowBlur = blur;
      x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(...Sx); x.stroke();
      x.beginPath(); x.moveTo(...B);
      x.lineTo(B[0] - hl * Math.cos(ang - 0.42), B[1] - hl * Math.sin(ang - 0.42));
      x.lineTo(B[0] - hl * Math.cos(ang + 0.42), B[1] - hl * Math.sin(ang + 0.42));
      x.closePath(); x.fill();
    };
    pass(width + 5, 'rgba(0,0,0,1)', alpha * 0.45, 0);
    x.globalCompositeOperation = 'lighter'; pass(width + 6, color, alpha * 0.18, 18); x.globalCompositeOperation = 'source-over';
    pass(width, color, alpha, 0);
    x.restore();
  }
  dashed(x, a, b, col, alpha, w = 3) {
    if (alpha <= 0.003) return;
    x.save(); x.globalAlpha = Math.min(1, alpha); x.strokeStyle = col; x.lineWidth = w; x.setLineDash([6, 6]); x.lineCap = 'round';
    x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); x.restore();
  }
  line(x, a, b, col, alpha, w = 3, dash = null) {
    if (alpha <= 0.003) return;
    x.save(); x.globalAlpha = Math.min(1, alpha); x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round';
    if (dash) x.setLineDash(dash);
    x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = 6;
    x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); x.restore();
  }
  dot(x, p, col, alpha, r = 5) {
    if (alpha <= 0.003) return;
    x.save(); x.globalAlpha = Math.min(1, alpha); x.fillStyle = col; x.beginPath(); x.arc(p[0], p[1], r, 0, Math.PI * 2); x.fill(); x.restore();
  }
  bracketV(x, px, y0, y1, col, a) {
    if (a <= 0.003) return;
    x.save(); x.globalAlpha = a; x.strokeStyle = col; x.lineWidth = 3.5;
    x.beginPath(); x.moveTo(px - 12, y0); x.lineTo(px, y0); x.lineTo(px, y1); x.lineTo(px - 12, y1); x.stroke(); x.restore();
  }
  lockIcon(x, px, py, col, a) {
    if (a <= 0.003) return;
    x.save(); x.globalAlpha = a; x.strokeStyle = col; x.fillStyle = col; x.lineWidth = 3.5;
    x.beginPath(); x.arc(px, py - 8, 8, Math.PI, 0); x.stroke();
    this.rr(x, px - 12, py - 8, 24, 18, 4); x.fill();
    x.restore();
  }
}

function lineX(a, da, b, db) {
  const d = da[0] * db[1] - da[1] * db[0];
  const t = ((b[0] - a[0]) * db[1] - (b[1] - a[1]) * db[0]) / d;
  return [a[0] + da[0] * t, a[1] + da[1] * t];
}
