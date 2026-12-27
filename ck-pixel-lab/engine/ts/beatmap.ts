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
/** Cue name -> frame. Throws on a missing cue so an event can never silently fall off the music. */
export const cueSheet = (b: Beatmap, fps: number) => (name: string) => {
	const t = b.cues[name];
	if (t === undefined) throw new Error(`Cue "${name}" is not in the beatmap`);
	return Math.round(t * fps);
};
