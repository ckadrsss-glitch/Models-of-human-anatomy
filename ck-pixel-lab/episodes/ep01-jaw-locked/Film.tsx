import {Audio} from '@remotion/media';
import {staticFile} from 'remotion';
import {accents, type Beatmap, bounce, cueSheet} from '../../engine/ts/beatmap';
import {camera, dither, easeIn, easeInOut, easeOut, glitch, mosaic, prog, shade, shake, slam} from '../../engine/ts/fx';
import {type Ctx, NATIVE, PixelStage, type Sprites} from '../../engine/ts/PixelStage';
import tmj from '../../public/ep01/tmj.json';
import raw from './beatmap.json';
import {bracket, close, LAST_OPEN, lockedTitle, profile, room, section, seq, SPRITES, TMJ_N} from './Episode';

const beatmap = raw as Beatmap;
export const FILM_FRAMES = Math.round(beatmap.duration * NATIVE.fps);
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
] as const;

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
	const pose = f >= q + 14 ? 'cry' : f >= q ? 'wide' : trying ? (Math.floor((f - t) / 4) % 2 ? 'down' : 'try_') : f >= at('look_down') ? 'down' : f >= at('look_right') ? 'right' : f < a + 7 ? 'wide' : 'left';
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
const panel = (c: Ctx, s: Sprites, y: number, i: number, pan: number, col: 'g' | 'r', head: string, deco: () => void) => {
	c.save();
	c.translate(0, y);
	c.beginPath(); c.rect(3, 3, 264, 166); c.clip();
	c.translate(0, -174); // section rows 177..343 show through the window
	section(c, s, i, pan);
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
		const push = f > lk + 8 && f % 14 < 3 ? -1 : 0;
		const di = Math.round(open + past); const pan = 58 * easeInOut(prog(f, d + 4, lk));
		const y1 = Math.round(H + (240 + 30 * down - H) * split);
		c.save(); c.translate(x, y);
		panel(c, s, y1, di, pan + push, 'r', f >= lk ? 'lock' : String(Math.round(prog(f, d + 4, slip) * 4)), () => {
			c.drawImage(s.crest_r, 0, 0);
			if (f >= slip && f < tx && blink(f, 8, 6)) c.drawImage(s.arr_disl, 0, 8);
		});
		if (f >= lk) {
			c.save(); c.beginPath(); c.rect(3, y1 + 3, 264, 166); c.clip();
			if (f - lk < 6 || blink(f)) { c.translate(0, y1 - 174); bracket(c, s, LOCKED, pan, Math.max(0, 9 - (f - lk) * 3)); }
			c.restore();
		}
		c.drawImage(s.tg_disl, 6, y1 + 6);
		if (f >= lk) c.drawImage(s.tg_stuck, 6, y1 + 143);
		c.restore();
	}
	slam(c, s.t_ant, W / 2, 34, f, tx, 2); slam(c, s.t_dislo, W / 2, 68, f, accents(beatmap, 'dislocation_text', 2)[1], 2);
	glitch(c, f < d + 2 ? 0.45 : f === lk ? 0.4 : 0, f);
};

/* 05 SEEK HELP: assessment only */
const clinic: Scene = (c, f, s, end) => {
	const a = at('clinic'); const d = at('dont_force_text'); const u = at('urgent_care_text');
	const reach = easeInOut(prog(f, a + 5, a + 19));
	const z = 1.18 - 0.18 * easeOut(prog(f, a, d));
	camera(c, {cx: 135 + 10 * (z - 1), cy: 240, z}, () => {
		c.drawImage(s.cl_bg, 0, 0);
		const bob = Math.round(Math.sin(f / 12));
		c.drawImage(s[(f - a) % 47 > 43 ? 'cl_doc2' : 'cl_doc'], 0, bob);
		c.drawImage(s.cl_chair, 0, 0);
		c.drawImage(s[(f - a) % 34 > 31 ? 'cl_pat3' : (f - a) % 60 > 36 ? 'cl_pat2' : 'cl_pat'], 0, 0);
		c.drawImage(s.cl_arm, Math.round(16 * (1 - reach)), Math.round(26 * (1 - reach)) + (reach === 1 ? bob : 0));
	});
	if (f >= d - 3) {
		shade(c, 24, f >= u - 3 ? 88 : 66);
		const [x] = shake(f, d, 4, 6);
		slam(c, s.t_dont, W / 2 + x, 46, f, d, 2); slam(c, s.t_seek, W / 2, 73, f, u, 2);
	}
	mosaic(c, f - a < 4 ? 13 - (f - a) * 4 : f >= end - 3 ? 4 + (f - end + 3) * 4 : 1);
};

