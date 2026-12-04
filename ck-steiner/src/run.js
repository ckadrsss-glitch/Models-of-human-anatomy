// Steiner film runtime: each frame = part timeline → renderComp (src/keys.js) → keywords → brand outro (1.5 s).
import { MOD } from './part.js';
import { backgroundCanvas, drawLogo, BRAND } from './brand.js';
import { smooth } from './tl.js';
export function install(film) {
  film.duration = MOD.DURATION;
  film.renderTime = function (t) {
    t = Math.min(Math.max(t, 0), MOD.DURATION - 1e-6); this.tOut = t;
    const f = MOD.frame(t);
    this.renderComp(f.cam, f.skulls, function (x, items) { f.draw.call(this, x, items, t); MOD.keywords?.(this, x, t); }, { alpha: f.alpha ?? 1 });
    this.t = t;
    if (t >= MOD.OUTRO_T0) {
      const u = t - MOD.OUTRO_T0, x = this.ctx;
      x.save(); x.globalAlpha = smooth(u / 0.4); x.drawImage(backgroundCanvas(), 0, 0); x.restore();
      drawLogo(x, BRAND.width / 2, BRAND.height * 0.455, { circleA: smooth((u - 0.25) / 0.45), wordA: smooth((u - 0.6) / 0.45) });
    }
    return this.out;
  };
  film.renderFrame = function (i) { return this.renderTime(i / 30); };
}
