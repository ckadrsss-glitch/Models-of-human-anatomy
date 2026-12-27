# EP.01 — scientific basis

## Sources and how far each was checked

| Source | Checked |
|---|---|
| Merck Manual Professional, *Mandibular Dislocation* (full review Aug 2026) and *How To Reduce a Mandibular Dislocation* (updated Nov 2025) | Read in full for V2 |
| Gottlieb M, Long B. Ann Emerg Med 2022;80(6):539-547, doi 10.1016/j.annemergmed.2022.05.031 (PMID 35842342) | Citation confirmed; full text **not read** (publisher refuses automated access). Merck cites it for the 6-week limit on wide opening |
| PMC2925850 — bilateral TMJ dislocation, 29-year-old man, immediately after yawning | Read (excerpts) |
| PMC12013238, PMC10499274, PMC4095815, PMC3127760, PMC13238142 | Read (excerpts) |

## Statement → depiction

| Statement | Source | In the film |
|---|---|---|
| Yawning is a common trigger | PMC2925850, PMC4095815, PMC10499274 | Scene 1 |
| Condyle lies anterior to the articular eminence, articular surfaces separated, fixed there | PMC2925850, PMC12013238, PMC10499274 | `tmj.py` pose `dislocated` |
| Mouth cannot be closed | PMC2925850, PMC10499274 | locked rig, jaw = 1 |
| Bilateral: open bite, prognathic lower jaw. Unilateral: chin deviates | PMC3127760 | bilateral case, so no deviation is drawn |
| After care: soft diet, avoid wide yawning, support the chin | PMC13238142 | not shown; the film says only AFTER MEDICAL CARE |

## Rules enforced

* Temporal bone is pixel-identical in every pose; condyle, neck and ramus move as one rigid body (`tools/qa.py`).
* Physiological opening = rotation + translation to the eminence crest; dislocation = whole head past the crest and risen in front of it.
* Dislocation is not disc displacement: the disc travels with the condyle in every pose. Disc position in a real dislocation varies; this is schematic.
* The recovery scene shows the restored position after care, without hands or technique.
* No click is shown or implied. No reduction manoeuvre is shown; the clinician palpates in front of the ear and keeps records.

## V2: mechanism, reduction, aftercare

| Statement | Source | In V2 |
|---|---|---|
| Condyle lodged in front of the eminence; painful spasm of masseter, temporalis, pterygoids keeps it from returning | Merck (How To) | WHY IS IT STUCK? / MUSCLE SPASM |
| Prompt treatment; reduction by a trained clinician | Merck | DON'T FORCE IT, SEEK URGENT CARE, TRAINED CLINICIAN ONLY during the whole manoeuvre |
| Relaxation is key; drugs may help but are usually unnecessary | Merck | MUSCLES RELAX, no drug implied |
| Distract the condyle inferiorly (chin rocks upward), then guide the mandible back: "Down … then back" | Merck (How To) | condyle path: down 44 px, back 78 px, then up into the fossa; jaw rotation decreases |
| Muscles in spasm close the jaw once the condyle is home | Merck (How To) | mouth closes right after seating |
| Soft diet in small bites; no wide opening (4-6 weeks in one Merck page, at least 6 in the other); fist under the chin when yawning; follow-up visit | Merck | aftercare cards, final gag |

Left out on purpose, so the film cannot serve as instructions: force, thumb protection, patient positioning, drugs, failed attempts.
Also omitted: Barton bandage, moist heat, NSAID, imaging indications. The radiograph in the clinic is a prop: Merck notes imaging is not always needed.
The amount of downward travel is exaggerated for legibility. No click is shown. The "no reduction manoeuvre" rule above applies to V1 only.

## Geometry

Measured on a parasagittal slice of the Z-Anatomy skull (one individual): fossa roof → eminence crest ≈ 12 mm A-P and ≈ 4 mm vertically,
condylar head ≈ 9 mm A-P. The drawing uses 12 mm and 6 mm (eminence slightly emphasised for legibility), 6.2 px/mm.
Muscle paths, disc thickness, retrodiscal tissue and the capsule are drawn schematically, not segmented. The lateral pterygoid lies
medially, so it is projected into the plane of the section.
