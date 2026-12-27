import {Audio} from '@remotion/media';
import {staticFile} from 'remotion';
import {accents, type Beatmap, bounce, cueSheet} from '../../../engine/ts/beatmap';
import {camera, dither, easeIn, easeInOut, easeOut, glitch, mosaic, prog, shade, shake, slam} from '../../../engine/ts/fx';
import {type Ctx, NATIVE, PixelStage, type Sprites} from '../../../engine/ts/PixelStage';
import joint from '../../../public/ep01/v2/joint.json';
import raw from './beatmap.json';
import {close, LAST_OPEN, profile, room, seq, SPRITES, TMJ_N} from '../Episode';

const beatmap = raw as Beatmap;
export const V2_FRAMES = Math.round(beatmap.duration * NATIVE.fps);
const {width: W, height: H} = NATIVE;
const LOCKED = TMJ_N - 1;
const at = cueSheet(beatmap, NATIVE.fps);

const NAMES = [
	...SPRITES, ...['try_', 'cry', 'ease2', 'ease1', 'closed', 'smile', 'happy'].map((n) => `close_${n}`), ...['wide', 'left', 'right', 'down', 'try_', 'cry'].map((n) => `mirr_${n}`),
	'headS_side', 'headS_blink', 'headS_smile', 'cat_yawn', 'cl_pat2', 'cl_pat3', 'cl_doc2', 'mir_frame', 'mir_glass', 'mir_shine', 'mir_fg',
	...seq('pip_', 5), ...seq('pipL_', 9), 'pip_lock', 'arr_norm', 'arr_back', 'arr_disl', 'arr_home', 'crest_g', 'crest_r', 'panel_g', 'panel_r', 'bracket_g',
	...['fossa', 'temporal', 'eminence', 'condyle', 'disc', 'pteryg', 'tempo', 'mass'].map((n) => `lb_${n}`),
	...['rewind', 'normal', 'disl', 'ok', 'lock', 'after', 'home', 'stuck', 'glides'].map((n) => `tg_${n}`),
	't_cant', 't_close', 't_ant', 't_dislo', 't_jaw_g', 't_unlocked', 'credit',
	...[...seq('j_', TMJ_N, 2), ...seq('r_', 22, 2), ...seq('h_', 16, 2), ...seq('sp_', 3), 'st_00', 'st_01', 'st_10', 'st_11', 'st_20', 'st_21', 'skin', 'pat_a', 'pat_b', 'pat_c', 'pat_d', 'doc_a', 'doc_b', 'doc_c', 'doc_d',
		'arm_n', 'arm_f', 'fist', ...['soft', 'yawn', 'check'].flatMap((n) => [`card_${n}0`, `card_${n}1`, `t_${n}`]), 'close_hold0', 'close_hold1', 'close_wink', 'close_relief',
		...['why', 'bone', 'clin', 'relax', 'place', 'pull', 'follow', 'step1', 'step2'].map((n) => `tg_${n}`), ...['muscle', 'spasm', 'pro', 'red', 'down', 'back', 'after'].map((n) => `t_${n}`), ...['down', 'back', 'up', 'up2'].map((n) => `ar_${n}`)].map((n) => `v2/${n}`),
] as const;

const smooth = (t: number) => t * t * (3 - 2 * t);
type Pose = [number, number, number];
const J = joint as unknown as Record<string, Pose>;
const {down: R_DOWN, back: R_BACK, home: R_HOME} = (joint as unknown as {_marks: Record<string, number>})._marks;
const two = (n: number) => String(Math.round(n)).padStart(2, '0');
/** V2 joint section by sprite name */
const sect = (c: Ctx, s: Sprites, name: string, pan: number) => {
	c.drawImage(s.tmj_bg, -Math.round(pan * 0.3), 0);
	c.drawImage(s.tmj_bg, -Math.round(pan * 0.3) + 340, 0);
	c.drawImage(s[`v2/${name}`], -Math.round(pan), 0);
};
const section = (c: Ctx, s: Sprites, i: number, pan: number) => sect(c, s, `j_${two(i)}`, pan);
const brackets = (c: Ctx, im: HTMLImageElement, name: string, pan: number, grow = 0) => {
	const [x, y] = J[name];
	c.drawImage(im, Math.round(x - pan - 42 - grow), Math.round(y - 38 - grow), im.width + grow * 2, im.height + grow * 2);
};
const mid = (c: Ctx, im: HTMLImageElement, y: number) => c.drawImage(im, Math.round((W - im.width) / 2), y);

