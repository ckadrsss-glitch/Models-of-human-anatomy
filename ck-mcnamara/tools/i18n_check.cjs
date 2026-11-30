// English localisation check: renders the whole EN timeline (every 0.2 s + the cover) in headless Chromium
// and lists every on-screen string that still contains Cyrillic after src/i18n.js. Exit 1 if any.
// usage: node tools/i18n_check.cjs [step=0.2] [workers=4]
const { chromium } = require('playwright');
const { start } = require('./serve.cjs');
(async () => {
  const step = +(process.argv[2] || 0.2), workers = +(process.argv[3] || 4);
  const port = 8151; const srv = await start(port);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  process.env.FILM_LANG = 'en';
  const { DURATION_OUT } = await import('../src/lang.js');
  const times = []; for (let t = 0; t < DURATION_OUT; t += step) times.push(+t.toFixed(3));
  const missing = new Set(); let errors = 0;
  await Promise.all(Array.from({ length: workers }, async (_, w) => {
    const p = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
    p.on('pageerror', (e) => { errors++; console.log('pageerror', e.message); });
    await p.goto(`http://localhost:${port}/index.html?render=1&lang=en`);
    await p.waitForFunction('window.ready === true', null, { timeout: 300000 });
    const mine = times.filter((_, i) => i % workers === w);
    await p.evaluate((ts) => { for (const t of ts) CK.renderTime(t); if (ts.length) CK.cover(); }, mine);
    (await p.evaluate(async () => [...(await import('/src/i18n.js')).MISSING])).forEach((s) => missing.add(s));
    await p.close();
  }));
  await browser.close(); srv.close();
  console.log(`EN duration ${DURATION_OUT} s · ${times.length} times checked · page errors ${errors}`);
  if (missing.size) { console.log('UNTRANSLATED:'); [...missing].forEach((s) => console.log('  ' + JSON.stringify(s))); process.exit(1); }
  console.log('no Cyrillic on screen');
})();
