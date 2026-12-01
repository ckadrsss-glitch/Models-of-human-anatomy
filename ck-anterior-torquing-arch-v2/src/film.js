// ============================================================================
//  Film renderer «Selective Root Torque»: Three.js scene (Z-Anatomy upper dentition 11–17 / 21–27 after levelling,
//  11 / 21 retroclined; translucent alveolar bone; twin brackets with true .022 slots; double tubes on 16 / 26;
//  SS .017 × .025 base arch with the anterior bypass under the 11 / 21 bracket bases and cinch-backs; TMA .019 × .025
//  active arch from the auxiliary tubes with a third-order bend) + sagittal cut-away through 11 (section textures:
//  enamel, dentin, pulp, PDL, cortical plates, cancellous bone) + 2D overlay (force system, kinetic typography, brand)
//  composited into one 1080 × 1920 canvas. Wires are natural silver; colour only as temporary explanatory glows.
// ============================================================================
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BRAND, drawLogo } from './brand.js';
import { DURATION, FPS, OUTRO_T0, S, W as W2, cameraAt, sectionOn, clamp01, smooth, lerp, ramp, win, easeOut, easeInOut } from './timeline.js';
import { V, MIR, poseApply, poseDir, poseMatrix, forceSystem } from './model.js';
import { bracketGeometry, bracketSectionShapes, mainTubeGeometry, sweepRect, resample, smoothResample, rrectShape, WIRE, SLOT, SLOT_Z, TUBE_Z, INC_BR } from './geom.js';
import { KEYWORDS, keywordState } from './kinetic.js';

const Wd = BRAND.width, Hd = BRAND.height, F = BRAND.font;
export const COL = {
  orange: '#ff9a3c',   // mechanical stop and its reaction
  blue: '#5cc8ff',     // active moment, direction of root movement
  red: '#ff4f45',      // risk zone of the cortical plate
  yellow: '#ffd23c',   // centre of resistance
  green: '#4be38f',    // main stabilising SS archwire
  white: '#ffffff', dim: '#b6c0ca',
};
const DEG = Math.PI / 180;
const TQ_ALPHA = 30 * DEG;      // third-order bend of the passive TMA anterior segment (illustrative, > torque play)
// nominal geometric torque play of a sharp-edged .017 × .025 wire in a .022 slot: h·cosθ + w·sinθ = s
const PLAY_DEG = (() => { const w = WIRE.tma.w, h = WIRE.tma.h, s = SLOT.h; return (Math.atan2(w, h) - Math.acos(s / Math.hypot(w, h))) * 180 / Math.PI; })();
const PLAY = PLAY_DEG * DEG;

// ---------------------------------------------------------------------------- background (graphite, well lit)
let _bg = null;
function filmBackground() {
  if (_bg) return _bg;
  const c = document.createElement('canvas'); c.width = Wd; c.height = Hd; const x = c.getContext('2d');
  const g = x.createRadialGradient(Wd * 0.5, Hd * 0.46, 0, Wd * 0.5, Hd * 0.46, Hd * 0.72);
  g.addColorStop(0, '#3a3e44'); g.addColorStop(0.45, '#26292d'); g.addColorStop(1, '#121315');
  x.fillStyle = g; x.fillRect(0, 0, Wd, Hd);
  const img = x.getImageData(0, 0, Wd, Hd), d = img.data; let s = 1234567;
  for (let i = 0; i < d.length; i += 4) { s = (s * 1103515245 + 12345) & 0x7fffffff; const n = ((s >> 16) & 3) - 1.5; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  x.putImageData(img, 0, 0);
  return (_bg = c);
}
const TOP = { text: 'CK BIOMECHANICS', font: '500 28px Inter, "Helvetica Neue", Arial, sans-serif', color: '#eef2f7', baseline: 212.5, spacing: 10.4 };

// ---------------------------------------------------------------------------- materials
function boneMaterial() {
  const uniforms = { uColor: { value: new THREE.Color('#e6dac6') }, uRim: { value: new THREE.Color('#fff4e0') }, uAlpha: { value: 1 },
    uBase: { value: 0.16 }, uRimA: { value: 0.5 }, uYmax: { value: 12.5 } };
  const m = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, clipping: true,
    vertexShader: /* glsl */`#include <clipping_planes_pars_vertex>
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vY = wp.y;
        vV = normalize(cameraPosition - wp.xyz); vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }`,
    fragmentShader: /* glsl */`#include <clipping_planes_pars_fragment>
      uniform vec3 uColor; uniform vec3 uRim; uniform float uAlpha, uBase, uRimA, uYmax; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){
        #include <clipping_planes_fragment>
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        float fr = pow(1.0 - abs(dot(n, normalize(vV))), 2.0);
        vec3 L = normalize(vec3(-0.3, 0.8, 0.6)); float dif = 0.6 + 0.4 * dot(n, L);
        vec3 c = mix(uColor * (0.62 + 0.5 * dif), uRim, fr * 0.7);
        float a = (uBase + uRimA * fr) * uAlpha * (1.0 - smoothstep(uYmax - 5.0, uYmax, vY)); if (a < 0.003) discard;
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }`,
  });
  return m;
}
function ghostMaterial(color) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uAlpha: { value: 0 } }, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`varying vec3 vN; varying vec3 vV;
      void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: /* glsl */`uniform vec3 uColor; uniform float uAlpha; varying vec3 vN; varying vec3 vV;
      void main(){ float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.6);
        float a = (0.03 + 0.5*fr) * uAlpha; if (a < 0.003) discard; gl_FragColor = vec4(uColor * a, a);
        #include <colorspace_fragment>
      }`,
  });
}
function toothMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.3,
    sheen: 0.3, sheenRoughness: 0.5, sheenColor: new THREE.Color('#e3eeff'), envMapIntensity: 0.7 });
  const u = { uGlow: { value: new THREE.Color(COL.blue) }, uGlowAmt: { value: 0 }, uDim: { value: 0 } };
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aAO; attribute float aEnamel; varying float vAO; varying float vEn; varying vec3 vVw; varying vec3 vNw;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAO = aAO; vEn = aEnamel; vVw = (modelMatrix*vec4(position,1.0)).xyz; vNw = normalize(mat3(modelMatrix)*normal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uGlow; uniform float uGlowAmt; uniform float uDim; varying float vAO; varying float vEn; varying vec3 vVw; varying vec3 vNw;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float en = smoothstep(0.25, 0.8, vEn);
        diffuseColor.rgb = mix(vec3(0.86, 0.76, 0.60), vec3(0.93, 0.91, 0.87), en) * (1.0 - 0.5 * uDim);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.6, 0.24, vEn);')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        { float ao = mix(1.0, pow(clamp(vAO*1.05+0.05,0.0,1.0), 1.4), mix(0.7, 0.25, vEn));
          reflectedLight.indirectDiffuse *= ao; reflectedLight.directDiffuse *= mix(1.0, ao, 0.6); reflectedLight.indirectSpecular *= ao; }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float fr = pow(1.0 - abs(dot(normalize(vNw), normalize(cameraPosition - vVw))), 2.0);
          totalEmissiveRadiance += uGlow * uGlowAmt * (0.05 + 0.8*fr); }`);
  };
  m.customProgramCacheKey = () => 'ck-tooth';
  return m;
}
// natural silver metals: polished stainless steel (SS wire, brackets, tubes), satin TMA (slightly warmer, less mirror-like)
const steel = () => new THREE.MeshPhysicalMaterial({ color: 0xb4bcc6, metalness: 1, roughness: 0.2, envMapIntensity: 1.0, clearcoat: 0.4, clearcoatRoughness: 0.12 });
const tmaMat = () => new THREE.MeshPhysicalMaterial({ color: 0x9aa1aa, metalness: 1, roughness: 0.3, envMapIntensity: 0.95, clearcoat: 0.25, clearcoatRoughness: 0.3 });
const glowMat = (c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c), transparent: true, opacity: 0, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending });
const OUT_PAD = 0.5;

/** parallel-transported "up" vectors along a polyline, starting from up0 at index i0 (both directions) */
function transportUps(pts, up0, i0 = 0) {
  const n = pts.length, ups = new Array(n);
  const T = (i) => new THREE.Vector3(...pts[Math.min(n - 1, i + 1)]).sub(new THREE.Vector3(...pts[Math.max(0, i - 1)])).normalize();
  const go = (from, step) => {
    let U = new THREE.Vector3(...up0), Tp = T(from); U.addScaledVector(Tp, -U.dot(Tp)).normalize(); ups[from] = U.toArray();
    for (let i = from + step; i >= 0 && i < n; i += step) {
      const Tn = T(i), ax = Tp.clone().cross(Tn), s = ax.length();
      if (s > 1e-9) U.applyAxisAngle(ax.divideScalar(s), Math.asin(Math.min(1, s)) * (Tp.dot(Tn) < 0 ? -1 : 1));
      U.addScaledVector(Tn, -U.dot(Tn)).normalize(); ups[i] = U.toArray(); Tp = Tn;
    }
  };
  go(i0, 1); go(i0, -1);
  return ups;
}

async function loadDentition(url = 'assets/dentition') {
  const [hdr, buf] = await Promise.all([fetch(url + '.json').then((r) => r.json()), fetch(url + '.bin').then((r) => r.arrayBuffer())]);
  const geos = {};
  for (const m of hdr.meshes) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, m.position[0], m.vertices * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, m.normal[0], m.vertices * 3), 3, true));
    g.setAttribute('aAO', new THREE.BufferAttribute(new Uint8Array(buf, m.ao[0], m.vertices), 1, true));
    g.setAttribute('aEnamel', new THREE.BufferAttribute(new Uint8Array(buf, m.enamel[0], m.vertices), 1, true));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, m.index[0], m.triangles * 3), 1));
    g.computeBoundingSphere(); geos[m.name] = g;
  }
  return { hdr, geos, M: Object.fromEntries(hdr.meshes.map((m) => [m.name, m])) };
}
const loadTex = (url) => new Promise((res, rej) => new THREE.TextureLoader().load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; res(t); }, undefined, rej));

// ---------------------------------------------------------------------------- film
export class Film {
  constructor() {
    this.out = document.createElement('canvas'); this.out.width = Wd; this.out.height = Hd;
    this.ctx = this.out.getContext('2d');
  }
  async init() {
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(1); r.setSize(Wd, Hd, false);
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.9;
    r.setClearColor(0x000000, 0); r.localClippingEnabled = true;
    const sc = this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r);
    sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; sc.environmentIntensity = 0.65;
    const cam = this.camera = new THREE.PerspectiveCamera(30, Wd / Hd, 2, 3000); sc.add(cam);
    const L = (c, i, p) => { const l = new THREE.DirectionalLight(c, i); l.position.set(...p); cam.add(l); l.target = cam; return l; };
    L(0xfff4e8, 2.6, [-120, 220, 240]); L(0xe6eeff, 1.0, [240, -40, 180]); L(0xcfe8ff, 2.2, [140, 160, -260]); L(0xb8d4ff, 1.4, [-200, -40, -220]); L(0xffffff, 1.1, [0, 40, 300]);
    sc.add(new THREE.HemisphereLight(0xeef2ff, 0x1a1816, 0.45));
    this.bgCanvas = filmBackground();

