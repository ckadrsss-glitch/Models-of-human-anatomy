// ============================================================================
//  Kinetic typography synchronised to the narration (pure functions of time).
//  Each keyword enters on the spoken word (word onsets → T), 94 → 100 % scale, short
//  upward settle, tracking that tightens, holds for readability, leaves softly.
//  No continuous subtitles. Places: 'top' (y 292, under the brand line), 'bottom' (1560), or y.
// ============================================================================
import { T, smooth, easeOut, lineEnd } from './timeline.js';

export const KEYWORDS = [
  // 01 hook
  { text: 'ОДИНАКОВАЯ ДЛИНА', at: T.same, until: 5.55, place: 'top', size: 62 },
  { text: 'РАЗНЫЙ ПРОФИЛЬ', at: T.diff, until: 5.55, place: 'bottom', size: 62, color: 'lin' },
  // 02 intro
  { text: 'McNAMARA ANALYSIS', at: T.mcn - 0.15, until: 8.75, place: 'top', size: 64 },
  { text: '1984', at: T.mcn + 0.25, until: 8.75, y: 372, size: 54, color: 'plane', spacing: 10 },
  // 03 soft tissue
  { text: 'SOFT TISSUE', at: T.soft, until: T.nasolab - 0.05, place: 'top', size: 64, color: 'soft', ru: 'мягкие ткани', ruAt: T.soft + 0.3 },
  { text: 'NASOLABIAL ANGLE', at: T.nasolab, until: T.lip - 0.05, place: 'top', size: 58, color: 'ang', ru: 'носогубный угол', ruAt: T.nasolab + 0.3 },
  { text: 'UPPER LIP CANT', at: T.lip, until: 15.25, place: 'top', size: 60, color: 'ang', ru: 'наклон верхней губы', ruAt: T.lip + 0.3 },
  // 04 reference planes
  { text: 'FH PLANE', at: T.fh, until: T.na - 0.1, place: 'top', size: 64, color: 'plane', ru: 'франкфуртская горизонталь · Po – Or', ruAt: T.fh + 0.4 },
  { text: 'N-PERPENDICULAR', at: T.na, until: 21.45, place: 'top', size: 60, color: 'plane', ru: 'перпендикуляр к FH через Nasion', ruAt: T.na + 0.4 },
  // 05 A – N perp
  { text: 'A–N PERP', at: T.a5, until: 29.55, place: 'top', size: 64, color: 'lin' },
  { text: '0 mm / +1 mm', at: T.line5 + 0.2, until: 29.55, y: 362, size: 38, color: 'white', spacing: 3 },
  { text: 'POSITION', at: T.sag5, until: T.max5 - 0.1, place: 'bottom', size: 46, color: 'plane', spacing: 8 },
  // 06 position ≠ size
  { text: 'ПОЛОЖЕНИЕ ≠ РАЗМЕР', at: T.pos6, until: 32.75, y: 300, size: 64 },
  { text: 'POSITION ≠ SIZE', at: T.not6, until: 32.75, y: 372, size: 34, color: 'dim', spacing: 8 },
  // 07 effective lengths
  { text: 'EFFECTIVE LENGTH', at: T.eff7, until: 44.65, place: 'top', size: 60, color: 'lin', ru: 'эффективная длина', ruAt: T.eff7 + 0.35 },
  // 10 vertical climax
  { text: 'А ТЕПЕРЬ САМОЕ ИНТЕРЕСНОЕ', at: T.now9, until: T.same10 + 0.2, place: 'top', size: 50 },
  { text: 'SAME LENGTH', at: T.same10 + 0.25, until: 64.45, place: 'top', size: 62, color: 'lin' },
  { text: 'VERTICAL DIMENSION', at: T.inc10, until: 64.45, y: 362, size: 38, color: 'plane', spacing: 4 },
  { text: 'DIFFERENT PROJECTION', at: 62.45, until: 64.45, place: 'bottom', size: 56, color: 'dev' },
  // 11 vertical measurements
  { text: 'ANS–Me', at: T.ans11, until: T.mp11 - 0.1, place: 'top', size: 64, color: 'lin', ru: 'нижняя высота лица', ruAt: T.ans11 + 0.35 },
  { text: 'MANDIBULAR PLANE', at: T.mp11, until: T.axis11 - 0.1, place: 'top', size: 58, color: 'ang', ru: 'угол нижнечелюстной плоскости к FH', ruAt: T.mp11 + 0.35 },
  { text: 'FACIAL AXIS', at: T.axis11, until: 72.05, place: 'top', size: 62, color: 'ang', ru: 'лицевая ось · Ba–N / PTM – Gn', ruAt: T.axis11 + 0.35 },
  // 12 Pog – N perp
  { text: 'Pog–N PERP', at: T.pog12, until: 76.25, place: 'top', size: 64, color: 'lin' },
  { text: 'CHIN PROJECTION', at: T.np12, until: 76.25, y: 362, size: 38, color: 'white', spacing: 4 },
  // 13 – 15 dentition
  { text: 'DENTITION', at: T.teeth13 - 0.25, until: T.u14 + 0.2, place: 'top', size: 64 },
  { text: 'U1–A PERP', at: T.u14 + 0.25, until: 87.65, place: 'top', size: 64, color: 'lin' },
  { text: '4–6 mm', at: T.val14, until: 87.65, y: 362, size: 42, color: 'white', spacing: 3 },
  { text: 'L1–A-Pog', at: T.l15, until: 93.85, place: 'top', size: 64, color: 'lin' },
  { text: '1–3 mm', at: T.val15, until: T.val15 + 0.65, y: 362, size: 42, color: 'white', spacing: 3 },
  { text: 'DENTAL COMPENSATION', at: T.val15 + 0.75, until: 93.85, y: 362, size: 38, color: 'dev', spacing: 3 },
  { text: 'INCISOR EXPOSURE', at: T.exp16 - 0.1, until: T.ob16 - 0.1, place: 'top', size: 60, color: 'lin' },
  { text: 'OVERBITE', at: T.ob16, until: T.op16 - 0.1, place: 'top', size: 64, color: 'lin' },
  { text: 'FUNCTIONAL OCCLUSAL PLANE', at: T.op16, until: 101.65, place: 'top', size: 48, color: 'plane' },
  // 16 airway
  { text: 'UPPER PHARYNX', at: T.up17, until: T.lo17 - 0.1, place: 'top', size: 62, color: 'plane' },
  { text: '15–20 mm', at: T.up17 + 0.3, until: T.lo17 - 0.1, y: 362, size: 40, color: 'white', spacing: 3 },
  { text: 'LOWER PHARYNX', at: T.lo17, until: 108.25, place: 'top', size: 62, color: 'plane' },
  { text: '11–14 mm', at: T.lo17 + 0.3, until: 108.25, y: 362, size: 40, color: 'white', spacing: 3 },
  // 17 summary
  { text: 'НОРМАТИВ ≠ ПЛАН ЛЕЧЕНИЯ', at: T.norm18, until: 115.45, y: 1500, size: 54, color: 'lin' },
];

export const KCOL = { white: '#ffffff', lin: '#ffb04f', plane: '#5fd6ff', ang: '#b79bff', dev: '#ff7b72', soft: '#f3c6ad', dim: '#c9d4e6' };
export const PLACE_Y = { top: 292, bottom: 1560 };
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
      film.text(x, k.text, 540, y, { size, weight: k.size >= 40 ? 700 : 600, color: KCOL[k.color || 'white'], alpha: s.alpha, spacing: (k.spacing ?? 2) + s.tracking, maxW: 980 });
    }
    if (k.ru) {
      const r = envelope(t, k.ruAt, k.until);
      if (r && r.alpha > 0.003) film.text(x, k.ru, 540, (k.y ?? PLACE_Y[k.place]) + 46 + r.rise * 0.6, { size: 27, weight: 500, color: '#d3dcea', alpha: r.alpha * 0.94, maxW: 980 });
    }
  }
}
export { lineEnd };
