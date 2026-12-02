// Control stills: node tools/stills.cjs outDir t1 t2 …  (headless Chromium, SwiftShader WebGL)
const { chromium } = require('playwright');
const { start } = require('./serve.cjs');
const fs = require('fs'), path = require('path');
(async () => {
  const out = process.argv[2] || 'build/stills'; const ts = process.argv.slice(3).map(Number);
  fs.mkdirSync(out, { recursive: true });
  const port = 8150 + Math.floor(Math.random() * 40); const srv = await start(port);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on('pageerror', (e) => console.log('pageerror', e.message)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('console', m.text().slice(0, 300)); });
  await p.goto(`http://localhost:${port}/index.html?render=1${process.env.FILM_LANG ? '&lang=' + process.env.FILM_LANG : ''}`);
  await p.waitForFunction('window.ready === true', null, { timeout: 300000 });
  for (const t of ts) {
    const t0 = Date.now();
    const data = await p.evaluate((t) => { CK.renderTime(t); return CK.grab('image/jpeg', 0.9); }, t);
    const f = path.join(out, `t${t.toFixed(2).padStart(6, '0')}.jpg`);
    fs.writeFileSync(f, Buffer.from(data.split(',')[1], 'base64'));
    console.log(f, ((Date.now() - t0) / 1000).toFixed(2) + ' s');
  }
  await browser.close(); srv.close();
})();
