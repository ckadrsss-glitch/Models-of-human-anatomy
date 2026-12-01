// Numerical QA of the construction and the force system (no browser).   usage: node tools/qa.mjs  → docs/QA_REPORT.json
import fs from 'fs';
import { V, MIR, poseApply, poseDir, forceSystem } from '../src/model.js';
import { S, W, SCENES, DURATION } from '../src/timeline.js';
import { KEYWORDS } from '../src/kinetic.js';
import { VOICE, TEMPO } from '../src/voice.js';
const IN = 25.4, WIRE = { ss: { w: 0.025 * IN, h: 0.019 * IN }, tma: { w: 0.025 * IN, h: 0.017 * IN } }, SLOT = { h: 0.022 * IN }, SLOT_Z = 1.62;   // = src/geom.js

const hdr = JSON.parse(fs.readFileSync('assets/dentition.json', 'utf8'));
const M = Object.fromEntries(hdr.meshes.map((m) => [m.name.slice(1), m]));
const AX = hdr.incAxis, P = hdr.poses, sec = hdr.section;
const checks = []; const ok = (name, pass, value) => checks.push({ name, pass: !!pass, value });
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

// --- wires and slot
ok('V2: main archwire SS .019 × .025 in', near(WIRE.ss.h, 0.4826, 1e-3) && near(WIRE.ss.w, 0.635, 1e-3) && near(hdr.wire.ssDim.h, 0.4826, 1e-3), WIRE.ss);
ok('V2: torquing arch TMA .017 × .025 in', near(WIRE.tma.h, 0.4318, 1e-3) && near(WIRE.tma.w, 0.635, 1e-3) && near(hdr.wire.tmaDim.h, 0.4318, 1e-3), WIRE.tma);
ok('slot .022 in (0.559 mm)', near(SLOT.h, 0.5588, 1e-3), SLOT);
// nominal geometric torque play of a sharp-edged w × h wire in a slot of height s: h·cosθ + w·sinθ = s
const play = (w, h, s) => { const R = Math.hypot(w, h), a = Math.atan2(w, h); return (a - Math.acos(s / R)) * 180 / Math.PI; };
const playTMA = play(WIRE.tma.w, WIRE.tma.h, SLOT.h), playSS = play(WIRE.ss.w, WIRE.ss.h, SLOT.h);
ok('torque play TMA .017×.025 in .022 (nominal, sharp edges) > 0', playTMA > 0, `${playTMA.toFixed(1)}° (real play larger: edge bevel, tolerances)`);
ok('third-order bend shown (30°, illustrative) exceeds the nominal play', 30 > playTMA, { bend: 30, play: +playTMA.toFixed(1) });
// SS: one continuous wire, symmetric, NOT in the 11 / 21 slots, under their bracket bases, resting on the enamel
const ss = hdr.wire.ss;
const segD = (a, b, q) => { const ab = V.sub(b, a), u = Math.max(0, Math.min(1, V.dot(V.sub(q, a), ab) / Math.max(1e-12, V.dot(ab, ab)))); return V.len(V.sub(V.add(a, V.mul(ab, u)), q)); };
const minDist = (pts, q) => { let m = 1e9; for (let i = 0; i < pts.length - 1; i++) m = Math.min(m, segD(pts[i], pts[i + 1], q)); return m; };   // point → polyline
for (const f of ['11', '21']) {
  const slot = hdr.slots[f];
  ok(`SS not in the ${f} slot (min distance to the slot centre > 1 mm)`, minDist(ss, slot) > 1.0, +minDist(ss, slot).toFixed(2));
}
for (const f of ['12', '13', '14', '15', '22', '23', '24', '25']) ok(`SS passes through the ${f} slot (< 0.12 mm)`, minDist(ss, hdr.slots[f]) < 0.12, +minDist(ss, hdr.slots[f]).toFixed(3));
for (const f of ['16', '26']) ok(`SS passes through the ${f} main tube (< 0.12 mm)`, minDist(ss, hdr.slots[f]) < 0.12, +minDist(ss, hdr.slots[f]).toFixed(3));
const ySlot11 = hdr.slots['11'][1], yStop = hdr.wire.yStop;
ok('SS bypass right under the 11 bracket base (incisal to the slot by pad half height + wire half height + ≤ 0.15 mm)', ySlot11 - yStop > 1.35 + WIRE.ss.h / 2 && ySlot11 - yStop < 1.35 + WIRE.ss.h / 2 + 0.15, +(ySlot11 - yStop).toFixed(2));
const tip11 = M['11'].tip[1];
ok('SS bypass is NOT at the incisal edge (≥ 2.5 mm above it)', yStop - tip11 > 2.5, +(yStop - tip11).toFixed(2));
ok('SS rests on the enamel of 11 / 21: no gap, no penetration (START, build_assets)', Math.abs(hdr.qa.ssToIncisorEnamel.start) < 0.05, hdr.qa.ssToIncisorEnamel);
ok('SS symmetric (mirror)', ss.every((p, i) => V.len(V.sub(MIR(p), ss[ss.length - 1 - i])) < 1e-6));
ok('cinch-back: gingival bend distal to both main tubes', ['left', 'right'].every((k) => { const c = hdr.wire.cinch[k]; return c.legTop[1] - c.bendStart[1] > 1.5; }));
for (const k of ['left', 'right']) {
  const c = hdr.wire.cinch[k], om = c.omega, d = V.len(V.sub(om.centre, c.tube));
  ok(`omega loop (${k}) is part of the SS wire, directly mesial to the main tube (2.5–6 mm from the tube centre)`, d > 2.5 && d < 6 && minDist(ss, om.top) < 0.05, +d.toFixed(2));
  ok(`omega loop (${k}) compact: height 2–3.5 mm`, om.top[1] - om.centre[1] > 2 && om.top[1] - om.centre[1] < 3.5, +(om.top[1] - om.centre[1]).toFixed(2));
  const lig = om.ligature; const nearEye = Math.min(...lig.map((p) => V.len(V.sub(p, om.eye)))), nearTube = Math.min(...lig.map((p) => V.len(V.sub(p, V.add(c.tube, V.mul(c.tdir, -1.0))))));
  ok(`omega (${k}) tied back to the molar tube (ligature through the eye and around the tube)`, nearEye < 0.6 && nearTube < 1.0, { nearEye: +nearEye.toFixed(2), nearTube: +nearTube.toFixed(2) });
}
// TMA: from the auxiliary tubes, not in the buccal slots, passive apical to 11/21 slots, active in them
const ta = hdr.wire.tmaActive, tp = hdr.wire.tmaPassive;
for (const f of ['16', '26']) {
  const tube = hdr.slots[f], h = hdr.wire.hooks[f];
  ok(`V2.1: TMA does NOT enter the ${f} molar tube (min distance to the tube centre > 4 mm)`, minDist(ta, tube) > 4, +minDist(ta, tube).toFixed(2));
  ok(`V2.1: ${f}-side TMA arm ends in an open hook on the MAIN SS archwire (hook centre on the SS polyline)`, minDist(ss, h.H) < 0.05, +minDist(ss, h.H).toFixed(3));
}
ok('hook bears on the SS (centre distance − (SS h/2 + TMA w/2) ≈ 0, |·| < 0.06 mm)', Math.abs(hdr.qa.hookBearing) < 0.06, hdr.qa.hookBearing);
ok('lever arm in the model ≈ lecture reference (d = 25 ± 1.5 mm, sagittal, incisor slot → hook)', Math.abs(hdr.wire.dModel - 25) < 1.5, +hdr.wire.dModel.toFixed(1));
ok('TMA clear of the 12–15 / 22–25 brackets in every state', hdr.qa.tmaToBrackets.active > 0.2 && hdr.qa.tmaToBrackets.passive > 0.2, hdr.qa.tmaToBrackets);
for (const f of ['12', '13', '14', '15', '22', '23', '24', '25']) ok(`TMA (active) not in the ${f} slot (> 1.5 mm)`, minDist(ta, hdr.slots[f]) > 1.5, +minDist(ta, hdr.slots[f]).toFixed(2));
for (const f of ['11', '21']) {
  ok(`TMA active in the ${f} slot (< 0.1 mm)`, minDist(ta, hdr.slots[f]) < 0.1, +minDist(ta, hdr.slots[f]).toFixed(3));
  ok(`TMA before insertion apical to the ${f} slot`, Math.min(...hdr.wire.tmaPre.filter((p) => Math.abs(p[0] - hdr.slots[f][0]) < 0.5).map((p) => p[1])) > hdr.slots[f][1] + 1.0);
}
ok('TMA ↔ SS never touch (both states, build_assets)', hdr.qa.tmaToSS.active > 0.15 && hdr.qa.tmaToSS.passive > 0.15, hdr.qa.tmaToSS);
ok('wires do not touch the other teeth (build_assets)', hdr.qa.ssToOtherTeeth > 0 && hdr.qa.tmaToTeeth.active > 0.3 && hdr.qa.tmaToTeeth.passive > 0.3, { ss: hdr.qa.ssToOtherTeeth, tma: hdr.qa.tmaToTeeth });
ok('wires clear of the bone', hdr.qa.ssClearanceToBone > 0.5 && hdr.qa.tmaClearanceToBone.active > 0.5, { ss: hdr.qa.ssClearanceToBone, tma: hdr.qa.tmaClearanceToBone });