    const { hdr, geos, M } = await loadDentition();
    this.hdr = hdr; this.M = M; this.AX = hdr.incAxis; this.P = hdr.poses;
    const sec = this.sec = hdr.section;
    this.clipPlane = new THREE.Plane(new THREE.Vector3(...sec.n), -V.dot(sec.n, sec.origin));
    this.clip = [];                                            // shared clipping list: [] or [plane]

    // ---------------- teeth (11 / 21 in posable groups)
    this.teeth = {}; this.incG = {};
    for (const f of ['11', '21']) { const g = new THREE.Group(); g.matrixAutoUpdate = false; sc.add(g); this.incG[f] = g; }
    this.fixedG = new THREE.Group(); sc.add(this.fixedG);
    for (const m of hdr.meshes) {
      if (m.name === 'bone') continue;
      const f = m.name.slice(1), mat = toothMaterial(); mat.clippingPlanes = this.clip;
      const mesh = new THREE.Mesh(geos[m.name], mat); mesh.renderOrder = 1;
      (this.incG[f] || this.fixedG).add(mesh); this.teeth[f] = { mesh, mat };
    }
    this.ghostMat = ghostMaterial('#ffffff');
    this.ghost = ['11', '21'].map((f) => { const g = new THREE.Mesh(geos['U' + f], this.ghostMat); g.renderOrder = 7; g.visible = false; sc.add(g); return g; });
    // ---------------- bone
    this.boneMat = boneMaterial(); this.boneMat.clippingPlanes = this.clip;
    this.bone = new THREE.Mesh(geos.bone, this.boneMat); this.bone.renderOrder = 4; sc.add(this.bone);

