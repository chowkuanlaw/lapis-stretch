// Temporary: what does Lapis's 3D check see in plain Electron (no Playwright)? Usage: electron win-3d-probe.cjs <renderer dir>
const { app, BrowserWindow } = require('electron'); const path = require('path');
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, webPreferences: { contextIsolation: true, sandbox: true } });
  await w.loadFile(path.resolve(process.argv.find(a => a.startsWith('--renderer=')).slice(11), 'index.html'), { query: { view: 'main' } });
  const r = await w.webContents.executeJavaScript(`(async () => {
    const f = o => { const g = document.createElement('canvas').getContext('webgl2', o); if (!g) return null; const d = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : g.RENDERER); };
    return { plain: f(), fastOnly: f({ failIfMajorPerformanceCaveat: true }), lapisUses3D: await window.lapis3d.want(), three: typeof window.THREE };
  })()`);
  console.log('PROBE ' + JSON.stringify({ platform: process.platform, electron: process.versions.electron, webgl: app.getGPUFeatureStatus().webgl, ...r }));
  app.exit(0);
}).catch(e => { console.log('PROBE ERROR ' + e); app.exit(1); });