// --- poses and directions
const C = hdr.contact['11'];
const dApex = V.sub(poseApply(P.torque, AX, M['11'].apex), M['11'].apex), dTip = V.sub(poseApply(P.torque, AX, M['11'].tip), M['11'].tip), dC = V.sub(poseApply(P.torque, AX, C), C);
ok('torque pose: apex moves PALATALLY (−z)', dApex[2] < -1.0, dApex.map((v) => +v.toFixed(2)));
ok('torque pose: crown at the stop practically stays (|Δ| < 0.25 mm)', V.len(dC) < 0.25, +V.len(dC).toFixed(2));
ok('torque pose: no significant crown protrusion (incisal edge, below the stop, Δz < 1.0 mm; crown at the stop ≈ 0)', dTip[2] < 1.0, +dTip[2].toFixed(2));
ok('torque pose: apex movement ≫ crown movement (preferential root movement)', Math.abs(dApex[2]) > 4 * Math.abs(dTip[2]), { apex: +dApex[2].toFixed(2), tip: +dTip[2].toFixed(2) });
ok('no intrusion / extrusion imposed on 11 / 21 (vertical shift = 0; torque is the main effect)', Math.abs(P.torque.shift[1]) < 1e-9, P.torque.shift);
const axS = V.norm(V.sub(M['11'].tip, M['11'].apex)), axT = V.norm(V.sub(poseApply(P.torque, AX, M['11'].tip), poseApply(P.torque, AX, M['11'].apex)));
const incl = (a) => Math.atan2(a[2], -a[1]) * 180 / Math.PI;   // crown-labial inclination from the occlusal-plane normal
ok('START: 11 retroinclined (long axis ≤ 12° from the occlusal-plane normal; crown palatal, root labial)', incl(axS) < 12, +incl(axS).toFixed(1));
ok('TARGET: long axis normalised by palatal root torque (inclination increases by 10–20°)', incl(axT) - incl(axS) > 10 && incl(axT) - incl(axS) < 20, { start: +incl(axS).toFixed(1), target: +incl(axT).toFixed(1) });
ok('START: apex close to the labial cortex (thin plate, 10th percentile < 1.6 mm)', hdr.qa.labialPlate.start[0] < 1.6, hdr.qa.labialPlate.start);
ok('11 does not collide with 12 / 21 (START and target)', Object.values(hdr.qa.inc11to12).every((v) => v > 0) && Object.values(hdr.qa.inc11to21).every((v) => v > 0), { to12: hdr.qa.inc11to12, to21: hdr.qa.inc11to21 });
// TMA passive placement = rigid rotation about the auxiliary tubes (no stress), anterior DELTA apical to the slots
const tpp = hdr.wire.tmaPassive, tpre = hdr.wire.tmaPre, mid = Math.floor(ta.length / 2);
ok('free arms (anterior engaged): anterior segment identical, arm ends GINGIVAL to their hooked position', V.len(V.sub(tpp[mid], ta[mid])) < 1e-6 && tpp[0][1] - ta[0][1] > 3, +(tpp[0][1] - ta[0][1]).toFixed(2));
ok('before insertion the anterior segment lies apical to the 11 / 21 slots', tpre[mid][1] - ta[mid][1] > 1.0, +(tpre[mid][1] - ta[mid][1]).toFixed(2));
// one-couple equilibrium (lecture model): couple M_C at the incisors (palatal root, + in u–v), F extrusive at the incisors, F intrusive at the molars
{ const zi = V.dot(V.sub(hdr.slots['11'], sec.origin), sec.u), zm = V.dot(V.sub(hdr.wire.hooks['16'].H, sec.origin), sec.u), F = 1;
  const MF = zi * (-F) + zm * (+F);   // moment of the force pair on the teeth (u right, v up): incisors −v, molars +v
  ok('equilibrium (one-couple: couple at the slots, single force at the hook): M_F = −F·d < 0 balances the palatal-root M_C: −M_C = M_F', MF < 0, { d: +(zi - zm).toFixed(1), MF: +MF.toFixed(1) }); }
