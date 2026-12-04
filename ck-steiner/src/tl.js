// Shared timeline utilities (pure functions of time).
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
export const easeOut = (x) => { const t = clamp01(x); return 1 - Math.pow(1 - t, 3); };
export const easeInOut = (x) => { const t = clamp01(x); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const lerp = (a, b, t) => a + (b - a) * t;
export const win = (t, a, b, fi = 0.3, fo = 0.3) => Math.min(smooth((t - a) / fi), 1 - smooth((t - (b - fo)) / fo));
export const after = (t, a, d = 0.3) => smooth((t - a) / d);
const mixCam = (A, B, u) => ({ ...A, ...Object.fromEntries(Object.keys(A).filter((k) => typeof A[k] === 'number' && typeof B[k] === 'number').map((k) => [k, k === 'k' ? Math.exp(lerp(Math.log(A.k), Math.log(B.k), u)) : lerp(A[k], B[k], u)])) });
export function camKeys(t, ks) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) return mixCam(ks[i - 1][1], ks[i][1], easeInOut((t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0])));
  return ks[ks.length - 1][1];
}
export const lerpP = (A, B, u) => Object.fromEntries(Object.keys({ ...A, ...B }).map((k) => [k, lerp(A[k] ?? 0, B[k] ?? 0, u)]));
export function stateKeys(t, ks) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) return lerpP(ks[i - 1][1], ks[i][1], easeInOut((t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0])));
  return ks[ks.length - 1][1];
}
const norm = (s) => s.toLowerCase().replace(/[.,?!—«»:]/g, '');
/** word-onset lookup for a narration: W(line, stem, nth) → absolute film time */
export const wordClock = (VOICE, WORDS) => (line, stem, nth = 0) => {
  const ws = WORDS[line - 1].filter((x) => norm(x[0]).startsWith(stem));
  if (!ws[nth]) throw new Error(`word ${stem} not in line ${line}`);
  return +(VOICE[line - 1].start + ws[nth][1]).toFixed(3);
};
