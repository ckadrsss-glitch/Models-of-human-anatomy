// Geometry & biomechanics QA of the film's models (node tools/qa.mjs → docs/QA_REPORT.json)
//  * tooth count / FDI numbering / premolar types
//  * extraction patterns of every scheme (4/4, 4/5, 5/4, 5/5) and of the two hook models
//  * space bookkeeping per quadrant: W_E = D + R + M (closure), R > M for retraction plans, M > R for mesialisation plans
//  * no vertical component in the molar movement (no automatic intrusion / extrusion)
//  * tooth–tooth penetration (crown & root vertices, approximate signed test) at 6 stages of every model
//  * IMPA construction on the lateral skull: angle between the lower incisor long axis and the mandibular plane (Go–Me)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { initModel, poseAt, stageOf, applyPose, MODELS, extracted, plan, distribution, D_CROWD, V, crowdPose } from '../src/model.js';
import { SKULL_POSES, skullToothPose } from '../src/skullpose.js';
import { ceph } from '../src/morph.js';
let impaInfo = null;

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/dentition.json')));
const buf = fs.readFileSync(path.join(ROOT, 'assets/dentition.bin'));
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const T = { float32: Float32Array, int8: Int8Array, uint8: Uint8Array, uint32: Uint32Array };
const get = (n) => { const c = meta.chunks.find((c) => c.name === n); return new T[c.dtype](ab, c.offset, c.bytes / T[c.dtype].BYTES_PER_ELEMENT); };
const POS = get('position'), NOR = get('normal');
const BY = initModel(meta);
const checks = []; let fails = 0;
const ok = (name, pass, info = {}) => { checks.push({ name, pass, ...info }); if (!pass) { fails++; console.log('FAIL', name, JSON.stringify(info)); } };

// ---------------------------------------------------------------- dentition
const fdis = meta.teeth.map((t) => t.fdi);
ok('28 permanent teeth (no third molars)', fdis.length === 28, { n: fdis.length });
const expect = []; for (const q of [1, 2, 3, 4]) for (let k = 1; k <= 7; k++) expect.push(`${q}${k}`);
ok('FDI numbering 11–17, 21–27, 31–37, 41–47', JSON.stringify(fdis) === JSON.stringify(expect));
for (const t of meta.teeth) ok(`side of ${t.fdi}`, (t.q === 1 || t.q === 4) ? t.centroid[0] < 0 : t.centroid[0] > 0, { x: t.centroid[0] });
for (const q of [1, 2, 3, 4]) {
  const p4 = BY[`${q}4`], p5 = BY[`${q}5`], c = BY[`${q}3`], m = BY[`${q}6`];
  ok(`premolar order q${q}: 3 → 4 → 5 → 6 (anterior → posterior)`, c.centroid[2] > p4.centroid[2] && p4.centroid[2] > p5.centroid[2] && p5.centroid[2] > m.centroid[2]);
}

// ---------------------------------------------------------------- extraction patterns
const pat = { g44: ['14', '24', '34', '44'], g45: ['14', '24', '35', '45'], g54: ['15', '25', '34', '44'], g55: ['15', '25', '35', '45'], m4: ['14', '24', '34', '44'], m5: ['15', '25', '35', '45'] };
for (const [k, e] of Object.entries(pat)) ok(`extraction pattern ${k}`, JSON.stringify(extracted(MODELS[k])) === JSON.stringify(e), { got: extracted(MODELS[k]) });

// ---------------------------------------------------------------- space bookkeeping
const space = {};
for (const [k, m] of Object.entries(MODELS)) {
  space[k] = {};
  for (const q of [1, 2, 3, 4]) {
    const up = q <= 2, E = up ? m.U : m.L, f = up ? m.fU : m.fL;
    const p = plan(q, E, f);
    const W = p.space;
    ok(`${k} q${q}: effective extraction space ≈ crown width of ${q}${E}`, Math.abs(W - BY[`${q}${E}`].width) < 1.6, { space: +W.toFixed(2), width: BY[`${q}${E}`].width });
    space[k][q] = { E, W: +W.toFixed(2), D: D_CROWD, R: +p.R.toFixed(2), Rinc: +p.Rinc.toFixed(2), M: +p.M.toFixed(2), sum: +(D_CROWD + p.R + p.M).toFixed(2) };
    ok(`${k} q${q}: D + R + M ≈ W_E (space fully used)`, Math.abs(D_CROWD + p.R + p.M - W) < 0.6, space[k][q]);
    if (f >= 0.6) ok(`${k} q${q}: retraction-dominant (R > 2M)`, p.R > 2 * p.M, space[k][q]);
    if (f <= 0.3) ok(`${k} q${q}: mesialisation-dominant (M > 2R)`, p.M > 2 * p.R, space[k][q]);
    ok(`${k} q${q}: M ≥ 0 and R ≥ 0`, p.M >= -0.05 && p.R >= -0.05, space[k][q]);
    // vertical component of molar movement
    const mol = BY[`${q}6`], P = poseAt(mol.fdi, m, 1, 1), P0 = poseAt(mol.fdi, m, 0, 0);
    const dy = applyPose(P, mol.tip)[1] - applyPose(P0, mol.tip)[1];
    ok(`${k} q${q}: no automatic vertical movement of the first molar (|Δy| < 0.35 mm, tipping only)`, Math.abs(dy) < 0.35, { dy: +dy.toFixed(3) });
  }
}
// symmetry left/right
for (const k of Object.keys(MODELS)) ok(`${k}: left/right symmetric plan`, Math.abs(space[k][1].R - space[k][2].R) < 0.05 && Math.abs(space[k][3].M - space[k][4].M) < 0.05);
// identical initial anatomy (crowding pose independent of model)
ok('identical initial anatomy in every model', ['m4', 'm5', 'g44', 'g45', 'g54', 'g55'].every((k) => fdis.every((f) => {
  const a = poseAt(f, MODELS[k], 0, 0), b = poseAt(f, MODELS.m4, 0, 0);
  return V.len(V.sub(a.t, b.t)) < 1e-9 && Math.abs(a.q[3] - b.q[3]) < 1e-9;
})));

