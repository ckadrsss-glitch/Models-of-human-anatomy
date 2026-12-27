/** beatmap.json contract shared by tools/analyze_audio.py and every episode. Times are seconds from the start of the edit. */
export type Beatmap = {
	source: string | null; // null = visual prototype, timing is NOT musical
	start?: number; // offset into the audio file
	fps: number;
	duration: number;
	cues: Record<string, number>;
	onsets?: {t: number; strength: number; band: 'bass' | 'full'}[];
	transitions?: number[];
	tempo_estimate?: number | null;
};
/** Frames of `n` real accents starting at a cue, at least `gap` s apart, so staggered lettering also lands on the music. */
export const accents = (b: Beatmap, cue: string, n: number, gap = 0.25) => {
	const out = [b.cues[cue]];
	for (const o of b.onsets ?? []) if (out.length < n && o.t >= out[out.length - 1] + gap) out.push(o.t);
	while (out.length < n) out.push(out[out.length - 1] + gap); // silent prototype
	return out.map((t) => Math.round(t * b.fps));
};
/** 2-1-0 px bounce on strong bass hits. */
export const bounce = (b: Beatmap, frame: number) => {
	for (const o of b.onsets ?? []) {
		const d = frame - Math.round(o.t * b.fps);
		if (o.band === 'bass' && o.strength > 0.45 && d >= 0 && d < 3) return 3 - d;
	}
	return 0;
};
/** Cue name -> frame. Throws on a missing cue so an event can never silently fall off the music. */
export const cueSheet = (b: Beatmap, fps: number) => (name: string) => {
	const t = b.cues[name];
	if (t === undefined) throw new Error(`Cue "${name}" is not in the beatmap`);
	return Math.round(t * fps);
};
