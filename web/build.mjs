// Puts the Kampung Kuih site in web/dist: its own pages plus the app's kuih engine from renderer/.
// No dependencies. Run: node web/build.mjs
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = dirname(fileURLToPath(import.meta.url)), renderer = join(web, '..', 'renderer'), out = join(web, 'dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of ['index.html', 'style.css', 'site.js', 'stories.js']) cpSync(join(web, f), join(out, f));
for (const f of ['data.js', 'mascot.js', 'mascot3d.js', 'food.js', 'models', 'vendor', 'fonts']) cpSync(join(renderer, f), join(out, f), { recursive: true });

// The dance songs live inside the app (renderer/app.js). Lift them out as they are, so the site plays the very same tunes.
// The build stops if they have moved, rather than publishing a silent dance.
const app = readFileSync(join(renderer, 'app.js'), 'utf8').replace(/\r\n/g, '\n');
const cut = (from, to) => {
  const a = app.indexOf(from), b = app.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error(`web/build.mjs: cannot find "${a < 0 ? from : to}" in renderer/app.js`);
  return app.slice(a, b);
};
writeFileSync(join(out, 'songs.js'), `/* Made by web/build.mjs from renderer/app.js. Do not edit here. */
window.LapisSongs = (function () {
  'use strict';
  let ac = null, eggMaster = null;
  const st = { remix: false }, vol = () => 1;   // the app's normal tune at its normal volume
${cut('  const DANCES = {', '  const eggStyle')}
${cut('  /* Four original tunes', '  /* ---------- boot')}
  return {
    DANCES,
    play: playSong,
    stop() {
      if (!eggMaster) return;
      const old = eggMaster; eggMaster = null;
      old.gain.setTargetAtTime(0, ac.currentTime, 0.08);
      setTimeout(() => old.disconnect(), 500);
    }
  };
})();
`);
console.log('Built web/dist');
