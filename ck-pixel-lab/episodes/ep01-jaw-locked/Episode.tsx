import {useCallback} from 'react';
import {type Beatmap, cueSheet} from '../../engine/ts/beatmap';
import {camera, dither, easeIn, easeInOut, easeOut, glitch, mosaic, prog, shade, shake, slam} from '../../engine/ts/fx';
import {type Ctx, NATIVE, PixelStage, type Sprites} from '../../engine/ts/PixelStage';
import beatmap from './beatmap.animatic.json';
import tmj from '../../public/ep01/tmj.json';

const {width: W, height: H} = NATIVE;
export const TMJ_N = tmj.length;
export const LAST_OPEN = 7; // tmj_07 = physiological maximum opening, TMJ_N-1 = dislocated
export const seq = (p: string, n: number, pad = 0) => Array.from({length: n}, (_, i) => `${p}${String(i).padStart(pad, '0')}`);
export const SPRITES = [
	'room_bg', 'room_couch', ...seq('body_', 7), 'room_arm', 'room_fg', 'cat_sleep', 'cat_awake', ...seq('headS_', 9),
	...['yawn0', 'yawn1', 'yawn2', 'strain', 'half', 'wide', 'left', 'right', 'down'].map((n) => `close_${n}`),
	'close_bg', 'burst', 't_jaw', 't_locked', 'prof_skin', 'prof_muscle', 'prof_bone',
	'tmj_bg', ...seq('tmj_', TMJ_N, 2), 'tmj_labels', 't_tmj', 't_sag', 't_replay', 'bracket',
	'cl_bg', 'cl_doc', 'cl_chair', 'cl_pat', 'cl_arm', 't_dont', 't_seek',
];

/* ---------- scene painters (world space, 1 unit = 1 native px) ---------- */
export const room = (c: Ctx, s: Sprites, o: {head: number | string; breath?: number; cat?: string; arm?: number}) => {
	const b = o.breath ?? 0;
	c.drawImage(s.room_bg, 0, 0);
	c.drawImage(s.room_couch, 0, 0);
	c.drawImage(s[o.cat ?? 'cat_sleep'], 176, 290);
	c.drawImage(s[`body_${o.arm ?? 5}`], 0, 0);
	c.drawImage(s[`headS_${o.head}`], 70, 140 - b);
	c.drawImage(s.room_arm, 0, 0);
	c.drawImage(s.room_fg, 0, 0);
};
export const close = (c: Ctx, s: Sprites, pose: string, bg = 'close_bg', dx = 0, dy = 0) => {
	c.drawImage(s[bg], 0, 0);
	c.drawImage(s[`close_${pose}`], 10 + dx, 104 + dy);
};
export const profile = (c: Ctx, s: Sprites, skin: number, muscle: number) => {
	c.drawImage(s.tmj_bg, 0, 0);
	c.drawImage(s.prof_bone, 0, 0);
	// tissue peels outward from the joint
	const from = (x: number, y: number) => Math.min(1, Math.hypot(x - 118, y - 238) / 230);
	const wipe = (amt: number, im: HTMLImageElement) => dither(c, amt, (k) => k.drawImage(im, 0, 0), (x, y) => 1 - from(x, y));
	wipe(muscle, s.prof_muscle);
	wipe(skin, s.prof_skin);
};
export const section = (c: Ctx, s: Sprites, i: number, panX: number) => {
	c.drawImage(s.tmj_bg, -Math.round(panX * 0.3), 0);
	c.drawImage(s.tmj_bg, -Math.round(panX * 0.3) + 340, 0);
	c.drawImage(s[`tmj_${String(i).padStart(2, '0')}`], -Math.round(panX), 0);
};
export const bracket = (c: Ctx, s: Sprites, i: number, panX: number, grow = 0) => {
	const [x, y] = tmj[i];
	const im = s.bracket;
	c.drawImage(im, Math.round(x - panX - im.width / 2 - grow), Math.round(y - im.height / 2 - grow), im.width + grow * 2, im.height + grow * 2);
};
export const lockedTitle = (c: Ctx, s: Sprites, f: number, hit: number, gap: number) => {
	slam(c, s.t_jaw, W / 2, 50, f, hit);
	slam(c, s.t_locked, W / 2, 107, f, hit + gap);
};

