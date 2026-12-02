# Narration pipeline (V2, with the Kim's-analysis block):
#   * the film is AUTHORED in "animation time" (src/timeline.js, src/film.js): the V1 timeline (narration at tempo
#     ×1.07) with the Kim block inserted after scene 05C;
#   * the AUDIO is cut from the ElevenLabs takes (assets/voice/raw1…raw9.mp3, «Принц Нури», eleven_multilingual_v2):
#     pauses inside a take longer than 0.20 s are shortened to 0.18 s, tempo ×1.12 (pitch preserved), segments placed
#     back to back with short gaps → output time (≤ 70 s);
#   * WARP = monotone piecewise-linear map animation time → output time, anchored on EVERY narration word, so each
#     kinetic word appears exactly on its spoken word in the final video.
# Output: assets/voice/o_*.wav, src/voice.js (VOICE in animation time, VOICE_OUT, WARP, DURATION_OUT)
import json, os, subprocess
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LANG = os.environ.get('FILM_LANG', 'ru')            # ru (default) | en | en2 (English, hook-optimised V2) — same voice
VD = os.path.join(ROOT, 'assets', 'voice' if LANG == 'ru' else 'voice_en')          # source takes
OD = os.path.join(ROOT, 'assets', {'ru': 'voice', 'en': 'voice_en', 'en2': 'voice_en2'}[LANG])   # cut segments
os.makedirs(OD, exist_ok=True)
W = json.load(open(os.path.join(ROOT, 'docs', 'scribe_words.json' if LANG == 'ru' else 'scribe_words_en.json')))
SR = 48000
T_ANIM, T_OUT = 1.07, 1.12
GAP_K = 0.72                               # output gaps = listed gap × GAP_K
KB0, KLEN = 44.0, 20.6                     # Kim block in animation time: [44.0, 64.6]; later scenes shift by KLEN
# id, raw, from, to, animation start, gap before (output), text
SEG = [
  ('v1', 'raw1', 0, 5.33, 0.10, 0.08, 'Четвёртые или пятые? Одинаковый дефицит места. Но совершенно разные цели лечения.'),
  ('v2a', 'raw2', 0, 3.50, 5.25, 0.30, 'Если нужна преимущественная ретракция фронта — рассматриваем четвёртые.'),
  ('v2b', 'raw2', 3.50, 7.84, 9.30, 0.50, 'Если нужна преимущественная мезиализация бокового сегмента — пятые.'),
  ('v3a', 'raw3', 0, 2.47, 13.95, 0.42, 'Бимаксиллярная протрузия — четыре на четыре.'),
  ('v3b', 'raw3', 2.47, 4.71, 16.95, 0.46, 'Камуфляж второго класса — четыре на пять.'),
  ('v3c', 'raw3', 4.71, 6.85, 19.95, 0.46, 'Третьего класса — пять на четыре.'),
  ('v3d', 'raw3', 6.85, 9.56, 22.95, 0.46, 'Минимальная ретракция фронта — пять на пять.'),
  ('v4', 'raw4', 0, 1.94, 26.30, 0.50, 'Но класс прикуса — далеко не всё.'),
  ('v5a', 'raw5', 0, 3.40, 28.90, 0.42, 'Нужно уменьшить протрузию губ? Рассматриваем четвёртые.'),
  ('v5b', 'raw5', 3.40, 7.89, 33.00, 0.50, 'Нужна мезиализация моляров с контролем вертикали? Рассматриваем пятые.'),
  ('v5c', 'raw5', 7.89, 13.80, 38.10, 0.50, 'Высокий IMPA и необходимость ретракции нижних резцов? Чаще нижние четвёртые.'),
  ('k1', 'raw7', 0, 8.70, 44.35, 0.50, 'При третьем классе и горизонтальном паттерне особенно осторожно подходите к удалению премоляров. Оцените профиль, глубину прикуса и пределы компенсации.'),
  ('k2', 'raw8', 0, 6.72, 53.10, 0.42, 'А при выраженном вертикальном паттерне и тяжёлом третьем скелетном классе обязательно рассмотрите ортогнатическую хирургию.'),
  ('k3', 'raw9', 0, 4.45, 60.00, 0.40, 'Именно поэтому важно смотреть не только на CF, но и на каждый показатель отдельно.'),
  ('v6', 'raw6', 0, 9.98, 44.20 + KLEN, 0.42, 'Но запомните главное. Мы выбираем не просто зуб для удаления. Мы выбираем, как использовать полученное пространство. Именно это определяет наша биомеханика.'),
]
# English narration: the same segments and the same ANIMATION windows (taken from the Russian table above), English takes
EN = {   # id: (raw, from, to, text)
  'v1': ('raw1', 0, 4.92, 'Fours or fives? The same space deficit. But completely different treatment goals.'),
  'v2a': ('raw2', 0, 2.95, 'If you mainly need anterior retraction, consider the fours.'),
  'v2b': ('raw2', 2.95, 7.05, 'If you mainly need mesialization of the posterior segment, the fives.'),
  'v3a': ('raw3', 0, 2.50, 'Bimaxillary protrusion: four, four.'),
  'v3b': ('raw3', 2.50, 5.32, 'Class Two camouflage: four, five.'),
  'v3c': ('raw3', 5.32, 7.67, 'Class Three: five, four.'),
  'v3d': ('raw3', 7.67, 11.32, 'Minimal anterior retraction: five, five.'),
  'v4': ('raw4', 0, 1.66, "But the class isn't everything."),
  'v5a': ('raw5', 0, 3.13, 'Need to reduce lip protrusion? Consider the fours.'),
  'v5b': ('raw5', 3.13, 7.55, 'Need molar mesialization with vertical control? Consider the fives.'),
  'v5c': ('raw5', 7.55, 14.25, 'High IMPA and lower incisor retraction needed? More often, the lower fours.'),
  'k1': ('raw7', 0, 9.70, 'In Class Three with a horizontal pattern, be especially careful with premolar extractions. Assess the profile, the overbite depth, and the limits of compensation.'),
  'k2': ('raw8', 0, 6.08, 'And with a pronounced vertical pattern and severe skeletal Class Three, always consider orthognathic surgery.'),
  'k3': ('raw9', 0, 4.17, "That's why it's important to look not only at CF, but at each indicator separately."),
  'v6': ('raw6', 0, 8.49, "But remember the key point. We're not just choosing a tooth to extract. We're choosing how to use the space we gain. And that is defined by our biomechanics."),
}
QLEN_A = 0.0                              # V2: closing question beat (animation seconds) before the brand outro
if LANG == 'en2':
    # HOOK OPTIMIZATION V2: new triple hook (v1), new mid-video hook (v4), closing question (q); tighter gaps
    EN = dict(EN)
    EN['v1'] = ('raw_h', 0, 6.36, 'Same amount of crowding. Same extraction plan? Not necessarily. Which premolars would you extract?')
    EN['v4'] = ('raw_m', 0, 2.78, "But what if the real deciding factor isn't crowding?")
    EN['q'] = ('raw_q', 0, 3.10, 'First or second premolars? What drives your decision?')
    GAP_K = 0.5
    QLEN_A = 3.0
    SEG = [(x[0], x[1], x[2], x[3], x[4], 1.2 if x[0] == 'v2a' else x[5], x[6]) for x in SEG]   # a beat to think after «Which premolars would you extract?»
    SEG = SEG + [('q', 'raw_q', 0, 3.10, 79.2 + 0.2, 0.15, '')]