type Scene = (c: Ctx, f: number, s: Sprites, end: number) => void;
const blink = (f: number, every = 6, on = 4) => f % every < on;

/* 01 THE YAWN */
const yawn: Scene = (c, f, s) => {
	const zoom = at('zoom_face') - 5; const lock = at('lock');
	if (f < zoom + 5) {
		const j = easeInOut(prog(f, at('yawn'), zoom - 3));
		const z = 1 + 0.12 * easeInOut(prog(f, 0, zoom)) + 1.15 * easeIn(prog(f, zoom, zoom + 5));
		camera(c, {cx: 135, cy: 240 - 12 * easeInOut(prog(f, 0, zoom)), z}, () =>
			room(c, s, {head: Math.round(j * 8), arm: Math.round(easeInOut(prog(f, at('yawn') + 2, zoom - 6)) * 6), breath: Math.round(3 * Math.sin(j * Math.PI * 0.9))}));
		glitch(c, f >= zoom + 3 ? 0.35 : 0, f);
	} else if (f < lock) {
		const tug = f >= lock - 10; // tries to end the yawn: the jaw does not follow
		const pose = tug ? (Math.floor(f / 3) % 2 ? 'strain' : 'yawn1') : ['yawn0', 'yawn1', 'yawn2', 'yawn1'][Math.min(3, Math.floor((f - zoom - 5) / 4))];
		camera(c, {cx: W / 2, cy: H / 2, z: 1.12 - 0.12 * easeOut(prog(f, zoom + 5, zoom + 9))}, () => close(c, s, pose, 'close_bg', tug ? (f % 2 ? 1 : -1) : 0));
	} else {
		const text = at('locked_text');
		const [x, y] = f < text ? shake(f, lock, 8, 9) : shake(f, text, 4, 6);
		c.translate(x, y);
		if (f - lock === 1) { c.fillStyle = '#fff0b8'; c.fillRect(-9, -9, W + 18, H + 18); c.drawImage(s.close_yawn2, 10, 104); }
		else close(c, s, 'yawn2', 'burst'); // freeze frame
		const [w1, w2] = accents(beatmap, 'locked_text', 2);
		if (f >= w1 - 3) slam(c, s.t_jaw, W / 2, 50, f, w1);
		slam(c, s.t_locked, W / 2, 107, f, w2);
		c.setTransform(1, 0, 0, 1, 0, 0);
	}
};

/* 02 PANIC */
const mirror: Scene = (c, f, s, end) => {
	const a = at('mirror'); const t = at('try_close'); const q = at('cant_close_text');
	const trying = f >= t && f < q;
	const pose = f >= q + 14 ? 'cry' : f >= q ? 'wide' : trying ? (Math.floor((f - t) / 4) % 2 ? 'down' : 'try_') : f >= at('look_right') ? 'right' : f < a + 7 ? 'wide' : 'left';
	const jit = trying ? (f % 2 ? 1 : -1) : 0;
	const out = easeIn(prog(f, end - 6, end));
	const z = 1.1 - 0.1 * easeOut(prog(f, a, a + 7)) + 0.05 * easeInOut(prog(f, a + 7, q)) + 1.1 * out;
	const [x, y] = shake(f, q, 5, 7);
	camera(c, {cx: 135 + 40 * out + x, cy: 240 + 10 * out + y, z}, () => {
		c.save();
		c.beginPath(); c.rect(31, 71, 208, 326); c.clip();
		c.drawImage(s.mir_glass, 0, 0);
		c.drawImage(s[`mirr_${pose}`], 42 + jit, 112);
		c.drawImage(s.mir_shine, 0, 0);
		c.restore();
		c.drawImage(s.mir_frame, 0, 0);
		c.drawImage(s[f < t ? 'cat_sleep' : 'cat_awake'], 196, 389);
		c.drawImage(s.mir_fg, jit, Math.round(2 * Math.sin(f / 9)));
	});
	if (f < end - 5) { slam(c, s.t_cant, W / 2, 48, f, q); slam(c, s.t_close, W / 2, 101, f, accents(beatmap, 'cant_close_text', 2)[1]); }
	glitch(c, f < a + 2 ? 0.6 : f >= end - 2 ? 0.55 : 0, f);
};

