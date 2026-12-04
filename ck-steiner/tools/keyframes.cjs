// Render approval keyframes: node tools/keyframes.cjs <outDir> [names...]
const { chromium } = require('playwright'); const { start } = require('./serve.cjs');
const fs = require('fs'), path = require('path');
(async () => {
  const [out, ...names] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const port = 8160 + Math.floor(Math.random() * 30); const srv = await start(port);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on('pageerror', (e) => console.log('pageerror', e.message));
  await p.goto(`http://localhost:${port}/index.html?render=1&part=${process.env.PART || "s"}`); await p.waitForFunction('window.ready===true', null, { timeout: 300000 });
  const all = names.length ? names : await p.evaluate(async () => Object.keys((await import('/src/keys.js')).KEYS));
  for (const n of all) {
    const data = await p.evaluate((n) => { CK.key(n); return CK.grab('image/jpeg', 0.92); }, n);
    fs.writeFileSync(path.join(out, `${n}.jpg`), Buffer.from(data.split(',')[1], 'base64')); console.log('key', n);
  }
  await b.close(); srv.close();
})();