if LANG in ('en', 'en2'):
    T_OUT = 1.06                          # English narration has more room: closer to natural speed
    # (id, raw, from, to, animation start, gap, text, animation duration of the Russian segment)
    SEG = [(sid, *EN[sid][:3], ast, gap, EN[sid][3], (b - a) / T_ANIM if sid != 'q' else QLEN_A - 0.4) for sid, raw, a, b, ast, gap, text in SEG]
else:
    SEG = [(sid, raw, a, b, ast, gap, text, (b - a) / T_ANIM) for sid, raw, a, b, ast, gap, text in SEG]

SHEET_A, ASK_A = 53.6 + KLEN, 58.6 + KLEN
OUTRO_A = ASK_A + QLEN_A
END_A = OUTRO_A + 2.4
SHEET_GAP, SHEET_OUT, OUTRO_OUT = 0.12, 4.4, 2.3

def decode(path, a, b):
    x = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(a), '-to', str(b), '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'],
                       capture_output=True, check=True).stdout
    return np.frombuffer(x, dtype=np.float32).copy()

def trim_pauses(x, words, a, keep_s=0.18):
    """shorten silent runs > 0.20 s between words to 0.18 s; returns trimmed signal and map raw(rel) → trimmed(rel)"""
    hop = int(0.01 * SR)
    rms = np.sqrt(np.convolve(x ** 2, np.ones(hop) / hop, mode='same') + 1e-12)
    sil = 20 * np.log10(rms) < -40
    cuts = []                                          # (start, end) samples removed
    w0, w1 = int((words[0][1] - a) * SR), min(len(x), int((words[-1][2] - a) * SR))
    i = w0
    while i < w1:
        if sil[i]:
            j = i
            while j < w1 and sil[j]: j += 1
            L = (j - i) / SR
            if L > keep_s + 0.02:
                keep = int(keep_s * SR); c0 = i + keep // 2; c1 = j - (keep - keep // 2)
                cuts.append((c0, c1))
            i = j
        else: i += 1
    out, last, segs = [], 0, []
    for c0, c1 in cuts: out.append(x[last:c0]); last = c1
    out.append(x[last:])
    y = np.concatenate(out)
    def f(t):                                           # raw seconds (relative) → trimmed seconds
        s = t * SR; rem = 0
        for c0, c1 in cuts:
            if s >= c1: rem += c1 - c0
            elif s > c0: rem += s - c0
        return (s - rem) / SR
    return y, f, sum(c1 - c0 for c0, c1 in cuts) / SR

