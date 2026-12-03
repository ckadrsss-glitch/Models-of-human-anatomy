# CK BIOMECHANICS — Clinical Guide: FIRST vs SECOND PREMOLAR EXTRACTIONS

Образовательный Instagram Reel (Three.js / WebGL, премиальная медицинская 3D-анимация): **выбор первых (4s) или вторых (5s)
премоляров для удаления в ортодонтии**. Одинаковый дефицит места — разные цели лечения: решает не только удаляемый зуб,
а то, **как будет использовано полученное пространство** (анкораж и механика).

**V2:** добавлен клинический блок **Kim's analysis · скелетный III класс** (05D, после IMPA): CASE 1 — III класс + горизонтальный
паттерн (ODI ↑ · APDI ↑ · CF ↑ → EXTRACTION — CAUTION), CASE 2 — тяжёлый III класс + выраженный вертикальный паттерн
(ODI ↓ · APDI ↑ · CF вариабельный → CONSIDER ORTHOGNATHIC SURGERY), итог «не только CF — каждый показатель отдельно».
Анализ Кима показан как часть диагностики, а не самостоятельный критерий (это сказано в кадре).

**69,3 с · 9:16 · 1080 × 1920 · 30 fps · H.264 High + AAC · ≤ 25 МБ.** Русская озвучка (ElevenLabs, голос **Принц Нури**),
английская смысловая кинетическая типографика (без сплошных субтитров), тёмный графитовый фон, сталь брекет-системы.

| | |
|---|---|
| Итоговое видео | `export/CK_BIOMECHANICS_EXTRACTION_CLINICAL_GUIDE_INSTAGRAM.mp4` (русская озвучка, 69,3 с) |
| English version | `export/CK_BIOMECHANICS_EXTRACTION_CLINICAL_GUIDE_INSTAGRAM_EN.mp4` (English narration, same voice, 69.6 s) — [docs/SCRIPT_EN.md](docs/SCRIPT_EN.md), player `index.html?lang=en` |
| English V2 · hook optimization | `export/CK_BIOMECHANICS_EXTRACTION_CLINICAL_GUIDE_INSTAGRAM_EN_V2.mp4` (new triple hook, LOOK BEYOND CROWDING mid-hook, closing question, 74.0 s) — [docs/SCRIPT_EN_V2.md](docs/SCRIPT_EN_V2.md), player `index.html?lang=en2` |
| Сценарий по таймкодам | [docs/SCRIPT.md](docs/SCRIPT.md) |
| Научная модель, допущения, проверка | [docs/SCIENCE.md](docs/SCIENCE.md), [docs/QA_REPORT.json](docs/QA_REPORT.json) (186 проверок) |
| Озвучка | `assets/voice/raw1…raw9.mp3` (дубли ElevenLabs), сегменты `o_*.wav`, тайминги слов `docs/scribe_words.json` → `src/voice.js` |
| 3D-модели и лицензии | [docs/ASSETS.md](docs/ASSETS.md) |
| Плеер | `index.html` (нужен веб-сервер) |

## Запуск

```bash
cd ck-extraction-guide
node tools/serve.cjs 8123        # → http://localhost:8123/   (или python3 -m http.server)
```

Управление: ▶ / ❚❚ (пробел), ↺, ползунок, ←/→ — кадр (Shift — 1 с), кнопки сцен, 🔊 звук, `?t=30` — открыть на 30-й секунде.
Каждый кадр — чистая функция времени, поэтому плеер, перемотка и офлайн-рендер совпадают.

## Производство (так собран файл в `export/`)

```bash
pip install numpy scipy trimesh
python3 -I tools/build_assets.py      # 28 зубов Z-Anatomy (11–17, 21–27, 31–37, 41–47) → assets/dentition.{json,bin}
node tools/qa.mjs                     # 186 проверок: FDI, схемы удаления, баланс пространства, коллизии, вертикаль, IMPA, черепа III класса
python3 tools/make_voice.py           # дубли → сегменты (паузы ≤ 0,18 с, темп ×1.12) + src/voice_ru.js (WARP: время анимации → время видео); src/voice.js выбирает язык
node tools/build_audio.mjs            # музыка + саунд-дизайн + озвучка → микс −15 LUFS (assets/audio/mix.m4a)
node tools/render.cjs build/frames 3  # headless Chromium (SwiftShader) → 2079 JPEG-кадров (докачивает недостающие)
# English: FILM_LANG=en python3 tools/make_voice.py && FILM_LANG=en node tools/build_audio.mjs &&
#          FILM_LANG=en node tools/render.cjs build/frames_en 3 && bash tools/encode.sh build/frames_en export/…_EN.mp4 assets/audio_en/mix.m4a
bash tools/encode.sh build/frames     # 2-проходный H.264 + AAC → export/…INSTAGRAM.mp4 (проверка ≤ 25 МБ)
node tools/stills.cjs docs/stills 3.5 15.6 …   # контрольные кадры
```

## Структура

```
src/model.js       биомеханика: исходная скученность (одинаковая во всех моделях), план закрытия пространства
                   (R — ретракция фронта, M — мезиализация бокового сегмента, R : M = план анкоража), позы зубов
src/skullpose.js   сагиттальные позы зубов в сценах с черепом (профиль, вертикаль, IMPA, два черепа III класса для Kim's analysis)
src/dentition.js   экземпляр зубного ряда: зубы, полупрозрачные исходные контуры, брекеты, трубки, дуги
src/film.js        сцены, панели, векторы, траектории, кинетическая типографика, шпаргалка, бренд
src/timeline.js    сцены во «времени анимации»; события привязаны к словам озвучки; src/voice.js → WARP переводит его во время видео (69,3 с)
src/skull.js, src/morph.js, src/contours.js   череп Z-Anatomy и морфологический варп (из ../ck-jarabak-analysis)
src/brand.js       бренд-кит (графитовый вариант фона по брифу; логотип и концовка без изменений)
tools/             ассеты, QA, озвучка, звук, рендер, кодирование, стоп-кадры
```

## Честные оговорки

* Анимация показывает **планируемую** биомеханику, а не гарантированный результат удаления. Схемы 4/4, 4/5, 5/4, 5/5 —
  клинические ориентиры, не обязательные протоколы (это сказано в кадре).
* Модель **качественная**: величины перемещений иллюстративные (≈ 1–4 мм), распределение пространства задаётся планом
  анкоража (4s — усиленный задний анкораж, 5s — контроль положения резцов), а не только удалённым зубом.
* Мягкие ткани — схематичный профиль: губы смещаются **частично** (≈ 0,6 от ретракции резцов), с пометкой
  «individual response»; никакого гарантированного соответствия движению резцов.
* Удаление вторых премоляров не изображает автоматического уменьшения нижней высоты лица и автоматической интрузии
  моляров: вертикаль показана как отдельно контролируемый параметр.
* Порог IMPA не показан: число на экране отсутствует. Показатели Кима (ODI, APDI, CF) показаны только направлением (↑ ↓ ↕),
  без числовых норм; анализ Кима — часть диагностики, не самостоятельный критерий удаления или хирургии.
* Черепа III класса — морфологический варп той же модели (длиннее тело нижней челюсти, выраженный подбородок, вертикальный
  паттерн), нижняя челюсть показана с небольшим межокклюзионным расстоянием (≈ положение покоя), чтобы передние зубы
  не пересекались; дентоальвеолярная компенсация показана на центральных резцах.
* Зубы BodyParts3D — анатомические модели (сглажены подразделением Loop), не КЛКТ конкретного пациента.
