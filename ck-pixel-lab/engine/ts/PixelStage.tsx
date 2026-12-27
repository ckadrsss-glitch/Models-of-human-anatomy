import {useLayoutEffect, useRef, useState, useEffect} from 'react';
import {AbsoluteFill, continueRender, delayRender, cancelRender, staticFile, useCurrentFrame} from 'remotion';

/** Native raster of every CK PIXEL ENGINE episode. The stage is upscaled x4 with nearest-neighbour. */
export const NATIVE = {width: 270, height: 480, scale: 4, fps: 30} as const;

export type Sprites = Record<string, HTMLImageElement>;
export type Ctx = CanvasRenderingContext2D;
export type Paint = (ctx: Ctx, frame: number, sprites: Sprites) => void;

const cache = new Map<string, Promise<HTMLImageElement>>();
const load = (src: string) => {
	const hit = cache.get(src);
	if (hit) return hit;
	const p = new Promise<HTMLImageElement>((res, rej) => {
		const im = new Image();
		im.onload = () => res(im);
		im.onerror = () => rej(new Error(`Sprite missing: ${src}`));
		im.src = src;
	});
	cache.set(src, p);
	return p;
};

/** Everything is painted on one 270x480 canvas, so camera moves can never produce sub-pixel "mixels". */
export const PixelStage: React.FC<{dir: string; names: readonly string[]; paint: Paint}> = ({dir, names, paint}) => {
	const frame = useCurrentFrame();
	const ref = useRef<HTMLCanvasElement>(null);
	const [sprites, setSprites] = useState<Sprites | null>(null);
	const [handle] = useState(() => delayRender('CK sprites'));

	useEffect(() => {
		Promise.all(names.map(async (n) => [n, await load(staticFile(`${dir}/${n}.png`))] as const))
			.then((e) => setSprites(Object.fromEntries(e)))
			.catch(cancelRender);
	}, [dir, names]);

	useLayoutEffect(() => {
		const ctx = ref.current?.getContext('2d', {willReadFrequently: true});
		if (!sprites || !ctx) return;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.imageSmoothingEnabled = false;
		ctx.clearRect(0, 0, NATIVE.width, NATIVE.height);
		paint(ctx, frame, sprites);
		continueRender(handle);
	}, [sprites, frame, paint, handle]);

	return (
		<AbsoluteFill style={{backgroundColor: '#0d0b1e'}}>
			<canvas
				ref={ref}
				width={NATIVE.width}
				height={NATIVE.height}
				style={{width: NATIVE.width * NATIVE.scale, height: NATIVE.height * NATIVE.scale, imageRendering: 'pixelated'}}
			/>
		</AbsoluteFill>
	);
};