voice, vout, warp = [], [], [(0.0, 0.0)]
tcur = 0.0
for sid, raw, a, b, ast, gap, text, adur in SEG:
    words = [w for w in W[raw] if w[1] >= a - 1e-6 and w[1] < b]
    x = decode(os.path.join(VD, raw + '.mp3'), a, b)
    y, f, removed = trim_pauses(x, words, a, 0.34 if (LANG == 'en2' and sid == 'v1') else 0.18)   # V2 hook: keep the beats
    n = int(0.015 * SR); y[:n] *= np.linspace(0, 1, n); m = int(0.04 * SR); y[-m:] *= np.linspace(1, 0, m)
    tmp = os.path.join(VD, f'_t_{sid}.f32')
    y.astype(np.float32).tofile(tmp)
    dst = os.path.join(OD, f'o_{sid}.wav')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', tmp, '-af', f'atempo={T_OUT}', '-ar', str(SR), dst], check=True)
    os.remove(tmp)
    dur = len(y) / SR / T_OUT
    if sid == 'q':                            # the question follows the saveable guide card
        sheet_o = tcur + SHEET_GAP; tcur = sheet_o + SHEET_OUT
        warp.append((SHEET_A, sheet_o)); warp.append((ASK_A, tcur))
    ost = tcur + max(0.06, gap * GAP_K)
    sa = adur / (b - a)                       # raw seconds → animation seconds (fits the authored animation window)
    aw = [[w[0], round(ast + (w[1] - a) * sa, 3), round(ast + (w[2] - a) * sa, 3)] for w in words]
    ow = [[w[0], round(ost + f(w[1] - a) / T_OUT, 3), round(ost + f(w[2] - a) / T_OUT, 3)] for w in words]
    voice.append(dict(id=sid, start=ast, dur=round(adur, 3), text=text, words=aw))
    vout.append(dict(id=sid, file=os.path.relpath(dst, ROOT), start=round(ost, 3), dur=round(dur, 3), words=ow))
    warp.append((ast, ost))
    for wa, wo in zip(aw, ow): warp.append((wa[1], wo[1]))
    warp.append((ast + adur, ost + dur))
    print(f'{sid:4s} anim {ast:6.2f}  out {ost:6.2f}–{ost + dur:6.2f}  (−{removed:.2f} s pauses)')
    tcur = ost + dur
