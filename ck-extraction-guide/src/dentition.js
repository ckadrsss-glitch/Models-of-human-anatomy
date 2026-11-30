// ============================================================================
//  Dentition instance: 28 Z-Anatomy teeth (separate meshes, skull frame), translucent "initial position"
//  ghosts, stainless-steel brackets / molar tubes and two rectangular archwires that pass through the
//  current slot positions. Optional morphology warp (lateral skull scenes, ../ck-jarabak-analysis model).
// ============================================================================
import * as THREE from 'three';
import { bracketGeometry, tubeGeometry, sweepRect, resample } from './geom.js';
import { initModel, poseAt, stageOf, applyPose, slotPoint, MODELS, V } from './model.js';
import { WARP_GLSL } from './morph.js';

export const COL = {
  red: '#ff5a5f',        // extracted teeth
  blue: '#5cc8ff',       // retraction
  green: '#45e28e',      // mesialisation
  amber: '#ffb547',      // vertical control
  white: '#ffffff',
  dim: '#aab4c2',
};

// ---------------------------------------------------------------- data
export async function loadDentition(url = 'assets/dentition') {
  const [hdr, buf] = await Promise.all([fetch(url + '.json').then((r) => r.json()), fetch(url + '.bin').then((r) => r.arrayBuffer())]);
  const T = { float32: Float32Array, int8: Int8Array, uint8: Uint8Array, uint32: Uint32Array };
  const get = (n) => { const c = hdr.chunks.find((c) => c.name === n); return new T[c.dtype](buf, c.offset, c.bytes / T[c.dtype].BYTES_PER_ELEMENT); };
  const P = get('position'), N = get('normal'), AO = get('ao'), EN = get('enamel'), ANC = get('anchor'), RIG = get('rigid'), IX = get('index');
  const geos = {};
  for (const [fdi, vb, nv, ib, ni] of hdr.ranges) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P.slice(vb * 3, (vb + nv) * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N.slice(vb * 3, (vb + nv) * 3), 3, true));
    g.setAttribute('aAO', new THREE.BufferAttribute(AO.slice(vb, vb + nv), 1, true));
    g.setAttribute('aEnamel', new THREE.BufferAttribute(EN.slice(vb, vb + nv), 1, true));
    g.setAttribute('aAnchor', new THREE.BufferAttribute(ANC.slice(vb * 3, (vb + nv) * 3), 3));
    g.setAttribute('aRigid', new THREE.BufferAttribute(RIG.slice(vb, vb + nv), 1, true));
    const ix = IX.slice(ib, ib + ni); for (let i = 0; i < ix.length; i++) ix[i] -= vb;
    g.setIndex(new THREE.BufferAttribute(ix, 1));
    g.computeBoundingSphere();
    geos[fdi] = g;
  }
  const BY = initModel(hdr);
  return { hdr, geos, BY };
}

// ---------------------------------------------------------------- materials
export function toothMaterial({ warp = false, part = 2 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.3,
    envMapIntensity: 0.6, transparent: false });
  const u = { uTint: { value: new THREE.Color(COL.red) }, uTintAmt: { value: 0 }, uGlow: { value: new THREE.Color(COL.blue) }, uGlowAmt: { value: 0 },
    uEdge: { value: 0.18 }, uDim: { value: 0 }, uAlpha: { value: 1 }, uPart: { value: part }, uV: { value: 0 }, uR: { value: 0 }, uM: { value: 0 }, uC: { value: 0 } };
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    let vs = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aAO; attribute float aEnamel; attribute vec3 aAnchor; attribute float aRigid; uniform float uPart;
varying float vAO; varying float vEn; varying vec3 vVw; varying vec3 vNw;
${warp ? WARP_GLSL : ''}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAO = aAO; vEn = aEnamel; vVw = (modelMatrix*vec4(position,1.0)).xyz; vNw = normalize(mat3(modelMatrix)*normal);');
    if (warp) {
      // pose (modelMatrix) first, then the morphology warp in the skull frame
      vs = vs.replace('#include <project_vertex>', `
vec3 wPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vec3 wAnc = (modelMatrix * vec4(aAnchor, 1.0)).xyz;
wPos = warpPoint(wPos, uPart, wAnc, aRigid);
vec4 mvPosition = viewMatrix * vec4(wPos, 1.0);
gl_Position = projectionMatrix * mvPosition;`);
    }
    sh.vertexShader = vs;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uTint; uniform float uTintAmt; uniform vec3 uGlow; uniform float uGlowAmt; uniform float uEdge; uniform float uDim; uniform float uAlpha; varying float vAO; varying float vEn; varying vec3 vVw; varying vec3 vNw;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 enamel = vec3(0.95, 0.93, 0.89);
        vec3 root = vec3(0.66, 0.57, 0.45);
        float en = smoothstep(0.25, 0.8, vEn);
        diffuseColor.rgb = mix(root, enamel, en);
        float rootK = 1.0 - en;
        float frC = pow(1.0 - abs(dot(normalize(vNw), normalize(cameraPosition - vVw))), 3.0);
        diffuseColor.rgb *= 1.0 - uEdge * frC;
        diffuseColor.rgb = mix(diffuseColor.rgb, uTint, uTintAmt * 0.78);
        diffuseColor.rgb *= 1.0 - 0.45 * uDim;
        diffuseColor.a *= uAlpha;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.62, 0.26, vEn);')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        { float ao = mix(1.0, pow(clamp(vAO*1.05+0.05,0.0,1.0), 1.4), mix(0.7, 0.2, vEn));
          reflectedLight.indirectDiffuse *= ao; reflectedLight.directDiffuse *= mix(1.0, ao, 0.6); reflectedLight.indirectSpecular *= ao; }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float fr = pow(1.0 - abs(dot(normalize(vNw), normalize(cameraPosition - vVw))), 2.0);
          totalEmissiveRadiance += vec3(0.62, 0.70, 0.78) * 0.06 * vEn * pow(fr, 1.5);
          totalEmissiveRadiance += uTint * uTintAmt * (0.22 + 0.9*fr);
          totalEmissiveRadiance += uGlow * uGlowAmt * (0.05 + 0.8*fr); }`);
  };
  m.customProgramCacheKey = () => 'ck-tooth' + (warp ? '-warp' : '');
  return m;
}

/** translucent fresnel "initial position" ghost */
export function ghostMaterial(color = '#d9ecff') {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uAlpha: { value: 0 } },
    transparent: true, depthWrite: false, side: THREE.FrontSide, blending: THREE.NormalBlending,
    vertexShader: /* glsl */`varying vec3 vN; varying vec3 vV;
      void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: /* glsl */`uniform vec3 uColor; uniform float uAlpha; varying vec3 vN; varying vec3 vV;
      void main(){ float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.8);
        gl_FragColor = vec4(uColor, uAlpha * (0.10 + 0.9 * fr)); }`,
  });
}
export const steelMaterial = () => new THREE.MeshPhysicalMaterial({ color: 0xaab2bc, metalness: 1, roughness: 0.2, envMapIntensity: 1.0,
  clearcoat: 0.4, clearcoatRoughness: 0.12, transparent: true });

