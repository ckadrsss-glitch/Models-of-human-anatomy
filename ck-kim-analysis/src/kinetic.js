// ============================================================================
//  Kinetic typography synchronised to the narration (pure functions of time).
//  Each keyword enters on the spoken word (word onsets → T), 94 → 100 % scale, short
//  upward settle, tracking that tightens, holds for readability, leaves softly.
//  No continuous subtitles. Places: 'top' (y 292, under the brand line), 'bottom' (1560), or y.
// ============================================================================
import { T, smooth, easeOut, lineEnd } from './timeline.js';

export const KEYWORDS = [
  // 01 triple hook — readable from the first frame (silent autoplay)
  { text: '3 ПОКАЗАТЕЛЯ ТРГ', at: -0.5, until: 5.05, y: 292, size: 88 },
  { text: 'KIM’S ANALYSIS', at: -0.5, until: 5.05, y: 1560, size: 78, color: 'white', spacing: 6 },
  // 02 APDI
  { text: 'APDI', at: T.apdi - 0.05, until: 15.95, place: 'top', size: 96, color: 'apdi', spacing: 10, ru: 'Anteroposterior Dysplasia Indicator', ruAt: T.apdi + 0.45 },
  { text: 'SAGITTAL PATTERN', at: T.sag2, until: 15.95, y: 440, size: 46, color: 'white', spacing: 6 },
  // 03 ODI
  { text: 'ODI', at: T.odi - 0.05, until: 26.35, place: 'top', size: 96, color: 'odi', spacing: 10, ru: 'Overbite Depth Indicator', ruAt: T.odi + 0.45 },
  { text: 'VERTICAL PATTERN', at: T.vert3, until: 26.35, y: 440, size: 46, color: 'white', spacing: 6 },
  // 04 combination factor
  { text: 'COMBINATION FACTOR', at: T.comb4 - 0.05, until: 34.45, place: 'top', size: 70, color: 'white', spacing: 4 },
  // 05 same CF ≠ same pattern
  { text: 'ОДИНАКОВЫЙ CF', at: T.same5, until: 45.75, y: 276, size: 58, color: 'white' },
];

// Kim colour code (constant): APDI blue · ODI amber · CF white · demonstrated deviation red ·
// reference lines (FH) light grey-blue · anatomical labels white
export const KCOL = { white: '#ffffff', apdi: '#4fb3ff', odi: '#ffb547', cf: '#ffffff', dev: '#ff6e6e', ref: '#c9d4e6', lin: '#33e3c6', plane: '#5aa9ff', ang: '#ffb547', soft: '#f6c7ab', dim: '#d2dbe9' };
export const PLACE_Y = { top: 296, bottom: 1540 };
const PRE = 0.05, IN = 0.32, OUT = 0.32;

export function envelope(t, t0, t1) {
  if (t < t0 - PRE || t > t1 + OUT) return null;
  const a = Math.min(smooth((t - t0 + PRE) / IN), 1 - smooth((t - t1) / OUT));
  const e = easeOut((t - t0 + PRE) / 0.55);
  return { alpha: a, scale: 0.94 + 0.06 * e, rise: 18 * (1 - e), tracking: 8 * (1 - e) };
}

/** draw all active keywords (film passes its text() helper) */
export function drawKeywords(film, x, t) {
  for (const k of KEYWORDS) {
    const s = envelope(t, k.at, k.until);
    if (s && s.alpha > 0.003) {
      const y = (k.y ?? PLACE_Y[k.place]) + s.rise;
      const size = Math.round(k.size * s.scale);
      film.text(x, k.text, 540, y, { size, weight: k.size >= 40 ? 700 : 600, color: KCOL[k.color || 'white'], alpha: s.alpha, spacing: (k.spacing ?? 2) + s.tracking, maxW: 960 });
    }
    if (k.ru) {
      const r = envelope(t, k.ruAt, k.until);
      if (r && r.alpha > 0.003) film.text(x, k.ru, 540, (k.y ?? PLACE_Y[k.place]) + Math.round(k.size * 0.55) + 26 + r.rise * 0.6, { size: 34, weight: 600, color: '#dfe6f1', alpha: r.alpha * 0.96, maxW: 960 });
    }
  }
}
export { lineEnd };