/* ---------- 5 s animatic: hook -> panic -> inside the joint ---------- */
const at = cueSheet(beatmap as Beatmap, NATIVE.fps);
const animatic = (c: Ctx, f: number, s: Sprites) => {
	const K = {lock: at('lock'), eyes: at('eyes_open'), prof: at('profile'), sec: at('section'), zoom: at('zoom_face')};
	if (f < K.zoom + 5) {
		const j = easeInOut(prog(f, at('yawn'), K.zoom - 3));
		const z = 1 + 0.12 * easeInOut(prog(f, 0, K.zoom)) + 1.15 * easeIn(prog(f, K.zoom, K.zoom + 5));
		camera(c, {cx: 135, cy: 240 - 12 * prog(f, 0, K.zoom), z, sy: 240}, () =>
			room(c, s, {head: Math.round(j * 8), arm: Math.round(easeInOut(prog(f, at('yawn') + 2, K.zoom - 6)) * 6), breath: Math.round(3 * Math.sin(j * Math.PI * 0.9)), cat: 'cat_sleep'}));
		glitch(c, f >= K.zoom + 3 ? 0.35 : 0, f);
	} else if (f < K.lock) {
		const strain = f >= at('strain');
		const pose = strain ? 'strain' : ['yawn0', 'yawn1', 'yawn2', 'yawn1'][Math.min(3, Math.floor((f - K.zoom - 5) / 2))];
		camera(c, {cx: W / 2, cy: H / 2, z: 1.12 - 0.12 * easeOut(prog(f, K.zoom + 5, K.zoom + 9))}, () => close(c, s, pose, 'close_bg', strain ? (f % 2 ? 1 : -1) : 0));
	} else if (f < K.eyes) {
		// freeze frame: the drawing holds, only the lettering and the impact move
		const [x, y] = shake(f, K.lock, 7, 9);
		c.translate(x, y);
		if (f - K.lock === 1) { c.fillStyle = '#fff0b8'; c.fillRect(-9, -9, W + 18, H + 18); c.drawImage(s.close_yawn2, 10, 104); }
		else close(c, s, 'yawn2', 'burst');
		lockedTitle(c, s, f, at('locked_text') - 3, 3);
		c.setTransform(1, 0, 0, 1, 0, 0);
	} else if (f < K.prof) {
		const pose = f >= at('look_down') ? 'down' : f >= at('look_right') ? 'right' : f >= at('look_left') ? 'left' : f < K.eyes + 2 ? 'half' : 'wide';
		const [x, y] = shake(f, K.eyes + 2, 3, 5);
		const z = 1 + 0.9 * easeIn(prog(f, K.prof - 4, K.prof));
		camera(c, {cx: 135 + 45 * easeIn(prog(f, K.prof - 4, K.prof)), cy: 266, z, sy: 266}, () => close(c, s, pose, 'close_bg', x, y));
		glitch(c, f >= K.prof - 2 ? 0.55 : f === K.eyes ? 0.5 : 0, f);
	} else if (f < K.sec) {
		const d = at('dive');
		const t = easeIn(prog(f, d, K.sec));
		const z = 1.15 - 0.15 * easeOut(prog(f, K.prof, K.prof + 4)) + 4.2 * t;
		camera(c, {cx: 135 - 9 * t, cy: 240 - 4 * t, z}, () =>
			profile(c, s, 1 - prog(f, at('peel_skin'), at('peel_skin') + 7), 1 - prog(f, at('peel_muscle'), at('peel_muscle') + 6)));
		glitch(c, f < K.prof + 2 ? 0.5 : 0, f);
		if (f >= K.sec - 2) mosaic(c, (f - K.sec + 3) * 5);
	} else {
		const a = at('condyle_move'); const b = at('condyle_lock');
		const u = prog(f, a, b);
		const i = Math.min(TMJ_N - 1, u < 0.62 ? Math.round((u / 0.62) * LAST_OPEN) : u < 0.8 ? LAST_OPEN : LAST_OPEN + Math.round(((u - 0.8) / 0.2) * (TMJ_N - 1 - LAST_OPEN)));
		const pan = 62 * easeInOut(prog(f, a + 4, b + 1));
		const [x, y] = shake(f, b, 6, 7);
		c.translate(x, y);
		section(c, s, i, pan);
		if (f >= b && (f - b < 4 || (f - b) % 6 < 4)) bracket(c, s, TMJ_N - 1, pan, Math.max(0, 8 - (f - b) * 3));
		slam(c, s.t_tmj, W / 2, 50, f, K.sec + 1, 2);
		c.setTransform(1, 0, 0, 1, 0, 0);
		if (f < b && Math.floor(f / 4) % 2 === 0) c.drawImage(s.t_replay, 8, 82);
		mosaic(c, f - K.sec < 3 ? 11 - (f - K.sec) * 4 : 1);
	}
};

export const Animatic: React.FC = () => <PixelStage dir="ep01" names={SPRITES} paint={animatic} />;

/* ---------- style-approval keyframes ---------- */
export const KEYFRAMES = ['1-character', '2-jaw-locked', '3-anatomy', '4-clinic'] as const;
const stills: Record<string, (c: Ctx, s: Sprites) => void> = {
	'1-character': (c, s) => room(c, s, {head: 8}),
	'2-jaw-locked': (c, s) => { close(c, s, 'wide', 'burst'); lockedTitle(c, s, 99, 0, 0); },
	'3-anatomy': (c, s) => { section(c, s, 0, 0); c.drawImage(s.tmj_labels, 0, 0); slam(c, s.t_tmj, W / 2, 46, 99, 0); c.drawImage(s.t_sag, Math.round((W - s.t_sag.width) / 2), 78); },
	'4-clinic': (c, s) => {
		for (const n of ['cl_bg', 'cl_doc', 'cl_chair', 'cl_pat', 'cl_arm']) c.drawImage(s[n], 0, 0);
		shade(c, 24, 88);
		slam(c, s.t_dont, W / 2, 46, 99, 0); slam(c, s.t_seek, W / 2, 73, 99, 0);
	},
};
export const Keyframe: React.FC<{name: string}> = ({name}) => {
	const paint = useCallback((c: Ctx, _f: number, s: Sprites) => stills[name](c, s), [name]);
	return <PixelStage dir="ep01" names={SPRITES} paint={paint} />;
};
