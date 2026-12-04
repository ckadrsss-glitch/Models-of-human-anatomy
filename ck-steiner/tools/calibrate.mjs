// Calibrates the specimen scale and every parameter set shown in the film so that the values MEASURED
// on the deformed bone hit the chosen targets exactly (Levenberg–Marquardt, finite differences).
// Writes src/states.js (Kim: ODI · APDI · CF; scale unchanged — angles are scale-invariant).     usage: node tools/calibrate.mjs
import fs from 'fs';
import { pathToFileURL } from 'url';
const MORPH = new URL('../src/morph.js', import.meta.url);

function gauss(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
function solve(ceph, base, keys, targets, { iters = 80, h = 0.02 } = {}) {
  let x = keys.map((k) => base[k] ?? 0), lambda = 1e-2;
  const P = (xx) => { const o = { ...base }; keys.forEach((k, i) => (o[k] = xx[i])); return o; };
  const res = (xx) => { const c = ceph(P(xx)); return targets.map(([m, v, w = 1]) => (c[m] - v) * w); };
  let r = res(x), err = r.reduce((a, b) => a + b * b, 0);
  for (let it = 0; it < iters && err > 1e-10; it++) {
    const J = keys.map((_, j) => { const xx = x.slice(); xx[j] += h; return res(xx).map((v, i) => (v - r[i]) / h); });
    const n = keys.length, A = Array.from({ length: n }, () => new Array(n).fill(0)), g = new Array(n).fill(0);
    for (let a = 0; a < n; a++) { for (let b = 0; b < n; b++) for (let i = 0; i < r.length; i++) A[a][b] += J[a][i] * J[b][i]; for (let i = 0; i < r.length; i++) g[a] += J[a][i] * r[i]; }
    let improved = false;
    for (let t = 0; t < 12 && !improved; t++) {
      const M = A.map((row, a) => row.map((v, b) => v + (a === b ? lambda * (1 + v) : 0)));
      const dx = gauss(M, g.map((v) => -v)), xn = x.map((v, i) => v + dx[i]);
      const rn = res(xn), en = rn.reduce((a, b) => a + b * b, 0);
      if (en < err) { x = xn; r = rn; err = en; lambda = Math.max(lambda / 3, 1e-7); improved = true; } else lambda *= 4;
    }
    if (!improved) break;
  }
  return { P: Object.fromEntries(Object.entries(P(x)).map(([k, v]) => [k, +v.toFixed(4)])), err };
}


const M = await import(MORPH.href);
const { ceph } = M;
const BASE = { rot: 1.2567, chin: 5.4215, max: 0, u1: -5.3422, l1: -1.8033, u1v: 0, l1v: 0, nas: 7.9061, pal: 5.1282, u1t: 0, l1t: 0, pog: 0, sel: 0, gon: 0 };
const fit = (keys, targets, base) => { const s = solve(ceph, base, keys, targets, { iters: 300 }); if (s.err > 1e-5) console.warn('residual', JSON.stringify(targets), s.err.toExponential(2)); return s.P; };
// REF: Steiner's classical values (SNA 82, SNB 80, ANB 2, SN–GoGn 32, U1–NA 22°/4 mm, L1–NB 25°/4 mm); SN–OP left as measured
// stage 1 — cranial base and mandibular angle: SN–OP 14°, SN–GoGn 32° (Steiner), then the full reference
const SK = fit(['sel', 'gon'], [['SNOP', 14], ['SNGoGn', 32]], BASE);
const REF = fit(['max', 'nas', 'rot', 'chin', 'pog', 'gon', 'u1', 'u1t', 'l1', 'l1t'],
  [['SNA', 82], ['SNB', 80], ['SNOP', 14], ['SNGoGn', 32], ['U1NAdeg', 22], ['U1NAmm', 4], ['L1NBdeg', 25], ['L1NBmm', 4], ['PogNB', 4], ['PPup', 0, 0.3]], SK);   // ideal tracing (slide 11): Pog–NB 4 = L1–NB 4
const keepT = (P, extra = []) => [['U1NAdeg', ceph(P).U1NAdeg, 0.2], ['L1NBdeg', ceph(P).L1NBdeg, 0.2], ...extra];
function caseFit(sk, dn) {
  const S1 = fit(['max', 'rot', 'chin', 'pog', 'gon'], Object.entries(sk), REF); const c0 = ceph(REF);
  return fit(['u1', 'u1t', 'l1', 'l1t', 'l1v'], [...Object.entries(dn), ['tipDY', 2.0, 0.5]], S1);
}
const STATES = {
  REF,
  // SNA variants (maxilla only; SNB unchanged)
  SNA91: fit(['max'], [['SNA', 91]], REF), SNA77: fit(['max'], [['SNA', 77]], REF),
  // SNB variants (mandible size + rotation; SNA and SN–GoGn unchanged)
  SNB77: fit(['chin', 'rot'], [['SNB', 77], ['SNGoGn', 32]], REF), SNB86: fit(['chin', 'rot'], [['SNB', 86], ['SNGoGn', 32]], REF),
  // vertical patterns (mandibular rotation)
  HYPO: fit(['rot'], [['SNGoGn', 25]], REF), HYPER: fit(['rot'], [['SNGoGn', 39]], REF),
  // example A: same U1–NA 22°, different position (bodily); lower incisors follow to keep the overjet
  U1_M2: fit(['u1t', 'l1t', 'u1'], [['U1NAmm', -2], ['U1NAdeg', 22], ['overjet', ceph(REF).overjet]], REF),
  U1_P8: fit(['u1t', 'l1t', 'u1'], [['U1NAmm', 8], ['U1NAdeg', 22], ['overjet', ceph(REF).overjet]], REF),
  // example B: same 4 mm, different inclination
  U1_40: fit(['u1', 'u1t'], [['U1NAdeg', 40], ['U1NAmm', 4]], REF),
  U1_03: fit(['u1', 'u1t'], [['U1NAdeg', 3], ['U1NAmm', 4]], REF),
  // Part 2: skeletal ANB 0° / 6° (mandible), incisors at REF values, then at the Acceptable Compromise values
  ANB0: fit(['chin', 'rot'], [['SNB', 82], ['SNGoGn', 32]], REF), ANB6: fit(['chin', 'rot'], [['SNB', 76], ['SNGoGn', 32]], REF),
  // clinical examples (lecture): skeleton first (incisors at REF), then incisors with the skeleton fixed
  CASE1: caseFit({ SNA: 88, SNB: 78, SNOP: 14, SNGoGn: 32, PogNB: 0 }, { U1NAdeg: 20, U1NAmm: 4, L1NBdeg: 45, L1NBmm: 12 }),
  CASE2: caseFit({ SNA: 83.5, SNB: 79, SNOP: 12.5, SNGoGn: 35, PogNB: -1 }, { U1NAdeg: 35, U1NAmm: 12.5, L1NBdeg: 43.5, L1NBmm: 15.5 }),
};
// ---- standalone film (rework): two CONDITIONAL patients with the same increased overjet, different causes
function patient(sk, dn) {
  const S1 = fit(['max', 'rot', 'chin', 'pog', 'gon'], Object.entries(sk), REF);
  return fit(['u1', 'u1t', 'l1', 'l1t', 'l1v'], [...Object.entries(dn), ['tipDY', 2.0, 0.5]], S1);
}
// A — skeletal: retrognathic mandible (ANB 8°), hyperdivergent, upper incisors at the reference, lowers compensated
STATES.PA = patient({ SNA: 82, SNB: 74, SNOP: 18, SNGoGn: 38, PogNB: 1 }, { U1NAdeg: 22, U1NAmm: 4, L1NBdeg: 32, overjet: 7 });
// B — dental: skeleton close to the reference (ANB 3°), proclined and protruded upper incisors, same overjet
STATES.PB = patient({ SNA: 82, SNB: 79, SNOP: 13, SNGoGn: 31, PogNB: 3 }, { U1NAdeg: 34, overjet: 7, L1NBdeg: 26, L1NBmm: 4.5 });
// same ANB 2°, different jaw positions
STATES.ANB2_HI = fit(['max', 'chin', 'rot'], [['SNA', 86], ['SNB', 84], ['SNGoGn', 32]], REF);
STATES.ANB2_LO = fit(['max', 'chin', 'rot'], [['SNA', 78], ['SNB', 76], ['SNGoGn', 32]], REF);
// vertical patterns with a matching occlusal plane (mandibular rotation + gonial angle)
STATES.HYPO2 = fit(['rot', 'gon', 'chin'], [['SNGoGn', 25], ['SNOP', 9], ['SNB', 81]], REF);
STATES.HYPER2 = fit(['rot', 'gon', 'chin'], [['SNGoGn', 39], ['SNOP', 19], ['SNB', 78]], REF);
const tgt = (base, u, um, l, lm) => fit(['u1', 'u1t', 'l1', 'l1t', 'l1v'], [['U1NAdeg', u], ['U1NAmm', um], ['L1NBdeg', l], ['L1NBmm', lm], ['tipDY', 1.5, 0.5]], base);
STATES.ANB0_STD = tgt(STATES.ANB0, 22, 4, 25, 4); STATES.ANB6_STD = tgt(STATES.ANB6, 22, 4, 25, 4);
STATES.ANB2_HI = tgt(STATES.ANB2_HI, 22, 4, 25, 4); STATES.ANB2_LO = tgt(STATES.ANB2_LO, 22, 4, 25, 4);
STATES.ANB0_AC = tgt(STATES.ANB0, 24, 6, 23, 3.5);
// patient 2 with incisors at the Acceptable Compromise orientation for her ANB 4.5° (table, interpolated between 4° and 5°)
STATES.CASE2_AC = tgt(STATES.CASE2, 19.5, 1.5, 27.5, 4.625); STATES.ANB6_AC = tgt(STATES.ANB6, 18, 0, 29, 5);
const keys = ['tipDX', 'tipDY', 'SNA', 'SNB', 'ANB', 'SNOP', 'SNGoGn', 'U1NAdeg', 'U1NAmm', 'L1NBdeg', 'L1NBmm', 'PogNB', 'II', 'overjet', 'overbite', 'ULs', 'LLs', 'PPup'];
for (const [k, P] of Object.entries(STATES)) { const c = ceph(P); console.log(k.padEnd(6), keys.map((m) => `${m} ${c[m].toFixed(1)}`).join(' ')); console.log('       P', JSON.stringify(P)); }
fs.writeFileSync(new URL('../src/states.js', import.meta.url), `// generated by tools/calibrate.mjs — do not edit
export const STATES = ${JSON.stringify(STATES, null, 1)};
`);
