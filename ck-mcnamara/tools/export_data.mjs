// Writes the normative datasets with their source labels: data/mcnamara_norms.json, data/lecture_composite_26.csv,
// data/mcnamara1984_tableV.csv and a row-by-row comparison data/lecture_vs_1984.csv.   usage: node tools/export_data.mjs
import fs from 'fs';
import { TABLE_V, LECTURE_TABLE, EXAMPLES } from '../src/data.js';
const SRC_P = 'McNamara JA Jr. A method of cephalometric evaluation. Am J Orthod 1984;86(6):449–469. doi:10.1016/S0002-9416(84)90352-X';
const SRC_L = 'Supplied lecture slide (transcribed verbatim from the production brief; not modified)';
const rng = (r) => `${r[0]}–${r[1]}`;
const cmp = LECTURE_TABLE.map((l) => {
  const p = TABLE_V.find((r) => r.coA === l.coA);
  const status = !p ? 'lecture only (row not in 1984 Table V)' : (p.coGn[0] === l.coGn[0] && p.coGn[1] === l.coGn[1] && p.lafh[0] === l.lafh[0] && p.lafh[1] === l.lafh[1]) ? 'identical to 1984 Table V' : 'DIFFERS from 1984 Table V';
  return { coA: l.coA, lecture_coGn: rng(l.coGn), lecture_ansMe: rng(l.lafh), paper_coGn: p ? rng(p.coGn) : '', paper_ansMe: p ? rng(p.lafh) : '', status };
});
// paper text values for Co–A 94 (examples in the text, not in Table V)
const r94 = cmp.find((r) => r.coA === 94); r94.paper_text = '1984 text: Co–A 94 → Co–Gn 120–123, ANS–Me 66–68 (lecture row: 121–124 / 66–67)';
const out = {
  units: 'mm (lateral cephalogram, ≈8 % radiographic enlargement included in all 1984 values)',
  datasets: {
    mcnamara1984_tableV: { source: SRC_P, note: 'Composite norms (Table V). Derived by arbitrarily combining comparable values of Bolton, Burlington and Ann Arbor samples; not directly related to age or sex.', rows: TABLE_V },
    lecture_composite_26: { source: SRC_L, note: 'Rows 80, 85, 90, 95, 100, 105 coincide with Table V; the 20 intermediate rows are not printed in the 1984 paper.', rows: LECTURE_TABLE },
    lecture_differential_examples: { source: SRC_L, note: '1984 text: 85 → 105–108 (Δ 20–23), 94 → 120–123 (Δ 26–29), 100 → 130–133 (Δ 30–33).', rows: EXAMPLES },
  },
  comparison: cmp,
};
fs.writeFileSync('data/mcnamara_norms.json', JSON.stringify(out, null, 1));
const csv = (rows, cols) => [cols.join(',')].concat(rows.map((r) => cols.map((c) => `"${r[c] ?? ''}"`).join(','))).join('\n') + '\n';
fs.writeFileSync('data/lecture_composite_26.csv', '# source: ' + SRC_L + '\n' + csv(LECTURE_TABLE.map((r) => ({ coA: r.coA, coGn_min: r.coGn[0], coGn_max: r.coGn[1], ansMe_min: r.lafh[0], ansMe_max: r.lafh[1] })), ['coA', 'coGn_min', 'coGn_max', 'ansMe_min', 'ansMe_max']));
fs.writeFileSync('data/mcnamara1984_tableV.csv', '# source: ' + SRC_P + ' — Table V\n' + csv(TABLE_V.map((r) => ({ coA: r.coA, coGn_min: r.coGn[0], coGn_max: r.coGn[1], ansMe_min: r.lafh[0], ansMe_max: r.lafh[1] })), ['coA', 'coGn_min', 'coGn_max', 'ansMe_min', 'ansMe_max']));
fs.writeFileSync('data/lecture_vs_1984.csv', csv(cmp, ['coA', 'lecture_coGn', 'lecture_ansMe', 'paper_coGn', 'paper_ansMe', 'status', 'paper_text']));
console.log(cmp.filter((r) => !r.status.startsWith('lecture only')).map((r) => `${r.coA}: ${r.status}`).join('\n'));
