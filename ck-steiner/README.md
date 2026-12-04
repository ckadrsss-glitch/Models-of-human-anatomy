# CK BIOMECHANICS — Steiner Analysis (Part 1 + Part 2) · в работе

Статус: этапы 1–5 (исследование, верификация, storyboard, геометрия, ключевые кадры) — **на утверждении**. Финальный рендер не начат.

* [docs/VERIFICATION.md](docs/VERIFICATION.md) — проверки, геометрия модели, расчёт Chevron (варианты), источники, что заблокировано
* [docs/STORYBOARD.md](docs/STORYBOARD.md) — обе части, RU + черновой EN
* `docs/keyframes/*.jpg`, `docs/KEYFRAMES_PART1.jpg`, `docs/KEYFRAMES_PART2.jpg` — ключевые кадры (рендер на калиброванной модели)
* `src/morph.js` — модель + переиспользуемые цефалометрические измерения (McNamara · Kim · Steiner); `src/keys.js` — примитивы построений Steiner и кадры
* `node tools/calibrate.mjs` → `src/states.js`; `node tools/keyframes.cjs docs/keyframes` → кадры
