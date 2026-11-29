# McNamara analysis — scientific reference file

Primary source: **McNamara JA Jr. A method of cephalometric evaluation. Am J Orthod 1984;86(6):449–469.**
doi:10.1016/S0002-9416(84)90352-X (PDF: media.dent.umich.edu/labs/mcnamara). All definitions below were checked
against this paper. Values that come only from the supplied lecture slides are labelled **lecture** in the film and here.
Discrepancies are listed in [VALIDATION.md](VALIDATION.md); the V2 page-referenced report is [SCIENTIFIC_VALIDATION.md](SCIENTIFIC_VALIDATION.md).

## 1. Definitions used in the film (1984 paper)

| Item | Definition (1984) | Reference value(s) shown |
|---|---|---|
| Frankfort horizontal (FH) | **Anatomic porion** (superior aspect of the external auditory meatus; "machine porion" can differ by ≈1 cm) – orbitale (lowest point of the infraorbital margin) | — |
| Nasion perpendicular | line through N perpendicular to FH, extended inferiorly | — |
| A – N perp | horizontal distance (∥ FH) from point A to N-perp; anterior +, posterior − | composite: **0 mm** mixed dentition, **+1 mm** adult |
| Co – A | condylion (most posterosuperior point of the condylar outline) → point A: effective midfacial length | Table V |
| Co – Gn | condylion → **anatomic gnathion** (most anteroinferior point of the symphysis): effective mandibular length | Table V |
| Maxillomandibular differential | Co–Gn − Co–A | small ≈ 20, medium 25–27, large 30–33 mm |
| ANS – Me (LAFH) | anterior nasal spine → menton; related to Co–A, **not** to age/sex | Table V (Co–A 100 → 70–74 mm) |
| Mandibular plane angle | **gonion–menton** line to **anatomic FH** | ≈ 25° mixed dentition, ≈ 22° adult (−≈1° per 3–4 yrs) |
| Facial axis angle | Ba–N line vs facial axis **PTM → constructed gnathion** (N–Pog ∩ Go–Me); raw ≈ 90°, recorded as deviation from 90° (0°); < 90° (negative) = vertical | 0° (= 90°) |
| Pog – N perp | horizontal distance pogonion → N-perp | small −8…−6, medium −4…0, large −2…+2 mm |
| U1 – A vertical ("A perp") | line through A parallel to N-perp; horizontal distance to the facial surface of the upper incisor | **4–6 mm** (independent of age) |
| L1 – A-Pog | distance of the facial surface of the lower incisor to the A–Pog line | **+1…+3 mm** |
| Upper incisor vertical | incisal edge ≈ 2–3 mm below the upper lip at rest (clinical exam preferred) | 2–3 mm |
| Lower incisor vertical | relate the incisal tip to the functional occlusal plane, consider overbite; intrude/extrude decided from LAFH vs Co–A | no universal number |
| Upper pharynx | point on the posterior outline of the soft palate (anterior half) → closest point of the posterior pharyngeal wall | Ann Arbor ≈ 17.4 mm; ≤ 5 mm → possible impairment, ENT needed |
| Lower pharynx | posterior tongue contour ∩ inferior border of the mandible → closest point of the posterior pharyngeal wall | 10–12 mm (Table I ♀ 11.3, ♂ 13.5); > 15 mm → anterior tongue posture / enlarged tonsils? |
| Soft tissue | nasolabial angle: the paper cites ≈ 110° (Scheideman et al.); **lecture 102° ± 8°**. Upper-lip cant: **not in the paper**; lecture ♀ 14° ± 8° shown, ♂ 8° ± 8° could not be verified and is **not shown** |

Samples (1984): Bolton standards (n = 16 per sex/age, 6–18 yrs), Burlington Growth Centre (6–20 yrs), Ann Arbor
(111 untreated adults with good faces). Composite norms combine comparable averages "arbitrarily"; all values include
≈ 8 % radiographic enlargement — they must not be mixed 1:1 with true-scale CBCT measurements.

## 2. The 3D model

