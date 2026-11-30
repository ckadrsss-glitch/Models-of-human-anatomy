# CK BIOMECHANICS — Kim's Analysis (ODI · APDI · CF)

Образовательная медицинская 3D-анимация (Three.js / WebGL) · **60 с · 1080 × 1920 · 30 fps** · русская озвучка (ElevenLabs, «Принц Нури»).

| | |
|---|---|
| Итоговый файл (Instagram, ≤ 25 МБ) | `export/CK_BIOMECHANICS_KIM_ANALYSIS_FINAL.mp4` — H.264 High 2-pass + AAC 128 kbit/s |
| MASTER | `export/CK_BIOMECHANICS_KIM_ANALYSIS_MASTER.mp4` — H.264 High CRF 12 + AAC 320 kbit/s |
| Обложка | `export/CK_BIOMECHANICS_KIM_ANALYSIS_COVER.jpg` |
| Плеер / исходный проект | `index.html` + `src/` |
| Сценарий, протокол удержания, звук | [docs/SCRIPT.md](docs/SCRIPT.md) · субтитры [docs/voiceover_ru.srt](docs/voiceover_ru.srt) |
| Наука: определения, знаки, модель, источники, ограничения | [docs/SCIENCE.md](docs/SCIENCE.md) |
| Численная проверка (69 проверок) | [docs/QA_REPORT.json](docs/QA_REPORT.json) — `node tools/qa.mjs` |
| Бренд | [docs/BRAND.md](docs/BRAND.md) (тот же бренд-кит, что McNamara V2) |
| 3D-анатомия | Z-Anatomy / BodyParts3D, CC BY-SA 4.0 (тот же экспорт черепа, что в остальных роликах CK) |

Проект построен на компонентах ролика McNamara V2 (модель черепа, деформация, бренд, кинетическая типографика, рендер); существующие проекты не изменялись.

## Запуск и сборка

```bash
cd ck-kim-analysis
node tools/serve.cjs 8123                 # плеер → http://localhost:8123/
node tools/calibrate.mjs                  # калибровка состояний → src/states.js
node tools/qa.mjs                         # численная проверка → docs/QA_REPORT.json
node tools/build_audio.mjs                # музыка + акценты + голос → assets/audio/mix.m4a
node tools/render.cjs build/frames 4      # кадры (headless Chromium, SwiftShader)
bash tools/encode.sh build/frames assets/audio/mix.m4a CK_BIOMECHANICS_KIM_ANALYSIS
node tools/cover.cjs export/CK_BIOMECHANICS_KIM_ANALYSIS_COVER
```
