// Control images of the construction (brief §9), rendered before the full render.
// usage: node tools/qa_stills.cjs [outDir=docs/qa]
//  V2 (brief §15): 01 start retroinclination · 02 frontal SS · 03 omega loop + tie-back · 04 stop under the bracket base · 05 TMA passive ·
//  06 both wires activated · 07 gauge + M = F × d · 08 sagittal force system · 09 start vs target root
const { chromium } = require('playwright'); const { start } = require('./serve.cjs'); const fs = require('fs'), path = require('path');
(async () => {
  const out = process.argv[2] || 'docs/qa'; fs.mkdirSync(out, { recursive: true });
  const port = 8240 + Math.floor(Math.random() * 30); const srv = await start(port);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.on('pageerror', (e) => console.log('pageerror', e.message));
  await p.goto(`http://localhost:${port}/index.html?render=1`); await p.waitForFunction('window.ready===true', null, { timeout: 300000 });
  const shot = async (name, o, t = 36.5) => {
    const d = await p.evaluate(([o, t]) => {
      const f = CK.film; Object.assign(f, { forceAll: true, hide: null, sectionOverride: false, actOverride: null, engOverride: null, passiveGhost: false, ligOverride: null, ghostOverride: 0, riskOverride: null, insOverride: null, gaugeOverride: 0, noOverlay: true, camOverride: null }, o);
      CK.renderTime(t); const g = CK.grab('image/jpeg', 0.93);
      Object.assign(f, { forceAll: false, hide: null, sectionOverride: null, actOverride: null, engOverride: null, passiveGhost: false, ligOverride: null, ghostOverride: null, riskOverride: null, insOverride: null, gaugeOverride: null, noOverlay: false, camOverride: null });
      return g;
    }, [o, t]);
    fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(d.split(',')[1], 'base64')); console.log(name);
  };
  const film = async (name, t) => { const d = await p.evaluate((t) => { CK.renderTime(t); return CK.grab('image/jpeg', 0.93); }, t); fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(d.split(',')[1], 'base64')); console.log(name); };
  // V2.1 — TMA cantilever hook on the main archwire (brief: 5 control frames) + the construction checks of V2
  const H = await p.evaluate(() => CK.film.hookR.H);
  await shot('C1_free_TMA_hook_before_activation', { insOverride: 1, engOverride: 1, actOverride: 0, ligOverride: true, passiveGhost: false, camOverride: { az: -96, el: 4, dist: 58, tgt: [H[0], H[1] + 2.4, H[2] + 1.0], fov: 30 } });
  await film('C2_cantilever_activation_gauge', 34.6);
  await shot('C3_hook_engaged_on_SS_closeup', { insOverride: 1, engOverride: 1, actOverride: 1, ligOverride: true, camOverride: { az: -94, el: 6, dist: 26, tgt: [H[0], H[1] + 0.3, H[2]], fov: 30 } });
  await shot('C3b_hook_engaged_on_SS_oblique', { insOverride: 1, engOverride: 1, actOverride: 1, ligOverride: true, camOverride: { az: -125, el: -12, dist: 28, tgt: [H[0], H[1], H[2]], fov: 30 } });
  await shot('C4_lateral_activated_construction', { insOverride: 1, engOverride: 1, actOverride: 1, ligOverride: true, camOverride: { az: -90, el: 4, dist: 150, tgt: [-16, -9, -3], fov: 30 } });
  await shot('C4b_frontal_activated_construction', { insOverride: 1, engOverride: 1, actOverride: 1, ligOverride: true, camOverride: { az: 0, el: 4, dist: 196, tgt: [0, -10, -4], fov: 30 } });
  await shot('C4c_occlusal_activated_construction', { insOverride: 1, engOverride: 1, actOverride: 1, ligOverride: true, camOverride: { az: 0, el: -84, dist: 215, tgt: [0, -12, -8], fov: 30 } });
  await film('C5_force_moment_system', 42.4);
  await film('01_start_retroinclination_section', 6.2);
  await shot('03_omega_loop_tieback_16', { camOverride: { az: -88, el: 4, dist: 34, tgt: [-30.0, -11.4, -19.2], fov: 30 } });
  await film('04_mechanical_stop_sagittal', 45.2);
  await film('06d_slot_wall_contact_section', 37.1);
  await film('08_sagittal_force_system', 49.2);
  await film('09_start_vs_target_root', 53.9);
  await b.close(); srv.close();
})();
