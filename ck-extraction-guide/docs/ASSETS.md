# 3D-модели, звук и лицензии

| Элемент | Источник | Лицензия |
|---|---|---|
| Дентиция 11–17, 21–27, 31–37, 41–47 (отдельные меши, эмаль/корень, AO) | Z-Anatomy через существующий экспорт черепа `assets/skull.bin` (тот же, что в `../ck-jarabak-analysis` и `../ck-skeletal-patterns`); подразделение Loop (`tools/build_assets.py`) | CC BY-SA 4.0 (Z-Anatomy; на основе BodyParts3D © DBCLS, CC BY-SA 2.1 JP) |
| Череп (кости без зубов), морфологический варп вертикального паттерна | `assets/skull.bin`, `src/morph.js`, `src/contours.js` из `../ck-jarabak-analysis` | CC BY-SA 4.0 / собственный код |
| Брекеты, молярные трубки, прямоугольные дуги 0,019 × 0,025″ (полированная нержавеющая сталь) | процедурно (`src/geom.js`, `src/dentition.js`) | свободно |
| Мягкотканный профиль | схематичная кривая (`src/film.js → profilePts`) | свободно |
| three.js | `vendor/` | MIT |
| Montserrat, Inter | `assets/fonts/` | SIL OFL 1.1 |
| Логотип, концовка CK BIOMECHANICS | бренд-кит `src/brand.js` (графитовый вариант фона по брифу) | собственность владельца бренда |
| Озвучка | ElevenLabs, голос «Принц Нури» (`gJEfHTTiifXEDmO687lC`), `eleven_multilingual_v2`, 9 дублей `assets/voice/raw1–raw9.mp3` (V2: raw7–raw9 — блок Kim's analysis) | по условиям ElevenLabs (аккаунт владельца проекта) |
| Музыка и саунд-дизайн | процедурно (`tools/build_audio.mjs`), без сторонних семплов | свободно |
