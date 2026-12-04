import { chevrons } from '../src/chevron.js';
const P = { anb: 4.5, u1mm: 12.5, u1deg: 35, l1mm: 15.5, l1deg: 43.5, pog: -1 };
const f = (v) => (Math.round(v * 100) / 100).toString();
for (const anbEnd of [4.5, 4, 5, 3]) for (const pogEnd of [-1, 0]) {
  const r = chevrons(P, { anbEnd, pogEnd }), L = r.letters;
  console.log(`ANB end ${anbEnd}, Pog end ${pogEnd}:  B ${f(L.B)}  C ${f(L.C)}  E ${f(L.E)}  F ${f(L.F)}  →  G (U1 mm) ${f(L.G)}  H (L1 mm) ${f(L.H)}  I ${f(L.I)}°  J ${f(L.J)}°   ΔU1 ${f(L.G - P.u1mm)} mm  ΔL1 ${f(L.H - P.l1mm)} mm`);
}
