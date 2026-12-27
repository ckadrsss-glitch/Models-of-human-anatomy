import {Composition, Folder, Still} from 'remotion';
import {NATIVE} from '../engine/ts/PixelStage';
import {FILM_FRAMES, Film} from './ep01-jaw-locked/Film';
import {FilmV2, V2_FRAMES} from './ep01-jaw-locked/v2/FilmV2';
import {Animatic, KEYFRAMES, Keyframe} from './ep01-jaw-locked/Episode';
const size = {width: NATIVE.width * NATIVE.scale, height: NATIVE.height * NATIVE.scale};
export const Root: React.FC = () => (
	<Folder name="EP01-JAW-LOCKED">
		<Composition id="EP01-Film" component={Film} durationInFrames={FILM_FRAMES} fps={NATIVE.fps} {...size} />
		<Composition id="EP01-Film-V2" component={FilmV2} durationInFrames={V2_FRAMES} fps={NATIVE.fps} {...size} />
		<Composition id="EP01-Animatic" component={Animatic} durationInFrames={5 * NATIVE.fps} fps={NATIVE.fps} {...size} />
		{KEYFRAMES.map((k) => (
			<Still key={k} id={`EP01-KF-${k}`} component={Keyframe} defaultProps={{name: k}} {...size} />
		))}
	</Folder>
);
