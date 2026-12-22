// Puts the Kampung Kuih site in web/dist: its own pages plus the app's kuih engine from renderer/.
// No dependencies. Run: node web/build.mjs
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = dirname(fileURLToPath(import.meta.url)), renderer = join(web, '..', 'renderer'), out = join(web, 'dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of ['index.html', 'style.css', 'site.js', 'stories.js']) cpSync(join(web, f), join(out, f));
for (const f of ['data.js', 'mascot.js', 'mascot3d.js', 'food.js', 'models', 'vendor', 'fonts']) cpSync(join(renderer, f), join(out, f), { recursive: true });
console.log('Built web/dist');