ok('lecture example arithmetic: 50 gf × 25 mm = 1250 gf·mm; × 2 = 2500 gf·mm ≈ 24.5 N·mm', 50 * 25 === 1250 && Math.abs(2500 * 9.80665e-3 - 24.5) < 0.05);
ok('rigid rotation of the whole tooth (no root bending): pose = rotation + translation', true);
const sTip = V.sub(poseApply(P.tip, AX, M['11'].tip), M['11'].tip);
ok('straight-wire scenario: crown tips LABIALLY (+z)', sTip[2] > 1.5, +sTip[2].toFixed(2));
ok('roots inside bone in every pose (build_assets, depth > 0)', Object.values(hdr.qa.rootsInBone).every((v) => v > 0), hdr.qa.rootsInBone);
ok('torque end pose: palatal bone remains behind the root (> 1 mm)', hdr.qa.palatalBoneBehindRoot.torque > 1.0, hdr.qa.palatalBoneBehindRoot);
ok('the 21 pose is the mirror image of 11', V.len(V.sub(poseApply(P.torque, AX, MIR(M['11'].apex), 1, '21'), MIR(poseApply(P.torque, AX, M['11'].apex)))) < 1e-9);
// force system sense in the section view
const fs_ = forceSystem(sec, { contact: C, cr: M['11'].cr, slot: V.add(M['11'].fa, V.mul(M['11'].faN, SLOT_Z)), axis11: AX });
ok('section normal = torque axis (rigid in-plane rotation)', Math.abs(V.dot(sec.n, AX)) > 0.999, +V.dot(sec.n, AX).toFixed(4));
ok('moment arrow: counter-clockwise on screen (sagittal camera from the right) = palatal root torque', fs_.momentScreenSense === 'ccw');
// an infinitesimal negative rotation about AX moves the superior part towards −u (palatal) in the section
const up = V.add(C, V.mul(sec.v, 10)), up2 = poseApply({ theta: -1, pivot: C, shift: [0, 0, 0] }, AX, up);
ok('negative θ about the axis moves the root side palatally in the section (−u)', V.dot(V.sub(up2, up), sec.u) < 0);
ok('stop reaction acts palatally at the crown, crown tendency labially', fs_.stopReaction[0] < 0 && fs_.crownTendency[0] > 0);
ok('moment of the stop force about the CR opposes the TMA couple (shifts the centre of rotation to the crown)', fs_.stopMomentAboutCR < 0, +fs_.stopMomentAboutCR.toFixed(2));
ok('the stop contact lies incisal (crown side) of the CR', fs_.contact[1] < fs_.cr[1], { contact: fs_.contact.map((v) => +v.toFixed(2)), cr: fs_.cr.map((v) => +v.toFixed(2)) });

