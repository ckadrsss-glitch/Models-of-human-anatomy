// Renders every frame around each scene boundary / payoff cut (±4 frames) plus a 0.5 s sweep; reports page errors.
const { chromium } = require('playwright'); const { start } = require('./serve.cjs');
(async () => {
  const { SCENES, PAYOFF, DURATION } = await import('../src/timeline.js');
  const port = 8191; const srv = await start(port);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://localhost:${port}/index.html?render=1`); await p.waitForFunction('window.ready===true', null, { timeout: 300000 });
  const fr = new Set();
  for (const t of [...SCENES.map((s) => s.t0), ...PAYOFF, DURATION]) for (let d = -4; d <= 4; d++) fr.add(Math.round(t * 30) + d);
  for (let t = 0; t < DURATION; t += 0.5) fr.add(Math.round(t * 30));
  const list = [...fr].filter((i) => i >= 0 && i < Math.round(DURATION * 30)).sort((a, b) => a - b);
  const bad = await p.evaluate((list) => { const out = []; for (const i of list) { try { CK.renderFrame(i); } catch (e) { out.push([i, e.message]); } } return out; }, list);
  console.log('frames', list.length, 'exceptions', bad.length, JSON.stringify(bad.slice(0, 10)), 'pageerrors', errs.slice(0, 5));
  await b.close(); srv.close();
})();
