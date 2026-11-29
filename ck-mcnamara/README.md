# CK BIOMECHANICS — McNamara Analysis · V2 FINAL EDITION

Образовательная 3D-анимация (Three.js / WebGL) · **149 с · 1080 × 1920 · 30 fps** · русская озвучка
ElevenLabs «Принц Нури». Первоисточник: McNamara JA Jr. *A method of cephalometric evaluation.* Am J Orthod 1984;86(6):449–469.

| | |
|---|---|
| INSTAGRAM (< 25 МБ) | `export/CK_BIOMECHANICS_McNAMARA_V2_INSTAGRAM.mp4` — H.264 2-pass, yuv420p, faststart + AAC 128 kbit/s |
| MASTER | `export/CK_BIOMECHANICS_McNAMARA_V2_MASTER.mp4` — H.264 CRF 12 + AAC 320 kbit/s |
| Обложка Reels | `export/CK_BIOMECHANICS_McNAMARA_COVER.png` (.jpg) |
| Озвучка | `assets/audio/voiceover.m4a` (дорожка), `assets/voice2/n*.mp3` (новые реплики V2) + `assets/voice/m*.mp3` (сохранённые), порядок — `src/voice.js` (`tools/v2/build_voice.mjs`), `assets/audio/mix.m4a` (финальный микс), субтитры `docs/voiceover_ru.srt` (не вшиты) |
| Нормативные данные | `data/mcnamara_norms.json`, `data/lecture_composite_26.csv`, `data/mcnamara1984_tableV.csv`, `data/lecture_vs_1984.csv` |
| Научная валидация V2 (со страницами статьи) | [docs/SCIENTIFIC_VALIDATION.md](docs/SCIENTIFIC_VALIDATION.md) |
| Научный референс | [docs/SCIENCE.md](docs/SCIENCE.md) |
| Отчёт о расхождениях лекция ↔ 1984 | [docs/VALIDATION.md](docs/VALIDATION.md) |
| Численная проверка (45 проверок) | [docs/QA_REPORT.json](docs/QA_REPORT.json) — `node tools/qa.mjs` |
| Сценарий с таймкодами | [docs/SCRIPT.md](docs/SCRIPT.md) |
| Исходный проект | `index.html` + `src/` (редактируемый плеер) |

## Запуск

```bash
cd ck-mcnamara
node tools/serve.cjs 8123        # → http://localhost:8123/
```

Плеер: Play / Пауза (пробел), Restart, скраббер, ←/→, кнопки сцен, звук, субтитры, импорт аудио, запись WebM,
покадровый экспорт MP4 (WebCodecs). Каждый кадр — чистая функция времени.

## Производство

```bash
node tools/calibrate.mjs                 # масштаб + параметры всех моделей → src/states.js
node tools/qa.mjs                        # геометрическая и научная проверка → docs/QA_REPORT.json
node tools/export_data.mjs               # нормативы → data/
node tools/build_audio.mjs               # музыка + голос + микс
node tools/render.cjs build/frames 4     # headless Chromium → 3705 кадров
bash tools/encode.sh build/frames assets/audio/mix.m4a CK_BIOMECHANICS_McNAMARA
node tools/cover.cjs                     # обложка
node tools/smoke.cjs                     # кадры на всех границах сцен без ошибок
```

Вспомогательные: `tools/contours.py` (радиологические контуры → `src/contours.js`), `tools/export_soft.py`
(мягкое нёбо, язык, глотка из Z-Anatomy, Blender bpy), `tools/plot_skull.py`, `tools/zbuf.py` (поиск точек).

## Структура

```
src/morph.js      модель: ориентация по FH, масштаб, поворот нижней челюсти, положение верхней челюсти, резцы;
                  все точки и измерения McNamara (JS + GLSL из одного определения), профиль мягких тканей, воздухоносные пути
src/states.js     откалиброванные конфигурации (REF, V55, V85, MAX_R/P, U1_R/P, L1_P/R, U1_INT, L1_INT)
src/timeline.js   сцены, камеры, переходы, привязка к словам озвучки
src/kinetic.js    кинетическая типографика · src/film.js — сцены · src/data.js — нормативы с источниками
src/voice.js      реплики и их размещение · src/words.js — пословные таймкоды · src/brand.js — фон, титр, логотип
```

## Лицензии

Череп и мягкие ткани — CC BY-SA 4.0: Z-Anatomy (на основе BodyParts3D © DBCLS). three.js, mp4-muxer — MIT.
Montserrat, Inter — SIL OFL 1.1. Музыка и SFX — процедурные. Голос — ElevenLabs по аккаунту владельца.