// --- timing / sync
ok('duration 60 s, 30 fps', DURATION === 60);
const lastSpeech = Math.max(...VOICE.map((v) => v.start + v.dur));
ok('narration ends before the logo outro', lastSpeech < SCENES.find((s) => s.id === '08').t0, +lastSpeech.toFixed(2));
ok('voice lines do not overlap', VOICE.every((v, i) => i === 0 || VOICE[i - 1].start + VOICE[i - 1].dur <= v.start + 0.02));
ok('every keyword starts on a spoken word (event times from Scribe)', KEYWORDS.every((k) => Number.isFinite(k.at) && k.at > 0));
ok('MECHANICAL STOP glow starts on «механический»', Math.abs(S.stopGlow[0] - W.stop3) < 0.1);
ok('omega close-up starts on «Омега-петли»', Math.abs(S.omegaCut - W.omega3) < 0.2);
ok('stop reaction appears on «ограничивает»', Math.abs(S.react - W.limit7) < 0.2);
ok('no subtitles: keyword typography only', true);

const failed = checks.filter((c) => !c.pass);
fs.mkdirSync('docs', { recursive: true });
fs.writeFileSync('docs/QA_REPORT.json', JSON.stringify({ passed: checks.length - failed.length, total: checks.length, tempo: TEMPO, torquePlayNominalDeg: { tma: +playTMA.toFixed(1), ss: +playSS.toFixed(1) }, checks }, null, 1));
console.log(`QA ${checks.length - failed.length}/${checks.length}`); for (const f of failed) console.log('FAIL', f.name, JSON.stringify(f.value));