if QLEN_A:
    outro_o = tcur + 0.35
    end_o = outro_o + OUTRO_OUT
    warp += [(OUTRO_A, outro_o), (END_A, end_o)]
else:
    sheet_o = tcur + SHEET_GAP
    outro_o = sheet_o + SHEET_OUT
    end_o = outro_o + OUTRO_OUT
    warp += [(SHEET_A, sheet_o), (OUTRO_A, outro_o), (END_A, end_o)]
warp.sort()
mono = [warp[0]]
for p in warp[1:]:
    if p[0] > mono[-1][0] + 1e-4 and p[1] > mono[-1][1] + 1e-4: mono.append(p)
print('output duration', round(end_o, 2), 's; anchors', len(mono))
js = ('// generated by tools/make_voice.py — narration «Принц Нури» (ElevenLabs eleven_multilingual_v2)\n'
      '// VOICE: placement and word timings in ANIMATION time (the film is authored in it); VOICE_OUT: audio segments in\n'
      '// OUTPUT time (pauses ≤ 0.18 s, tempo ×1.12); WARP: [animation, output] anchors on every word (monotone, piecewise linear).\n'
      f'export const DURATION_OUT = {round(end_o, 3)};\n'
      f'export const ANIM_END = {END_A};\n'
      f'export const OUTRO_ANIM = {OUTRO_A};\n'
      f'export const ASK = {json.dumps([ASK_A, OUTRO_A] if QLEN_A else None)};\n'
      f'export const KIM = [{KB0}, {KB0 + KLEN}];\n'
      'export const VOICE = ' + json.dumps(voice, ensure_ascii=False) + ';\n'
      'export const VOICE_OUT = ' + json.dumps(vout, ensure_ascii=False) + ';\n'
      'export const WARP = ' + json.dumps([[round(a, 4), round(o, 4)] for a, o in mono]) + ';\n'
      "const norm = (s) => s.toLowerCase().replace(/[.,?!—«»]/g, '');\n"
      '/** absolute [start, end] (animation time) of the n-th word starting with `stem` in segment `id` */\n'
      'export function w(id, stem, n = 0) { const s = VOICE.find((v) => v.id === id); const hits = s.words.filter((x) => norm(x[0]).startsWith(norm(stem)));'
      " if (!hits[n]) throw new Error('word not found: ' + id + ' ' + stem); return [hits[n][1], hits[n][2]]; }\n"
      'function interp(P, x, i0, i1) { if (x <= P[0][i0]) return P[0][i1] + (x - P[0][i0]); const L = P[P.length - 1]; if (x >= L[i0]) return L[i1] + (x - L[i0]);\n'
      '  let lo = 0, hi = P.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m][i0] <= x) lo = m; else hi = m; }\n'
      '  const a = P[lo], b = P[hi]; return a[i1] + (b[i1] - a[i1]) * (x - a[i0]) / (b[i0] - a[i0]); }\n'
      'export const toOut = (ta) => interp(WARP, ta, 0, 1);\n'
      'export const toAnim = (to) => interp(WARP, to, 1, 0);\n')
open(os.path.join(ROOT, 'src', f'voice_{LANG}.js'), 'w').write(js)
