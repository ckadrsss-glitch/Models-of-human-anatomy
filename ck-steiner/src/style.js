// Shared Steiner style constants (no imports — breaks the film ↔ part import cycle).
export const C = { line: '#33e3c6', ang: '#ffc24a', dev: '#ff6e6e', soft: '#f6c7ab', white: '#ffffff', dim: '#c9d4e6', ref: '#9fb3cf' };
export const r1 = (v) => (Math.round(v * 10) / 10).toFixed(1).replace('-', '−');
export const ri = (v) => String(Math.round(v)).replace('-', '−');
export const nice = (v) => (Math.abs(v - Math.round(v)) < 0.05 ? ri(v) : r1(v));
export const CAM = {
  full: { k: 4.3, cz: -32, cy: -60 },
  skel: { k: 5.1, cz: -30, cy: -52 },
  vert: { k: 5.0, cz: -32, cy: -70 },
  teeth: { k: 12.5, cz: 8, cy: -88 },
  soft: { k: 7.0, cz: 8, cy: -88 },
  pair: { k: 3.5, cz: -19.7, cy: -40, dyA: 148.7, dyB: -35.6, clipA: [240, 885], clipB: [885, 1530] },
  tri: { k: 2.9, cz: -16, cy: -60, dy: [176.5, 0, -176.5], clip: [[240, 750], [750, 1260], [1260, 1770]] },
};

