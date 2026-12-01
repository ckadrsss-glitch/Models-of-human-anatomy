// Render single film frames for checking: node tools/frames.cjs outDir t1 t2 …   (film seconds)
const { chromium } = require('playwright'); const { start } = require('./serve.cjs'); const fs = require('fs'), path = require('path');
(async () => {
  const [out, ...ts] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const port = 8200 + Math.floor(Math.random() * 40); const srv = await start(port);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on('pageerror', (e) => console.log('pageerror', e.message)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('console', m.text().slice(0, 300)); });
  await p.goto(`http://localhost:${port}/index.html?render=1`); await p.waitForFunction('window.ready===true', null, { timeout: 120000 });
  for (const t of ts) { const d = await p.evaluate((t) => { CK.renderTime(+t); return CK.grab('image/jpeg', 0.9); }, t); fs.writeFileSync(path.join(out, `f_${String(t).padStart(5, '0')}.jpg`), Buffer.from(d.split(',')[1], 'base64')); console.log(t); }
  await b.close(); srv.close();
})();
