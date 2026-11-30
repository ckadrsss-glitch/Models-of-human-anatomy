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
VD = os.path.join(ROOT, 'assets', 'voice')
W = json.load(open(os.path.join(ROOT, 'docs', 'scribe_words.json')))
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
SHEET_A, OUTRO_A, END_A = 53.6 + KLEN, 58.6 + KLEN, 61.0 + KLEN
SHEET_GAP, SHEET_OUT, OUTRO_OUT = 0.12, 4.4, 2.3

def decode(path, a, b):
    x = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(a), '-to', str(b), '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'],
                       capture_output=True, check=True).stdout
    return np.frombuffer(x, dtype=np.float32).copy()

def trim_pauses(x, words, a):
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
            if L > 0.20:
                keep = int(0.18 * SR); c0 = i + keep // 2; c1 = j - (keep - keep // 2)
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
for sid, raw, a, b, ast, gap, text in SEG:
    words = [w for w in W[raw] if w[1] >= a - 1e-6 and w[1] < b]
    x = decode(os.path.join(VD, raw + '.mp3'), a, b)
    y, f, removed = trim_pauses(x, words, a)
    n = int(0.015 * SR); y[:n] *= np.linspace(0, 1, n); m = int(0.04 * SR); y[-m:] *= np.linspace(1, 0, m)
    tmp = os.path.join(VD, f'_t_{sid}.f32')
    y.astype(np.float32).tofile(tmp)
    dst = os.path.join(VD, f'o_{sid}.wav')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', tmp, '-af', f'atempo={T_OUT}', '-ar', str(SR), dst], check=True)
    os.remove(tmp)
    dur = len(y) / SR / T_OUT
    ost = tcur + max(0.06, gap * GAP_K)
    aw = [[w[0], round(ast + (w[1] - a) / T_ANIM, 3), round(ast + (w[2] - a) / T_ANIM, 3)] for w in words]
    ow = [[w[0], round(ost + f(w[1] - a) / T_OUT, 3), round(ost + f(w[2] - a) / T_OUT, 3)] for w in words]
    voice.append(dict(id=sid, start=ast, dur=round((b - a) / T_ANIM, 3), text=text, words=aw))
    vout.append(dict(id=sid, file=f'assets/voice/o_{sid}.wav', start=round(ost, 3), dur=round(dur, 3), words=ow))
    warp.append((ast, ost))
    for wa, wo in zip(aw, ow): warp.append((wa[1], wo[1]))
    warp.append((ast + (b - a) / T_ANIM, ost + dur))
    print(f'{sid:4s} anim {ast:6.2f}  out {ost:6.2f}–{ost + dur:6.2f}  (−{removed:.2f} s pauses)')
    tcur = ost + dur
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
open(os.path.join(ROOT, 'src', 'voice.js'), 'w').write(js)