/* 03 ANATOMY MODE */
const pip = (c: Ctx, s: Sprites, n: string, x: number, y: number) => c.drawImage(s[`pip_${n}`], x, y);
const anatomy: Scene = (c, f, s) => {
	const a = at('profile'); const sk = at('peel_skin'); const mu = at('peel_muscle'); const sec = at('section');
	if (f < sec) {
		const dive = Math.min(8, Math.floor((sec - mu) / 2));
		const t = easeIn(prog(f, sec - dive, sec));
		const z = 1.15 - 0.15 * easeOut(prog(f, a, a + 5)) + 4.2 * t;
		camera(c, {cx: 135 - 9 * t, cy: 240 - 4 * t, z}, () => {
			profile(c, s, 1 - prog(f, sk, sk + 10), 1 - prog(f, mu, mu + 9));
			const [, m1, m2] = accents(beatmap, 'peel_skin', 3);
			if (f >= m1 && f < mu + 2) c.drawImage(s.lb_tempo, 0, f === m1 ? -3 : 0);
			if (f >= m2 && f < mu + 2) c.drawImage(s.lb_mass, 0, f === m2 ? -3 : 0);
		});
		if (f >= sk + 4 && t === 0) c.drawImage(s.credit, 8, 440);
		glitch(c, f < a + 2 ? 0.5 : 0, f);
		if (f >= sec - 2) mosaic(c, (f - sec + 3) * 5);
		return;
	}
	// rewind: from the locked joint back to the resting one, then name the parts
	const b = at('labels_bone');
	const rw = easeInOut(prog(f, sec + 4, b - 2));
	const i = Math.round((1 - rw) * LOCKED); const pan = 62 * (1 - rw);
	section(c, s, i, pan);
	if (rw < 1) {
		if (blink(f)) c.drawImage(s.tg_rewind, 6, 84);
		glitch(c, 0.14 + 0.1 * (f % 3), f);
	}
	const ab = accents(beatmap, 'labels_bone', 4); const al = accents(beatmap, 'labels_soft', 2);
	['fossa', 'temporal', 'eminence', 'condyle'].forEach((n, k) => { if (f >= ab[k]) c.drawImage(s[`lb_${n}`], 0, f === ab[k] ? -3 : 0); });
	['disc', 'pteryg'].forEach((n, k) => { if (f >= al[k]) c.drawImage(s[`lb_${n}`], 0, f === al[k] ? -3 : 0); });
	slam(c, s.t_tmj, W / 2, 46, f, sec + 1, 2);
	if (f >= b) c.drawImage(s.t_sag, Math.round((W - s.t_sag.width) / 2), 76);
	mosaic(c, f - sec < 3 ? 11 - (f - sec) * 4 : 1);
};