* Specimen: Z-Anatomy skull (BodyParts3D, CC BY-SA), lateral orthographic projection, both sides superimposed like a
  cephalogram; soft palate/tongue/pharyngeal wall from the Z-Anatomy soft-tissue meshes (`tools/export_soft.py`).
* Landmarks identified on the source mesh (`src/morph.js → SRC`, plots by `tools/plot_skull.py`, `zbuf.py`):
  Po (top of the meatus depression, depth map), Or (lowest point of the orbital margin), N, Ba (inferior tip of the clivus),
  PTM (upper end of the pterygomaxillary fissure), PNS, condylar centre and condylion. Contour-based landmarks are
  re-computed every frame on the deformed geometry: ANS, A (deepest point of the midline maxillary contour), Me, Pog,
  B, Go (bisector of ramus and mandibular tangents), constructed Gn, incisor facial surfaces and tips, occlusal points.
* Film space: specimen rotated so that Po–Or is exactly horizontal, scaled uniformly about N (SCALE = 1.1307 so that
  **Co–A = 100.0 mm**). N-perp is therefore a vertical screen line; all distances are horizontal or Euclidean in film mm.
* Calibration (`tools/calibrate.mjs`, Levenberg–Marquardt) of the reference model: Co–Gn 130 (symphysis advance along
  Co→Gn), ANS–Me 70 (mandibular rotation), A–N perp +1 (frontonasal advance — the raw specimen has SNA ≈ 88°, i.e.
  A–N perp ≈ +10 mm), U1–A 5.5 and L1–A-Pog 1.2 (incisor inclination about the apex). Measured results:
  Pog–N perp +2.3 mm, MP–FH 22.9°, facial axis 93.9° (+3.9°), nasolabial 101°, lip cant 8°, exposure 2.4 mm, upper
  pharynx 17.4 mm, lower pharynx 14.9 mm (all from geometry — `docs/QA_REPORT.json`, 37/37 checks).
* Vertical climax: the **same rigid mandible** rotates about the centre of the condylar head (+10.38° → ANS–Me 85,
  −8.41° → ANS–Me 55; reference +1.26°). Co and Gn are bone-fixed points, so **Co–Gn = 130.000 mm exactly** in every
  frame (checked every 0.05 s). The upper dento-alveolar segment below point A follows (occlusion kept); cranium,
  ANS and A do not move. Measured chin displacement: **−13.3 mm** (85) and **+11.9 mm** (55) — consistent with
  McNamara's Fig. 6 (±15 mm LAFH → ≈ 13–15 mm).
* Soft-tissue profile: procedural, semi-transparent, attached to the bony/dental landmarks with average adult tissue
  thicknesses (no skin mesh exists in Z-Anatomy); the nose follows the Z-Anatomy nasal cartilages. Soft-tissue angles
  are measured on this profile. The velum is a schematic drooping outline from PNS (130° to the palatal plane,
  34 mm); tongue and posterior wall come from the meshes.

## 3. Limitations

* One specimen; the reference configuration is calibrated, the illustrative configurations (A ±, U1/L1 ±, intrusions,
  ANS–Me 55/85) are didactic, not treatment simulations.
* Facial axis of the reference is +3.9° (slightly horizontal) — just outside Ricketts' ±3.5° SD; shown as measured.
* Lower pharynx 14.9 mm lies in the upper normal range (near the 15 mm flag) — shown as measured, with the caveat.
* Airway is a 2D projection of a 3D space; the film states that a cephalogram does not diagnose sleep apnoea.

## 4. Further references

* McNamara JA Jr, Brudon WL. Orthodontic and Orthopedic Treatment in the Mixed Dentition. Needham Press, 1993 (soft-tissue lecture values).
* Ricketts RM. Perspectives in the clinical application of cephalometrics. Angle Orthod 1981;51:115–150 (facial axis).
* Scheideman GB, Bell WH, Legan HL, Finn RA, Reisch JS. Cephalometric analysis of dentofacial normals. Am J Orthod 1980;78:404–420.
* Harvold EP. The activator in interceptive orthodontics. Mosby, 1974 (effective lengths).
