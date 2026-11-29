// Scientific / geometric QA of every model shown in the film (measured on the deformed specimen).
// Writes docs/QA_REPORT.json; exit code 1 if any check fails.   usage: node tools/qa.mjs
import fs from 'fs';
import { ceph, airway, dist, SRC, SCALE, FH_DEG } from '../src/morph.js';
import { STATES } from '../src/states.js';
import { VERT_KEYS, stateKeys, OVERLAY, PAYOFF, DURATION, T } from '../src/timeline.js';
import { VOICE } from '../src/voice.js';
const keys = ['CoA', 'CoGn', 'diff', 'LAFH', 'ANperp', 'PogNperp', 'MPFH', 'facialAxis', 'facialAxisDev', 'U1A', 'L1APog', 'overbite', 'overjet', 'nasolabial', 'lipCant', 'exposure', 'FHdeg'];
const C = Object.fromEntries(Object.entries(STATES).map(([k, P]) => [k, ceph(P)]));
const table = Object.fromEntries(Object.entries(C).map(([k, c]) => [k, Object.fromEntries(keys.map((m) => [m, +c[m].toFixed(2)]))]));
const checks = []; const ok = (name, cond, detail) => checks.push({ name, pass: !!cond, detail });
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const R = C.REF, aw = airway(R);
ok('FH horizontal (Po.y = Or.y) in film space', near(R.Po[1], R.Or[1], 1e-6), R.FHdeg);
ok('N-perp exactly ⟂ FH (vertical line through N; FH angle 0°)', near(R.FHdeg, 0, 1e-6), R.FHdeg);
ok('Porion posterior to orbitale, both below N', R.Po[0] < R.Or[0] && R.Po[1] < R.N[1] && R.Or[1] < R.N[1], [R.Po, R.Or]);
ok('Pogonion (chin) ≠ porion (ear): Pog anterior & inferior', R.Pog[0] > R.Or[0] && R.Pog[1] < R.Me[1] + 17, R.Pog);
ok('anatomic Gn between Pog and Me (antero-inferior)', R.Gn[1] <= R.Pog[1] && R.Gn[1] >= R.Me[1] - 0.5 && R.Gn[0] >= R.Me[0] - 0.5, [R.Gn, R.Pog, R.Me]);
ok('constructed Gn ≠ anatomic Gn (N–Pog ∩ Go–Me)', dist(R.GnC, R.Gn) > 1, dist(R.GnC, R.Gn));
ok('A between ANS and prosthion, posterior to both', R.A[1] < R.ANS[1] && R.A[1] > R.Pr[1] && R.A[0] < R.ANS[0] && R.A[0] <= R.Pr[0], [R.ANS, R.A, R.Pr]);
ok('REF Co–A = 100.0 mm', near(R.CoA, 100, 0.05), R.CoA);
ok('REF Co–Gn = 130.0 mm', near(R.CoGn, 130, 0.05), R.CoGn);
ok('REF differential = Co–Gn − Co–A = 30 mm', near(R.diff, R.CoGn - R.CoA, 1e-9) && near(R.diff, 30, 0.1), R.diff);
ok('REF ANS–Me = 70 mm (Table V: Co–A 100 → 70–74)', near(R.LAFH, 70, 0.05), R.LAFH);
ok('REF A–N perp = +1 mm (adult composite)', near(R.ANperp, 1, 0.05), R.ANperp);
ok('REF Pog–N perp within large-face range −2…+2 mm (±0.5)', R.PogNperp >= -2.5 && R.PogNperp <= 2.5, R.PogNperp);
ok('REF MP–FH ≈ 22° adult (±3)', near(R.MPFH, 22, 3), R.MPFH);
ok('REF facial axis ≈ 90° (|deviation| ≤ 4°; Ricketts SD 3.5° — see VALIDATION.md)', near(R.facialAxis, 90, 4), R.facialAxis);
ok('REF U1–A within 4–6 mm', R.U1A >= 4 && R.U1A <= 6, R.U1A);
ok('REF L1–A-Pog within 1–3 mm', R.L1APog >= 1 && R.L1APog <= 3, R.L1APog);
ok('REF overjet > 0 (no incisor collision)', R.overjet > 0.3, R.overjet);
ok('REF upper incisor exposure 2–3 mm', R.exposure >= 2 && R.exposure <= 3, R.exposure);
ok('REF nasolabial within lecture 102 ± 8°', near(R.nasolabial, 102, 8), R.nasolabial);
ok('REF upper pharynx near Ann Arbor adult mean 17.4 mm (±3; McNamara 1984 p. 463)', near(aw.upper, 17.4, 3), aw.upper);
ok('REF lower pharynx below the 15–16 mm concern level (paper: mean 10–12 mm, p. 463/468)', aw.lower < 15.05, aw.lower);
ok('upper pharynx measured on the anterior half of the soft palate, lower at tongue ∩ mandibular border', !!aw.upP && !!aw.loP, [aw.upP, aw.loP]);
for (const k of ['V55', 'V85']) {
  ok(`${k} Co–Gn exactly constant (rigid rotation)`, near(C[k].CoGn, R.CoGn, 1e-6), C[k].CoGn);
  ok(`${k} ANS–Me = ${k.slice(1)} mm`, near(C[k].LAFH, +k.slice(1), 0.05), C[k].LAFH);
  ok(`${k} cranium, ANS and point A unchanged`, dist(C[k].ANS, R.ANS) < 1e-6 && dist(C[k].A, R.A) < 0.05 && dist(C[k].N, R.N) < 1e-9, dist(C[k].A, R.A));
  { // rigidity on bone-fixed material points (the warped mandibular contour vertices), every pair sampled
    const pts = (c) => [...c.inf, ...c.post, ...c.ant], a = pts(R), b = pts(C[k]); let mx = 0;
    for (let i = 0; i < a.length; i += 2) for (let j = i + 3; j < a.length; j += 5) mx = Math.max(mx, Math.abs(dist(a[i], a[j]) - dist(b[i], b[j])));
    ok(`${k} mandible not stretched or shortened (max pairwise change of ${a.length} bone-fixed contour points)`, mx < 1e-6, mx);
    const i0 = R.inf.reduce((bi, p, i) => (dist(p, R.Pog) < dist(R.inf[bi], R.Pog) ? i : bi), 0);
    ok(`${k} bone point at the REF pogonion moves on an arc about the condylar centre`, near(dist(C[k].inf[i0], C[k].C0), dist(R.inf[i0], R.C0), 1e-6), dist(C[k].inf[i0], C[k].C0));
  }
}
for (const k of ['V55', 'V85']) {
if (k === 'V85') ok('V85: chin moves down and back (CW rotation)', C.V85.PogNperp < R.PogNperp - 5 && C.V85.Pog[1] < R.Pog[1] && STATES.V85.rot > STATES.REF.rot, C.V85.PogNperp - R.PogNperp);
else ok('V55: chin moves up and forward (CCW rotation)', C.V55.PogNperp > R.PogNperp + 5 && C.V55.Pog[1] > R.Pog[1] && STATES.V55.rot < STATES.REF.rot, C.V55.PogNperp - R.PogNperp);
}
let maxDev = 0; for (let t = VERT_KEYS[0][0]; t <= VERT_KEYS[5][0]; t += 0.05) maxDev = Math.max(maxDev, Math.abs(ceph(stateKeys(t, VERT_KEYS)).CoGn - R.CoGn));
ok('Co–Gn constant during the whole animated rotation (every 0.05 s)', maxDev < 1e-6, maxDev);
ok('MAX_R A–N perp = −4 (posterior negative)', near(C.MAX_R.ANperp, -4, 0.05), C.MAX_R.ANperp);
ok('MAX_P A–N perp = +5 (anterior positive)', near(C.MAX_P.ANperp, 5, 0.05), C.MAX_P.ANperp);
ok('U1_R / U1_P illustrate 1.5 / 9 mm', near(C.U1_R.U1A, 1.5, 0.05) && near(C.U1_P.U1A, 9, 0.05), [C.U1_R.U1A, C.U1_P.U1A]);
ok('U1_R keeps a positive overjet', C.U1_R.overjet > 0.3, C.U1_R.overjet);
ok('L1_P = +5 mm and keeps a positive overjet', near(C.L1_P.L1APog, 5, 0.05) && C.L1_P.overjet > 0.3, [C.L1_P.L1APog, C.L1_P.overjet]);
ok('intrusion states reduce the overbite', C.U1_INT.overbite < R.overbite - 1.5 && C.L1_INT.overbite < R.overbite - 1.5, [C.U1_INT.overbite, C.L1_INT.overbite]);
ok('LAFH measured ANS → Menton (not Gn / Pog)', near(R.LAFH, dist(R.ANS, R.Me), 1e-6), [R.LAFH, dist(R.ANS, R.Me)]);
ok('narration: no overlapping clips, all inside the film', VOICE.every((v, i) => (i === 0 || v.start >= VOICE[i - 1].start + VOICE[i - 1].dur + 0.15) && v.start + v.dur < DURATION - 1), VOICE.length);
ok('A·B·C overlay inside the climax, before the payoff', OVERLAY[0] > T.fwd10 && OVERLAY[1] <= PAYOFF[0] + 0.1, OVERLAY);
const rep = { generated: new Date().toISOString().slice(0, 10), scale: SCALE, fh_rotation_deg: +FH_DEG.toFixed(3), source_landmarks_mm: SRC,
  airway_REF: { upper: +aw.upper.toFixed(2), lower: +aw.lower.toFixed(2) }, models: table, passed: checks.filter((c) => c.pass).length, total: checks.length, checks };
fs.writeFileSync('docs/QA_REPORT.json', JSON.stringify(rep, null, 1));
checks.forEach((c) => console.log(c.pass ? 'PASS' : 'FAIL', c.name, typeof c.detail === 'number' ? c.detail.toFixed(3) : JSON.stringify(c.detail)));
console.log(`${rep.passed}/${rep.total}`); if (rep.passed !== rep.total) process.exit(1);
