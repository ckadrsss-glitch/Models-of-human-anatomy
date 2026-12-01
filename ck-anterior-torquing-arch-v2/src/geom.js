// ============================================================================
//  Procedural appliance geometry (Three.js), mm.
//  Local frame of every attachment: x = mesio-distal (along the slot), y = GINGIVAL (apical, upper arch),
//  z = labial (out of the enamel). The origin is the bracket point (FA) on the enamel.
//  Slot .022 × .028 in (0.559 × 0.711 mm); the wire centre in the slot lies at z = SLOT_Z.
// ============================================================================
import * as THREE from 'three';

export const IN = 25.4;
export const SLOT = { h: 0.022 * IN, d: 0.028 * IN };
export const SLOT_Z = 1.62;              // FA → slot centre (tools/build_assets.py: BR_OFF0)
export const TUBE_Z = 1.75;              // FA → main tube lumen centre (TUBE_OFF0)
export const WIRE = { ss: { w: 0.025 * IN, h: 0.019 * IN }, tma: { w: 0.025 * IN, h: 0.017 * IN }, niti: { r: 0.008 * IN } };   // V2: SS .019 × .025, TMA .017 × .025
export const INC_BR = { padW: 2.9, padH: 2.7 };   // incisor bracket pad (half height 1.35 — the SS stop runs right under it)

export function mergeGeometries(list0) {
  const list = list0.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.computeBoundingSphere();
  return out;
}
export function roundedBox(w, h, d, r = 0.2, seg = 3) {
  r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
  const g = new THREE.BoxGeometry(w, h, d, seg * 2, seg * 2, seg * 2);
  const p = g.attributes.position, n = g.attributes.normal;
  const hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r;
  const v = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(Math.max(-hw, Math.min(hw, v.x)), Math.max(-hh, Math.min(hh, v.y)), Math.max(-hd, Math.min(hd, v.z)));
    const dl = v.clone().sub(c);
    if (dl.lengthSq() > 1e-12) { dl.normalize(); v.copy(c).addScaledVector(dl, r); n.setXYZ(i, dl.x, dl.y, dl.z); }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
const at = (g, x, y, z) => g.translate(x, y, z);

/**
 * Twin bracket with a true .022 slot. padW × padH pad on the enamel, body, four tie-wings with undercut lips.
 * Slot: |y| < SLOT.h/2, z from SLOT_Z − SLOT.d/2 (floor) outwards.
 */
export function bracketGeometry({ padW = 3.2, padH = 3.0, wingW = 1.05 } = {}) {
  const P = [];
  const floor = SLOT_Z - SLOT.d / 2, top = SLOT_Z + SLOT.d / 2 + 0.12;
  P.push(at(roundedBox(padW, padH, 0.3, 0.12), 0, 0, 0.15));
  P.push(at(roundedBox(padW * 0.72, padH * 0.62, floor - 0.28, 0.16), 0, 0, 0.28 + (floor - 0.28) / 2));
  const yw0 = SLOT.h / 2, yw1 = padH * 0.47;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const hgt = yw1 - yw0;
    const wing = roundedBox(wingW, hgt, top - 0.3, 0.16); wing.translate(sx * (padW * 0.5 - wingW * 0.5 - 0.12), sy * (yw0 + hgt / 2), 0.3 + (top - 0.3) / 2); P.push(wing);
    const lip = roundedBox(wingW, 0.42, 0.36, 0.14); lip.translate(sx * (padW * 0.5 - wingW * 0.5 - 0.12), sy * (yw1 + 0.12), top - 0.2); P.push(lip);
  }
  return mergeGeometries(P);
}
/** 2D cross-section (mid-plane x = 0) of the same bracket, as THREE.Shapes in (z, y) — for the sagittal cut-away */
export function bracketSectionShapes({ padH = 3.0 } = {}) {
  const floor = SLOT_Z - SLOT.d / 2, top = SLOT_Z + SLOT.d / 2 + 0.12, yw0 = SLOT.h / 2, yw1 = padH * 0.47;
  const rect = (z0, z1, y0, y1) => { const s = new THREE.Shape(); s.moveTo(z0, y0); s.lineTo(z1, y0); s.lineTo(z1, y1); s.lineTo(z0, y1); s.closePath(); return s; };
  const S = [];
  S.push(rect(0, 0.3, -padH / 2, padH / 2));                       // pad
  S.push(rect(0.28, floor, -padH * 0.31, padH * 0.31));             // body under the slot
  for (const sy of [-1, 1]) {
    const y0 = sy * yw0, y1 = sy * yw1;
    S.push(rect(0.3, top, Math.min(y0, y1), Math.max(y0, y1)));     // wing (the slot wall is its inner face)
    S.push(rect(top - 0.38, top - 0.02, sy > 0 ? yw1 : -yw1 - 0.33, sy > 0 ? yw1 + 0.33 : -yw1));   // lip
  }
  return S;
}
/** a rectangular sleeve (tube) of length L around a lumen lw (z) × lh (y), wall t, centred at (0, cy, cz) along x */
function sleeve(L, lw, lh, t, cy, cz) {
  const P = [];
  P.push(at(roundedBox(L, t, lw + 2 * t, 0.05, 2), 0, cy + lh / 2 + t / 2, cz));
  P.push(at(roundedBox(L, t, lw + 2 * t, 0.05, 2), 0, cy - lh / 2 - t / 2, cz));
  P.push(at(roundedBox(L, lh, t, 0.05, 2), 0, cy, cz + lw / 2 + t / 2));
  P.push(at(roundedBox(L, lh, t, 0.05, 2), 0, cy, cz - lw / 2 - t / 2));
  return P;
}
/**
 * Molar band attachment of 16 / 26: TWO SEPARATE tubes — main tube (SS base arch, z = TUBE_Z, length 4.4) and the
 * auxiliary tube (TMA, AUX_UP gingival and AUX_OUT labial to it, length 3.2) — on a common base. Open lumens.
 */
