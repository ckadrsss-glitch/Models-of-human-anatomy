# Validation report — lecture materials vs McNamara 1984

Checked against McNamara JA Jr., Am J Orthod 1984;86(6):449–469. "Shown" = what the film displays.

> **V2 FINAL:** the complete, page-referenced report is [SCIENTIFIC_VALIDATION.md](SCIENTIFIC_VALIDATION.md). Rows 12, 16, 17 below were updated for V2.

| # | Topic | Lecture (brief) | Original 1984 | Shown in the film |
|---|---|---|---|---|
| 1 | Composite table | 26 rows, Co–A 80…105 mm | Table V prints **6 rows** (80, 85, 90, 95, 100, 105) | the 6 Table V rows; note that the 20 intermediate rows are lecture-only. Full 26-row table kept unmodified in `data/` |
| 2 | Rows 80/85/90/95/100/105 | — | identical to the lecture rows (Co–Gn and ANS–Me) | ✔ |
| 3 | Co–A 94 example | Co–Gn 120 (example), table row 121–124, ANS–Me 66–67 | text: 94 → Co–Gn **120–123**, ANS–Me **66–68** | example "94 / 120 / Δ26" labelled as lecture example; 1984 text ranges shown below the chart |
| 4 | Differential examples | 20 / 26 / 30 mm | 20–23 / 26–29 / 30–33 mm; step-by-step: small 20, medium 25–27, large 30–33 | lecture values + 1984 ranges line |
| 5 | ANS–Me references | mixed 59–63; ♀ 65–67; ♂ 70–74 | related to Co–A, "not directly related to age or sex"; 60–62 / 66–68 / 70–74 for Co–A 85 / 94 / 100; step-by-step medium 65–67, large 70–73 | Table V relation as main reference; lecture age/sex values as secondary line |
| 6 | Composite samples | Bolton 6–18, Burlington 6–20, Ann Arbor adults | same (Bolton n = 16/sex/age; Ann Arbor 111 untreated adults) | ✔ (labelled as sources) |
| 7 | 8 % enlargement | "verify" | all 1984 values include ≈ 8 % enlargement | ✔ note in scenes 09 and 17 |
| 8 | A – N perp | 0 / +1 mm | composite 0 mm mixed, +1 mm adult (Ann Arbor ♀ 0.4, ♂ 1.1) | ✔ |
| 9 | Mandibular plane | ≈ 25° / ≈ 22° | Go–Me to anatomic FH; 25° mixed, 22° adult | ✔ |
| 10 | Facial axis | raw ≈ 90°, deviation 0° | Ba–N vs PTM → constructed Gn; recorded as deviation from 90°; negative = vertical | ✔ both conventions shown separately |
| 11 | Pog – N perp | −8…−6 / −4…0 / −2…+2 (9 yrs / ♀ / ♂) | same ranges, by facial size (small / medium / large) | size categories, lecture age/sex in brackets |
| 12 | U1 – A vertical | 4–5 mm | **4–6 mm** (independent of age) | 4–6 mm (V2: measured to the facial surface, three positions shown) |
| 13 | L1 – A-Pog | 1–3 mm | +1…+3 mm | ✔ |
| 14 | Upper incisor exposure | ≈ 2–3 mm | 2–3 mm at rest; clinical examination preferred | ✔ |
| 15 | Lower incisor vertical | no target | relate tip to functional occlusal plane; decision from LAFH vs Co–A | ✔ no number shown |
| 16 | Upper pharynx | > 10 mm (slide) | Ann Arbor ≈ 17.4 mm; ≤ 5 mm = possible impairment (ENT) | V2: Ann Arbor ≈ 17.4 mm, ≤ 5 mm only an indicator (ENT); "10 / 15 mm are not universal limits" |
| 17 | Lower pharynx | 11–14 mm; > 15 mm | text 10–12 mm (Table I ♀ 11.3 ± 3.3, ♂ 13.5 ± 4.3); > 15 mm → anterior tongue / tonsils | V2: **10–12 mm (1984)**, > 15 mm → assess tongue posture / tonsils |
| 18 | Nasolabial angle | 102° ± 8° | paper cites ≈ 110° (Scheideman) | 102° ± 8° labelled lecture; 110° mentioned |
| 19 | Upper-lip cant | ♀ 14° ± 8°, ♂ 8° ± 8° | **not in the paper** | ♀ 14° ± 8° labelled lecture; ♂ value not verified → not shown |
| 20 | Ages of samples | lecture-provided | consistent with the paper | ✔ |

## Model / geometry checks (docs/QA_REPORT.json — 37/37 pass)

FH exactly horizontal and N-perp exactly perpendicular; anatomic porion vs pogonion; anatomic vs constructed gnathion;
point A between ANS and prosthion; Co–A 100.0, Co–Gn 130.0, differential 30.0; ANS–Me 70 / 55 / 85; Co–Gn constant
during the whole rotation (max deviation < 10⁻⁶ mm); signs (posterior negative); U1–A, L1–A-Pog, overjet > 0 in all
configurations; airway points per the original method.

Known deviations of the specimen, shown as measured: facial axis +3.9° (Ricketts SD 3.5°); lower pharynx 14.9 mm.
