# CK BIOMECHANICS — Kim's Analysis V2 · Retention cut

Переработка ролика `../ck-kim-analysis` (V1 сохранён без изменений) по брифу «REVISION & AUDIENCE RETENTION OPTIMIZATION».
**45.3 с · 1080 × 1920 · 30 fps · H.264 + AAC** · голос «Принц Нури».

| | |
|---|---|
| Итоговый файл (≤ 25 МБ) | `export/CK_BIOMECHANICS_KIM_ANALYSIS_V2_RETENTION.mp4` |
| MASTER | `export/CK_BIOMECHANICS_KIM_ANALYSIS_V2_RETENTION_MASTER.mp4` |
| Обложка | `export/CK_BIOMECHANICS_KIM_ANALYSIS_V2_RETENTION_COVER.jpg` |
| Сценарий, тайминги, звук | [docs/SCRIPT.md](docs/SCRIPT.md) · субтитры [docs/voiceover_ru.srt](docs/voiceover_ru.srt) |
| Наука (определения, знаки, модель, источники) | [docs/SCIENCE.md](docs/SCIENCE.md) — без изменений относительно V1 |
| Численная проверка | `node tools/qa.mjs` → [docs/QA_REPORT.json](docs/QA_REPORT.json) (69 проверок) |

## Что изменено относительно V1

* Хук с первого кадра: два крупных пациента с одинаковым CF 155° → SAME CF ≠ SAME PATTERN (раньше — в середине ролика).
* Без отдельного титульного экрана: контекст за 3 с на облёте модели (3/4 → профиль).
* APDI: быстрое построение, затем наезд на челюсти; три условные конфигурации II → I → III с «призраком» исходной кости.
* ODI: собственная композиция (нижняя треть лица, клин FH/MP, скоба ANS–Me) вместо повторения кадра APDI.
* CF без таблиц порогов; повторный хук; развязка — каждый пациент крупно, затем оба; итоговая таблица 4.4 с; логотип 1 с.
* Фон светлее, экспозиция выше, черепа крупнее, линии толще (6–7 px), ключевые надписи крупнее, меньше мелкого текста.

## Сборка

```bash
node tools/qa.mjs && node tools/build_audio.mjs
node tools/render.cjs build/frames 4
bash tools/encode.sh build/frames assets/audio/mix.m4a CK_BIOMECHANICS_KIM_ANALYSIS_V2_RETENTION
node tools/cover.cjs export/CK_BIOMECHANICS_KIM_ANALYSIS_V2_RETENTION_COVER
```
