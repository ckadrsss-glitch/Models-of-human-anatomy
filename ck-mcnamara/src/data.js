// ============================================================================
//  Normative data used in the film — every dataset keeps its own source label.
//  Exported to data/*.json / *.csv by tools/export_data.mjs (see docs/VALIDATION.md).
// ============================================================================

/** McNamara JA Jr. Am J Orthod 1984;86(6):449–469, Table V "Composite norms" — the 6 rows printed in the paper (mm, incl. ≈8 % enlargement) */
export const TABLE_V = [
  { coA: 80, coGn: [97, 100], lafh: [57, 58] },
  { coA: 85, coGn: [105, 108], lafh: [60, 62] },
  { coA: 90, coGn: [113, 116], lafh: [63, 64] },
  { coA: 95, coGn: [122, 125], lafh: [67, 69] },
  { coA: 100, coGn: [130, 133], lafh: [70, 74] },
  { coA: 105, coGn: [138, 141], lafh: [75, 79] },
];

/** Supplied lecture slide — full 26-row table, transcribed verbatim from the brief (not modified) */
const L = `80 97-100 57-58|81 99-102 57-58|82 101-104 58-59|83 103-106 58-59|84 104-107 59-60|85 105-108 60-62|86 107-110 60-62|87 109-112 61-63|88 111-114 61-63|89 112-115 62-64|90 113-116 63-64|91 115-118 63-64|92 117-120 64-65|93 119-122 65-66|94 121-124 66-67|95 122-125 67-69|96 124-127 67-69|97 126-129 68-70|98 128-131 68-70|99 129-132 69-71|100 130-133 70-74|101 132-135 71-75|102 134-137 72-76|103 136-139 73-77|104 137-140 74-78|105 138-141 75-79`;
export const LECTURE_TABLE = L.split('|').map((r) => { const [a, g, h] = r.split(' '); const p = (s) => s.split('-').map(Number); return { coA: +a, coGn: p(g), lafh: p(h) }; });

/** illustrative examples from the supplied teaching material (V2 brief §7) — NOT fixed norms for an age or sex; 1984 text: 85→105–108, 94→120–123, 100→130–133 */
export const EXAMPLES = [
  { coA: 85, coGn: 105, diff: 20, label: 'ребёнок, 9 лет' },
  { coA: 94, coGn: 120, diff: 26, label: 'взрослая женщина' },
  { coA: 100, coGn: 130, diff: 30, label: 'взрослый мужчина' },
];
