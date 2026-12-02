// Numerical QA of every state shown in the film: values measured on the deformed specimen (src/morph.js).
// usage: node tools/qa.mjs   → docs/QA_REPORT.json, exit 1 on any failure
import fs from 'fs';
import { ceph } from '../src/morph.js';
import { STATES } from '../src/states.js';
const checks = [];
const ok = (name, val, target, tol = 0.05) => checks.push({ name, value: +val.toFixed(3), target, pass: Math.abs(val - target) <= tol });
const c = Object.fromEntries(Object.entries(STATES).map(([k, P]) => [k, ceph(P)]));
for (const k of Object.keys(c)) { ok(`${k} PP–FH (palatal plane ∥ FH)`, c[k].PPup, 0, 0.05); ok(`${k} FH horizontal (Po–Or)`, c[k].FHdeg, 0, 1e-6); }
ok('REF ODI', c.REF.ODI, 74.5); ok('REF APDI', c.REF.APDI, 81.4); ok('REF CF', c.REF.CF, 155.9); ok('REF facial angle', c.REF.FA, 87.8);
ok('APDI_II APDI', c.APDI_II.APDI, 75.0); ok('APDI_III APDI', c.APDI_III.APDI, 88.0);
ok('APDI_II MP = REF MP', c.APDI_II.MPFH, c.REF.MPFH); ok('APDI_III MP = REF MP', c.APDI_III.MPFH, c.REF.MPFH);
ok('ODI_LO ODI', c.ODI_LO.ODI, 66.0); ok('ODI_HI ODI', c.ODI_HI.ODI, 83.0); ok('ODI_LO APDI', c.ODI_LO.APDI, 81.4); ok('ODI_HI APDI', c.ODI_HI.APDI, 81.4);
ok('PA ODI', c.PA.ODI, 85); ok('PA APDI', c.PA.APDI, 70); ok('PA CF', c.PA.CF, 155);
ok('PB ODI', c.PB.ODI, 65); ok('PB APDI', c.PB.APDI, 90); ok('PB CF', c.PB.CF, 155);
// identities and signs
for (const k of Object.keys(c)) {
  ok(`${k} APDI = FA + ABNP + PP`, c[k].APDI, c[k].FA + c[k].ABNP + c[k].PPapdi, 1e-9);
  ok(`${k} ODI = ABMP + PP`, c[k].ODI, c[k].ABMP + c[k].PPodi, 1e-9);
  ok(`${k} with PP ∥ FH: CF = 180 − FH/MP`, c[k].CF, 180 - c[k].MPFH, 0.1);
  ok(`${k} AB-plane sign: − when B behind A`, Math.sign(c[k].ABNP + c[k].tNPog) === Math.sign(c[k].B[0] - c[k].A[0]) || Math.abs(c[k].B[0] - c[k].A[0]) < 0.05 ? 1 : 0, 1, 0);
  ok(`${k} occlusion kept (overbite > 0)`, c[k].overbite > 0 ? 1 : 0, 1, 0);
}
ok('APDI order: II < REF < III', c.APDI_II.APDI < c.REF.APDI && c.REF.APDI < c.APDI_III.APDI ? 1 : 0, 1, 0);
ok('ODI order: LO < REF < HI', c.ODI_LO.ODI < c.REF.ODI && c.REF.ODI < c.ODI_HI.ODI ? 1 : 0, 1, 0);
const fail = checks.filter((x) => !x.pass);
fs.writeFileSync(new URL('../docs/QA_REPORT.json', import.meta.url), JSON.stringify({ checks: checks.length, failed: fail.length, items: checks }, null, 1));
console.log(`${checks.length} checks, ${fail.length} failed`); fail.forEach((f) => console.log('FAIL', f));
process.exit(fail.length ? 1 : 0);
