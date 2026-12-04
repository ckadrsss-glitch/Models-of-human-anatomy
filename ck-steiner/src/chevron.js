// Steiner chevrons — algorithm exactly as on the lecture slide «Chevron's Diagram» (docs/lecture/slide_12.jpg):
//  ANB diagram:  ANB = estimate at end of treatment; B = U1–NA mm, C = L1–NB mm from the chart of compromises
//  Pog diagram:  E = estimated Pog–NB at end of treatment; L1 = E («same as estimated for Po-NB»); F = E − (C − B)
//  Resolved:     ANB carried over; U1 mm G = (B + F) / 2; L1 mm H = (C + E) / 2; angles I, J from the chart; Pog carried over
// Chart of compromises (docs/lecture/slide_13.jpg): ANB −1…8°; per 1° ANB: U1 −1° / −1 mm, L1 +1° / +0.25 mm.
export const CHART = [[-1, 25, 7, 22, 3.25], [0, 24, 6, 23, 3.5], [1, 23, 5, 24, 3.75], [2, 22, 4, 25, 4], [3, 21, 3, 26, 4.25], [4, 20, 2, 27, 4.5],
  [5, 19, 1, 28, 4.75], [6, 18, 0, 29, 5], [7, 17, -1, 30, 5.25], [8, 16, -2, 31, 5.5]];
/** chart row for an ANB (linear interpolation between integer rows) → { anb, u1deg, u1mm, l1deg, l1mm } */
export function chart(anb) {
  const i = Math.max(0, Math.min(CHART.length - 2, Math.floor(anb + 1))), a = CHART[i], b = CHART[i + 1], t = anb - a[0];
  const L = (k) => a[k] + (b[k] - a[k]) * t;
  return { anb, u1deg: L(1), u1mm: L(2), l1deg: L(3), l1mm: L(4) };
}
/** problem = { anb, u1mm, u1deg, l1mm, l1deg, pog }; estimates = { anbEnd, pogEnd } */
export function chevrons(problem, { anbEnd, pogEnd }) {
  const c = chart(anbEnd), B = c.u1mm, C = c.l1mm, E = pogEnd, F = E - (C - B), G = (B + F) / 2, H = (C + E) / 2;
  return {
    problem,
    anb: { anb: anbEnd, u1mm: B, l1mm: C },
    pog: { pog: E, u1mm: F, l1mm: E },
    resolved: { anb: anbEnd, u1mm: G, l1mm: H, u1deg: c.u1deg, l1deg: c.l1deg, pog: E },
    letters: { B, C, E, F, G, H, I: c.u1deg, J: c.l1deg },
  };
}