    // ---------------- brackets, tubes, ligatures
    this.metal = steel(); this.metal.clippingPlanes = this.clip;
    const frameQ = (f) => { const fr = this.frame(f); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...fr.x), new THREE.Vector3(...fr.y), new THREE.Vector3(...fr.z))); };
    const gInc = bracketGeometry({ padW: INC_BR.padW, padH: INC_BR.padH, wingW: 0.95 }), gLat = bracketGeometry({ padW: 2.6, padH: 2.7, wingW: 0.85 }), gBuc = bracketGeometry({ padW: 3.1, padH: 3.0, wingW: 1.0 });
    this.brackets = {}; this.ligs = {};
    this.ligMat = new THREE.MeshPhysicalMaterial({ color: 0x9aa4b0, roughness: 0.32, metalness: 0.85, envMapIntensity: 0.9 }); this.ligMat.clippingPlanes = this.clip;
    const ligGeo = (w, h) => { const g = new THREE.TorusGeometry(1, 0.13, 10, 40); g.scale(w, h, 1); g.translate(0, 0, SLOT_Z + 0.42); return g; };
    for (const f of ['15', '14', '13', '12', '11', '21', '22', '23', '24', '25']) {
      const geo = f[1] === '1' ? gInc : f[1] === '2' ? gLat : gBuc;
      const b = new THREE.Mesh(geo, this.metal); b.position.set(...M['U' + f].fa); b.quaternion.copy(frameQ(f)); b.renderOrder = 2;
      (this.incG[f] || this.fixedG).add(b); this.brackets[f] = b;
      const lg = new THREE.Mesh(ligGeo(f[1] === '1' ? 1.35 : f[1] === '2' ? 1.2 : 1.42, 1.2), this.ligMat); lg.renderOrder = 3; b.add(lg); this.ligs[f] = lg;
    }
    this.tubes = {};
    for (const f of ['16', '26']) {
      const t = new THREE.Mesh(mainTubeGeometry(), this.metal); t.position.set(...M['U' + f].fa); t.quaternion.copy(frameQ(f)); t.renderOrder = 2;
      this.fixedG.add(t); this.tubes[f] = t;
    }
    // ---------------- SS base arch (one continuous wire; index 0 = distal end of the right cinch-back)
    const ssPts = this.ssPts = resample(hdr.wire.ss, 1100);
    this.ssUps = transportUps(ssPts, [0, 1, 0], Math.floor(ssPts.length / 2));
    this.ssMat = steel(); this.ssMat.clippingPlanes = this.clip;
    this.ss = new THREE.Mesh(sweepRect(ssPts, WIRE.ss.w, WIRE.ss.h, this.ssUps), this.ssMat); this.ss.renderOrder = 2; sc.add(this.ss);
    this.ssIdx = this.ss.geometry.index.count;
    // glows: anterior bypass (mechanical stop) and the two cinch-backs
    const yS = hdr.wire.yStop, front = ssPts.map((p, i) => [p, i]).filter(([p]) => Math.abs(p[1] - yS) < 0.05 && Math.abs(p[0]) < 9);
    const fi = front.map(([, i]) => i); this.frontRange = [Math.min(...fi), Math.max(...fi)];
    const sub = (a, b) => [ssPts.slice(a, b + 1), this.ssUps.slice(a, b + 1)];
    const [fp, fu] = sub(...this.frontRange);
    this.stopGlow = new THREE.Mesh(sweepRect(fp, WIRE.ss.w + OUT_PAD, WIRE.ss.h + OUT_PAD, fu), glowMat(COL.orange)); this.stopGlow.renderOrder = 8; sc.add(this.stopGlow);
    const cinchIdx = (end) => { const c = hdr.wire.cinch[end].bendStart; let best = [1e9, 0]; ssPts.forEach((p, i) => { const d = V.len(V.sub(p, c)); if (d < best[0]) best = [d, i]; }); return best[1]; };
    const iR = cinchIdx('right'), iL = cinchIdx('left');
    this.cinchGlow = [sub(0, iR + 6), sub(iL - 6, ssPts.length - 1)].map(([p, u]) => { const m = new THREE.Mesh(sweepRect(p, WIRE.ss.w + OUT_PAD, WIRE.ss.h + OUT_PAD, u), glowMat(COL.orange)); m.renderOrder = 8; sc.add(m); return m; });
    this.ssGlowAll = new THREE.Mesh(sweepRect(ssPts, WIRE.ss.w + OUT_PAD, WIRE.ss.h + OUT_PAD, this.ssUps), glowMat(COL.orange)); this.ssGlowAll.renderOrder = 8; sc.add(this.ssGlowAll);
    // ---------------- TMA active arch (passive ↔ active), third-order roll on the anterior segment
    this.tmaA = hdr.wire.tmaActive; this.tmaP = hdr.wire.tmaPassive; this.tmaPre = hdr.wire.tmaPre; this.tmaN = 520;
    const nAnt = hdr.wire.nAnt, nTot = this.tmaA.length, mid = (nTot - 1) / 2;
    // anterior weight per source point: 1 between the two incisor brackets, smooth to 0 across the steps
    this.tmaW = this.tmaA.map((_, i) => { const k = Math.abs(i - mid); return 1 - smooth((k - (nAnt - 1)) / 8); });
    this.tmaMat = tmaMat(); this.tmaMat.clippingPlanes = this.clip;
    const t0 = this.tmaPts(0, 0, 0);
    this.hookR = hdr.wire.hooks['16']; this.hookL = hdr.wire.hooks['26'];
    this.tma = new THREE.Mesh(sweepRect(t0.pts, WIRE.tma.w, WIRE.tma.h, t0.ups, null, 0.07, t0.roll), this.tmaMat); this.tma.renderOrder = 2; sc.add(this.tma);
    this.tmaGhostMat = ghostMaterial('#d6f0ff');
    this.tmaGhost = new THREE.Mesh(sweepRect(t0.pts, WIRE.tma.w, WIRE.tma.h, t0.ups), this.tmaGhostMat); this.tmaGhost.renderOrder = 7; sc.add(this.tmaGhost);
    this.tmaGlow = new THREE.Mesh(sweepRect(t0.pts, WIRE.tma.w + OUT_PAD, WIRE.tma.h + OUT_PAD, t0.ups), glowMat(COL.blue)); this.tmaGlow.renderOrder = 8; sc.add(this.tmaGlow);
    this.tmaKey = '';
    // ---------------- omega loops: steel tie-back ligatures to the 16 / 26 main tubes + green glows
    const ligSteel = new THREE.MeshPhysicalMaterial({ color: 0xa8b0ba, metalness: 1, roughness: 0.28, envMapIntensity: 1.0 }); ligSteel.clippingPlanes = this.clip;
    this.omegaLig = []; this.omegaLigGlow = []; this.omegaGlow = [];
    for (const side of ['right', 'left']) {
      const om = hdr.wire.cinch[side].omega;
      const crv = new THREE.CatmullRomCurve3(om.ligature.map((p) => new THREE.Vector3(...p)), true, 'centripetal');
      const lm = new THREE.Mesh(new THREE.TubeGeometry(crv, 200, 0.16, 8, true), ligSteel); lm.renderOrder = 3; sc.add(lm); this.omegaLig.push(lm);
      const lg = new THREE.Mesh(new THREE.TubeGeometry(crv, 200, 0.3, 8, true), glowMat(COL.green)); lg.material.side = THREE.FrontSide; lg.renderOrder = 8; sc.add(lg); this.omegaLigGlow.push(lg);
      // omega glow: the part of the SS polyline within 1.6 mm of the loop centre
      const c0 = om.centre, idx = ssPts.map((p, i) => [V.len(V.sub(p, c0)), i]).filter(([d]) => d < 2.6).map(([, i]) => i);
      const a = Math.min(...idx), b = Math.max(...idx);
      const og = new THREE.Mesh(sweepRect(ssPts.slice(a, b + 1), WIRE.ss.w + OUT_PAD, WIRE.ss.h + OUT_PAD, this.ssUps.slice(a, b + 1)), glowMat(COL.green)); og.renderOrder = 8; sc.add(og); this.omegaGlow.push(og);
    }
    this.ssGlowAll.material.color.set(COL.green);
    for (const c of this.cinchGlow) c.material.color.set(COL.green);
    // ---------------- orthodontic tension gauge (activation check, ≈ 50 gf in the lecture example)
    {
      const G = this.gauge = new THREE.Group(); sc.add(G); G.visible = false;
      const mats = [new THREE.MeshPhysicalMaterial({ color: 0xc9ced4, metalness: 1, roughness: 0.25 }), new THREE.MeshPhysicalMaterial({ color: 0x2b2f35, metalness: 0.3, roughness: 0.5 })];
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 8, 16), mats[0]); rod.position.y = -4.6; G.add(rod);
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.16, 8, 20, Math.PI * 1.3), mats[0]); hook.rotation.z = Math.PI * 0.6; hook.position.set(0.3, -0.55, 0); G.add(hook);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 2.2, 40), mats[1]); body.rotation.x = Math.PI / 2; body.position.y = -12.6; G.add(body);
      this.dialCanvas = document.createElement('canvas'); this.dialCanvas.width = this.dialCanvas.height = 512;
      this.dialTex = new THREE.CanvasTexture(this.dialCanvas); this.dialTex.colorSpace = THREE.SRGBColorSpace;
      const faceM = new THREE.MeshBasicMaterial({ map: this.dialTex, transparent: true, toneMapped: false });
      const face = new THREE.Mesh(new THREE.CircleGeometry(4.8, 48), faceM); face.position.y = -12.6; G.add(face);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 12, 16), mats[1]); handle.position.y = -23.5; G.add(handle);
      G.userData = { mats: [...mats, faceM], face };
      this.drawDial(0);
      this.gaugeIdxSrc = hdr.wire.hookBottom;
    }
    // ---------------- straight levelling wire of scene 02 (round, through every slot incl. 11 / 21)
    this.niti = new THREE.Mesh(new THREE.BufferGeometry(), (() => { const m = steel(); m.clippingPlanes = this.clip; return m; })()); this.niti.renderOrder = 2; sc.add(this.niti);
    this.nitiKey = '';

    // ---------------- sagittal section through 11 (textures, rigidly attached to the plane)
    const [U0, U1, V0, V1] = sec.extent;
    const [texT, texB, texR] = await Promise.all([loadTex(sec.tooth), loadTex(sec.bone), loadTex(sec.risk)]);
    const quad = (tex, off, op = 1) => {
      const g = new THREE.PlaneGeometry(U1 - U0, V1 - V0); g.translate((U0 + U1) / 2, (V0 + V1) / 2, 0);
      const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, opacity: op, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(g, m); this.toPlane(mesh, off); mesh.renderOrder = 10; return mesh;
    };
    this.secBone = quad(texB, -0.03); this.secBone.renderOrder = 10; sc.add(this.secBone);
    this.secRisk = quad(texR, -0.04, 0); this.secRisk.renderOrder = 11; this.secRisk.material.blending = THREE.NormalBlending; sc.add(this.secRisk);
    this.secTooth = quad(texT, -0.05); this.secTooth.renderOrder = 12; this.incG['11'].add(this.secTooth);
    // bracket of 11 in section (metal, 2D shapes in the bracket frame) + ligature cross-sections
    const secMetal = new THREE.MeshBasicMaterial({ color: 0x7d8792, side: THREE.DoubleSide, toneMapped: false }); const edgeM = new THREE.LineBasicMaterial({ color: 0x1b1e22, depthTest: false });
    this.secBr = new THREE.Group(); this.incG['11'].add(this.secBr);
    for (const s of bracketSectionShapes({ padH: INC_BR.padH })) { const g = new THREE.ShapeGeometry(s); const m = new THREE.Mesh(g, secMetal); m.renderOrder = 13; this.secBr.add(m); const e = new THREE.LineSegments(new THREE.EdgesGeometry(g), edgeM); e.position.z = 0.003; e.renderOrder = 13; this.secBr.add(e); }
    { const fr = this.frame('11'), fa = M.U11.fa, mx = new THREE.Matrix4().makeBasis(new THREE.Vector3(...fr.z), new THREE.Vector3(...fr.y), new THREE.Vector3(...fr.x));
      mx.setPosition(...V.add(fa, V.mul(sec.n, -0.07))); this.secBr.matrixAutoUpdate = false; this.secBr.matrix.copy(mx); }
    this.secLig = new THREE.Group(); this.secBr.add(this.secLig);
    for (const sy of [-1, 1]) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.15, 20), new THREE.MeshStandardMaterial({ color: 0x8c96a2, metalness: 0.8, roughness: 0.35, side: THREE.DoubleSide })); m.position.set(SLOT_Z + 0.42, sy * 1.2, 0.002); m.renderOrder = 14; this.secLig.add(m); }
    // wire cross-sections at the plane
    const wsec = (w, h, mat) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(rrectShape(w, h, 0.07)), mat); m.matrixAutoUpdate = false; m.renderOrder = 15; sc.add(m);
      const rim = new THREE.Mesh(new THREE.ShapeGeometry(rrectShape(w + 0.16, h + 0.16, 0.12)), new THREE.MeshBasicMaterial({ color: 0x0c0d0f, side: THREE.DoubleSide })); rim.position.z = 0.004; rim.renderOrder = 14; m.add(rim); return m; };
    const ssSecMat = new THREE.MeshBasicMaterial({ color: 0xe6ebf0, side: THREE.DoubleSide, toneMapped: false });
    const tmaSecMat = new THREE.MeshBasicMaterial({ color: 0xc9ced4, side: THREE.DoubleSide, toneMapped: false });
    this.ssSec = wsec(WIRE.ss.w, WIRE.ss.h, ssSecMat); this.tmaSec = wsec(WIRE.tma.w, WIRE.tma.h, tmaSecMat);
    this.nitiSec = new THREE.Mesh(new THREE.CircleGeometry(WIRE.niti.r, 28), ssSecMat); this.nitiSec.matrixAutoUpdate = false; this.nitiSec.renderOrder = 14; sc.add(this.nitiSec);
    this.ssSecPose = this.planeHit(ssPts, this.ssUps, [-4.5, yS, 12]);
    // start-root outline (white dashed) in uv
    this.rootOutline = this.rootRun(sec.outline);

    await Promise.all([document.fonts.load(`800 60px ${F}`), document.fonts.load(`700 40px ${F}`), document.fonts.load(`600 30px ${F}`), document.fonts.load(TOP.font)]);
    for (const t of [0.5, 13.0, 14.6, 20, 23.5, 26, 28, 32, 34.5, 36.5, 38.6, 41, 46, 49, 52.6, 55.5, 58.5]) this.renderTime(t);   // compile programs
  }

  // ------------------------------------------------------------------ geometry helpers
  /** attachment frame on a tooth: z = faN (labial), y = gingival (+y-ish), x = y × z */
  frame(f) {
    const m = this.M['U' + f], z = V.norm(m.faN); let y = V.sub([0, 1, 0], V.mul(z, z[1])); y = V.norm(y);
    return { x: V.cross(y, z), y, z };
  }
  /** place a mesh lying in the section plane (local x = u, y = v), offset towards the camera (−n) */
  toPlane(mesh, off) {
    const s = this.sec, mx = new THREE.Matrix4().makeBasis(new THREE.Vector3(...s.u), new THREE.Vector3(...s.v), new THREE.Vector3(...s.n));
    mx.setPosition(...V.add(s.origin, V.mul(s.n, off))); mesh.matrixAutoUpdate = false; mesh.matrix.copy(mx);
  }
  uv2w(u, v, off = 0) { const s = this.sec; return V.add(V.add(V.add(s.origin, V.mul(s.u, u)), V.mul(s.v, v)), V.mul(s.n, off)); }
  w2uv(p) { const s = this.sec, q = V.sub(p, s.origin); return [V.dot(q, s.u), V.dot(q, s.v)]; }
  /** intersection of a polyline with the section plane nearest to `near`; returns { p, up, t } */
  planeHit(pts, ups, near) {
    const s = this.sec, d = (p) => V.dot(V.sub(p, s.origin), s.n); let best = null;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = d(pts[i]), b = d(pts[i + 1]);
      if (a * b <= 0 && a !== b) {
        const u = a / (a - b), p = V.lerp(pts[i], pts[i + 1], u), up = V.norm(V.lerp(ups[i], ups[i + 1], u)), dist = V.len(V.sub(p, near));
        if (!best || dist < best.dist) best = { p, up, dist, i };
      }
    }
    return best;
  }
  /** place a wire cross-section (local x = labio-lingual, y = the wire's h axis) at a plane hit, rotated by roll */
  setWireSec(mesh, hit, roll = 0) {
    if (!hit) { mesh.visible = false; return; }
    const s = this.sec; let up = V.sub(hit.up, V.mul(s.n, V.dot(hit.up, s.n))); up = V.norm(up);
    const c = Math.cos(roll), sn = Math.sin(roll); const lab = V.cross(up, s.n);
    const y = V.add(V.mul(up, c), V.mul(lab, sn)), x = V.cross(y, s.n);
    const mx = new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...s.n));
    mx.setPosition(...V.add(hit.p, V.mul(s.n, -0.09))); mesh.matrix.copy(mx); mesh.visible = true;
  }
  rootRun(ol) {
    const n = ol.length, isR = ol.map((p) => p[2] === 1); let best = [0, 0];
    for (let i = 0; i < n; i++) { if (!isR[i] || isR[(i - 1 + n) % n]) continue; let k = 0; while (k < n && isR[(i + k) % n]) k++; if (k > best[1]) best = [i, k]; }
    const out = []; for (let k = 0; k < best[1]; k++) out.push(ol[(best[0] + k) % n]); return out;
  }
  /** TMA geometry (V2.1): ins 0 = before insertion (whole arch apical to the slots) … 1 = anterior segment in the 11 / 21 slots with
   *  the cantilever arms FREE (passive, ends gingival); act 0 → 1 = arms deflected occlusally and their hooks engaged on the main
   *  SS archwire; eng = third-order engagement in the slots (roll −TQ_ALPHA → −PLAY) */
  tmaPts(ins, eng, act = 0, incS = 0, incPose = null) {
    const A = this.tmaA, P = this.tmaP, Q = this.tmaPre, n = A.length;
    let pts = A.map((p, i) => V.add(V.lerp(P[i], p, act), V.mul(V.sub(Q[i], P[i]), 1 - ins)));
    if (incPose && incS > 0) pts = pts.map((p, i) => { const w = this.tmaW[i]; if (w < 1e-3) return p; const tooth = p[0] < 0 ? '11' : '21'; return V.lerp(p, poseApply(incPose, this.AX, p, incS, tooth), w); });
    const res = smoothResample(pts, this.tmaN);
    const wts = resample(this.tmaW.map((w, i) => [w, i, 0]), this.tmaN).map((q) => q[0]);
    if (this.gaugeIdxSrc != null && this.gaugeIdx == null) this.gaugeIdx = Math.round(this.gaugeIdxSrc / (n - 1) * (this.tmaN - 1));
    let ups = transportUps(res, [0, 1, 0], Math.floor(this.tmaN / 2));
    const slotUp = (tooth) => { const fr = this.frame(tooth); return incPose && incS > 0 ? poseDir(incPose, this.AX, fr.y, incS, tooth) : fr.y; };
    const u11 = slotUp('11'), u21 = slotUp('21');
    ups = ups.map((u, i) => { const w = wts[i] * ins; if (w < 1e-3) return u; const su = res[i][0] < 0 ? u11 : u21; return V.norm(V.lerp(u, su, w)); });
    const r0 = this.rollAt(eng), roll = wts.map((w) => r0 * w);
    return { pts: res, ups, roll, wts };
  }

  // ------------------------------------------------------------------ state (pure functions of t)
  /** incisor pose: { pose, s } — 'tip' in scene 02, 'torque' from scene 06 on */
  incState(t) {
    if (t >= S.tip2[0] && t < S.back2[1]) return { pose: this.P.tip, s: ramp(t, ...S.tip2) * (1 - ramp(t, ...S.back2)), key: 'tip' };
    if (t >= S.move6[0]) return { pose: this.P.torque, s: ramp(t, ...S.move6), key: 'torque' };
    return { pose: this.P.start, s: 0, key: 'start' };
  }
  applyIncPose(st) {
    for (const f of ['11', '21']) { const g = this.incG[f]; g.matrix.fromArray(poseMatrix(st.pose, this.AX, st.s, f)); g.matrixWorldNeedsUpdate = true; }
  }

  // ------------------------------------------------------------------ frame
  renderFrame(i) { return this.renderTime(i / FPS); }
  renderTime(tIn) {
    const t = this.t = Math.min(Math.max(tIn, 0), DURATION - 1e-6);
    const x = this.ctx; x.globalAlpha = 1; x.drawImage(this.bgCanvas, 0, 0);
    this.applyCamera(this.camOverride || cameraAt(t));
    this.updateScene(t);
    const r = this.renderer; r.setViewport(0, 0, Wd, Hd); r.clear(); r.render(this.scene, this.camera);
    x.drawImage(r.domElement, 0, 0);
    if (this.noOverlay) return this.out;
    this.drawOverlay(x, t);
    x.drawImage(this.topShade ??= this.makeTopShade(), 0, 0);
    this.drawKeywords(x, t);
    this.text(x, 'BIOMECHANICAL MODEL · NUMBERS = LECTURE EXAMPLE · NOT A FINITE-ELEMENT SIMULATION', Wd / 2, 1586, { size: 16, weight: 600, color: COL.dim, alpha: win(t, 16.3, OUTRO_T0, 0.6, 0.5) * 0.8 * (1 - win(t, S.forces + 1.0, S.sec6, 0.3, 0.2)), spacing: 1.5 });
    this.drawTop(x, 1 - smooth((t - OUTRO_T0) / 0.6));
    if (t >= OUTRO_T0) this.outro(x, t - OUTRO_T0);
    return this.out;
  }
  makeTopShade() {
    const c = document.createElement('canvas'); c.width = Wd; c.height = 560; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 560);
    g.addColorStop(0, 'rgba(10,11,13,0.72)'); g.addColorStop(0.55, 'rgba(10,11,13,0.36)'); g.addColorStop(1, 'rgba(10,11,13,0)');
    x.fillStyle = g; x.fillRect(0, 0, Wd, 560); return c;
  }
  drawTop(x, a) {
    if (a <= 0.003) return;
    x.save(); x.font = TOP.font; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; if ('letterSpacing' in x) x.letterSpacing = `${TOP.spacing}px`;
    x.globalAlpha = a; x.shadowColor = 'rgba(0,0,0,0.85)'; x.shadowBlur = 10; x.fillStyle = TOP.color; x.fillText(TOP.text, Wd / 2 + TOP.spacing / 2, TOP.baseline); x.restore();
  }
  outro(x, u) {
    const e = (v) => smooth(v);
    x.save(); x.globalAlpha = e(u / 0.9); x.drawImage(this.bgCanvas, 0, 0, Wd, Hd); x.restore();
    drawLogo(x, Wd / 2, Hd * 0.455, { circleA: e((u - 0.55) / 0.8), wordA: e((u - 1.15) / 0.8) });
  }
  applyCamera(c) {
    const cam = this.camera, az = c.az * DEG, el = c.el * DEG;
    const dir = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
    cam.position.set(c.tgt[0] + dir[0] * c.dist, c.tgt[1] + dir[1] * c.dist, c.tgt[2] + dir[2] * c.dist);
    cam.up.set(-Math.sin(el) * Math.sin(az), Math.cos(el), -Math.sin(el) * Math.cos(az));
    cam.lookAt(...c.tgt); cam.fov = c.fov; cam.aspect = Wd / Hd; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }

  // ------------------------------------------------------------------ 3D state (V2)
  updateScene(t) {
    const secOn = this.sectionOverride ?? sectionOn(t);
    this.clip.length = 0; if (secOn) this.clip.push(this.clipPlane);
    const IS = this.IS = this.incState(t); this.applyIncPose(IS);
    for (const [f, o] of Object.entries(this.teeth)) { o.mat.userData.u.uGlowAmt.value = 0; o.mat.userData.u.uDim.value = secOn && f !== '11' ? 1 : 0; }
    const app = this.app = {
      brackets: t >= S.appear2[0],
      niti: t >= S.appear2[0] && t < 16.2,
      ss: t >= S.ssDraw[0],
      tma: t >= S.tmaIn[0],
    };
    if (this.forceAll) Object.assign(app, { brackets: true, niti: false, ss: true, tma: true });
    if (this.hide) for (const k of Object.keys(this.hide)) app[k] = false;
    const brA = app.brackets;
    for (const f in this.brackets) this.brackets[f].visible = brA;
    for (const f in this.tubes) this.tubes[f].visible = brA;
    const ligInc = app.niti || (app.tma && (this.ligOverride ?? (t >= S.lig[0] + 0.3)));
    for (const f in this.ligs) this.ligs[f].visible = brA && (f[1] === '1' ? ligInc : (app.niti || app.ss));
    const bu = this.boneMat.uniforms; bu.uBase.value = secOn ? 0.1 : 0.17; bu.uRimA.value = secOn ? 0.38 : 0.5;
    // SS main archwire: draw-on from the right molar; omega tie-back ligatures with the wire
    this.ss.visible = app.ss;
    const sd = this.forceAll ? 1 : ramp(t, ...S.ssDraw, (u) => clamp01(u));
    this.ss.geometry.setDrawRange(0, Math.round(this.ssIdx / 6 * sd) * 6);
    for (const l of this.omegaLig) l.visible = app.ss && (this.forceAll || t >= S.ssDraw[1] - 0.2);
    const gO = (v) => { v.material.opacity = Math.min(1, v.material.opacity); v.visible = v.material.opacity > 0.004; };
    this.stopGlow.material.opacity = 0.75 * win(t, ...S.stopGlow, 0.25, 0.4) + 0.7 * win(t, S.react, 50.2, 0.3, 0.4); gO(this.stopGlow);
    for (const c of this.cinchGlow) { c.material.opacity = 0.6 * win(t, S.slideTry[0], S.slideTry[1] + 0.05, 0.3, 0.2) + 0.5 * win(t, S.forces + 0.4, 44.55, 0.3, 0.2); gO(c); }
    for (const c of this.omegaGlow) { c.material.opacity = 0.75 * win(t, ...S.omegaGlow, 0.25, 0.4); gO(c); }
    for (const c of this.omegaLigGlow) { c.material.opacity = 0.5 * win(t, ...S.ligGlow, 0.25, 0.4) + 0.4 * win(t, S.slideTry[0], S.slideTry[1] + 0.05, 0.3, 0.2); gO(c); }
    this.ssGlowAll.material.opacity = 0.42 * win(t, ...S.ssGlow7, 0.3, 0.45) + 0.3 * win(t, W2.however7, W2.end7 + 0.3, 0.3, 0.4) * (secOn ? 0 : 1); gO(this.ssGlowAll);
    // TMA torquing arch: passive placement (rigid) → anterior into the slots → slot-wall engagement → activation check
    this.tma.visible = app.tma; { const fa = this.forceAll ? 1 : smooth((t - S.tmaIn[0]) / 0.9); const tr = fa < 0.999; if (this.tmaMat.transparent !== tr) { this.tmaMat.transparent = tr; this.tmaMat.needsUpdate = true; } this.tmaMat.opacity = fa; }
    const ins = this.insOverride ?? (this.forceAll ? 1 : ramp(t, ...S.ins));
    const eng = this.engOverride ?? (this.forceAll ? 1 : ramp(t, ...S.torq));
    const act = this.actOverride ?? (this.forceAll ? 1 : ramp(t, ...S.act));
    const incS = IS.key === 'torque' ? IS.s : 0;
    if (app.tma) {
      const key = [ins, eng, act, incS].map((v) => v.toFixed(4)).join('|');
      if (key !== this.tmaKey) {
        this.tmaKey = key;
        const tp = this.tmaNow = this.tmaPts(ins, eng, act, incS, this.P.torque);
        sweepRect(tp.pts, WIRE.tma.w, WIRE.tma.h, tp.ups, this.tma.geometry, 0.07, tp.roll);
        sweepRect(tp.pts, WIRE.tma.w + OUT_PAD, WIRE.tma.h + OUT_PAD, tp.ups, this.tmaGlow.geometry, 0.07, tp.roll);
        if ((act > 0.02 && act < 0.999) || this.passiveGhost) { const pp = this.tmaPts(1, 1, 0); sweepRect(pp.pts, WIRE.tma.w, WIRE.tma.h, pp.ups, this.tmaGhost.geometry, 0.07, pp.roll); }
      }
    }
    this.engNow = eng; this.actNow = act;
    const gA = (this.passiveGhost ? 1 : win(t, S.act[0] - 0.1, S.act[1] + 0.25, 0.2, 0.3)) * (app.tma ? 1 : 0);
    this.tmaGhost.visible = gA > 0.01; this.tmaGhostMat.uniforms.uAlpha.value = 0.55 * gA;
    this.tmaGlow.material.opacity = app.tma ? Math.max(0.32 * win(t, S.tmaIn[0], W2.tma4 + 0.9, 0.3, 0.5), 0.36 * win(t, ...S.armGlow, 0.25, 0.4), 0.4 * win(t, ...S.tmaGlow7, 0.3, 0.45)) : 0;
    gO(this.tmaGlow);
    // gauge (activation check, right side)
    const gaugeA = this.gaugeOverride ?? win(t, S.act[0] - 0.35, S.act[1] + 0.35, 0.25, 0.25);
    this.gauge.visible = gaugeA > 0.01 && app.tma;
    if (this.gauge.visible) this.placeGauge(1 - act, gaugeA);
    // straight wire (scene 02)
    this.niti.visible = app.niti;
    if (app.niti) {
      const key = IS.key + IS.s.toFixed(4);
      if (key !== this.nitiKey) {
        this.nitiKey = key;
        const S_ = this.hdr.slots, P = (f) => (f === '11' || f === '21') ? poseApply(IS.pose, this.AX, S_[f], IS.s, f) : S_[f];
        const order = ['16', '15', '14', '13', '12', '11', '21', '22', '23', '24', '25', '26'];
        const pts = order.map((f) => new THREE.Vector3(...P(f)));
        const t16 = this.hdr.wire.cinch.right.tdir, t26 = this.hdr.wire.cinch.left.tdir;
        pts.unshift(new THREE.Vector3(...V.add(S_['16'], V.mul(t16, 2.6)))); pts.push(new THREE.Vector3(...V.add(S_['26'], V.mul(t26, 2.6))));
        const crv = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
        this.niti.geometry.dispose(); this.niti.geometry = new THREE.TubeGeometry(crv, 500, WIRE.niti.r, 12, false);
      }
      const d = ramp(t, ...S.appear2, (u) => clamp01(u)); this.niti.geometry.setDrawRange(0, Math.round(this.niti.geometry.index.count / 6 * d) * 6);
    }
    // section quads + wire cross-sections
    for (const m of [this.secBone, this.secTooth]) m.visible = secOn;
    this.secBr.visible = secOn && brA;
    this.secLig.visible = secOn && brA && ligInc;
    this.secRisk.visible = secOn;
    this.secRisk.material.opacity = secOn ? Math.max(0.55 * win(t, ...S.risk1, 0.5, 0.4) * (0.75 + 0.25 * Math.sin(t * 3.2)), 0.7 * win(t, S.tip2[0] + 0.3, S.back2[0] + 0.4, 0.4, 0.5), this.riskOverride ?? 0) : 0;
    this.ssSec.visible = secOn && app.ss; if (this.ssSec.visible) this.setWireSec(this.ssSec, this.ssSecPose, 0);
    this.tmaSec.visible = secOn && app.tma;
    if (this.tmaSec.visible && this.tmaNow) {
      const near = poseApply(IS.pose, this.AX, this.hdr.slots['11'], incS, '11');
      // play demonstration: the wire turns freely inside the slot (no moment) until it contacts the slot walls
      const pr = this.playOverride ?? (t >= S.play[0] && t < S.play[1] ? ramp(t, S.play[0] + 0.15, S.play[0] + 0.85) : null);
      const roll = pr != null ? -PLAY * pr : this.rollAt(eng);
      this.tmaSecRoll = roll;
      this.setWireSec(this.tmaSec, this.planeHit(this.tmaNow.pts, this.tmaNow.ups, near), roll);
    }
    this.nitiSec.visible = secOn && app.niti;
    if (this.nitiSec.visible) {
      const p = poseApply(IS.pose, this.AX, this.hdr.slots['11'], IS.s, '11'), s = this.sec;
      const mx = new THREE.Matrix4().makeBasis(new THREE.Vector3(...s.u), new THREE.Vector3(...s.v), new THREE.Vector3(...s.n)); mx.setPosition(...V.add(this.uv2w(...this.w2uv(p)), V.mul(s.n, -0.09)));
      this.nitiSec.matrix.copy(mx);
    }
    // ghosts of the START incisors (final comparison)
    const ghA = this.ghostOverride ?? win(t, 54.5, OUTRO_T0, 0.6, 0.3);
    for (const g of this.ghost) g.visible = ghA > 0.01; this.ghostMat.uniforms.uAlpha.value = 1.2 * ghA;
    const rg = 0.35 * win(t, W2.two9 - 0.05, W2.end9 + 0.4, 0.3, 0.4);
    for (const f of ['11', '21']) { const u = this.teeth[f].mat.userData.u; u.uGlow.value.set(COL.blue); u.uGlowAmt.value = rg; }
  }
  /** third-order orientation of the TMA anterior segment relative to the slot: passive bend −TQ_ALPHA → resting against the
   *  slot walls at the torque play (−PLAY); the residual twist (TQ_ALPHA − PLAY) is the activation */
  rollAt(e) { return -(TQ_ALPHA * (1 - e) + PLAY * e); }
  placeGauge(chk, a) {
    const G = this.gauge, tip = this.tmaNow.pts[this.gaugeIdx];
    const lab = V.norm([tip[0] - this.hdr.archCentre[0], 0, tip[2] - this.hdr.archCentre[2]]);
    const dir = V.norm(V.add([0, -1, 0], V.mul(lab, 0.55)));            // the gauge pulls OCCLUSALLY (and slightly labially)
    G.position.set(...tip);
    G.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(...dir));
    const reading = 50 * (1 - chk);                                     // 0 gf with the free arm … ≈ 50 gf when the hook reaches the SS
    this.gaugeReading = reading;
    if (Math.abs(reading - (this._lastDial ?? -1)) > 0.2) { this._lastDial = reading; this.drawDial(reading); }
    for (const m of G.userData.mats) { m.transparent = a < 0.999; m.opacity = a; }
    G.userData.face.lookAt(this.camera.position);
  }
  drawDial(v) {
    const c = this.dialCanvas, x = c.getContext('2d'), R = c.width / 2;
    x.clearRect(0, 0, c.width, c.height);
    x.fillStyle = '#f2f3f0'; x.beginPath(); x.arc(R, R, R - 4, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#2a2d31'; x.lineWidth = 8; x.stroke();
    const A0 = Math.PI * 0.75, A1 = Math.PI * 2.25, ang = (g) => A0 + (A1 - A0) * g / 100;
    x.strokeStyle = '#1b1d20'; x.fillStyle = '#1b1d20'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let g = 0; g <= 100; g += 5) {
      const a = ang(g), r0 = R - 18, r1 = g % 25 === 0 ? R - 48 : R - 32;
      x.lineWidth = g % 25 === 0 ? 5 : 2.5; x.beginPath(); x.moveTo(R + r0 * Math.cos(a), R + r0 * Math.sin(a)); x.lineTo(R + r1 * Math.cos(a), R + r1 * Math.sin(a)); x.stroke();
      if (g % 25 === 0) { x.font = `700 30px ${F}`; x.fillText(String(g), R + (R - 78) * Math.cos(a), R + (R - 78) * Math.sin(a)); }
    }
    x.fillStyle = '#e8892e'; x.globalAlpha = 0.35; x.beginPath(); x.moveTo(R, R); x.arc(R, R, R - 20, ang(45), ang(55)); x.closePath(); x.fill(); x.globalAlpha = 1;
    x.fillStyle = '#1b1d20'; x.font = `800 34px ${F}`; x.fillText('gf', R, R + R * 0.42);
    const a = ang(v); x.strokeStyle = '#c0261d'; x.lineWidth = 6; x.lineCap = 'round';
    x.beginPath(); x.moveTo(R - 26 * Math.cos(a), R - 26 * Math.sin(a)); x.lineTo(R + (R - 40) * Math.cos(a), R + (R - 40) * Math.sin(a)); x.stroke();
    x.fillStyle = '#2a2d31'; x.beginPath(); x.arc(R, R, 12, 0, Math.PI * 2); x.fill();
    this.dialTex.needsUpdate = true;
  }

  // ------------------------------------------------------------------ 2D helpers
  proj(p) { const v = new THREE.Vector3(...p).project(this.camera); return [(v.x + 1) / 2 * Wd, (1 - v.y) / 2 * Hd, v.z]; }
  projUV(u, v, tooth = false) {
    let p = this.uv2w(u, v);
    if (tooth) p = poseApply(this.IS.pose, this.AX, p, this.IS.s, '11');
    return this.proj(p);
  }
  text(x, str, px, py, { size = 40, weight = 700, color = COL.white, alpha = 1, spacing = 0, align = 'center', baseline = 'middle', pill = false } = {}) {
    if (alpha <= 0.003) return;
    x.save(); x.font = `${weight} ${size}px ${F}`; if ('letterSpacing' in x) x.letterSpacing = `${spacing}px`;
    if (pill) {
      const w = x.measureText(str).width, bx = align === 'left' ? px - 10 : align === 'right' ? px - w - 10 : px - w / 2 - 10;
      x.globalAlpha = Math.min(1, alpha) * 0.62; x.fillStyle = 'rgba(14,15,18,1)'; x.beginPath(); x.roundRect(bx, py - size * 0.72, w + 20, size * 1.44, 8); x.fill();
    }
    x.globalAlpha = Math.min(1, alpha); x.fillStyle = color; x.textAlign = align; x.textBaseline = baseline;
    x.shadowColor = 'rgba(0,0,0,0.9)'; x.shadowBlur = 12;
    x.fillText(str, align === 'center' ? px + spacing / 2 : px, py); x.restore();
  }
  arrow(x, a, b, { color = COL.blue, width = 6, alpha = 1, head = 24, progress = 1, dash = null } = {}) {
    if (alpha <= 0.003 || progress <= 0.001) return;
    const B = [a[0] + (b[0] - a[0]) * progress, a[1] + (b[1] - a[1]) * progress];
    const ang = Math.atan2(B[1] - a[1], B[0] - a[0]), hl = Math.min(head, Math.hypot(B[0] - a[0], B[1] - a[1]) * 0.6);
    const Sx = [B[0] - Math.cos(ang) * hl * 0.7, B[1] - Math.sin(ang) * hl * 0.7];
    x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
    const pass = (w, c, al, blur, comp = 'source-over') => {
      x.globalCompositeOperation = comp; x.globalAlpha = Math.min(1, al); x.strokeStyle = c; x.fillStyle = c; x.lineWidth = w; x.shadowColor = c; x.shadowBlur = blur;
      x.setLineDash(dash || []); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(...Sx); x.stroke(); x.setLineDash([]);
      x.beginPath(); x.moveTo(...B); x.lineTo(B[0] - hl * Math.cos(ang - 0.42), B[1] - hl * Math.sin(ang - 0.42)); x.lineTo(B[0] - hl * Math.cos(ang + 0.42), B[1] - hl * Math.sin(ang + 0.42)); x.closePath(); x.fill();
    };
    pass(width + 5, 'rgba(0,0,0,1)', alpha * 0.45, 0); pass(width + 6, color, alpha * 0.22, 20, 'lighter'); pass(width, color, alpha, 0);
    x.restore();
  }
  /** moment arc around screen point c (radius r px); ccw = counter-clockwise on screen */
  momentArc(x, c, r, ccw, { color = COL.blue, width = 7, alpha = 1, head = 24, progress = 1, span = 230, mid = -90 } = {}) {
    if (alpha <= 0.003 || progress <= 0.001) return;
    const sg = ccw ? -1 : 1, a0 = (mid - sg * span / 2) * DEG, a1 = (mid + sg * span / 2) * DEG, e = a0 + (a1 - a0) * progress, n = 48, pts = [];
    for (let i = 0; i <= n; i++) { const a = a0 + (e - a0) * i / n; pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); }
    const tip = pts[n], pre = pts[n - 3], ang = Math.atan2(tip[1] - pre[1], tip[0] - pre[0]);
    x.save(); x.lineCap = 'round';
    for (const [wd, col, al, comp, blur] of [[width + 5, 'rgba(0,0,0,1)', 0.45, 'source-over', 0], [width + 6, color, 0.22, 'lighter', 20], [width, color, 1, 'source-over', 0]]) {
      x.globalCompositeOperation = comp; x.globalAlpha = Math.min(1, alpha * al); x.strokeStyle = col; x.fillStyle = col; x.lineWidth = wd; x.shadowColor = col; x.shadowBlur = blur;
      x.beginPath(); pts.slice(0, n - 2).forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.stroke();
      x.beginPath(); x.moveTo(tip[0] + Math.cos(ang) * head * 0.35, tip[1] + Math.sin(ang) * head * 0.35);
      x.lineTo(tip[0] - head * Math.cos(ang - 0.45), tip[1] - head * Math.sin(ang - 0.45)); x.lineTo(tip[0] - head * Math.cos(ang + 0.45), tip[1] - head * Math.sin(ang + 0.45)); x.closePath(); x.fill();
    }
    x.restore();
  }
  dot(x, p, { r = 9, color = COL.yellow, alpha = 1, ring = '#ffffff' } = {}) {
    if (alpha <= 0.003) return;
    x.save(); x.globalAlpha = Math.min(1, alpha); x.globalCompositeOperation = 'lighter'; x.fillStyle = color; x.shadowColor = color; x.shadowBlur = 24;
    x.beginPath(); x.arc(p[0], p[1], r * 1.7, 0, Math.PI * 2); x.globalAlpha = alpha * 0.3; x.fill();
    x.globalCompositeOperation = 'source-over'; x.shadowBlur = 0; x.globalAlpha = Math.min(1, alpha); x.fillStyle = color; x.beginPath(); x.arc(p[0], p[1], r, 0, Math.PI * 2); x.fill();
    if (ring) { x.strokeStyle = ring; x.lineWidth = 2.5; x.beginPath(); x.arc(p[0], p[1], r + 4, 0, Math.PI * 2); x.stroke(); }
    x.restore();
  }
  ring(x, p, { r = 14, color = COL.white, alpha = 1, width = 3 } = {}) {
    if (alpha <= 0.003) return;
    x.save(); x.globalAlpha = alpha; x.strokeStyle = color; x.lineWidth = width; x.shadowColor = color; x.shadowBlur = 12;
    x.beginPath(); x.arc(p[0], p[1], r, 0, Math.PI * 2); x.stroke();
    for (const a of [0, 90, 180, 270]) { const c = Math.cos(a * DEG), s = Math.sin(a * DEG); x.beginPath(); x.moveTo(p[0] + c * (r - 6), p[1] + s * (r - 6)); x.lineTo(p[0] + c * (r + 7), p[1] + s * (r + 7)); x.stroke(); }
    x.restore();
  }
  dashed(x, pts, { color = COL.white, width = 3, alpha = 1, dash = [10, 8] } = {}) {
    if (alpha <= 0.003 || pts.length < 2) return;
    x.save(); x.lineCap = 'round'; x.lineJoin = 'round'; x.setLineDash(dash); x.globalAlpha = Math.min(1, alpha); x.strokeStyle = color; x.lineWidth = width;
    x.shadowColor = 'rgba(0,0,0,0.8)'; x.shadowBlur = 6;
    x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.stroke(); x.restore();
  }
  pulse(x, p, t0, t, color, { r0 = 10, r1 = 46, d = 0.8 } = {}) {
    const u = (t - t0) / d; if (u < 0 || u > 1) return;
    x.save(); x.globalAlpha = 1 - u; x.strokeStyle = color; x.lineWidth = 3.5; x.shadowColor = color; x.shadowBlur = 16;
    x.beginPath(); x.arc(p[0], p[1], r0 + (r1 - r0) * easeOut(u), 0, Math.PI * 2); x.stroke(); x.restore();
  }
  callout(x, p, str, { dx = 90, dy = -60, color = COL.white, alpha = 1, size = 24, sub = null } = {}) {
    if (alpha <= 0.003) return;
    const q = [p[0] + dx, p[1] + dy];
    x.save(); x.globalAlpha = Math.min(1, alpha * 0.9); x.strokeStyle = color; x.lineWidth = 1.8; x.shadowColor = 'rgba(0,0,0,0.8)'; x.shadowBlur = 4;
    x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); x.lineTo(q[0] + Math.sign(dx || 1) * 18, q[1]); x.stroke();
    x.fillStyle = color; x.beginPath(); x.arc(p[0], p[1], 4, 0, Math.PI * 2); x.fill(); x.restore();
    const al = dx >= 0 ? 'left' : 'right'; let tx = q[0] + Math.sign(dx || 1) * 26;
    x.save(); x.font = `700 ${size}px ${F}`; if ('letterSpacing' in x) x.letterSpacing = '2px'; let tw = x.measureText(str).width;
    if (sub) { x.font = `600 ${Math.round(size * 0.72)}px ${F}`; tw = Math.max(tw, x.measureText(sub).width); } x.restore();
    if (al === 'left') tx = Math.min(tx, Wd - 56 - tw); else tx = Math.max(tx, 56 + tw);
    { const bx = al === 'left' ? tx - 10 : tx - tw - 10, by = q[1] - size * 0.74, bh = size * (sub ? 2.2 : 1.46);
      x.save(); x.globalAlpha = Math.min(1, alpha) * 0.6; x.fillStyle = 'rgba(14,15,18,1)'; x.beginPath(); x.roundRect(bx, by, tw + 20, bh, 8); x.fill(); x.restore(); }
    this.text(x, str, tx, q[1], { size, weight: 700, color, alpha, align: al, spacing: 2 });
    if (sub) this.text(x, sub, tx, q[1] + size * 0.98, { size: Math.round(size * 0.72), weight: 600, color: COL.dim, alpha, align: al, spacing: 1.2 });
  }

  // ------------------------------------------------------------------ overlay (V2)
  drawOverlay(x, t) {
    const hdr = this.hdr, M = this.M, IS = this.IS, sec = this.sec;
    const tooth = (p) => poseApply(IS.pose, this.AX, p, IS.s, '11');
    const secOn = this.sectionOverride ?? sectionOn(t);
    const C = hdr.contact['11'], P = (p) => this.proj(p);
    const slotW = (s = 1) => poseApply(IS.pose, this.AX, V.add(M.U11.fa, V.mul(M.U11.faN, SLOT_Z)), s * IS.s, '11');

    // ---------- 01 hook: retroinclined incisor, root against a thin labial plate
    if (t < 12.8) {
      const a0 = win(t, 0.3, 9.6, 0.4, 0.4);
      const tip = M.U11.tip, apex = M.U11.apex, ax = V.norm(V.sub(apex, tip));
      this.dashed(x, [P(V.add(tip, V.mul(ax, -3))), P(V.add(apex, V.mul(ax, 3)))], { color: '#ffffff', alpha: a0 * 0.9, width: 2.5, dash: [1, 0] });
      // reference: normal inclination (rotated about the crown contact by the planned correction) — dim dotted
      const ref = poseApply(this.P.torque, this.AX, apex, 1, '11'), refTip = poseApply(this.P.torque, this.AX, tip, 1, '11'), axR = V.norm(V.sub(ref, refTip));
      const aR = win(t, W2.retro1 - 0.1, 9.6, 0.4, 0.4);
      this.dashed(x, [P(V.add(refTip, V.mul(axR, -3))), P(V.add(ref, V.mul(axR, 3)))], { color: COL.dim, alpha: aR * 0.75, width: 2, dash: [3, 7] });
      const q = P(V.add(ref, V.mul(axR, 2.5)));
      this.text(x, 'normal inclination (reference)', q[0] - 10, q[1] - 16, { size: 16, weight: 700, color: COL.dim, alpha: aR, align: 'right', pill: true });
      const q2 = P(V.add(apex, V.mul(ax, 2.5)));
      this.text(x, 'LONG AXIS · RETROINCLINED', q2[0] + 14, q2[1] - 16, { size: 18, weight: 800, color: '#ffffff', alpha: aR, align: 'left', pill: true });
      const a1 = win(t, W2.plate1 - 0.2, 9.6, 0.4, 0.4);
      const mid = V.add(V.lerp(M.U11.cej, apex, 0.62), V.mul(sec.u, 1.8));
      this.callout(x, P(mid), 'THIN LABIAL PLATE', { dx: 110, dy: 40, color: COL.red, alpha: a1, size: 24, sub: 'apex close to the cortex' });
      this.callout(x, P(tip), 'CROWN · PALATAL', { dx: 80, dy: 90, color: '#ffffff', alpha: win(t, W2.retro1, 9.6, 0.4, 0.4), size: 22 });
      return;
    }
    // ---------- 02 straight wire: potential crown protrusion without root control
    if (t < 16.2) {
      if (!secOn) { this.callout(x, P(hdr.slots['13']), 'STANDARD STRAIGHT WIRE', { dx: -40, dy: 210, alpha: win(t, 12.9, 13.7, 0.25, 0.15), size: 24, sub: 'engaged in every slot, incl. 11 / 21' }); return; }
      const s = IS.key === 'tip' ? IS.s : 0, tipNow = P(tooth(M.U11.tip)), tip0 = P(M.U11.tip);
      if (s > 0.02) {
        this.dashed(x, this.rootOutline.map(([u, v]) => this.projUV(u, v)), { alpha: 0.85 * smooth(s * 3), width: 3 });
        this.arrow(x, [tip0[0] - 6, tip0[1] + 34], [tipNow[0] + 36, tipNow[1] + 34], { color: COL.red, width: 6, alpha: smooth(s * 2), head: 22 });
      }
      const cerv = V.add(V.lerp(M.U11.cej, M.U11.apex, 0.25), V.mul(sec.u, 1.6));
      this.callout(x, P(cerv), 'POTENTIAL RISK', { dx: 120, dy: -70, color: COL.red, alpha: win(t, S.tip2[0] + 0.5, S.back2[0] + 0.3, 0.3, 0.4), size: 24, sub: 'labial wall · not inevitable' });
      return;
    }
    // ---------- 03 SS main archwire: stop under the bracket bases, omega loop tied back, cinch-back
    if (t < 27.1) {
      const aB = win(t, W2.below3 - 0.2, W2.omega3 - 0.15, 0.25, 0.25);
      if (aB > 0.01) {
        this.callout(x, P(C), 'IN CONTACT WITH THE ENAMEL', { dx: -60, dy: 240, color: COL.white, alpha: aB, size: 21, sub: 'right under the 11 / 21 bracket bases' });
        this.callout(x, P(V.add(M.U21.fa, V.mul(M.U21.faN, SLOT_Z))), 'NOT IN THE SLOT', { dx: 40, dy: -210, alpha: aB, size: 21 });
        for (const f of ['11', '21']) this.dot(x, P(hdr.contact[f]), { r: 6, color: COL.orange, alpha: win(t, W2.stop3, W2.omega3 - 0.15, 0.2, 0.2), ring: null });
      }
      const om = hdr.wire.cinch.right.omega, aO = win(t, W2.omega3 + 0.1, 27.05, 0.3, 0.2);
      if (aO > 0.01) {
        this.callout(x, P(om.top), 'OMEGA LOOP', { dx: -40, dy: -200, color: COL.green, alpha: aO, size: 24, sub: 'part of the continuous SS wire' });
        this.callout(x, P(hdr.wire.cinch.right.tube), 'MAIN TUBE 16', { dx: 60, dy: 210, alpha: aO, size: 21 });
        const lg = om.ligature[Math.floor(om.ligature.length * 0.25)];
        this.callout(x, P(lg), 'TIE-BACK LIGATURE', { dx: 70, dy: 150, color: COL.green, alpha: win(t, W2.fix3, 27.05, 0.3, 0.2), size: 21, sub: 'omega fixed to the molar tube' });
        this.callout(x, P(hdr.wire.cinch.right.legTop), 'CINCH-BACK', { dx: 60, dy: -150, color: COL.green, alpha: win(t, W2.stab3, 27.05, 0.3, 0.2), size: 21 });
      }
      const aC = win(t, S.slideTry[0], 27.05, 0.3, 0.2);
      if (aC > 0.01) {
        const cr = hdr.wire.cinch.right, a0 = P(V.add(om.centre, V.mul(om.t, 1.5))), a1 = P(V.add(om.centre, V.mul(om.t, 6.5)));
        this.arrow(x, [a0[0], a0[1] + 60], [a1[0], a1[1] + 60], { color: COL.orange, width: 6, alpha: aC, head: 20, progress: easeOut((t - S.slideTry[0]) / 0.5), dash: [10, 7] });
        this.text(x, 'load from the incisors', (a0[0] + a1[0]) / 2, a0[1] + 100, { size: 18, weight: 700, color: COL.orange, alpha: aC, pill: true });
        const pX = P(cr.tube); this.text(x, '✕ NO MESIAL SLIDING', pX[0] + 10, pX[1] - 120, { size: 22, weight: 800, color: COL.orange, alpha: win(t, S.slideTry[0] + 0.5, 27.05, 0.25, 0.2), align: 'left', pill: true });
      }
      return;
    }
    // ---------- 04 TMA torquing arch: insertion of the anterior segment, free cantilever arms, activation with the gauge, hooks on the SS
    if (t < 35.8) {
      const aP = win(t, S.tmaIn[0] + 0.3, S.ins[0] + 0.2, 0.3, 0.3);
      if (aP > 0.01) this.callout(x, P(V.add(hdr.slots['21'], [0, hdr.wire.preUp + 0.4, 0])), 'TMA · APICAL TO THE SLOTS', { dx: 60, dy: -220, color: COL.blue, alpha: aP, size: 21, sub: 'before insertion' });
      const aI = win(t, S.ins[0], S.ins[1] + 0.15, 0.2, 0.3);
      if (aI > 0.01) { const s21 = hdr.slots['21'], p0 = P(V.add(s21, [0, hdr.wire.preUp, 0])), p1 = P(s21); this.arrow(x, [p0[0] + 46, p0[1]], [p1[0] + 46, p1[1]], { color: COL.blue, width: 5, alpha: aI, head: 18 }); }
      const hookTop = (side) => this.tmaNow.pts[side > 0 ? this.tmaN - 30 : 29];
      const aF = win(t, ...S.armGlow, 0.3, 0.3);
      if (aF > 0.01 && this.tmaNow) {
        this.callout(x, P(hookTop(-1)), 'FREE CANTILEVER ARM', { dx: 60, dy: -200, color: COL.blue, alpha: aF, size: 21, sub: 'anterior engaged · end hook not yet attached' });
        this.callout(x, P(this.hookR.H), 'MAIN SS ARCHWIRE', { dx: 50, dy: 200, color: COL.green, alpha: aF, size: 20, sub: 'hook target · 14–15 span' });
      }
      const aG = win(t, S.act[0] - 0.2, 35.75, 0.25, 0.2);
      if (aG > 0.01 && this.tmaNow) {
        const tip = this.tmaNow.pts[this.gaugeIdx], pT = P(tip), pH = P(this.hookR.H);
        this.arrow(x, [pT[0] - 70, pT[1] - 40], [pT[0] - 70, pT[1] + 70], { color: '#ffffff', width: 6, alpha: aG, head: 20 });
        this.text(x, 'CLINICIAN: occlusal deflection', pT[0] - 84, pT[1] + 110, { size: 18, weight: 800, color: '#ffffff', alpha: aG, align: 'right', pill: true });
        const aR = win(t, S.act[1] - 0.1, 35.75, 0.2, 0.2);
        this.arrow(x, [pH[0] + 60, pH[1] + 60], [pH[0] + 60, pH[1] - 60], { color: '#ffffff', width: 6, alpha: aR, head: 20 });
        this.text(x, 'REACTION ON THE SS: upward', pH[0] + 74, pH[1] - 82, { size: 18, weight: 800, color: '#ffffff', alpha: aR, align: 'left', pill: true });
        this.text(x, `${Math.round(this.gaugeReading ?? 0)} gf`, pT[0] + 110, pT[1] + 250, { size: 34, weight: 800, color: '#ffffff', alpha: aG, pill: true });
        this.text(x, 'LECTURE EXAMPLE · ≈ 50 gf per side', Wd / 2, 1480, { size: 20, weight: 700, color: COL.dim, alpha: aG });
        if (t >= S.act[1]) for (const h of [this.hookR, this.hookL]) this.pulse(x, P(h.H), S.act[1], t, COL.blue, { r0: 10, r1: 50, d: 0.7 });
      }
      return;
    }
    // ---------- 05a torque play → slot-wall contact (section close-up of the 11 bracket)
    if (t < 37.32) {
      const pS = P(slotW()), pr = clamp01((t - S.play[0] - 0.15) / 0.7);
      this.text(x, pr < 0.99 ? 'free rotation · no moment yet' : 'contact with the slot walls · moment begins', pS[0], pS[1] + 230, { size: 22, weight: 800, color: pr < 0.99 ? '#ffffff' : COL.blue, alpha: win(t, S.play[0], 37.3, 0.2, 0.2), pill: true });
      this.text(x, `.017 × .025 in .022 · nominal play ≈ ${PLAY_DEG.toFixed(1)}° (sharp edges)`, pS[0], pS[1] + 272, { size: 16, weight: 600, color: COL.dim, alpha: win(t, S.play[0], 37.3, 0.2, 0.2) });
      if (pr >= 0.99) this.pulse(x, pS, S.play[0] + 0.86, t, COL.blue, { r0: 30, r1: 120, d: 0.6 });
      return;
    }
    // ---------- 05b close-up: the TMA hook engaged on the main SS archwire (point contact, force only)
    if (t < S.forces) {
      const H = this.hookR.H, a = win(t, 37.4, S.forces, 0.25, 0.1);
      const bot = this.tmaNow.pts[this.gaugeIdx];
      this.callout(x, P(V.add(H, V.mul(this.hookR.n, 0.6))), 'OPEN HOOK · FORMED FROM THE TMA', { dx: 70, dy: -210, color: COL.blue, alpha: a, size: 21, sub: 'continuation of the arm, not a separate part' });
      this.callout(x, P(bot), 'POINT CONTACT ON THE SS', { dx: 60, dy: 210, color: '#ffffff', alpha: win(t, 37.8, S.forces, 0.25, 0.1), size: 21, sub: 'force only · no couple at the hook' });
      const pB = P(bot); this.arrow(x, [pB[0], pB[1] + 10], [pB[0], pB[1] - 80], { color: '#ffffff', width: 6, alpha: win(t, 38.2, S.forces, 0.2, 0.1), head: 20 });
      this.text(x, 'NOT IN A MOLAR TUBE', Wd / 2, 1480, { size: 22, weight: 800, color: COL.blue, alpha: win(t, 38.4, S.forces, 0.25, 0.1), pill: true });
      return;
    }
    // ---------- 05c lateral force system: F, d, M_F = F × d, −M_C = M_F, CR, stop reaction (until the cut to the section)
    if (!secOn && t < S.sec6) {
      const a = win(t, S.forces, S.sec6, 0.3, 0.1);
      const inc = slotW(0), mol = this.hookR.H;
      const pI = P(inc), pM = P(mol), yLine = Math.max(pI[1], pM[1]) + 210;
      this.arrow(x, [pI[0], pI[1] - 30], [pI[0], pI[1] + 110], { color: '#ffffff', width: 7, alpha: a, head: 22, progress: easeOut((t - S.forces) / 0.5) });
      this.text(x, 'F', pI[0] + 26, pI[1] + 92, { size: 32, weight: 800, color: '#ffffff', alpha: a, align: 'left' });
      this.text(x, 'extrusive on 11 / 21', pI[0] + 26, pI[1] + 126, { size: 15, weight: 700, color: COL.dim, alpha: a, align: 'left' });
      this.arrow(x, [pM[0], pM[1] + 60], [pM[0], pM[1] - 80], { color: '#ffffff', width: 7, alpha: a, head: 22, progress: easeOut((t - S.forces - 0.15) / 0.5) });
      this.text(x, 'F', pM[0] - 26, pM[1] - 70, { size: 32, weight: 800, color: '#ffffff', alpha: a, align: 'right' });
      this.text(x, 'on the SS at the hook · anchorage', pM[0] - 26, pM[1] - 38, { size: 15, weight: 700, color: COL.dim, alpha: a, align: 'right' });
      const ad = a * smooth((t - S.forces - 0.5) / 0.4);
      this.dashed(x, [[pM[0], pM[1] + 70], [pM[0], yLine + 14]], { color: COL.dim, alpha: ad, width: 1.5, dash: [3, 5] });
      this.dashed(x, [[pI[0], pI[1] + 120], [pI[0], yLine + 14]], { color: COL.dim, alpha: ad, width: 1.5, dash: [3, 5] });
      this.arrow(x, [(pM[0] + pI[0]) / 2, yLine], [pI[0] - 4, yLine], { color: '#ffffff', width: 3, alpha: ad, head: 14, progress: 1 });
      this.arrow(x, [(pM[0] + pI[0]) / 2, yLine], [pM[0] + 4, yLine], { color: '#ffffff', width: 3, alpha: ad, head: 14, progress: 1 });
      this.text(x, 'd', (pM[0] + pI[0]) / 2, yLine - 26, { size: 30, weight: 800, color: '#ffffff', alpha: ad });
      this.text(x, `d ≈ ${hdr.wire.dModel.toFixed(0)} mm (model) · lecture: 25 mm`, (pM[0] + pI[0]) / 2, yLine + 34, { size: 16, weight: 700, color: COL.dim, alpha: ad });
      const aM = a * smooth((t - S.forces - 1.0) / 0.4);
      this.momentArc(x, [(pM[0] + pI[0]) / 2, (pM[1] + pI[1]) / 2 - 40], 70, false, { color: '#ffffff', width: 5, alpha: aM, head: 18, span: 220, mid: -90 });
      this.text(x, 'M_F = F × d', (pM[0] + pI[0]) / 2, (pM[1] + pI[1]) / 2 - 140, { size: 22, weight: 800, color: '#ffffff', alpha: aM, pill: true });
      const aC = a * smooth((t - S.forces - 1.6) / 0.4);
      this.momentArc(x, pI, 64, true, { color: COL.blue, width: 6, alpha: aC, head: 20, span: 240, mid: 0 });
      this.text(x, 'M_C', pI[0] - 84, pI[1] - 86, { size: 26, weight: 800, color: COL.blue, alpha: aC, align: 'right', pill: true });
      this.text(x, '−M_C = M_F', pI[0] - 84, pI[1] - 46, { size: 20, weight: 800, color: COL.blue, alpha: aC, align: 'right', pill: true });
      const crA = a * smooth((t - S.forces - 1.9) / 0.4);
      const pCR = P(M.U11.cr); this.dot(x, pCR, { r: 7, color: COL.yellow, alpha: crA }); this.text(x, 'CR ≈', pCR[0] - 16, pCR[1], { size: 18, weight: 800, color: COL.yellow, alpha: crA, align: 'right', pill: true });
      const sA = a * smooth((t - S.forces - 2.2) / 0.4), pC = P(C);
      this.arrow(x, [pC[0] + 120, pC[1] + 30], [pC[0] + 10, pC[1] + 30], { color: COL.orange, width: 6, alpha: sA, head: 20 });
      this.text(x, 'STOP', pC[0] + 128, pC[1] + 30, { size: 20, weight: 800, color: COL.orange, alpha: sA, align: 'left', pill: true });
      // lecture reference card
      const cA = a * smooth((t - S.forces - 1.2) / 0.4), cy = 1436;
      x.save(); x.globalAlpha = cA * 0.72; x.fillStyle = 'rgba(14,15,18,1)'; x.beginPath(); x.roundRect(70, cy - 38, Wd - 140, 196, 14); x.fill(); x.restore();
      const L = (str, y, o = {}) => this.text(x, str, 100, y, { size: 19, weight: 700, color: '#ffffff', alpha: cA, align: 'left', ...o });
      L('LECTURE EXAMPLE · reference values, not a clinical protocol', cy - 12, { size: 16, color: COL.dim });
      L('F = 50 gf per side · d = 25 mm · M = F × d = 1250 gf·mm per side', cy + 22);
      L('2 × 1250 = 2500 gf·mm ≈ 24.5 N·mm (symmetric static model)', cy + 54);
      L('Lecture guide, palatal root torque: 2 centrals ≈ 1500 gf·mm · 4 incisors 2000–2500 gf·mm', cy + 88, { size: 16, color: COL.dim });
      L('The total moment is not automatically delivered in full to 11 and 21.', cy + 118, { size: 16, color: COL.dim });
      return;
    }
    // ---------- 06 mechanical stop in section: crown tendency vs stop reaction → preferential palatal root movement
    if (secOn && t >= S.sec6) {
      const slot = slotW(), pC = P(C), pSlot = P(slot), pCR = P(tooth(M.U11.cr)), pTip = P(tooth(M.U11.tip));
      const fs = forceSystem(sec, { contact: C, cr: M.U11.cr, slot, axis11: this.AX });
      const aL = win(t, 44.7, W2.vest7 - 0.3, 0.3, 0.3);
      this.callout(x, pSlot, 'TMA · IN THE SLOT', { dx: 90, dy: -150, color: COL.blue, alpha: aL, size: 22 });
      this.callout(x, P(V.add(C, V.mul(V.norm(M.U11.faN), WIRE.ss.w / 2))), 'SS · UNDER THE BRACKET BASE', { dx: 80, dy: 150, color: COL.green, alpha: aL, size: 22, sub: 'in contact with the labial enamel' });
      const mA = win(t, 44.75, S.move6[1] + 0.3, 0.3, 0.4);
      this.momentArc(x, pSlot, 84, fs.momentScreenSense === 'ccw', { color: COL.blue, alpha: mA, progress: easeOut((t - 44.75) / 0.6), span: 240, mid: 0 });
      this.text(x, 'M_C', pSlot[0] + 100, pSlot[1] - 74, { size: 30, weight: 800, color: COL.blue, alpha: mA });
      const tA = win(t, S.tend, 50.4, 0.3, 0.3);
      this.arrow(x, [pTip[0] + 20, pTip[1] - 30], [pTip[0] + 160, pTip[1] - 30], { color: '#ffffff', width: 5, alpha: tA * 0.9, head: 20, dash: [12, 8], progress: easeOut((t - S.tend) / 0.5) });
      this.text(x, 'CROWN TENDENCY', pTip[0] + 170, pTip[1] - 30, { size: 18, weight: 800, color: '#ffffff', alpha: tA, align: 'left', pill: true });
      const rA = win(t, S.react, 54.2, 0.25, 0.4);
      this.dot(x, pC, { r: 7, color: COL.orange, alpha: rA, ring: '#ffffff' }); this.pulse(x, pC, S.react, t, COL.orange);
      this.arrow(x, [pC[0] + 160, pC[1]], [pC[0] + 14, pC[1]], { color: COL.orange, width: 8, alpha: rA, head: 26, progress: easeOut((t - S.react) / 0.45) });
      this.text(x, 'STOP REACTION', pC[0] + 170, pC[1] + 2, { size: 20, weight: 800, color: COL.orange, alpha: rA, align: 'left', pill: true });
      this.text(x, 'minimal compliance of the SS', pC[0] + 170, pC[1] + 34, { size: 15, weight: 600, color: COL.dim, alpha: rA * win(t, S.react + 0.5, 54.2, 0.3, 0.3), align: 'left' });
      const crA = win(t, W2.thus8 - 0.2, 54.2, 0.3, 0.4);
      this.dot(x, pCR, { r: 8, color: COL.yellow, alpha: crA });
      this.text(x, 'CR ≈', pCR[0] - 22, pCR[1] - 4, { size: 22, weight: 800, color: COL.yellow, alpha: crA, align: 'right', pill: true });
      const rotA = win(t, S.move6[0], 54.2, 0.3, 0.4);
      this.ring(x, pC, { r: 22, color: '#ffffff', alpha: rotA });
      this.text(x, 'CENTRE OF ROTATION', pC[0] - 36, pC[1] + 46, { size: 18, weight: 800, color: '#ffffff', alpha: rotA, align: 'right', pill: true });
      this.text(x, 'target · near the crown', pC[0] - 36, pC[1] + 74, { size: 16, weight: 600, color: COL.dim, alpha: rotA, align: 'right' });
      const s = IS.key === 'torque' ? IS.s : 0;
      if (s > 0.01) {
        this.dashed(x, this.rootOutline.map(([u, v]) => this.projUV(u, v)), { alpha: smooth(s * 4) * 0.9, width: 3 });
        const q = this.projUV(...this.rootOutline[Math.floor(this.rootOutline.length / 2)]);
        this.text(x, 'START', q[0] + 40, q[1] - 20, { size: 18, weight: 800, color: '#ffffff', alpha: smooth(s * 3) * win(t, S.move6[0], 54.2, 0.3, 0.3), align: 'left', pill: true });
      }
      const bA = win(t, S.move6[0], 54.2, 0.3, 0.4), ap0 = P(M.U11.apex);
      this.arrow(x, [ap0[0] + 20, ap0[1] - 44], [ap0[0] - 120, ap0[1] - 44], { color: COL.blue, width: 8, alpha: bA, head: 26, progress: easeOut((t - S.move6[0]) / 0.6) });
      this.text(x, 'ROOT → PALATAL', Math.max(70, ap0[0] - 130), ap0[1] - 92, { size: 22, weight: 800, color: COL.blue, alpha: bA, align: 'left', pill: true });
      return;
    }
    // ---------- 07 final
    if (t >= 54.3 && t < OUTRO_T0 + 0.5) {
      const a = win(t, 54.6, W2.pos9, 0.4, 0.3);
      this.callout(x, P(V.lerp(M.U21.apex, M.U21.cej, 0.3)), 'START (white) · TARGET', { dx: 80, dy: -170, color: '#ffffff', alpha: a, size: 22, sub: 'roots inside the alveolar bone' });
      const c = win(t, ...S.concept, 0.35, 0.3);
      this.text(x, 'PALATAL ROOT TORQUE', Wd / 2, 1420, { size: 44, weight: 800, color: COL.blue, alpha: c, spacing: 2 });
      this.text(x, 'WITH MECHANICAL CROWN CONTROL', Wd / 2, 1476, { size: 32, weight: 800, color: COL.green, alpha: c, spacing: 2 });
    }
  }

  // ------------------------------------------------------------------ kinetic typography
  kwColor(c) { return { blue: COL.blue, white: '#ffffff', orange: COL.orange, red: COL.red, yellow: COL.yellow, green: COL.green }[c]; }
  drawKeywords(x, t) {
    for (const k of KEYWORDS) {
      const s = keywordState(k, t); if (!s || s.alpha <= 0.003) continue;
      const cx = Wd / 2 + k.dir[0] * s.drift, cy = (k.row ? 448 : 345) + k.dir[1] * s.drift, col = this.kwColor(k.color);
      x.save(); x.font = `800 ${k.size}px ${F}`; if ('letterSpacing' in x) x.letterSpacing = `${s.tracking.toFixed(1)}px`;
      const w = x.measureText(k.text).width, h = k.size * 1.25;
      x.translate(cx, cy); x.scale(s.scale, s.scale); x.beginPath();
      if (k.dir[0] < 0) x.rect(w / 2 + 20 - (w + 40) * s.reveal, -h, (w + 40) * s.reveal, h * 2);
      else if (k.dir[0] > 0) x.rect(-w / 2 - 20, -h, (w + 40) * s.reveal, h * 2);
      else x.rect(-w, h - k.size * 0.6 - (h + 20) * s.reveal, w * 2, (h + 20) * s.reveal);
      x.clip(); x.textAlign = 'center'; x.textBaseline = 'middle';
      for (let i = 3; i >= 1 && s.blur > 0.02; i--) { x.globalAlpha = s.alpha * 0.16 * s.blur; x.fillStyle = col; x.fillText(k.text, -k.dir[0] * i * 9 * s.blur, -k.dir[1] * i * 9 * s.blur); }
      x.globalAlpha = s.alpha; x.shadowColor = 'rgba(0,0,0,0.9)'; x.shadowBlur = 16; x.fillStyle = col; x.fillText(k.text, 0, 0);
      if (k.color !== 'white') { x.globalCompositeOperation = 'lighter'; x.shadowColor = col; x.shadowBlur = 20; x.globalAlpha = s.alpha * 0.22 * Math.max(0.4, s.accent); x.fillText(k.text, 0, 0); }
      x.restore();
      x.save(); x.globalAlpha = s.alpha * 0.85; x.strokeStyle = col; x.lineWidth = 3; x.lineCap = 'round';
      const uw = Math.min(w, 760) * 0.36 * s.reveal * s.scale, uy = cy + k.size * 0.62;
      x.beginPath(); x.moveTo(cx - uw, uy); x.lineTo(cx + uw, uy); x.stroke(); x.restore();
    }
  }
  grab(type = 'image/jpeg', q = 0.95) { return this.out.toDataURL(type, q); }
}
