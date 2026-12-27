# CK GNATHOLOGY — PIXEL LAB

Vertical medical cartoons as an 8-bit-inspired retro game. **EP.01 — JAW LOCKED** (anterior TMJ dislocation).

Status: EP.01 finished, 32 s, synced to the supplied track. Only the silent prototype is stored here (`docs/preview/EP01_film_silent.mp4`): music is never committed.

**V2** (`episodes/ep01-jaw-locked/v2/`, composition `EP01-Film-V2`, 35 s) adds the mechanism, muscle spasm, professional reduction and
aftercare. V1 is untouched; V2 reuses its sprites and keeps its own art, cues, beatmap and `public/ep01/v2`.

```bash
python episodes/ep01-jaw-locked/v2/build_assets.py                          # sprites, ~30 s
python tools/analyze_audio.py <file> episodes/ep01-jaw-locked/v2 --start 6 --duration 35
bash tools/render.sh film-v2                                                # out/EP01_film_V2.mp4
python tools/qa_v2.py art & python tools/qa_v2.py film
```

## CK PIXEL ENGINE

| Layer | Files | Role |
|---|---|---|
| Art (Python) | `engine/py/ckpx/` | 78-colour master palette, aliased spline rasteriser, height-field shading quantised to colour ramps, cancellous-bone and muscle-fibre textures, original bitmap typeface |
| Stage (TypeScript) | `engine/ts/` | one 270×480 canvas ×4 nearest-neighbour, camera, dithered dissolve, glitch, mosaic, shake, lettering slam, beatmap contract |
| Episode | `episodes/ep01-jaw-locked/` | character rig, sets, TMJ section, timeline |
| Tools | `tools/` | `analyze_audio.py` (Librosa → beatmap), `render.sh`, `qa.py` |

A new episode adds its own `episodes/<name>/art`, `build_assets.py` and `Episode.tsx`; the engine is unchanged.

## Run

```bash
npm install && pip install -r requirements.txt
npm run assets            # draw sprites -> public/ep01
npm run studio            # Remotion Studio
npm run keyframes; npm run animatic; npm run qa
```

## Music

No audio is stored here. While `beatmap.json` has `source: null`, its times come from `tools/prototype_beatmap.py` and are **not beats**.
With the supplied fragment (25-35 s):

```bash
python tools/analyze_audio.py <file> episodes/ep01-jaw-locked [--start s] [--duration s]
npm run film && npm run qa
```

EP.01 uses `--start 6 --duration 32 --cues cues.aura-farming.json`. Put the audio in `public/audio/` before rendering; `tools/sync_check.py` measures sync in the finished MP4.

Every event of `cues.script.json` is moved onto a detected accent, film length follows the fragment, and the track is muxed in.

## Licences

* Lateral skull and mandible sprites (`prof_bone`, `prof_muscle`, `prof_skin` mouth interior, `cl_bg` radiograph, V2 `h_*`, `sp_*`) are rendered from the
  Z-Anatomy mesh, CC BY-SA 4.0, derived from BodyParts3D © DBCLS (CC BY-SA 2.1 JP). They are adaptations:
  **attribution and share-alike apply**, credited on screen in scene 3.
* Characters, sets, typeface and the TMJ section are original drawings; no third-party game assets.
* Remotion has its own licence (free for individuals and small companies).

See [docs/SCIENCE.md](docs/SCIENCE.md).
