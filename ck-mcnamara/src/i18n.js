// ============================================================================
//  On-screen text localisation. Every string the film draws goes through Film.text()/tw() → tr().
//  RU: identity. EN: exact phrase table first, then fragment rules for strings built from templates
//  (values, units). An empty translation hides the string (Russian glosses under English headings).
//  tools/i18n_check.mjs sweeps the whole timeline and fails if any Cyrillic survives.
// ============================================================================
import { LANG } from './lang.js';

const EXACT = {
  // 01 hook / cover
  'ОДИНАКОВАЯ ДЛИНА.': 'SAME LENGTH.', 'РАЗНЫЕ ПРОФИЛИ.': 'DIFFERENT PROFILES.',
  'выраженный подбородок': 'prominent chin', 'ретрогнатия': 'retrognathic chin',
  // 03 soft tissue
  'мягкие ткани': '', 'носогубный угол': '', 'наклон верхней губы': '',
  'НЕ ТОЛЬКО РЕЗЦЫ': 'NOT JUST THE INCISORS', 'форма носа · толщина и положение губы': 'nose shape · lip thickness and position',
  'учебные материалы: 102° ± 8°': 'teaching materials: 102° ± 8°', 'McNamara 1984 цитирует ≈ 110° (Scheideman)': 'McNamara 1984 cites ≈ 110° (Scheideman)',
  'учебные материалы: ♀ 14° ± 8°': 'teaching materials: ♀ 14° ± 8°', 'в статье 1984 г. норматива нет — не норма McNamara': 'no norm in the 1984 paper — not a McNamara norm',
  'резцы': 'incisors', 'форма носа': 'nose shape', 'толщина губы': 'lip thickness', 'губа ↔ точка A': 'lip ↔ point A',
  'Носогубный угол — это не только резцы': 'The nasolabial angle is not just the incisors',
  'форма носа  ·  толщина губы  ·  положение губы': 'nose shape  ·  lip thickness  ·  lip position',
  'губа оценивается относительно костного основания': 'the lip is judged against its skeletal base',
  // 04 reference planes
  'франкфуртская горизонталь · Po – Or': 'Frankfort horizontal · Po – Or', 'перпендикуляр к FH через Nasion': 'perpendicular to FH through Nasion',
  'верхний край наружного слухового прохода': 'top of the external auditory meatus', 'machine porion может отличаться ≈ на 1 см': 'machine porion may differ by ≈ 1 cm',
  'N-perp ⟂ FH  ·  ровно 90°': 'N-perp ⟂ FH  ·  exactly 90°', 'через костный nasion, вниз вдоль лица': 'through bony nasion, down the face',
  // 05 A – N perp
  'ПОЗИЦИЯ ВЕРХНЕЙ ЧЕЛЮСТИ': 'MAXILLARY POSITION', '0 мм · +1 мм': '0 mm · +1 mm',
  '−  кзади': '−  backward', 'кпереди  +': 'forward  +',
  'McNamara 1984: ≈ 0 мм смешанный прикус · ≈ +1 мм взрослые': 'McNamara 1984: ≈ 0 mm mixed dentition · ≈ +1 mm adults',
  'кпереди «+», кзади «−» · не путать с положением резцов': 'forward “+”, backward “−” · not the incisor position',
  // 06 – 09 size, effective lengths, norms
  'РАЗМЕР': 'SIZE', 'ПОЛОЖЕНИЕ': 'POSITION', 'РАЗМЕР ≠ ПОЛОЖЕНИЕ': 'SIZE ≠ POSITION', 'SIZE ≠ POSITION': '',
  'эффективная длина': '',
  'Co–A — эффективная, а не анатомическая длина': 'Co–A is an effective, not an anatomical length', 'не длина тела верхней челюсти': 'not the length of the maxillary body',
  'соотношение размеров челюстей, не их положение': 'how the jaw sizes relate, not where the jaws are',
  'ИЛЛЮСТРАТИВНЫЕ ПРИМЕРЫ': 'ILLUSTRATIVE EXAMPLES', 'учебные материалы · не нормы для возраста и пола': 'teaching materials · not age or sex norms',
  'Co–Gn, мм': 'Co–Gn, mm', 'Co–A, мм': 'Co–A, mm', 'больше Co–A → больше ожидаемый Co–Gn': 'larger Co–A → larger expected Co–Gn',
  'ребёнок, 9 лет': 'child, 9 years', 'взрослая женщина': 'adult female', 'взрослый мужчина': 'adult male',
  'McNamara 1984 · Table V · фрагмент': 'McNamara 1984 · Table V · excerpt', 'ожид. Co–Gn': 'expected Co–Gn',
  'композитные нормы разных выборок': 'composite norms from several samples', 'значения с рентген-увеличением ≈ 8 %': 'values include ≈ 8 % radiographic magnification',
  'полная таблица — в проекте (data/)': 'full table in the project (data/)', 'референс зависит от размера средней зоны лица': 'the reference depends on midface size',
  // 10 climax
  'нижняя высота лица ANS–Me': 'lower face height ANS–Me', 'по часовой': 'clockwise', 'против часовой': 'counter-clockwise',
  'Нижняя высота лица ↑  ·  поворот по часовой': 'Lower face height ↑  ·  clockwise rotation',
  'жёсткий поворот вокруг головки мыщелка': 'rigid rotation about the condylar head',
  'Нижняя высота лица ↓  ·  против часовой': 'Lower face height ↓  ·  counter-clockwise',
  'Co–Gn, Co–A и основание черепа не меняются': 'Co–Gn, Co–A and the cranial base do not change',
  'ДЛИНА НЕ ИЗМЕНИЛАСЬ': 'THE LENGTH DID NOT CHANGE', 'ИЗМЕНИЛАСЬ ПРОЕКЦИЯ': 'THE PROJECTION DID',
  'A · B · C — одна и та же нижняя челюсть': 'A · B · C — one and the same mandible',
  'Co–Gn 130 · Co–A 100 · основание черепа — без изменений': 'Co–Gn 130 · Co–A 100 · cranial base — unchanged',
  'геометрическая демонстрация, не прогноз лечения': 'geometric demonstration, not a treatment prediction',
  // 11 vertical measurements
  'нижняя передняя высота лица': 'lower anterior face height', 'угол FH / Go–Me': 'FH / Go–Me angle',
  'Table V: при Co–A 100 мм → ANS–Me 70–74 мм': 'Table V: Co–A 100 mm → ANS–Me 70–74 mm', 'оценивается относительно Co–A, а не возраста': 'judged against Co–A, not against age',
  'McNamara 1984: ≈ 25° смешанный · ≈ 22° взрослые': 'McNamara 1984: ≈ 25° mixed dentition · ≈ 22° adults', 'с ростом постепенно уменьшается': 'decreases gradually with growth',
  'Gn — построенный, не анатомический · «−» = вертикальный': 'Gn is constructed, not anatomical · “−” = vertical',
  // 12 Pog – N perp
  'проекция подбородка': 'chin projection', '≠ МИКРОГНАТИЯ': '≠ MICROGNATHIA', 'сопоставить с Co–Gn и ANS–Me': 'compare with Co–Gn and ANS–Me',
  'малые −8…−6 · средние −4…0 · большие −2…+2 мм': 'small −8…−6 · medium −4…0 · large −2…+2 mm',
  'зависит от размера лица, возраста и вертикали': 'depends on face size, age and the vertical pattern',
  'Отрицательное значение ≠ микрогнатия': 'A negative value ≠ micrognathia', 'лицевые размеры — по McNamara 1984': 'face sizes as in McNamara 1984',
  // 13 – 15 dentition
  'вестибулярная поверхность': 'labial surface', 'референсное положение': 'reference position', 'резец кпереди': 'incisor forward', 'резец кзади': 'incisor backward',
  '4–6 мм': '4–6 mm', 'ЗУБ ≠ ЧЕЛЮСТЬ': 'TOOTH ≠ JAW',
  'McNamara 1984: 4–6 мм, независимо от возраста': 'McNamara 1984: 4–6 mm, regardless of age',
  'до вестибулярной поверхности, не до края и не угол': 'to the labial surface, not the edge, not an angle',
  'Положение зуба ≠ положение челюсти': 'Tooth position ≠ jaw position', 'вертикаль U1 — по губе в покое и улыбке': 'U1 vertical — from the lip at rest and in a smile',
  '1–3 мм': '1–3 mm', 'ЗУБОАЛЬВЕОЛЯРНАЯ': 'DENTOALVEOLAR', 'КОМПЕНСАЦИЯ': 'COMPENSATION',
  'McNamara 1984: +1…+3 мм': 'McNamara 1984: +1…+3 mm', 'норматив — не критерий возможности перемещения': 'a norm is not a limit on tooth movement',
  'Референсная линия тоже смещается': 'The reference line moves too', 'A–Pog меняется вместе с положением челюстей': 'A–Pog changes with the jaw positions',
  'оценивать вместе со скелетной схемой': 'read it together with the skeletal pattern',
  'экспозиция резца в покое': 'incisor display at rest', 'вертикальное резцовое перекрытие': 'vertical incisor overlap', 'вертикаль L1 — относительно FOP': 'L1 vertical — relative to the FOP',
  '≈ 2–3 мм ниже верхней губы в покое': '≈ 2–3 mm below the upper lip at rest', 'клинический осмотр точнее ТРГ (McNamara 1984)': 'clinical exam beats the ceph (McNamara 1984)',
  'интрузия U1': 'U1 intrusion', 'интрузия L1': 'L1 intrusion',
  'Нет единого «целевого» положения L1': 'There is no single “target” L1 position', 'FOP · исходный overbite · вертикаль зубных рядов': 'FOP · initial overbite · arch verticals',
  'интрузия / экструзия — по ANS–Me относительно Co–A': 'intrusion / extrusion — by ANS–Me relative to Co–A',
  // 16 airway
  'мягкое нёбо → задняя стенка глотки': 'soft palate → posterior pharyngeal wall', 'корень языка ∩ край н/ч → стенка': 'tongue base ∩ mandibular border → wall',
  'полость носа': 'nasal cavity', 'носоглотка': 'nasopharynx', 'твёрдое нёбо': 'hard palate', 'мягкое нёбо': 'soft palate', 'язычок': 'uvula', 'язык': 'tongue',
  'корень языка': 'tongue base', 'ротоглотка': 'oropharynx', 'задняя стенка': 'posterior', 'глотки': 'pharyngeal wall',
  'Ann Arbor, взрослые: в среднем ≈ 17,4 мм': 'Ann Arbor adults: mean ≈ 17.4 mm', '≤ 5 мм — лишь индикатор; диагноз ставит ЛОР': '≤ 5 mm is only an indicator; ENT makes the diagnosis',
  'McNamara 1984: в среднем 10–12 мм': 'McNamara 1984: mean 10–12 mm', '> 15 мм — оценить положение языка и миндалины': '> 15 mm — check tongue position and tonsils',
  '2D-ОЦЕНКА ≠ ДИАГНОЗ': '2D ASSESSMENT ≠ DIAGNOSIS', 'ОБСТРУКЦИИ': 'OF OBSTRUCTION',
  'Боковая ТРГ — 2D-проекция 3D-пространства': 'A lateral ceph is a 2D projection of a 3D space', 'апноэ и функцию дыхания по ней не диагностируют': 'it cannot diagnose apnea or breathing function',
  'нормы 10 / 15 мм — не универсальные границы': '10 / 15 mm are not universal cut-offs',
  // 17 summary, 18 question
  'РАЗМЕРЫ ЧЕЛЮСТЕЙ': 'JAW SIZES', 'ПРОСТРАНСТВЕННОЕ ПОЛОЖЕНИЕ': 'SPATIAL POSITION', 'A и Pog относительно N-perp': 'A and Pog relative to N-perp',
  'ВЕРТИКАЛЬНЫЕ ПРОПОРЦИИ': 'VERTICAL PROPORTIONS', 'ЗУБОАЛЬВЕОЛЯРНАЯ КОМПЕНСАЦИЯ': 'DENTOALVEOLAR COMPENSATION',
  'НОРМАТИВ ≠ ПЛАН ЛЕЧЕНИЯ': 'NORM ≠ TREATMENT PLAN', 'сначала понимание, потом цифры': 'understanding first, numbers second',
  'нормы зависят от выборки, размера лица': 'norms depend on the sample, face size',
  'и увеличения ТРГ (≈ 8 %): не смешивать с КЛКТ 1:1': 'and ceph magnification (≈ 8 %): do not mix with 1:1 CBCT',
  'КАКОЙ ТРГ-АНАЛИЗ': 'WHICH CEPH ANALYSIS', 'РАЗОБРАТЬ СЛЕДУЮЩИМ?': 'SHOULD WE BREAK DOWN NEXT?',
  'Напишите в комментариях': 'Tell us in the comments', 'Череп: Z-Anatomy / BodyParts3D · CC BY-SA 4.0': 'Skull: Z-Anatomy / BodyParts3D · CC BY-SA 4.0',
};
// fragments inside template strings (values / units), applied in order
const FRAG = [
  ['нейтральное положение', 'neutral position'], ['верхняя челюсть кпереди', 'maxilla forward'], ['верхняя челюсть кзади', 'maxilla backward'],
  ['референсное положение', 'reference position'], ['резец кпереди', 'incisor forward'], ['резец кзади', 'incisor backward'],
  ['подбородок вниз и назад: ', 'chin down and back: '], ['подбородок вверх и вперёд: ', 'chin up and forward: '],
  ['норма ≈ 90°  ·  отклонение ', 'norm ≈ 90°  ·  deviation '], ['(угол)', '(angle)'], ['Экспозиция U1', 'U1 exposure'],
  ['компенсация', 'compensation'], ['модель', 'model'], ['челюсть ', 'jaw '], ['зуб ', 'tooth '], ['мм', 'mm'],
];
const CYR = /[А-Яа-яЁё]/;
export const MISSING = new Set();
export function tr(s) {
  if (LANG !== 'en' || typeof s !== 'string' || !CYR.test(s)) return s;
  if (s in EXACT) return EXACT[s];
  let o = s;
  for (const [a, b] of FRAG) o = o.split(a).join(b);
  if (CYR.test(o)) MISSING.add(s);
  return o;
}