/* 04 NORMAL VS DISLOCATED: the same joint twice, one frame above the other */
const panel = (c: Ctx, s: Sprites, y: number, i: number, pan: number, col: 'g' | 'r', head: string, deco: () => void, name?: string) => {
	c.save();
	c.translate(0, y);
	c.beginPath(); c.rect(3, 3, 264, 166); c.clip();
	c.translate(0, -174); // section rows 177..343 show through the window
	if (name) sect(c, s, name, pan); else section(c, s, i, pan);
	c.save(); c.translate(-Math.round(pan), 0); deco(); c.restore();
	c.restore();
	pip(c, s, head, 203, y + 95);
	c.drawImage(s[`panel_${col}`], 0, y);
};
const compare: Scene = (c, f, s) => {
	const n = at('normal'); const o = at('normal_open'); const k = at('normal_close');
	const d = at('dislocated'); const slip = at('condyle_slip'); const lk = at('condyle_lock'); const tx = at('dislocation_text');
	c.drawImage(s.tmj_bg, 0, 0);
	const split = easeOut(prog(f, d, d + 6));
	const [x, y] = f < tx ? shake(f, lk, 7, 9) : shake(f, tx, 4, 6);
	// normal cycle keeps looping so the comparison is always visible
	const period = Math.max(20, k - o) * 2; const ph = f < o ? 0 : ((f - o) % period) / period;
	const u = easeInOut(ph < 0.5 ? ph * 2 : 2 - ph * 2);
	const ni = Math.round(u * LAST_OPEN);
	if (f < d) {
		// full-screen physiological cycle first, then the picture splits in two
		section(c, s, ni, 12);
		c.save(); c.translate(-12, 0); c.drawImage(s.crest_g, 0, 0);
		if (f >= o && blink(f, 8, 6)) c.drawImage(ph < 0.5 ? s.arr_norm : s.arr_back, 0, 22);
		c.restore();
		slam(c, s.tg_normal, W / 2, 50, f, n + 1, 2);
		if (f >= k - 3) slam(c, s.tg_glides, W / 2, 80, f, k, 2);
		c.drawImage(s[`pipL_${Math.round(u * 8)}`], 158, 282);
		glitch(c, f < n + 2 ? 0.5 : 0, f);
		return;
	}
	const down = easeInOut(prog(f, tx - 6, tx - 1)); // make room for the title
	const y0 = Math.round(62 + 30 * down);
	panel(c, s, y0, ni, 12, 'g', String(Math.round(u * 4)), () => {
		c.drawImage(s.crest_g, 0, 0);
		if (blink(f, 8, 6)) c.drawImage(ph < 0.5 ? s.arr_norm : s.arr_back, 0, 8);
	});
	c.drawImage(s.tg_normal, 6, y0 + 6);
	if (f >= d) {
		const open = prog(f, d + 4, slip) * LAST_OPEN; const past = easeIn(prog(f, slip, lk)) * (LOCKED - LAST_OPEN);
		// once locked it keeps trying to close and is stopped by the eminence
		const di = Math.round(open + past); const try_ = f > lk + 8 ? [0, 1, 2, 2, 1, 0, 0, 0][Math.floor((f - lk) / 2) % 8] : 0; const pan = 58 * easeInOut(prog(f, d + 4, lk));
		const y1 = Math.round(H + (240 + 30 * down - H) * split);
		c.save(); c.translate(x, y);
		panel(c, s, y1, di, pan, 'r', f >= lk ? 'lock' : String(Math.round(prog(f, d + 4, slip) * 4)), () => {
			c.drawImage(s.crest_r, 0, 0);
			if (f >= slip && f < tx && blink(f, 8, 6)) c.drawImage(s.arr_disl, 0, 8);
		}, f >= lk ? `st_${try_}${Math.floor(f / 3) % 2}` : undefined);
		if (f >= lk) {
			c.save(); c.beginPath(); c.rect(3, y1 + 3, 264, 166); c.clip();
			if (f - lk < 6 || blink(f)) { c.translate(0, y1 - 174); brackets(c, s.bracket, `j_${LOCKED}`, pan, Math.max(0, 9 - (f - lk) * 3)); }
			c.restore();
		}
		c.drawImage(s.tg_disl, 6, y1 + 6);
		if (f >= lk) c.drawImage(s.tg_stuck, 6, y1 + 143);
		c.restore();
	}
	slam(c, s.t_ant, W / 2, 34, f, tx, 2); slam(c, s.t_dislo, W / 2, 68, f, accents(beatmap, 'dislocation_text', 2)[1], 2);
	glitch(c, f < d + 2 ? 0.45 : f === lk ? 0.4 : 0, f);
};

