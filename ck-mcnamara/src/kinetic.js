// ============================================================================
//  Kinetic typography synchronised to the narration (pure functions of time).
//  Each keyword enters on the spoken word (word onsets → T), 94 → 100 % scale, short
//  upward settle, tracking that tightens, holds for readability, leaves softly.
//  No continuous subtitles. Places: 'top' (y 292, under the brand line), 'bottom' (1560), or y.
// ============================================================================
import { T, smooth, easeOut, lineEnd } from './timeline.js';

export const KEYWORDS = [
  // 01 triple hook — visible from the first frame (silent autoplay)
  { text: 'ОДИНАКОВАЯ ДЛИНА.', at: -0.5, until: 7.1, y: 292, size: 92 },
  { text: 'РАЗНЫЕ ПРОФИЛИ.', at: -0.5, until: 7.1, y: 1540, size: 92, color: 'dev' },
  // 02 intro
  { text: 'McNAMARA ANALYSIS', at: T.mcn - 0.6, until: 10.45, place: 'top', size: 70 },
  { text: '1984', at: T.mcn - 0.2, until: 10.45, y: 386, size: 76, color: 'plane', spacing: 12 },
  // 03 soft tissue
  { text: 'SOFT TISSUE', at: T.soft, until: T.nasolab - 0.05, place: 'top', size: 66, color: 'soft', ru: 'мягкие ткани', ruAt: T.soft + 0.3 },
  { text: 'NASOLABIAL ANGLE', at: T.nasolab, until: T.lip - 0.05, place: 'top', size: 62, color: 'soft', ru: 'носогубный угол', ruAt: T.nasolab + 0.3 },
  { text: 'UPPER LIP CANT', at: T.lip, until: T.dep3 - 0.05, place: 'top', size: 64, color: 'soft', ru: 'наклон верхней губы', ruAt: T.lip + 0.3 },
  { text: 'НЕ ТОЛЬКО РЕЗЦЫ', at: T.dep3, until: 20.2, place: 'top', size: 64, color: 'white', ru: 'форма носа · толщина и положение губы', ruAt: T.nose3 - 0.2 },
  // 04 reference planes
  { text: 'FH PLANE', at: T.fh, until: T.na - 0.1, place: 'top', size: 66, color: 'plane', ru: 'франкфуртская горизонталь · Po – Or', ruAt: T.fh + 0.4 },
  { text: 'N-PERPENDICULAR', at: T.na, until: 26.2, place: 'top', size: 64, color: 'plane', ru: 'перпендикуляр к FH через Nasion', ruAt: T.na + 0.4 },
  // 05 A – N perp
  { text: 'A–N PERP', at: T.a5, until: T.pos5 - 0.1, place: 'top', size: 66, color: 'lin' },
  { text: 'ПОЗИЦИЯ ВЕРХНЕЙ ЧЕЛЮСТИ', at: T.pos5, until: 35.2, place: 'top', size: 60, color: 'lin' },
  { text: '0 мм · +1 мм', at: T.line5 + 0.2, until: 35.2, y: 392, size: 76, color: 'white', spacing: 2 },
  // 06 size ≠ position
  { text: 'РАЗМЕР ≠ ПОЛОЖЕНИЕ', at: T.size6 - 0.1, until: 38.0, y: 300, size: 70 },
  { text: 'SIZE ≠ POSITION', at: T.not6, until: 38.0, y: 380, size: 36, color: 'dim', spacing: 8 },
  // 07 effective lengths
  { text: 'EFFECTIVE LENGTH', at: T.eff7, until: T.sub8 - 0.1, place: 'top', size: 64, color: 'lin', ru: 'эффективная длина', ruAt: T.eff7 + 0.35 },
  { text: 'РАЗМЕР ≠ ПОЛОЖЕНИЕ', at: T.sub8, until: 47.9, place: 'top', size: 60, color: 'white', ru: 'maxillomandibular differential = Co–Gn − Co–A', ruAt: T.sub8 + 0.4 },
  // 10 vertical climax
  { text: 'VERTICAL DIMENSION', at: 58.75, until: T.int11 - 0.2, place: 'top', size: 62, color: 'ang', ru: 'нижняя высота лица ANS–Me', ruAt: T.inc10 },
  { text: 'ДЛИНА НЕ ИЗМЕНИЛАСЬ', at: T.not11 - 0.05, until: 75.0, y: 292, size: 66, color: 'lin' },
  { text: 'ИЗМЕНИЛАСЬ ПРОЕКЦИЯ', at: T.chg11, until: 75.0, y: 376, size: 66, color: 'dev' },
  // 11 vertical measurements
  { text: 'ANS–Me', at: T.ans12, until: T.mp12 - 0.1, place: 'top', size: 66, color: 'ang', ru: 'нижняя передняя высота лица', ruAt: T.ans12 + 0.35 },
  { text: 'MANDIBULAR PLANE', at: T.mp12, until: T.axis12 - 0.1, place: 'top', size: 62, color: 'ang', ru: 'угол FH / Go–Me', ruAt: T.mp12 + 0.35 },
  { text: 'FACIAL AXIS', at: T.axis12, until: 82.5, place: 'top', size: 64, color: 'ang', ru: 'Ba–N / Pt – constructed Gn', ruAt: T.axis12 + 0.35 },
  // 12 Pog – N perp
  { text: 'Pog–N PERP', at: T.pog13, until: T.neg13 - 0.1, place: 'top', size: 66, color: 'lin', ru: 'проекция подбородка', ruAt: T.np13 },
  { text: '≠ МИКРОГНАТИЯ', at: T.neg13, until: 90.7, place: 'top', size: 64, color: 'white', ru: 'сопоставить с Co–Gn и ANS–Me', ruAt: T.neg13 + 0.6 },
  // 13 – 15 dentition
  { text: 'DENTITION', at: 90.95, until: T.u14 + 0.6, place: 'top', size: 66 },
  { text: 'U1–A PERP', at: T.u14 + 0.65, until: T.tooth15 - 0.6, place: 'top', size: 66, color: 'lin' },
  { text: '4–6 мм', at: T.val14, until: T.tooth15 - 0.6, y: 392, size: 80, color: 'white', spacing: 2 },
  { text: 'ЗУБ ≠ ЧЕЛЮСТЬ', at: T.tooth15 - 0.5, until: 103.1, place: 'top', size: 68, color: 'white', ru: 'U1–A perp  ·  A–N perp', ruAt: T.jaw15 },
  { text: 'L1–A-Pog', at: T.l16, until: T.val16 + 0.6, place: 'top', size: 66, color: 'lin' },
  { text: '1–3 мм', at: T.val16, until: T.val16 + 0.6, y: 392, size: 80, color: 'white', spacing: 2 },
  { text: 'ЗУБОАЛЬВЕОЛЯРНАЯ', at: T.val16 + 0.65, until: 112.15, y: 282, size: 60, color: 'dev' },
  { text: 'КОМПЕНСАЦИЯ', at: T.val16 + 0.8, until: 112.15, y: 352, size: 60, color: 'dev' },
  { text: 'INCISOR EXPOSURE', at: T.exp17 - 0.1, until: T.ob17 - 0.1, place: 'top', size: 62, color: 'ang', ru: 'экспозиция резца в покое', ruAt: T.exp17 + 0.3 },
  { text: 'OVERBITE', at: T.ob17, until: T.op17 - 0.1, place: 'top', size: 66, color: 'ang', ru: 'вертикальное резцовое перекрытие', ruAt: T.ob17 + 0.3 },
  { text: 'FUNCTIONAL OCCLUSAL PLANE', at: T.op17, until: 119.9, place: 'top', size: 52, color: 'plane', ru: 'вертикаль L1 — относительно FOP', ruAt: T.op17 + 0.3 },
  // 16 airway
  { text: 'UPPER PHARYNX', at: T.up18, until: T.lo18 + 0.9, place: 'top', size: 64, color: 'lin', ru: 'мягкое нёбо → задняя стенка глотки', ruAt: T.up18 + 0.3 },
  { text: 'LOWER PHARYNX', at: T.lo18 + 1.0, until: T.d2_18 - 0.1, place: 'top', size: 64, color: 'lin', ru: 'корень языка ∩ край н/ч → стенка', ruAt: T.lo18 + 1.3 },
  { text: '2D-ОЦЕНКА ≠ ДИАГНОЗ', at: T.d2_18, until: 128.9, y: 282, size: 64, color: 'dev' },
  { text: 'ОБСТРУКЦИИ', at: T.d2_18 + 0.15, until: 128.9, y: 352, size: 64, color: 'dev' },
];

// V2 colour code: reference planes blue · linear measurements turquoise · vertical parameters / rotation amber ·
// demonstrated deviation from the chosen reference red (not «pathology») · anatomical labels white · soft tissue warm
export const KCOL = { white: '#ffffff', lin: '#33e3c6', plane: '#5aa9ff', ang: '#ffb547', dev: '#ff6e6e', soft: '#f6c7ab', dim: '#d2dbe9' };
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
