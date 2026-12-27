# EP.01 — scientific basis

## Sources and how far each was checked

| Source | Checked |
|---|---|
| Merck Manual Professional, *Mandibular Dislocation* | **Not read**: the host is blocked in the build environment |
| Gottlieb M, Long B. Ann Emerg Med 2022;80(6):539-547, doi 10.1016/j.annemergmed.2022.05.031 (PMID 35842342) | Citation confirmed in PubMed. PubMed carries no abstract; full text **not read** |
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

## Geometry

Measured on a parasagittal slice of the Z-Anatomy skull (one individual): fossa roof → eminence crest ≈ 12 mm A-P and ≈ 4 mm vertically,
condylar head ≈ 9 mm A-P. The drawing uses 12 mm and 6 mm (eminence slightly emphasised for legibility), 6.2 px/mm.
Muscle paths, disc thickness, retrodiscal tissue and the capsule are drawn schematically, not segmented. The lateral pterygoid lies
medially, so it is projected into the plane of the section.