/* 06 RECOVERY */
const recovery: Scene = (c, f, s) => {
	const a = at('recovery'); const h = at('condyle_home'); const u = at('unlocked_text');
	if (f < u - 5) {
		const t = easeInOut(prog(f, a + 4, h)); const pan = 62 * (1 - t) + 4 * t;
		section(c, s, Math.round((1 - t) * LOCKED), pan);
		c.save(); c.translate(-Math.round(pan), 0); if (f < h) c.drawImage(s.arr_home, 0, 18); else c.drawImage(s.crest_g, 0, 0); c.restore();
		if (f >= h) { const g = Math.max(0, 9 - (f - h) * 3); const [x, y] = tmj[0]; const im = s.bracket_g; c.drawImage(im, Math.round(x - pan - 42 - g), Math.round(y - 38 - g), im.width + g * 2, im.height + g * 2); c.drawImage(s.tg_home, Math.round((W - s.tg_home.width) / 2), 62); }
		c.drawImage(s.tg_after, Math.round((W - s.tg_after.width) / 2), 34);
		c.drawImage(s[`pipL_${f >= h ? 0 : Math.round((1 - t) * 8)}`], 158, 300);
		mosaic(c, f - a < 4 ? 13 - (f - a) * 4 : 1);
	} else {
		const k = f - u; // the mouth closes on the accent
		const pose = k < -2 ? 'ease2' : k < 0 ? 'ease1' : k < 13 ? 'closed' : k < 26 ? 'smile' : 'happy';
		const [x, y] = shake(f, u, 5, 7);
		close(c, s, pose, 'close_bg', x, y + (k >= 13 && k < 19 ? 2 : 0));
		slam(c, s.t_jaw_g, W / 2, 50, f, u, 2); slam(c, s.t_unlocked, W / 2, 103, f, u, 2);
	}
};

/* 07 LOOP: the cat yawns; last frame flows into frame 0 */
const loop: Scene = (c, f, s, end) => {
	const a = at('loop'); const L = end - a;
	const p = (f - a) / L;
	const z = 1.5 - 0.5 * easeInOut(prog(p, 0, 0.45));
	const head = p > 0.8 ? 0 : p > 0.74 ? 'blink' : p > 0.36 ? 'side' : 'smile';
	const cat = p > 0.78 || p < 0.16 ? 'cat_sleep' : p > 0.3 && p < 0.66 ? 'cat_yawn' : 'cat_awake';
	camera(c, {cx: 135 + 30 * (z - 1), cy: 240 + 50 * (z - 1), z}, () => room(c, s, {head, arm: 0, cat}));
	dither(c, 1 - prog(f, a, a + 5), (k) => close(k, s, 'happy'));
};

const SCENES: [string, Scene][] = [['', yawn], ['mirror', mirror], ['profile', anatomy], ['normal', compare], ['clinic', clinic], ['recovery', recovery], ['loop', loop]];
const STARTS = SCENES.map(([n]) => (n ? at(n) : 0));
const film = (c: Ctx, f: number, s: Sprites) => {
	let i = SCENES.length - 1;
	while (f < STARTS[i]) i--;
	SCENES[i][1](c, f, s, STARTS[i + 1] ?? FILM_FRAMES);
	const b = f >= at('labels_bone') && f < at('recovery') ? bounce(beatmap, f) : 0;
	if (b) { c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(c.canvas, 0, b); }
};

export const Film: React.FC = () => (
	<>
		<PixelStage dir="ep01" names={NAMES} paint={film} />
		{beatmap.source ? <Audio src={staticFile(`audio/${beatmap.source}`)} trimBefore={Math.round((beatmap.start ?? 0) * NATIVE.fps)} volume={(f) => Math.min(1, (f + 1) / 3, (FILM_FRAMES - f) / 12)} /> : null}
	</>
);