export function doubleTubeGeometry(auxUp = 1.85, auxOut = 0.30) {
  const P = [];
  P.push(at(roundedBox(4.6, 4.6, 0.3, 0.14), 0, 0.6, 0.15));
  P.push(...sleeve(4.4, SLOT.d, SLOT.h, 0.2, 0, TUBE_Z));
  P.push(at(roundedBox(3.8, 0.6, TUBE_Z - 0.7, 0.15), 0, -0.55, 0.3 + (TUBE_Z - 0.7) / 2));
  P.push(...sleeve(3.2, SLOT.d, SLOT.h, 0.2, auxUp, TUBE_Z + auxOut));
  P.push(at(roundedBox(3.0, 0.7, TUBE_Z + auxOut - 0.7, 0.15), 0, auxUp + 0.6, 0.3 + (TUBE_Z + auxOut - 0.7) / 2));
  P.push(at(roundedBox(3.4, auxUp - SLOT.h - 0.4, 0.5, 0.1), 0, auxUp / 2, TUBE_Z));          // web between the two tubes
  return mergeGeometries(P);
}

/** V2.1 molar band attachment of 16 / 26: one main tube (SS main archwire only), open lumen, on a band pad */
export function mainTubeGeometry() {
  const P = [];
  P.push(at(roundedBox(4.6, 3.8, 0.3, 0.14), 0, 0.2, 0.15));
  P.push(...sleeve(4.4, SLOT.d, SLOT.h, 0.2, 0, TUBE_Z));
  P.push(at(roundedBox(3.8, 0.9, TUBE_Z - 0.7, 0.15), 0, -0.6, 0.3 + (TUBE_Z - 0.7) / 2));
  P.push(at(roundedBox(3.8, 0.9, TUBE_Z - 0.7, 0.15), 0, 0.6, 0.3 + (TUBE_Z - 0.7) / 2));
  return mergeGeometries(P);
}
/** resample a polyline to n points (uniform arc length) */
export function resample(pts, n) {
  const L = [0];
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
  const tot = L[L.length - 1], out = []; let j = 0;
  for (let i = 0; i < n; i++) {
    const s = tot * i / (n - 1);
    while (j < L.length - 2 && L[j + 1] < s) j++;
    const u = (s - L[j]) / Math.max(1e-9, L[j + 1] - L[j]);
    out.push([0, 1, 2].map((k) => pts[j][k] + (pts[j + 1][k] - pts[j][k]) * u));
  }
  return out;
}
export function smoothResample(pts, n) {
  const P = []; for (const p of pts) { const v = new THREE.Vector3(...p); if (!P.length || v.distanceTo(P[P.length - 1]) > 1e-4) P.push(v); }
  if (P.length < 3) return resample(pts, n);
  return new THREE.CatmullRomCurve3(P, false, 'centripetal').getSpacedPoints(n - 1).map((v) => [v.x, v.y, v.z]);
}

