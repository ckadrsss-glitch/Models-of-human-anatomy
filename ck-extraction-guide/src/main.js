// Player (Play / Pause / Restart, scrubbing, scene buttons, sound) + headless render API (window.CK) for tools/render.cjs.
import { Film } from './film.js';
import { DURATION, FPS, SCENE_LIST, LANG } from './timeline.js';

const q = new URLSearchParams(location.search);
const RENDER = q.has('render');
const film = new Film();
const $ = (id) => document.getElementById(id);
$('stage').appendChild(film.out);
if (LANG === 'en') { $('audio').src = 'assets/audio_en/mix.m4a'; document.documentElement.lang = 'en'; }
if (RENDER) document.body.classList.add('render');
try { await film.init(); } catch (e) {
  console.error(e); const l = $('loading'); if (l) l.textContent = 'Не удалось загрузить 3D-сцену. Откройте проект через веб-сервер (см. README).'; throw e;
}
window.CK = { duration: DURATION, fps: FPS, renderFrame: (i) => film.renderFrame(i), renderTime: (t) => film.renderTime(t), grab: (type, qq) => film.grab(type, qq), film };
window.ready = true;
$('loading')?.remove();

if (!RENDER) {
  let playing = false, t = +(q.get('t') || 0), last = 0;
  const audio = $('audio'), scrub = $('scrub'), time = $('time');
  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(1).padStart(4, '0')}`;
  const draw = () => { film.renderTime(t); scrub.value = t / DURATION * 1000; time.textContent = `${fmt(t)} / ${fmt(DURATION)}`; };
  const syncAudio = (force) => {
    if (audio.muted) { audio.pause(); return; }
    if (playing) { if (force || Math.abs(audio.currentTime - t) > 0.12) audio.currentTime = t; audio.play().catch(() => {}); } else audio.pause();
  };
  const setPlaying = (p) => {
    playing = p; last = performance.now();
    $('play').innerHTML = p ? '<svg viewBox="0 0 24 24"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>';
    $('play').setAttribute('aria-label', p ? 'Пауза' : 'Воспроизвести');
    syncAudio(true);
  };
  const loop = (now) => {
    if (playing) {
      if (!audio.paused && !audio.muted && audio.readyState >= 2) t = audio.currentTime; else t += (now - last) / 1000;
      last = now;
      if (t >= DURATION) { t = DURATION - 1e-3; setPlaying(false); }
      draw();
    }
    requestAnimationFrame(loop);
  };
  $('play').onclick = () => { if (t >= DURATION - 0.01) t = 0; setPlaying(!playing); };
  film.out.onclick = () => $('play').click();
  $('restart').onclick = () => { t = 0; draw(); syncAudio(true); };
  scrub.oninput = () => { t = scrub.value / 1000 * DURATION; draw(); syncAudio(true); };
  $('sound').onclick = () => { audio.muted = !audio.muted; $('sound').textContent = audio.muted ? '🔇 Звук' : '🔊 Звук'; $('sound').classList.toggle('on', !audio.muted); syncAudio(true); };
  const sc = $('scenes');
  SCENE_LIST.forEach(([name, t0]) => { const b = document.createElement('button'); b.textContent = name; b.onclick = () => { t = t0 + 0.01; draw(); syncAudio(true); }; sc.appendChild(b); });
  addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); $('play').click(); }
    if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') { t = Math.min(DURATION - 1e-3, Math.max(0, t + (e.code === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 1 : 1 / FPS))); draw(); syncAudio(true); }
  });
  draw(); requestAnimationFrame(loop);
}