// ---------------------------------------------------------------- penetration test
const rng = meta.ranges.reduce((o, r) => (o[r[0]] = r, o), {});
function verts(f, P, step = 1) {
  const [, vb, nv] = rng[f]; const out = [], nrm = [];
  for (let i = 0; i < nv; i += step) {
    const p = [POS[(vb + i) * 3], POS[(vb + i) * 3 + 1], POS[(vb + i) * 3 + 2]];
    const n = [NOR[(vb + i) * 3] / 127, NOR[(vb + i) * 3 + 1] / 127, NOR[(vb + i) * 3 + 2] / 127];
    out.push(applyPose(P, p)); nrm.push(V.norm(V.sub(applyPose(P, V.add(p, n)), applyPose(P, p))));
  }
  return { p: out, n: nrm };
}
function grid(S, cell = 1.0) {
  const g = new Map();
  S.p.forEach((p, i) => { const k = `${Math.floor(p[0] / cell)},${Math.floor(p[1] / cell)},${Math.floor(p[2] / cell)}`; (g.get(k) || g.set(k, []).get(k)).push(i); });
  return { g, cell, S };
}
function penetration(A, G) {   // max depth of A's vertices inside B (approx: behind the nearest B vertex's normal)
  let worst = 0; const { g, cell, S } = G;
  for (const a of A.p) {
    const cx = Math.floor(a[0] / cell), cy = Math.floor(a[1] / cell), cz = Math.floor(a[2] / cell);
    let best = 1e9, bi = -1;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      const l = g.get(`${cx + dx},${cy + dy},${cz + dz}`); if (!l) continue;
      for (const i of l) { const b = S.p[i]; const d = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2; if (d < best) { best = d; bi = i; } }
    }
    if (bi < 0) continue;
    const dd = V.dot(V.sub(a, S.p[bi]), S.n[bi]);
    if (dd < 0 && Math.sqrt(best) < 1.0) worst = Math.max(worst, -dd);
  }
  return worst;
}
const NEIGH = [];
for (const q of [1, 2, 3, 4]) for (let k = 1; k < 7; k++) NEIGH.push([`${q}${k}`, `${q}${k + 1}`]);
for (const q of [1, 2, 3, 4]) for (let k = 1; k <= 5; k++) NEIGH.push([`${q}${k}`, `${q}${k + 2}`]);
NEIGH.push(['11', '21'], ['31', '41'], ['12', '21'], ['11', '22'], ['32', '41'], ['31', '42']);
const STAGES = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1].map((u) => { const s = stageOf(u); return [s.a, s.c]; });
const pen = {};
// baseline: the source arrangement (BodyParts3D meshes touch / slightly overlap at some contacts)
const BASE = {};
{ const id = (f) => ({ q: [0, 0, 0, 1], p: BY[f].cr, t: [0, 0, 0] });
  const pairsAll = [...NEIGH]; for (const q of [1, 2]) for (let k1 = 1; k1 <= 7; k1++) for (let k2 = 1; k2 <= 7; k2++) { const ql = q === 1 ? 4 : 3; if (Math.abs(k1 - k2) <= 2) pairsAll.push([`${q}${k1}`, `${ql}${k2}`]); }
  for (const [fa, fb] of pairsAll) { const A = verts(fa, id(fa), 2), B = verts(fb, id(fb), 1); BASE[fa + '-' + fb] = Math.max(penetration(A, grid(B)), penetration(verts(fb, id(fb), 2), grid(verts(fa, id(fa), 1)))); } }
