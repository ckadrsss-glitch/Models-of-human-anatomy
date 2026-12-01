// Control images of the construction (brief §9), rendered before the full render.
// usage: node tools/qa_stills.cjs [outDir=docs/qa]
//  01 frontal SS base arch · 02 lateral: mechanical stop under the 11 bracket base · 03 molar 16: two separate tubes + cinch-back ·
//  04 TMA before activation · 05 both wires after activation · 06 sagittal section with the force system · 07 start vs target root
const { chromium } = require('playwright'); const { start } = require('./serve.cjs'); const fs = require('fs'), path = require('path');
(async () => {
  const out = process.argv[2] || 'docs/qa'; fs.mkdirSync(out, { recursive: true });
  const port = 8240 + Math.floor(Math.random() * 30); const srv = await start(port);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.on('pageerror', (e) => console.log('pageerror', e.message));
  await p.goto(`http://localhost:${port}/index.html?render=1`); await p.waitForFunction('window.ready===true', null, { timeout: 300000 });
  const shot = async (name, o, t = 30) => {
    const d = await p.evaluate(([o, t]) => {
      const f = CK.film; Object.assign(f, { forceAll: true, hide: null, sectionOverride: false, actOverride: null, engOverride: null, passiveGhost: false, ligOverride: null, ghostOverride: 0, riskOverride: null, noOverlay: true, camOverride: null }, o);
      CK.renderTime(t); const g = CK.grab('image/jpeg', 0.93);
      Object.assign(f, { forceAll: false, hide: null, sectionOverride: null, actOverride: null, engOverride: null, passiveGhost: false, ligOverride: null, ghostOverride: null, riskOverride: null, noOverlay: false, camOverride: null });
      return g;
    }, [o, t]);
    fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(d.split(',')[1], 'base64')); console.log(name);
  };
  await shot('qa_01_frontal_SS_base_arch', { hide: { tma: true }, camOverride: { az: 0, el: 2, dist: 205, tgt: [0, -11, -4], fov: 30 } });
  await shot('qa_02_lateral_mechanical_stop_11', { hide: { tma: true }, camOverride: { az: -72, el: -6, dist: 52, tgt: [-4.2, -14.2, 11.6], fov: 30 } });
  await shot('qa_02b_frontal_stop_closeup', { hide: { tma: true }, camOverride: { az: -4, el: -8, dist: 62, tgt: [0, -14.4, 12.2], fov: 30 } });
  await shot('qa_03_molar16_two_tubes_cinchback', { camOverride: { az: -112, el: 6, dist: 46, tgt: [-30.8, -11, -21.2], fov: 30 } });
  await shot('qa_04_TMA_before_activation', { actOverride: 0, engOverride: 0, ligOverride: false, camOverride: { az: -24, el: 6, dist: 120, tgt: [-4, -11, 4], fov: 30 } });
  await shot('qa_04b_TMA_before_activation_frontal', { actOverride: 0, engOverride: 0, ligOverride: false, camOverride: { az: 0, el: 4, dist: 190, tgt: [0, -10, -4], fov: 30 } });
  await shot('qa_05_both_wires_activated', { actOverride: 1, engOverride: 1, ligOverride: true, camOverride: { az: -24, el: 6, dist: 120, tgt: [-4, -11, 4], fov: 30 } });
  await shot('qa_05b_both_wires_activated_frontal', { actOverride: 1, engOverride: 1, ligOverride: true, camOverride: { az: 0, el: 4, dist: 190, tgt: [0, -10, -4], fov: 30 } });
  await shot('qa_05c_occlusal_both_wires', { actOverride: 1, engOverride: 1, ligOverride: true, camOverride: { az: 0, el: -84, dist: 215, tgt: [0, -12, -8], fov: 30 } });
  const film = async (name, t) => { const d = await p.evaluate((t) => { CK.renderTime(t); return CK.grab('image/jpeg', 0.93); }, t); fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(d.split(',')[1], 'base64')); console.log(name); };
  await film('qa_06_section_force_system', 48.6);
  await film('qa_06b_section_wires_closeup', 43.9);
  await film('qa_07_start_vs_target_root', 52.0);
  await film('qa_07b_final_start_target_3D', 56.4);
  await film('qa_08_straight_wire_tipping_risk', 16.0);
  await film('qa_09_reactions_molar', 53.1);
  await b.close(); srv.close();
})();
