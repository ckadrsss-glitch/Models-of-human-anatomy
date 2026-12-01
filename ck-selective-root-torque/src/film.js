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
import { DURATION, FPS, OUTRO_T0, S, W as WT, cameraAt, sectionOn, clamp01, smooth, lerp, ramp, win, easeOut, easeInOut } from './timeline.js';
import { V, MIR, poseApply, poseDir, poseMatrix, forceSystem } from './model.js';
import { bracketGeometry, bracketSectionShapes, doubleTubeGeometry, sweepRect, resample, smoothResample, rrectShape, WIRE, SLOT, SLOT_Z, TUBE_Z, INC_BR } from './geom.js';
import { KEYWORDS, keywordState } from './kinetic.js';

const Wd = BRAND.width, Hd = BRAND.height, F = BRAND.font;
export const COL = {
  orange: '#ff9a3c',   // mechanical stop and its reaction
  blue: '#5cc8ff',     // active moment, direction of root movement
  red: '#ff4f45',      // risk zone of the cortical plate
  yellow: '#ffd23c',   // centre of resistance
  white: '#ffffff', dim: '#b6c0ca',
};
const DEG = Math.PI / 180;
const TQ_ALPHA = 22 * DEG;      // third-order bend of the passive TMA anterior segment (illustrative, > torque play)
const LIFT = 0;                 // (insertion is shown as a fade-in with the contour glow)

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
      const t = new THREE.Mesh(doubleTubeGeometry(hdr.auxUp, hdr.auxOut), this.metal); t.position.set(...M['U' + f].fa); t.quaternion.copy(frameQ(f)); t.renderOrder = 2;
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
    this.tmaA = hdr.wire.tmaActive; this.tmaP = hdr.wire.tmaPassive; this.tmaN = 520;
    const nAnt = hdr.wire.nAnt, nTot = this.tmaA.length, mid = (nTot - 1) / 2;
    // anterior weight per source point: 1 between the two incisor brackets, smooth to 0 across the steps
    this.tmaW = this.tmaA.map((_, i) => { const k = Math.abs(i - mid); return 1 - smooth((k - (nAnt - 1)) / 8); });
    this.tmaMat = tmaMat(); this.tmaMat.clippingPlanes = this.clip;
    const t0 = this.tmaPts(0, 0);
    this.tma = new THREE.Mesh(sweepRect(t0.pts, WIRE.tma.w, WIRE.tma.h, t0.ups, null, 0.07, t0.roll), this.tmaMat); this.tma.renderOrder = 2; sc.add(this.tma);
    this.tmaGhostMat = ghostMaterial('#d6f0ff');
    this.tmaGhost = new THREE.Mesh(sweepRect(t0.pts, WIRE.tma.w, WIRE.tma.h, t0.ups), this.tmaGhostMat); this.tmaGhost.renderOrder = 7; sc.add(this.tmaGhost);
    this.tmaGlow = new THREE.Mesh(sweepRect(t0.pts, WIRE.tma.w + OUT_PAD, WIRE.tma.h + OUT_PAD, t0.ups), glowMat(COL.blue)); this.tmaGlow.renderOrder = 8; sc.add(this.tmaGlow);
    this.tmaKey = '';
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
    for (const t of [0.5, 13.0, 15.5, 20, 24.5, 27, 30, 34.5, 36.6, 37.6, 38.4, 41, 45, 49, 52.6, 55, 58]) this.renderTime(t);   // compile programs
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
  /** TMA geometry for activation a (0 passive … 1 in the slots), engagement e (third-order roll 0 → removed), insertion ins */
  tmaPts(a, e, ins = 1, incS = 0, incPose = null) {
    const A = this.tmaA, P = this.tmaP, n = A.length;
    let pts = A.map((p, i) => V.lerp(P[i], p, a));
    // incisor pose: the engaged anterior segment follows the slots (weight × activation)
    if (incPose && incS > 0) pts = pts.map((p, i) => { const w = this.tmaW[i] * a; if (w < 1e-3) return p; const tooth = p[0] < 0 ? '11' : '21'; return V.lerp(p, poseApply(incPose, this.AX, p, incS, tooth), w); });
    // insertion: the whole wire slid in from mesial (along the arch) — approximated by a forward shift of the anterior + arms
    if (ins < 1) pts = pts.map((p) => V.add(p, [0, 0, LIFT * (1 - ins)]));
    const res = smoothResample(pts, this.tmaN);
    const wts = resample(this.tmaW.map((w, i) => [w, i, 0]), this.tmaN).map((q) => q[0]);
    // ups: parallel transport from vertical at the midline; anterior blends into the incisor slot gingival axis
    let ups = transportUps(res, [0, 1, 0], Math.floor(this.tmaN / 2));
    const slotUp = (tooth) => { const fr = this.frame(tooth); return incPose && incS > 0 ? poseDir(incPose, this.AX, fr.y, incS, tooth) : fr.y; };
    const u11 = slotUp('11'), u21 = slotUp('21');
    ups = ups.map((u, i) => { const w = wts[i] * a; if (w < 1e-3) return u; const su = res[i][0] < 0 ? u11 : u21; return V.norm(V.lerp(u, su, w)); });
    const roll = wts.map((w) => -TQ_ALPHA * (1 - e) * w);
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
    this.text(x, 'QUALITATIVE BIOMECHANICS · ILLUSTRATIVE MAGNITUDES · NOT A FINITE-ELEMENT SIMULATION', Wd / 2, 1586, { size: 16, weight: 600, color: COL.dim, alpha: win(t, 18.4, OUTRO_T0, 0.6, 0.5) * 0.8, spacing: 1.5 });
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

  // ------------------------------------------------------------------ 3D state
  updateScene(t) {
    const secOn = this.sectionOverride ?? sectionOn(t);
    this.clip.length = 0; if (secOn) this.clip.push(this.clipPlane);
    const IS = this.IS = this.incState(t); this.applyIncPose(IS);
    for (const [f, o] of Object.entries(this.teeth)) { o.mat.userData.u.uGlowAmt.value = 0; o.mat.userData.u.uDim.value = secOn && f !== '11' ? 1 : 0; }
    // appliance visibility per scene
    const app = this.app = {
      brackets: t >= S.appear2[0],
      niti: t >= S.appear2[0] && t < 18.3,
      ss: t >= S.ssDraw[0],
      tma: t >= S.tmaIn[0],
    };
    if (this.forceAll) Object.assign(app, { brackets: true, niti: false, ss: true, tma: true });
    if (this.hide) for (const k of Object.keys(this.hide)) app[k] = false;
    const brA = app.brackets;
    for (const f in this.brackets) { this.brackets[f].visible = brA; }
    for (const f in this.tubes) this.tubes[f].visible = brA;
    // ligatures: buccal / lateral brackets once a wire is in them; 11 / 21 only with the straight wire or the engaged TMA
    const ligInc = app.niti || (app.tma && (this.ligOverride ?? (t >= S.lig[1] - 0.25)));
    for (const f in this.ligs) this.ligs[f].visible = brA && (f[1] === '1' ? ligInc : (app.niti || app.ss));
    // bone
    const bu = this.boneMat.uniforms;
    bu.uBase.value = secOn ? 0.1 : 0.17; bu.uRimA.value = secOn ? 0.38 : 0.5;
    // SS (draw-on from the right molar)
    this.ss.visible = app.ss;
    const sd = this.forceAll ? 1 : ramp(t, ...S.ssDraw, (u) => clamp01(u));
    this.ss.geometry.setDrawRange(0, Math.round(this.ssIdx / 6 * sd) * 6);
    this.stopGlow.material.opacity = 0.75 * win(t, ...S.stopGlow, 0.25, 0.45) + 0.55 * win(t, S.react5 - 0.1, 44.5, 0.3, 0.3) + 0.55 * win(t, WT.base6 - 0.05, WT.active6 + 0.2, 0.3, 0.4);
    this.stopGlow.visible = this.stopGlow.material.opacity > 0.004;
    for (const c of this.cinchGlow) { c.material.opacity = 0.8 * win(t, ...S.cinchGlow, 0.25, 0.4) + 0.6 * win(t, S.lateral6 + 0.3, 53.68, 0.3, 0.2); c.visible = c.material.opacity > 0.004; }
    this.ssGlowAll.material.opacity = 0.4 * win(t, ...S.ssGlow7, 0.3, 0.45); this.ssGlowAll.visible = this.ssGlowAll.material.opacity > 0.004;
    // TMA: insertion, activation, third-order engagement; follows the slots during the torque movement
    this.tma.visible = app.tma; { const fa = this.forceAll ? 1 : smooth((t - S.tmaIn[0]) / 0.9); const tr = fa < 0.999; if (this.tmaMat.transparent !== tr) { this.tmaMat.transparent = tr; this.tmaMat.needsUpdate = true; } this.tmaMat.opacity = fa; }
    const ins = this.forceAll ? 1 : ramp(t, ...S.tmaIn);
    const act = this.actOverride ?? (this.forceAll ? 1 : ramp(t, ...S.act));
    const eng = this.engOverride ?? (this.forceAll ? 1 : ramp(t, ...S.torq));
    const incS = IS.key === 'torque' ? IS.s : 0;
    if (app.tma) {
      const key = [ins, act, eng, incS].map((v) => v.toFixed(4)).join('|');
      if (key !== this.tmaKey) {
        this.tmaKey = key;
        const tp = this.tmaNow = this.tmaPts(act, eng, ins, incS, this.P.torque);
        sweepRect(tp.pts, WIRE.tma.w, WIRE.tma.h, tp.ups, this.tma.geometry, 0.07, tp.roll);
        sweepRect(tp.pts, WIRE.tma.w + OUT_PAD, WIRE.tma.h + OUT_PAD, tp.ups, this.tmaGlow.geometry);
        if (act > 0.02 && act < 0.999 || this.passiveGhost) { const pp = this.tmaPts(0, 0, 1); sweepRect(pp.pts, WIRE.tma.w, WIRE.tma.h, pp.ups, this.tmaGhost.geometry, 0.07, pp.roll); }
      }
    }
    const gA = (this.passiveGhost ? 1 : win(t, S.act[0] - 0.1, S.torq[0] + 0.2, 0.2, 0.3)) * (app.tma ? 1 : 0);
    this.tmaGhost.visible = gA > 0.01; this.tmaGhostMat.uniforms.uAlpha.value = 0.5 * gA;
    this.tmaGlow.material.opacity = app.tma ? Math.max(0.32 * win(t, S.tmaIn[0], WT.size4 + 0.8, 0.3, 0.5), 0.22 * win(t, S.act[0] - 0.05, S.torq[1] + 0.4, 0.2, 0.4), 0.4 * win(t, ...S.tmaGlow7, 0.3, 0.45)) : 0;
    this.tmaGlow.visible = this.tmaGlow.material.opacity > 0.004;
    // straight wire (scene 02): through the slot of every bracket in the current pose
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
        this.nitiCurve = crv;
      }
      const d = ramp(t, ...S.appear2, (u) => clamp01(u)); this.niti.geometry.setDrawRange(0, Math.round(this.niti.geometry.index.count / 6 * d) * 6);
    }
    // section quads + wire cross-sections
    for (const m of [this.secBone, this.secTooth, this.secBr]) m.visible = secOn;
    this.secBr.visible = secOn && brA;
    this.secLig.visible = secOn && brA && ligInc;
    this.secRisk.visible = secOn;
    this.secRisk.material.opacity = secOn ? Math.max(0.55 * win(t, ...S.risk1, 0.5, 0.4) * (0.75 + 0.25 * Math.sin(t * 3.2)), 0.7 * win(t, S.tip2[0] + 0.3, S.back2[0] + 0.4, 0.4, 0.5), this.riskOverride ?? 0) : 0;
    this.ssSec.visible = secOn && app.ss; if (this.ssSec.visible) this.setWireSec(this.ssSec, this.ssSecPose, 0);
    this.tmaSec.visible = secOn && app.tma;
    if (this.tmaSec.visible && this.tmaNow) {
      const near = poseApply(IS.pose, this.AX, this.hdr.slots['11'], incS, '11');
      this.setWireSec(this.tmaSec, this.planeHit(this.tmaNow.pts, this.tmaNow.ups, near), -TQ_ALPHA * (1 - eng));
    }
    this.nitiSec.visible = secOn && app.niti;
    if (this.nitiSec.visible) {
      const p = poseApply(IS.pose, this.AX, this.hdr.slots['11'], IS.s, '11'), s = this.sec;
      const mx = new THREE.Matrix4().makeBasis(new THREE.Vector3(...s.u), new THREE.Vector3(...s.v), new THREE.Vector3(...s.n)); mx.setPosition(...V.add(this.uv2w(...this.w2uv(p)), V.mul(s.n, -0.09)));
      this.nitiSec.matrix.copy(mx);
    }
    // ghosts of the START incisors (final comparison, lateral reaction view)
    const ghA = this.ghostOverride ?? Math.max(win(t, 53.9, OUTRO_T0, 0.6, 0.3), 0.8 * win(t, S.lateral6 + 0.1, 53.68, 0.3, 0.1));
    for (const g of this.ghost) g.visible = ghA > 0.01; this.ghostMat.uniforms.uAlpha.value = 1.2 * ghA;
    // root glow (blue) during the movement in the final 3D shot
    const rg = 0.35 * win(t, WT.two7 - 0.05, WT.end7 + 0.5, 0.3, 0.4);
    for (const f of ['11', '21']) { const u = this.teeth[f].mat.userData.u; u.uGlow.value.set(COL.blue); u.uGlowAmt.value = rg; }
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

  // ------------------------------------------------------------------ overlay
  drawOverlay(x, t) {
    const hdr = this.hdr, M = this.M, IS = this.IS, sec = this.sec;
    const tooth = (p) => poseApply(IS.pose, this.AX, p, IS.s, '11');
    const secOn = this.sectionOverride ?? sectionOn(t);
    const C = hdr.contact['11'];

    // ---------- 01 hook: thin labial plate, root against it
    if (t < 12.62) {
      const apexUV = this.w2uv(M.U11.apex), cejUV = this.w2uv(M.U11.cej);
      const a1 = win(t, WT.plate1 - 0.2, 8.4, 0.4, 0.4);
      const mid = this.uv2w(...[apexUV[0] * 0.55 + cejUV[0] * 0.45 + 1.7, apexUV[1] * 0.55 + cejUV[1] * 0.45]);
      this.callout(x, this.proj(mid), 'THIN LABIAL PLATE', { dx: 110, dy: -40, color: COL.red, alpha: a1, size: 24, sub: 'root close to the cortex' });
      const a2 = win(t, WT.retro1 - 0.1, 8.4, 0.4, 0.4);
      this.callout(x, this.proj(M.U11.tip), 'CROWN · PALATAL INCLINATION', { dx: 70, dy: 120, color: COL.white, alpha: a2, size: 22 });
      return;
    }
    // ---------- 02 straight wire: protrusion of the crown, the root is not corrected
    if (t < 18.3) {
      if (!secOn) { this.callout(x, this.proj(hdr.slots['13']), 'STANDARD STRAIGHT WIRE', { dx: -40, dy: 210, alpha: win(t, 12.75, 14.0, 0.3, 0.2), size: 24, sub: 'engaged in every slot, incl. 11 / 21' }); return; }
      const tipNow = this.proj(tooth(M.U11.tip)), tip0 = this.proj(M.U11.tip);
      const s = IS.key === 'tip' ? IS.s : 0;
      if (s > 0.02) {
        this.dashed(x, this.rootOutline.map(([u, v]) => this.projUV(u, v)), { alpha: 0.85 * smooth(s * 3), width: 3 });
        this.arrow(x, [tip0[0] - 6, tip0[1] + 34], [tipNow[0] + 36, tipNow[1] + 34], { color: COL.red, width: 6, alpha: smooth(s * 2), head: 22 });
      }
      const ra = win(t, S.tip2[0] + 0.6, S.back2[0] + 0.3, 0.3, 0.4);
      const cerv = this.uv2w(...this.w2uv(V.lerp(M.U11.cej, M.U11.apex, 0.25)).map((v, i) => v + (i === 0 ? 1.6 : 0)));
      this.callout(x, this.proj(cerv), 'RISK ZONE', { dx: 120, dy: -70, color: COL.red, alpha: ra, size: 24, sub: 'labial wall · potential, not inevitable' });
      return;
    }
    // ---------- 03 SS base arch
    if (t < 28.9) {
      const aB = win(t, WT.below3 - 0.4, WT.stop3 + 0.5, 0.3, 0.35);
      if (aB > 0.01) {
        this.callout(x, this.proj(C), 'RESTS ON THE ENAMEL', { dx: -60, dy: 230, alpha: aB, size: 22, sub: 'right under the 11 / 21 bracket bases' });
        this.callout(x, this.proj(V.add(M.U21.fa, V.mul(M.U21.faN, SLOT_Z))), 'NOT IN THE SLOT', { dx: 40, dy: -200, alpha: aB, size: 22 });
        for (const f of ['11', '21']) this.pulse(x, this.proj(hdr.contact[f]), WT.below3, t, COL.white);
      }
      const aS = win(t, WT.stop3, WT.distal3 + 0.1, 0.25, 0.35);
      if (aS > 0.01) for (const f of ['11', '21']) { const p = this.proj(hdr.contact[f]); this.dot(x, p, { r: 6, color: COL.orange, alpha: aS, ring: null }); }
      // cinch-back: the wire cannot slide mesially through the tube
      const aC = win(t, S.slideTry[0], 28.85, 0.3, 0.2);
      if (aC > 0.01) {
        const cr = hdr.wire.cinch.right, tube = this.proj(cr.tube), bend = this.proj(cr.bendStart), mes = this.proj(V.add(cr.tube, V.mul(cr.tdir, -4.5)));
        const pr = easeOut((t - S.slideTry[0]) / 0.5);
        this.arrow(x, [tube[0], tube[1] + 46], [tube[0] + (mes[0] - tube[0]) * 0.9, mes[1] + 46], { color: COL.orange, width: 5, alpha: aC * 0.9, head: 18, progress: pr, dash: [10, 7] });
        this.callout(x, bend, 'BLOCKS MESIAL SLIDING', { dx: 50, dy: -190, color: COL.orange, alpha: aC, size: 22, sub: 'cinch-back distal to the main tube' });
      }
      const aT = win(t, WT.distal3 - 0.2, S.slideTry[0], 0.3, 0.3);
      this.callout(x, this.proj(V.add(M.U16.fa, V.mul(M.U16.faN, TUBE_Z))), 'MAIN TUBE 16', { dx: 60, dy: 170, alpha: aT, size: 22 });
      return;
    }
    // ---------- 04 TMA active arch
    if (t < 38.7) {
      const aux = hdr.wire.aux['16'], main = V.add(M.U16.fa, V.mul(M.U16.faN, TUBE_Z));
      const aT = win(t, WT.aux4 - 0.3, 35.6, 0.3, 0.3);
      this.callout(x, this.proj(aux), 'AUXILIARY TUBE · TMA', { dx: 60, dy: -200, color: COL.blue, alpha: aT, size: 22 });
      this.callout(x, this.proj(main), 'MAIN TUBE · SS', { dx: 60, dy: 190, alpha: aT, size: 22 });
      const aP = win(t, S.tmaIn[1], 33.5, 0.3, 0.4);
      if (aP > 0.01) this.callout(x, this.proj(V.add(hdr.slots['21'], [0, hdr.wire.delta, 0])), 'PASSIVE · APICAL TO THE SLOTS', { dx: 60, dy: -230, color: COL.blue, alpha: aP, size: 22, sub: 'no contact with the gingiva' });
      const aA = win(t, S.act[0] - 0.05, S.torq[0] + 0.1, 0.2, 0.3);
      if (aA > 0.01) {
        const s11 = hdr.slots['21'], p0 = this.proj(V.add(s11, [0, hdr.wire.delta, 0])), p1 = this.proj(s11);
        this.arrow(x, [p0[0] + 40, p0[1]], [p1[0] + 40, p1[1]], { color: COL.blue, width: 5, alpha: aA, head: 18 });
        this.callout(x, this.proj(V.lerp(hdr.wire.aux['26'], s11, 0.55)), 'ELASTIC DEFORMATION', { dx: 30, dy: -170, color: COL.white, alpha: aA, size: 21, sub: 'TMA · low stiffness' });
      }
      const aQ = win(t, S.torq[0] - 0.05, 38.65, 0.25, 0.25);
      if (aQ > 0.01) this.callout(x, this.proj(V.add(M.U11.fa, V.mul(M.U11.faN, SLOT_Z))), 'THIRD-ORDER ACTIVATION', { dx: 70, dy: 170, color: COL.blue, alpha: aQ, size: 22, sub: 'rectangular wire twisted into the slot' });
      return;
    }
    // ---------- 05 + 06 section with both wires: moment, crown block, root movement
    if (secOn) {
      const slot = tooth(V.add(M.U11.fa, V.mul(M.U11.faN, SLOT_Z)));
      const fs = forceSystem(sec, { contact: C, cr: M.U11.cr, slot, axis11: this.AX });
      const P = (p) => this.proj(p);
      const pC = P(C), pSlot = P(slot), pCR = P(tooth(M.U11.cr)), pApex = P(tooth(M.U11.apex));
      const tFreeze = t >= S.freeze[0] && t < S.freeze[1];
      // labels of the two wires (scene 05)
      const aL = win(t, 39.0, WT.moment5 - 0.2, 0.3, 0.3);
      this.callout(x, pSlot, 'TMA · IN THE SLOT', { dx: 90, dy: -150, color: COL.white, alpha: aL, size: 22 });
      this.callout(x, P(V.add(C, V.mul(V.norm(M.U11.faN), WIRE.ss.w / 2))), 'SS · UNDER THE BRACKET BASE', { dx: 80, dy: 150, color: COL.white, alpha: aL, size: 22, sub: 'contact with the labial enamel' });
      // contact point
      const cA = Math.max(win(t, S.contact5, 44.6, 0.2, 0.3), win(t, WT.base6 - 0.1, 53.0, 0.3, 0.3));
      this.dot(x, pC, { r: 7, color: COL.orange, alpha: cA, ring: '#ffffff' });
      this.pulse(x, pC, S.contact5, t, COL.orange); this.pulse(x, pC, S.contact5 + 0.45, t, COL.orange);
      if (tFreeze) this.text(x, 'CONTACT', pC[0] + 70, pC[1] + 6, { size: 22, weight: 800, color: COL.orange, alpha: win(t, S.contact5, S.freeze[1], 0.2, 0.2), align: 'left', pill: true });
      // active moment (blue) at the bracket
      const mA = Math.max(win(t, S.moment5, 44.6, 0.3, 0.3), win(t, WT.active6 - 0.05, S.move6[1] + 0.3, 0.3, 0.4));
      const mP = t < 44.6 ? easeOut((t - S.moment5) / 0.6) : easeOut((t - WT.active6 + 0.05) / 0.6);
      this.momentArc(x, pSlot, 84, fs.momentScreenSense === 'ccw', { color: COL.blue, alpha: mA, progress: mP, span: 240, mid: 0 });
      this.text(x, 'M', pSlot[0] + 100, pSlot[1] - 74, { size: 34, weight: 800, color: COL.blue, alpha: mA });
      // crown tendency (white dashed) and the stop reaction (orange)
      const tA = Math.max(win(t, S.tend5, 44.6, 0.3, 0.3), win(t, WT.base6, 47.0, 0.3, 0.3));
      const pTip = P(tooth(M.U11.tip));
      this.arrow(x, [pTip[0] + 20, pTip[1] - 30], [pTip[0] + 150, pTip[1] - 30], { color: '#ffffff', width: 5, alpha: tA * 0.9, head: 20, dash: [12, 8], progress: easeOut((t - (t < 44.6 ? S.tend5 : WT.base6)) / 0.5) });
      this.text(x, 'TENDENCY', pTip[0] + 160, pTip[1] - 30, { size: 19, weight: 700, color: '#ffffff', alpha: tA, align: 'left', pill: true });
      const rA = Math.max(win(t, S.react5, 44.6, 0.25, 0.3), win(t, WT.limit6 - 0.05, 53.0, 0.3, 0.4));
      this.arrow(x, [pC[0] + 150, pC[1]], [pC[0] + 14, pC[1]], { color: COL.orange, width: 8, alpha: rA, head: 26, progress: easeOut((t - (t < 44.6 ? S.react5 : WT.limit6)) / 0.45) });
      this.text(x, 'STOP', pC[0] + 160, pC[1] + 2, { size: 24, weight: 800, color: COL.orange, alpha: rA, align: 'left', pill: true });
      // CR (yellow) and the target centre of rotation (at the crown contact)
      const crA = win(t, WT.moment6 - 0.25, 53.0, 0.3, 0.4);
      this.dot(x, pCR, { r: 8, color: COL.yellow, alpha: crA });
      this.text(x, 'CR ≈', pCR[0] - 22, pCR[1] - 4, { size: 22, weight: 800, color: COL.yellow, alpha: crA, align: 'right', pill: true });
      const rotA = win(t, WT.corr6, 53.0, 0.3, 0.4);
      this.ring(x, pC, { r: 20, color: '#ffffff', alpha: rotA });
      this.text(x, 'CENTRE OF ROTATION', pC[0] - 34, pC[1] + 44, { size: 18, weight: 800, color: '#ffffff', alpha: rotA, align: 'right', pill: true });
      this.text(x, 'target · at the crown', pC[0] - 34, pC[1] + 72, { size: 16, weight: 600, color: COL.dim, alpha: rotA, align: 'right' });
      // start root outline (white dashed) and the palatal root movement (blue)
      const s = IS.key === 'torque' ? IS.s : 0;
      if (s > 0.01) this.dashed(x, this.rootOutline.map(([u, v]) => this.projUV(u, v)), { alpha: smooth(s * 4) * 0.9, width: 3 });
      if (s > 0.01) this.text(x, 'START', ...(() => { const q = this.projUV(...this.rootOutline[Math.floor(this.rootOutline.length / 2)]); return [q[0] + 40, q[1] - 20]; })(), { size: 18, weight: 800, color: '#ffffff', alpha: smooth(s * 3) * win(t, S.move6[0], 53.0, 0.3, 0.3), align: 'left', pill: true });
      const bA = win(t, S.move6[0], 53.0, 0.3, 0.4);
      const ap0 = P(M.U11.apex), ap1 = pApex;
      this.arrow(x, [ap0[0] + 20, ap0[1] - 44], [ap0[0] - 120, ap0[1] - 44], { color: COL.blue, width: 8, alpha: bA, head: 26, progress: easeOut((t - S.move6[0]) / 0.6) });
      this.text(x, 'ROOT → PALATAL', Math.max(70, ap0[0] - 130), ap0[1] - 92, { size: 22, weight: 800, color: COL.blue, alpha: bA, align: 'left', pill: true });
      // possible intrusive component (small, dim blue, along the long axis towards the apex)
      const iA = win(t, WT.thus6, 53.0, 0.3, 0.4);
      const ax = V.norm(V.sub(tooth(M.U11.apex), tooth(M.U11.tip))), base = tooth(V.lerp(M.U11.cej, M.U11.apex, 0.05));
      const q0 = P(V.add(base, V.mul(ax, -1.0))), q1 = P(V.add(base, V.mul(ax, 2.2)));
      this.arrow(x, [q0[0] - 46, q0[1]], [q1[0] - 46, q1[1]], { color: COL.blue, width: 4, alpha: iA * 0.75, head: 15 });
      this.text(x, 'possible intrusive component', q1[0] - 60, q1[1] - 18, { size: 16, weight: 700, color: COL.blue, alpha: iA * 0.9, align: 'right', pill: true });
      return;
    }
    // ---------- 06 (end) lateral: reactions at the molar 16 (TMA) and through the cinch-back (SS)
    if (t >= S.lateral6 && t < 53.68) {
      const a = win(t, S.lateral6 + 0.1, 53.68, 0.25, 0.15);
      const aux = hdr.wire.aux['16'], p = this.proj(aux), cr = hdr.wire.cinch.right, pb = this.proj(cr.bendStart);
      const pc = this.proj(M.U16.crown);
      x.save(); x.globalAlpha = a * 0.55; x.fillStyle = 'rgba(14,15,18,1)'; x.beginPath(); x.arc(pc[0], pc[1], 92, 0, Math.PI * 2); x.fill(); x.restore();
      this.arrow(x, [pc[0] + 20, pc[1] - 50], [pc[0] + 20, pc[1] + 60], { color: '#ffffff', width: 6, alpha: a, head: 20 });
      this.momentArc(x, pc, 70, false, { color: '#ffffff', width: 5, alpha: a, head: 18, span: 150, mid: -90 });
      const fwd = this.proj(V.add(cr.bendStart, V.mul(cr.tdir, -6)));
      this.arrow(x, [pb[0], pb[1] - 40], [fwd[0], fwd[1] - 40], { color: COL.orange, width: 6, alpha: a, head: 20 });
      this.text(x, 'REACTIONS ON 16', pc[0] - 60, pc[1] + 150, { size: 22, weight: 800, color: '#ffffff', alpha: a, align: 'left', pill: true });
      this.text(x, 'force + moment (TMA) · mesial pull via cinch-back (SS)', pc[0] - 60, pc[1] + 184, { size: 16, weight: 600, color: COL.dim, alpha: a, align: 'left' });
      return;
    }
    // ---------- 07 final: start vs target roots
    if (t >= 53.68 && t < OUTRO_T0) {
      const a = win(t, 54.0, OUTRO_T0, 0.4, 0.3);
      this.callout(x, this.proj(V.lerp(M.U21.apex, M.U21.cej, 0.3)), 'START · TARGET', { dx: 80, dy: -170, color: '#ffffff', alpha: a, size: 22, sub: 'roots inside the alveolar bone' });
    }
  }

  // ------------------------------------------------------------------ kinetic typography
  kwColor(c) { return { blue: COL.blue, white: '#ffffff', orange: COL.orange, red: COL.red, yellow: COL.yellow }[c]; }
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