// ---------------------------------------------------------------- pose → matrix
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _a = new THREE.Matrix4(), _b = new THREE.Matrix4();
export function poseMatrix(P, out = new THREE.Matrix4()) {
  _q.set(P.q[0], P.q[1], P.q[2], P.q[3]);
  _a.makeTranslation(-P.p[0], -P.p[1], -P.p[2]);
  _m.makeRotationFromQuaternion(_q);
  _b.makeTranslation(P.p[0] + P.t[0], P.p[1] + P.t[1], P.p[2] + P.t[2]);
  return out.copy(_b).multiply(_m).multiply(_a);
}

const BRACKET_GEO = { b: null, t: null };
const ORDER_UP = ['17', '16', '15', '14', '13', '12', '11', '21', '22', '23', '24', '25', '26', '27'];
const ORDER_LO = ['47', '46', '45', '44', '43', '42', '41', '31', '32', '33', '34', '35', '36', '37'];

export class Dentition {
  constructor(data, { warp = false, brackets = true, ghosts = true } = {}) {
    this.data = data; this.warp = warp;
    this.root = new THREE.Group();
    this.upper = new THREE.Group(); this.lower = new THREE.Group();
    this.root.add(this.upper, this.lower);
    this.teeth = {};
    if (!BRACKET_GEO.b) { BRACKET_GEO.b = bracketGeometry(); BRACKET_GEO.t = tubeGeometry(); }
    this.steel = steelMaterial();
    for (const t of data.hdr.teeth) {
      const mat = toothMaterial({ warp, part: t.upper ? 2 : 3 });
      const mesh = new THREE.Mesh(data.geos[t.fdi], mat);
      mesh.matrixAutoUpdate = false; mesh.renderOrder = 1;
      const grp = t.upper ? this.upper : this.lower;
      grp.add(mesh);
      let ghost = null;
      if (ghosts) {
        ghost = new THREE.Mesh(data.geos[t.fdi], ghostMaterial());
        ghost.matrixAutoUpdate = false; ghost.renderOrder = 5; ghost.visible = false;
        grp.add(ghost);
      }
      let br = null;
      if (brackets) {
        br = new THREE.Mesh(t.type >= 6 ? BRACKET_GEO.t : BRACKET_GEO.b, this.steel);
        const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(...t.bx), new THREE.Vector3(...t.by), new THREE.Vector3(...t.bz));
        M.setPosition(...t.fa);
        br.matrixAutoUpdate = false; br.matrix.copy(M); br.renderOrder = 2;
        mesh.add(br);
      }
      this.teeth[t.fdi] = { t, mesh, ghost, br, mat };
    }
    // archwires (0.019 × 0.025 in ≈ 0.48 × 0.64 mm, rectangular stainless steel)
    this.wires = {};
    if (brackets) for (const [k, grp] of [['up', this.upper], ['lo', this.lower]]) {
      const geo = sweepRect(Array.from({ length: 160 }, (_, i) => [i * 0.1, 0, 0]), 0.48, 0.64, [0, 1, 0]);
      const m = new THREE.Mesh(geo, this.steel); m.renderOrder = 2; m.frustumCulled = false;
      grp.add(m); this.wires[k] = m;
    }
  }

  /**
   * opts: model, u (treatment progress 0→1), ext (extraction 0 = present, 1 = removed), red (tint of the teeth to
   * be removed), ghost (alpha of the initial-position ghosts), open (lower jaw offset, mm), dim, brackets (alpha),
   * poseFn (custom pose function (t) → pose, for the skull scenes), hide (set of FDI)
   */
  set(o) {
    const model = o.model;
    const ex = new Set(model ? [`1${model.U}`, `2${model.U}`, `3${model.L}`, `4${model.L}`] : []);
    const st = stageOf(o.u || 0);
    this.lower.position.set(0, -(o.open || 0), 0);
    this.poses = {};
    const brA = o.brackets ?? 1;
    this.steel.opacity = brA; this.steel.visible = brA > 0.01;
    for (const f in this.teeth) {
      const T = this.teeth[f], t = T.t;
      let P;
      if (o.poseFn) P = o.poseFn(t);
      else P = poseAt(f, model, st.a, st.c);
      const isEx = ex.has(f) && !o.poseFn || (o.hide && o.hide.has(f));
      const isRed = (o.redSet ? o.redSet.has(f) : ex.has(f));
      // extraction: lift the tooth out along its axis (occlusal) while fading
      let alpha = 1;
      if (isEx) {
        const e = o.ext || 0;
        if (e > 0) P = { q: P.q, p: P.p, t: V.add(P.t, V.mul(t.axis, 7 * e * e)) };
        alpha = 1 - smoothstep(0.15, 0.85, e);
      }
      this.poses[f] = P;
      poseMatrix(P, T.mesh.matrix);
      T.mesh.matrixWorldNeedsUpdate = true;
      T.mesh.visible = alpha > 0.01 && !(o.hideSet && o.hideSet.has(f));
      const u = T.mat.userData.u;
      u.uAlpha.value = alpha;
      T.mat.transparent = alpha < 0.999; T.mat.depthWrite = alpha > 0.5;
      u.uTintAmt.value = isRed ? (o.red || 0) : 0;
      u.uDim.value = o.dim || 0;
      u.uGlowAmt.value = o.glow && o.glow[f] ? o.glow[f] : 0;
      if (o.glowColor) u.uGlow.value.set(o.glowColor);
      if (this.warp) { u.uV.value = o.v || 0; u.uR.value = o.r || 0; u.uM.value = o.M || 0; u.uC.value = o.C || 0; }
      if (T.br) T.br.visible = !isEx && brA > 0.01;
      if (T.ghost) {
        // ghost at the INITIAL (crowded) position, only for teeth that move noticeably
        const P0 = o.poseFn ? (o.poseFn0 ? o.poseFn0(t) : null) : poseAt(f, model, 0, 0);
        const ga = (o.ghost || 0) * (isEx ? 0 : 1);
        let moved = 0;
        if (P0) { moved = V.len(V.sub(applyPose(P, t.tip), applyPose(P0, t.tip))); poseMatrix(P0, T.ghost.matrix); T.ghost.matrixWorldNeedsUpdate = true; }
        T.ghost.visible = ga > 0.01 && moved > 0.35;
        T.ghost.material.uniforms.uAlpha.value = ga * Math.min(1, moved / 1.2);
      }
    }
    // wires through the current slots (extracted teeth skipped once they are removed)
    for (const [k, order] of [['up', ORDER_UP], ['lo', ORDER_LO]]) {
      const w = this.wires[k]; if (!w) continue;
      const pts = [];
      for (const f of order) {
        const T = this.teeth[f];
        if (ex.has(f) && !o.poseFn) continue;      // no bracket on the tooth to be removed
        pts.push(slotPoint(T.t, this.poses[f]));
      }
      // extend 1.2 mm distal of the terminal tubes
      const a = pts[0], b = pts[1], z = pts[pts.length - 1], y = pts[pts.length - 2];
      pts.unshift(V.add(a, V.mul(V.norm(V.sub(a, b)), 1.4)));
      pts.push(V.add(z, V.mul(V.norm(V.sub(z, y)), 1.4)));
      const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal', 0.5);
      const sp = curve.getSpacedPoints(159).map((v) => [v.x, v.y, v.z]);
      sweepRect(sp, 0.48, 0.64, [0, 1, 0], w.geometry);
      w.visible = brA > 0.01;
    }
  }

  /** world position of a point of tooth f (after pose and the arch group offsets) */
  world(f, p) {
    const T = this.teeth[f];
    const q = applyPose(this.poses[f], p);
    const g = T.t.upper ? this.upper : this.lower;
    const v = new THREE.Vector3(...q).applyMatrix4(g.matrixWorld);
    return [v.x, v.y, v.z];
  }
}
function smoothstep(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
export { ORDER_UP, ORDER_LO };