/* 05 WHY IT IS STUCK: bone in the way, then the muscle spasm that keeps it there */
const stuck: Scene = (c, f, s, end) => {
	const a = at('why_stuck'); const b = at('bone_block'); const m = at('spasm');
	if (f < m) {
		// the condyle climbs the front slope of the eminence, hits it and slides back, once per accent
		const k = f >= b ? (f - b) % 16 : -1;
		const i = k < 0 ? (f - a > 5 ? 1 : 0) : k < 3 ? 2 : k < 6 ? 1 : k > 11 ? 1 : 0;
		const [x, y] = shake(f, b, 6, 8);
		const z = 1.25 + 0.2 * easeInOut(prog(f, a, m)) + 1.2 * easeIn(prog(f, m - 5, m));
		camera(c, {cx: 142 + x, cy: 246 + y, z}, () => {
			sect(c, s, `st_${i}${Math.floor(f / 3) % 2}`, 62);
			c.save(); c.translate(-62, 0);
			if (blink(f, 6, 4) || f < b) c.drawImage(s.crest_r, 0, 0);
			c.restore();
		});
		slam(c, s['v2/tg_why'], W / 2, 50, f, a + 1, 2);
		if (f >= b) slam(c, s['v2/tg_bone'], W / 2, 82, f, b, 2);
		glitch(c, f < a + 2 ? 0.5 : 0, f);
		return;
	}
	const hit = bounceAge(f); // frames since the last strong bass hit: the muscles clench on it
	const n = hit < 4 ? 2 : hit < 8 ? 1 : 0;
	const z = 1.22 + (hit < 4 ? 0.05 : 0) - 0.12 * prog(f, m, end) + 0.6 * (1 - easeOut(prog(f, m, m + 5)));
	camera(c, {cx: 140, cy: 214, z, sy: 250}, () => {
		c.drawImage(s.tmj_bg, -20, 0);
		c.drawImage(s[`v2/sp_${n}`], hit < 6 && f % 2 ? 1 : 0, 0);
		if (hit < 9) { const up = -Math.min(6, hit); c.drawImage(s['v2/ar_up'], -4, up); c.drawImage(s['v2/ar_up2'], -44, up - 32); }
	});
	const [, w2] = accents(beatmap, 'spasm', 2);
	slam(c, s['v2/t_muscle'], W / 2, 42, f, m, 2); slam(c, s['v2/t_spasm'], W / 2, 94, f, w2, 2);
	if (f >= w2 + 8) mid(c, s['v2/tg_pull'], 420);
	glitch(c, f < m + 2 ? 0.4 : 0, f);
};
const bounceAge = (f: number) => {
	let a = 99;
	for (const o of beatmap.onsets ?? []) { const d = f - Math.round(o.t * NATIVE.fps); if (o.band === 'bass' && o.strength > 0.45 && d >= 0) a = Math.min(a, d); }
	return a;
};

/* 06 SEEK HELP: radiograph first, then pull out to the clinic */
const clinic: Scene = (c, f, s, end) => {
	const a = at('clinic'); const d = at('dont_force_text'); const u = at('urgent_care_text');
	const reach = easeInOut(prog(f, u, u + 14)); const t = easeInOut(prog(f, a + 5, a + 17));
	const push = easeInOut(prog(f, u + 8, end));
	camera(c, {cx: 70 + 65 * t - 20 * push, cy: 152 + 88 * t - 10 * push, z: 2.1 - 1.1 * t + 0.16 * push}, () => {
		c.drawImage(s.cl_bg, 0, 0);
		const bob = Math.round(Math.sin(f / 7));
		c.drawImage(s[(f - a) % 47 > 43 ? 'cl_doc2' : 'cl_doc'], 0, bob);
		c.drawImage(s.cl_chair, 0, 0);
		c.drawImage(s[(f - a) % 30 > 27 ? 'cl_pat3' : f < u ? 'cl_pat2' : 'cl_pat'], f < u && f % 4 < 2 ? 1 : 0, 0); // shivers until the doctor takes over
		c.drawImage(s.cl_arm, Math.round(16 * (1 - reach)), Math.round(26 * (1 - reach)) + (reach === 1 ? bob : 0));
	});
	if (f >= d - 3) {
		shade(c, 24, f >= u - 3 ? 88 : 66);
		const [x] = shake(f, d, 4, 6);
		slam(c, s.t_dont, W / 2 + x, 46, f, d, 2); slam(c, s.t_seek, W / 2, 73, f, u, 2);
	}
	mosaic(c, f - a < 4 ? 13 - (f - a) * 4 : 1);
};

