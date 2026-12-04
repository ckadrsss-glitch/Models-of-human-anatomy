// Reels cover (1080×1920 PNG + JPG): node tools/cover.cjs export/CK_BIOMECHANICS_KIM_ANALYSIS_V2_RETENTION_COVER
const { chromium } = require('playwright'); const { start } = require('./serve.cjs'); const fs = require('fs');
(async () => {
  const out = process.argv[2] || 'export/CK_BIOMECHANICS_KIM_ANALYSIS_V2_RETENTION_COVER';
  const port = 8177; const srv = await start(port);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.on('pageerror', (e) => console.log('pageerror', e.message));
  await p.goto(`http://localhost:${port}/index.html?render=1${process.env.FILM_LANG === 'en' ? '&lang=en' : ''}`); await p.waitForFunction('window.ready===true', null, { timeout: 300000 });
  for (const [ext, type] of [['png', 'image/png'], ['jpg', 'image/jpeg']]) {
    const data = await p.evaluate((type) => { CK.cover(); return CK.grab(type, 0.95); }, type);
    fs.writeFileSync(`${out}.${ext}`, Buffer.from(data.split(',')[1], 'base64'));
  }
  await b.close(); srv.close(); console.log('cover written', out);
})();