const baseWorst = Math.max(...Object.values(BASE));
ok('baseline (source mesh) contact overlaps recorded', true, { worst: +baseWorst.toFixed(3) });
const LIM = 0.25;   // mm (mesh discretisation / contact tolerance)
for (const [k, m] of Object.entries(MODELS)) {
  const ex = new Set(extracted(m));
  let worst = 0, where = null;
  for (const [a, c] of STAGES) {
    const P = {}; for (const f of fdis) P[f] = poseAt(f, m, a, c);
    for (const [fa, fb] of NEIGH) {
      if ((a > 0 || c > 0) && (ex.has(fa) || ex.has(fb))) continue;   // the extracted tooth is removed before any movement
      const A = verts(fa, P[fa], 2), B = verts(fb, P[fb], 1);
      const d = Math.max(penetration(A, grid(B)), penetration(verts(fb, P[fb], 2), grid(verts(fa, P[fa], 1)))) - (BASE[fa + '-' + fb] || 0);
      if (d > worst) { worst = d; where = { pair: [fa, fb], stage: [a, c] }; }
    }
  }
  pen[k] = { worst: +worst.toFixed(3), where };
  ok(`${k}: no new tooth–tooth collision along the treatment path (8 stages) (max extra penetration vs source < ${LIM} mm)`, worst < LIM, pen[k]);
}

// ---------------------------------------------------------------- skull scenes (sagittal tooth poses incl. occlusion with antagonists)
const skullPen = {};
for (const [k, st] of Object.entries(SKULL_POSES)) {
  let worst = 0, where = null;
  for (const u of [0, 0.5, 1]) {
    const P = {}; for (const f of fdis) P[f] = skullToothPose(BY[f], st, u);
    const pairs = [...NEIGH];
    for (const q of [1, 2]) for (let k1 = 1; k1 <= 7; k1++) for (let k2 = 1; k2 <= 7; k2++) {
      const ql = q === 1 ? 4 : 3; if (Math.abs(k1 - k2) <= 2) pairs.push([`${q}${k1}`, `${ql}${k2}`]);
    }
    for (const [fa, fb] of pairs) {
      if (st.hide && (st.hide.includes(fa) || st.hide.includes(fb)) && u > 0) continue;
      const A = verts(fa, P[fa], 2), B = verts(fb, P[fb], 1);
      const d = Math.max(penetration(A, grid(B)), penetration(verts(fb, P[fb], 2), grid(verts(fa, P[fa], 1)))) - (BASE[fa + '-' + fb] || 0);
      if (d > worst) { worst = d; where = { pair: [fa, fb], u }; }
    }
  }
  // compare with the untouched skull (baseline contacts of the source mesh)
  skullPen[k] = { worst: +worst.toFixed(3), where };
  ok(`skull ${k}: no new collision incl. antagonists (max extra penetration < ${LIM} mm)`, worst < LIM, skullPen[k]);
}

// ---------------------------------------------------------------- IMPA construction (lateral skull, neutral pattern)
{
  const c = ceph(0);
  const t41 = BY['41'];
  const impaAt = (u) => {
    const P = skullToothPose(t41, SKULL_POSES.impa, u);
    const tip = applyPose(P, t41.tip), apex = applyPose(P, t41.apex);
    const ax = [tip[2] - apex[2], tip[1] - apex[1]], mp = [c.Go[0] - c.Me[0], c.Go[1] - c.Me[1]];   // incisor axis (up), MP toward Go (posterior)
    return Math.acos((ax[0] * mp[0] + ax[1] * mp[1]) / Math.hypot(...ax) / Math.hypot(...mp)) * 180 / Math.PI;
  };
  const i0 = impaAt(0), i1 = impaAt(1);
  impaInfo = { initial: +i0.toFixed(1), planned: +i1.toFixed(1), Go: c.Go, Me: c.Me };
  ok('IMPA = angle between the lower incisor long axis and the mandibular plane (Go–Me), measured on the posterior side', i0 > 80 && i0 < 130, impaInfo);
  ok('IMPA scene: elevated IMPA at start, reduced by the planned lower incisor retraction', i0 - i1 >= 5, impaInfo);
  ok('IMPA scene: no number / threshold drawn (text check)', !fs.readFileSync(path.join(ROOT, 'src/film.js'), 'utf8').match(/IMPA[^'"]*\d+\s*°/));
}
const report = { impa: impaInfo, date: new Date().toISOString(), passed: checks.length - fails, total: checks.length, space, penetration: pen, skull: skullPen, distribution: Object.fromEntries(Object.keys(MODELS).map((k) => [k, distribution(MODELS[k])])), checks };
fs.writeFileSync(path.join(ROOT, 'docs/QA_REPORT.json'), JSON.stringify(report, null, 1));
console.log(`QA ${checks.length - fails}/${checks.length}`);
console.log(JSON.stringify(space.m4[1]), JSON.stringify(space.m5[1]));
console.log(JSON.stringify(pen));
console.log(JSON.stringify(skullPen));
process.exit(fails ? 1 : 0);
