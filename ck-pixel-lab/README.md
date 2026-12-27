# CK GNATHOLOGY — PIXEL LAB

Vertical medical cartoons as an 8-bit-inspired retro game. **EP.01 — JAW LOCKED** (anterior TMJ dislocation).

Status: **style approval** — 4 keyframes + 5 s silent animatic in `docs/preview/`. The final film is not rendered.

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

No audio is stored here. `beatmap.prototype.json` holds hand-set animation times (`source: null`), **not beats**.
With the supplied fragment: `python tools/analyze_audio.py public/audio/<file> episodes/ep01-jaw-locked` detects real
onsets, bass accents and section changes and snaps every event of `cues.script.json` to one of them.

## Licences

* Lateral skull and mandible sprites (`prof_bone`, `prof_muscle`, `prof_skin` mouth interior, `cl_bg` radiograph) are rendered from the
  Z-Anatomy mesh, CC BY-SA 4.0, derived from BodyParts3D © DBCLS (CC BY-SA 2.1 JP). They are adaptations:
  **attribution and share-alike apply**, and the final film needs an on-screen credit.
* Characters, sets, typeface and the TMJ section are original drawings; no third-party game assets.
* Remotion has its own licence (free for individuals and small companies).

See [docs/SCIENCE.md](docs/SCIENCE.md).