/* 07 TREATMENT, the climax: clinic -> through the skin -> joint: down, back, home */
const twoShot = (c: Ctx, s: Sprites, pat: string, doc: string, lift = 0, dy = 0) => {
	c.drawImage(s.cl_bg, 0, 0);
	c.drawImage(s['v2/arm_f'], lift, lift + dy);
	c.drawImage(s[`v2/pat_${pat}`], 0, 0);
	c.drawImage(s[`v2/doc_${doc}`], Math.round(lift / 3), dy);
	c.drawImage(s['v2/arm_n'], lift, lift + dy);
};
const headPanel = (c: Ctx, s: Sprites, y: number, fn: () => void) => {
	c.save(); c.translate(0, y); c.beginPath(); c.rect(3, 3, 264, 166); c.clip(); fn(); c.restore();
	c.drawImage(s.panel_g, 0, y);
	c.drawImage(s['v2/tg_clin'], 6, y + 151);
};
const treat: Scene = (c, f, s) => {
	const a = at('reduction'); const v = at('hands_view'); const rl = at('relax'); const d = at('down'); const b = at('back'); const h = at('hold'); const home = at('condyle_home');
	if (f < v) {
		const reach = easeOut(prog(f, a + 3, a + 14));
		const out = easeIn(prog(f, v - 6, v));
		const pat = f < a + 9 ? 'b' : f < a + 20 ? 'a' : f < a + 25 ? 'c' : 'd'; const doc = f < a + 6 ? 'c' : f < a + 18 ? 'a' : 'b';
		camera(c, {cx: 135 - 45 * out, cy: 240 + 10 * out, z: 1.14 - 0.12 * easeOut(prog(f, a, a + 14)) + 1.3 * out}, () => twoShot(c, s, pat, doc, Math.round(46 * (1 - reach)), Math.round(Math.sin(f / 6))));
		if (out === 0) { shade(c, 20, 88); const [, w2] = accents(beatmap, 'reduction', 2); slam(c, s['v2/t_pro'], W / 2, 38, f, a, 2); slam(c, s['v2/t_red'], W / 2, 68, f, w2, 2); c.drawImage(s['v2/tg_clin'], 6, 458); }
		glitch(c, f < a + 2 ? 0.45 : 0, f);
		return;
	}
	if (f < d) {
		// the skin dissolves over the working hands; the spasm lets go
		const t = easeIn(prog(f, d - 7, d)); const n = f < rl - 4 ? 0 : f < rl ? 1 : f < rl + 4 ? 2 : 3;
		camera(c, {cx: 150 - 14 * t, cy: 262 - 14 * t, z: 1.3 - 0.18 * easeOut(prog(f, v, v + 6)) + 3.4 * t, sy: 262}, () => {
			c.drawImage(s.tmj_bg, -20, 0); c.drawImage(s.tmj_bg, 320, 0);
			c.drawImage(s[`v2/h_0${n > 1 ? 1 : 0}`], 0, 0);
			if (n > 1) dither(c, prog(f, rl - 1, rl + 6), (k) => k.drawImage(s['v2/h_04'], 0, -11));
			dither(c, 1 - prog(f, v + 3, v + 12), (k) => k.drawImage(s['v2/skin'], 0, 0), (x, y) => 1 - Math.min(1, Math.hypot(x - 126, y - 238) / 240));
		});
		if (t === 0) { if (f >= rl) slam(c, s['v2/tg_relax'], W / 2, 70, f, rl, 2); c.drawImage(s['v2/tg_clin'], 6, 458); }
		if (f >= d - 2) mosaic(c, (f - d + 3) * 5);
		return;
	}
	const p1 = smooth(prog(f, d + 2, b - 6)); const p2 = smooth(prog(f, b, h)); const p3 = easeIn(prog(f, home - 5, home));
	const i = f < b ? p1 * R_DOWN : f < home - 5 ? R_DOWN + p2 * (R_BACK - R_DOWN) : R_BACK + p3 * (R_HOME - R_BACK);
	const name = `r_${two(i)}`; const [jx] = J[name];
	const pan = 62 - 28 * p2 - 28 * p3; const held = f >= h && f < home - 5;
	const [x, y] = f >= home ? shake(f, home, 9, 11) : [0, 0];
	const zoom = 1 + 0.32 * easeInOut(prog(f, h - 6, home - 6)) - 0.32 * p3; // creeps in during the drum break
	if (f === home + 1) { c.fillStyle = '#fff0b8'; c.fillRect(0, 0, W, H); }
	c.save(); c.beginPath(); c.rect(0, 0, W, 306); c.clip();
	camera(c, {cx: jx - pan + (135 - (jx - pan)) * (1 - prog(zoom, 1, 1.32)), cy: 250, z: zoom, sx: 135 + x, sy: 206 + y}, () => {
		if (f !== home + 1) sect(c, s, name, pan); else c.drawImage(s[`v2/${name}`], -Math.round(pan), 0);
		c.save(); c.translate(-Math.round(pan), 0);
		c.drawImage(f >= home ? s.crest_g : s.crest_r, 0, 0);
		// breadcrumb trail of the condylar centre: down first, then back
		for (let k = 0; k <= Math.floor(i); k++) { const [px, py] = J[`r_${two(k)}`]; c.fillStyle = '#0d0b1e'; c.fillRect(Math.round(px) - 3, Math.round(py) - 3, 6, 6); c.fillStyle = k <= R_DOWN ? '#ffd166' : '#3ee06f'; c.fillRect(Math.round(px) - 2, Math.round(py) - 2, 4, 4); }
		if (f < b && blink(f, 10, 8)) c.drawImage(s['v2/ar_down'], 0, Math.round(((f - d) % 10) / 2));
		if (f >= b && f < h && blink(f, 10, 8)) c.drawImage(s['v2/ar_back'], -Math.round(((f - b) % 10) / 2), -14);
		c.restore();
		if (f >= home) brackets(c, s.bracket_g, name, pan, Math.max(0, 12 - (f - home) * 4));
	});
	c.restore(); c.fillStyle = '#0d0b1e'; c.fillRect(0, 306, W, H - 306);
	const q = f < b ? p1 * 4 : f < home - 5 ? 4 + p2 * 5 : f < home ? 9 + p3 * 3 : 12 + prog(f, home + 1, home + 7) * 3;
	headPanel(c, s, 304, () => {
		if (held) { // drum break: everybody holds their breath
			c.save(); c.translate(0, -98); twoShot(c, s, 'b', 'd', 0, 0); c.restore();
			c.drawImage(s.cat_awake, 0, 0, s.cat_awake.width, s.cat_awake.height, 134, 100, s.cat_awake.width, s.cat_awake.height);
		} else { c.drawImage(s.tmj_bg, 0, -150); c.drawImage(s[`v2/h_${two(q)}`], -58, -222); }
	});
	if (f < b) slam(c, s['v2/t_down'], W / 2, 38, f, d, 2);
	else if (f < h) slam(c, s['v2/t_back'], W / 2, 38, f, b, 2);
	else if (f >= home) slam(c, s['v2/tg_place'], W / 2, 46, f, home, 2);
	if (f < h) c.drawImage(s[f < b ? 'v2/tg_step1' : 'v2/tg_step2'], 12, 26);
	mosaic(c, f - d < 3 ? 11 - (f - d) * 4 : 1);
};