/**
 * Sweep a rounded-rectangle profile (w = labio-lingual × h = occluso-gingival) along a polyline.
 * ups: per-point "height" direction (the profile's h axis), e.g. the slot's gingival axis; it is made perpendicular to
 * the tangent. Optional roll[i] (rad) twists the profile about the tangent (third-order bend of the TMA).
 */
export function sweepRect(points, w, h, ups, geo = null, rr = 0.07, roll = null) {
  const prof = []; const cw = w / 2 - rr, ch = h / 2 - rr;
  for (const [cx, cy, a0] of [[cw, ch, 0], [-cw, ch, 90], [-cw, -ch, 180], [cw, -ch, 270]])
    for (let k = 0; k < 3; k++) { const a = (a0 + k * 45) * Math.PI / 180; prof.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a), Math.cos(a), Math.sin(a)]); }
  const n = points.length, m = prof.length;
  const pos = new Float32Array(n * m * 3), nor = new Float32Array(n * m * 3);
  const T = new THREE.Vector3(), U = new THREE.Vector3(), B = new THREE.Vector3(), tmp = new THREE.Vector3();
  const P = (i) => tmp.set(...points[Math.max(0, Math.min(n - 1, i))]);
  for (let i = 0; i < n; i++) {
    const a = new THREE.Vector3(...points[Math.max(0, i - 1)]), b = new THREE.Vector3(...points[Math.min(n - 1, i + 1)]);
    T.copy(b).sub(a).normalize();
    const up = Array.isArray(ups[0]) ? ups[i] : ups;
    U.set(...up); U.addScaledVector(T, -U.dot(T)).normalize();
    if (roll && roll[i]) U.applyAxisAngle(T, roll[i]);
    B.copy(U).cross(T);          // labio-lingual axis (right-handed: B = U × T)
    const p = P(i);
    for (let j = 0; j < m; j++) {
      const [x, y, nx, ny] = prof[j], k = (i * m + j) * 3;
      pos[k] = p.x + B.x * x + U.x * y; pos[k + 1] = p.y + B.y * x + U.y * y; pos[k + 2] = p.z + B.z * x + U.z * y;
      nor[k] = B.x * nx + U.x * ny; nor[k + 1] = B.y * nx + U.y * ny; nor[k + 2] = B.z * nx + U.z * ny;
    }
  }
  if (!geo) {
    geo = new THREE.BufferGeometry(); const idx = [];
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) {
      const a = i * m + j, b = i * m + (j + 1) % m, c = (i + 1) * m + j, d = (i + 1) * m + (j + 1) % m;
      idx.push(a, b, c, b, d, c);
    }
    geo.setIndex(idx); geo.userData.n = n;
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  } else {
    geo.attributes.position.array.set(pos); geo.attributes.normal.array.set(nor);
    geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true;
  }
  geo.computeBoundingSphere();
  return geo;
}
/** rounded-rectangle Shape (wire cross-section), centred */
export function rrectShape(w, h, r = 0.07) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}
