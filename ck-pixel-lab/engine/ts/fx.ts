import {NATIVE, type Ctx} from './PixelStage';
const {width: W, height: H} = NATIVE;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

/** Deterministic hash noise in 0..1. */
export const rnd = (n: number) => {
	const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
	return x - Math.floor(x);
};
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** 0..1 progress of `frame` between a and b. */
export const prog = (frame: number, a: number, b: number) => clamp((frame - a) / (b - a));
export const easeOut = (t: number) => 1 - (1 - t) ** 3;
export const easeIn = (t: number) => t ** 3;
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
/** Overshooting pop for lettering, quantised to whole pixels by the caller. */
export const pop = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

const scratch: HTMLCanvasElement[] = [];
const layer = (i: number) => {
	scratch[i] ??= Object.assign(document.createElement('canvas'), {width: W, height: H});
	const c = scratch[i].getContext('2d', {willReadFrequently: true})!;
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.imageSmoothingEnabled = false;
	c.clearRect(0, 0, W, H);
	return c;
};

/** Draw `fn` through a camera: world point (cx,cy) lands on screen point (sx,sy) at zoom z. */
export const camera = (ctx: Ctx, cam: {cx: number; cy: number; z: number; sx?: number; sy?: number}, fn: () => void) => {
	const {cx, cy, z, sx = W / 2, sy = H / 2} = cam;
	ctx.save();
	ctx.imageSmoothingEnabled = false;
	ctx.setTransform(z, 0, 0, z, Math.round(sx - cx * z), Math.round(sy - cy * z));
	fn();
	ctx.restore();
};

/** Ordered-dither dissolve. amount 0 = invisible, 1 = solid. `mask` may bias the threshold per pixel (e.g. radial reveal). */
export const dither = (ctx: Ctx, amount: number, fn: (c: Ctx) => void, mask?: (x: number, y: number) => number) => {
	if (amount <= 0) return;
	const c = layer(0);
	fn(c);
	if (amount < 1) {
		const d = c.getImageData(0, 0, W, H);
		for (let y = 0; y < H; y++)
			for (let x = 0; x < W; x++) {
				const a = mask ? clamp(amount * 2 - mask(x, y)) : amount;
				if (a <= BAYER[(y & 3) * 4 + (x & 3)]) d.data[(y * W + x) * 4 + 3] = 0;
			}
		c.setTransform(1, 0, 0, 1, 0, 0);
		c.putImageData(d, 0, 0);
	}
	ctx.drawImage(c.canvas, 0, 0);
};

/** Row-shift + channel-block glitch; colours come from the frame itself, so the palette holds. */
export const glitch = (ctx: Ctx, strength: number, seed: number) => {
	if (strength <= 0) return;
	const c = layer(1);
	c.drawImage(ctx.canvas, 0, 0);
	for (let y = 0, i = 0; y < H; i++) {
		const h = 3 + Math.floor(rnd(seed * 31 + i) * 22);
		const r = rnd(seed * 17 + i * 3);
		if (r < strength) {
			const dx = Math.round((rnd(seed * 7 + i * 5) - 0.5) * 90 * strength);
			ctx.drawImage(c.canvas, 0, y, W, h, dx, y, W, h);
			ctx.drawImage(c.canvas, 0, y, W, h, dx - Math.sign(dx) * W, y, W, h);
			if (r < strength * 0.3) {
				ctx.fillStyle = r < strength * 0.15 ? '#ff3b4e' : '#2ec4c9';
				ctx.fillRect(Math.floor(rnd(i + seed) * W), y, 20 + Math.floor(rnd(i * 9 + seed) * 70), 2);
			}
		}
		y += h;
	}
};

/** Mosaic transition: block size in native pixels. */
export const mosaic = (ctx: Ctx, size: number) => {
	const s = Math.round(size);
	if (s <= 1) return;
	const c = layer(1);
	c.drawImage(ctx.canvas, 0, 0, W, H, 0, 0, Math.ceil(W / s), Math.ceil(H / s));
	ctx.drawImage(c.canvas, 0, 0, Math.ceil(W / s), Math.ceil(H / s), 0, 0, Math.ceil(W / s) * s, Math.ceil(H / s) * s);
};

/** Decaying integer camera shake. */
export const shake = (frame: number, hit: number, amp: number, len: number) => {
	const t = frame - hit;
	if (t < 0 || t >= len) return [0, 0] as const;
	const a = amp * (1 - t / len);
	return [Math.round((rnd(frame) - 0.5) * 2 * a), Math.round((rnd(frame + 99) - 0.5) * 2 * a)] as const;
};

/** Centred lettering slam: flies in for 3 frames and lands exactly on `hit`. */
export const slam = (ctx: Ctx, im: HTMLImageElement, x: number, y: number, frame: number, hit: number, from = 3) => {
	if (frame < hit - 3) return;
	const z = Math.max(1, Math.round((from - (from - 1) * easeIn(prog(frame, hit - 4, hit))) * 4) / 4);
	ctx.drawImage(im, Math.round(x - (im.width * z) / 2), Math.round(y - (im.height * z) / 2), Math.round(im.width * z), Math.round(im.height * z));
};

/** Dithered drop shade under captions keeps them legible over busy art. */
export const shade = (ctx: Ctx, y0: number, y1: number) =>
	dither(ctx, 0.55, (c) => {
		c.fillStyle = '#0d0b1e';
		c.fillRect(0, y0, W, y1 - y0);
	});