/* 08 UNLOCKED */
const unlocked: Scene = (c, f, s) => {
	const u = at('unlocked_text'); const k = f - u; const [, w2] = accents(beatmap, 'unlocked_text', 2);
	const pose = k < 4 ? 'close_closed' : k < 9 ? 'v2/close_relief' : k < 20 ? 'close_smile' : 'close_happy';
	const [x, y] = shake(f, u, 5, 7);
	camera(c, {cx: 135 + x, cy: 270 + y, z: 1.25 - 0.25 * easeOut(prog(f, u, u + 9)), sy: 270}, () => { c.drawImage(s.close_bg, 0, 0); c.drawImage(s[pose], 10, 104 + (k >= 9 && k < 14 ? 3 : 0)); });
	slam(c, s.t_jaw_g, W / 2, 50, f, u, 2); slam(c, s.t_unlocked, W / 2, 103, f, w2, 2);
};

/* 09 AFTERCARE, then the punchline: he stops his own yawn, the cat does not */
const care: Scene = (c, f, s) => {
	const a = at('aftercare'); const y = at('fist');
	if (f < y) {
		c.drawImage(s.tmj_bg, 0, 0);
		slam(c, s['v2/t_after'], W / 2, 52, f, a, 2);
		(['soft', 'check', 'yawn'] as const).forEach((n, i) => {
			const t0 = at(`care_${n}`); const t = easeIn(prog(f, t0 - 4, t0)); if (f < t0 - 3) return;
			const cy = 92 + i * 104; const dx = Math.round((i % 2 ? 1 : -1) * 270 * (1 - t));
			c.drawImage(s[`v2/card_${n}${Math.floor(Math.max(0, f - t0) / 9) % 2}`], 14 + dx, cy);
			const im = s[`v2/t_${n}`]; c.drawImage(im, 118 + dx, Math.round(cy + 44 - im.height / 2));
		});
		if (f >= at('care_yawn') + 12) mid(c, s['v2/tg_follow'], 420);
		glitch(c, f < a + 2 ? 0.4 : 0, f);
		return;
	}
	const k = f - y; const up = easeOut(prog(f, y + 2, y + 7));
	camera(c, {cx: 135, cy: 270, z: 1.1 - 0.1 * easeOut(prog(f, y, y + 6)), sy: 270}, () => {
		c.drawImage(s.close_bg, 0, 0); c.drawImage(s[k < 7 ? 'v2/close_hold0' : k < 16 ? 'v2/close_hold1' : 'v2/close_wink'], 10 + (k >= 7 && k < 16 && k % 2 ? 1 : 0), 104 - (k >= 7 ? 2 : 0));
		c.drawImage(s['v2/fist'], 70, Math.round(500 - 142 * up));
	});
	glitch(c, k < 2 ? 0.4 : 0, f);
};

/* 10 LOOP: the cat yawns; the last frame flows into frame 0 */
const loop: Scene = (c, f, s, end) => {
	const p = (f - at('loop')) / (end - at('loop'));
	const z = 1.7 - 0.7 * easeInOut(prog(p, 0, 0.6));
	const head = p > 0.86 ? 0 : p > 0.78 ? 'blink' : p > 0.24 ? 'side' : 'smile';
	const cat = p > 0.88 ? 'cat_sleep' : p > 0.12 && p < 0.76 ? 'cat_yawn' : 'cat_awake';
	camera(c, {cx: 135 + 60 * (z - 1), cy: 240 + 70 * (z - 1), z}, () => room(c, s, {head, arm: 0, cat}));
	dither(c, 1 - prog(f, at('loop'), at('loop') + 4), (k) => { k.drawImage(s.close_bg, 0, 0); k.drawImage(s['v2/close_wink'], 10, 102); k.drawImage(s['v2/fist'], 70, 358); });
};

const SCENES: [string, Scene][] = [['', yawn], ['mirror', mirror], ['profile', anatomy], ['normal', compare], ['why_stuck', stuck], ['clinic', clinic], ['reduction', treat], ['unlocked_text', unlocked], ['aftercare', care], ['loop', loop]];
const STARTS = SCENES.map(([n]) => (n ? at(n) : 0));
const film = (c: Ctx, f: number, s: Sprites) => {
	let i = SCENES.length - 1;
	while (f < STARTS[i]) i--;
	SCENES[i][1](c, f, s, STARTS[i + 1] ?? V2_FRAMES);
	const b = f >= at('labels_bone') && f < at('hold') ? bounce(beatmap, f) : 0;
	if (b) { c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(c.canvas, 0, b); }
};

export const FilmV2: React.FC = () => (
	<>
		<PixelStage dir="ep01" names={NAMES} paint={film} />
		{beatmap.source ? <Audio src={staticFile(`audio/${beatmap.source}`)} trimBefore={Math.round((beatmap.start ?? 0) * NATIVE.fps)} volume={(f) => Math.min(1, (f + 1) / 3, (V2_FRAMES - f) / 12)} /> : null}
	</>
);
