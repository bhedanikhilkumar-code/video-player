// Round 15459 (w9-notes): an import names the notes it cannot file.
//
// Measured on the base: a backup holding a note for a device file whose name is 320 characters imported as "Imported 0
// queued, 0 favourites and 0 playlists. Settings restored." - the note was nowhere, because the app's own rule refuses a
// file id longer than 300 characters, and nothing said the note had been left out. A note it does file is still counted.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { chromium } = require('playwright');
const root = process.cwd();
const fake = require('./fake-player-iframe.cjs');
const VID = 'M7lc1UVf-VE';
function serve() { return new Promise((res, rej) => { const s = http.createServer((q, r) => { try { const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html'; const f = path.join(root, rel); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('no'); return; } r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch (e) { r.statusCode = 500; r.end('e'); } }); s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s)); }); }
async function boot(b, origin) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', acceptDownloads: true });
  const p = await c.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(origin + '/?cb=g' + Math.random().toString(36).slice(2, 7), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await fake.install(p);
  await p.evaluate(() => { try { if (window.vpExpandSection) window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(500);
  return { c, p, errs };
}
const msgOf = (p) => p.evaluate(() => ((document.getElementById('libBackupMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim());
async function confirmAndWait(p) {
  /* Round 16328 (w9-notes): the press that starts the import can land on a page being
     replaced, and that read throws "Execution context was destroyed" - measured twice on
     this guard (19 s each, 02:42 and 02:00) while the same guard passed alone at 38 s.
     Round 16307 covered the read of the line; this is the press itself, so a destroyed
     context counts as "not pressed yet" and the poll keeps going on the new page. */
  for (let i = 0; i < 40; i++) {
    let clicked = false;
    try {
      clicked = await p.evaluate(() => {
        const bg = document.getElementById('vpAskBg');
        if (!bg) return false;
        const shown = (bg.matches && bg.matches(':popover-open')) || getComputedStyle(bg).display !== 'none';
        if (!shown) return false;
        const yes = [...bg.querySelectorAll('button')].find((x) => /^Import$/i.test((x.textContent || '').trim()));
        if (yes) { yes.click(); return true; }
        return false;
      });
    } catch (e) {
      clicked = false;
    }
    if (clicked) break;
    await p.waitForTimeout(150);
  }
  /* Round 16307 (w15): the import can navigate the page while this poll is reading the line, and the read then throws
     "Execution context was destroyed" - measured red in a landing's guard pool twice (19 s) while the same guard passed
     alone. A read that lands on a page being replaced is not an answer, so it is skipped and the poll keeps going; the
     app comes back on its own and the line is read from the new page. */
  for (let i = 0; i < 60; i++) {
    let t = '';
    try { t = await msgOf(p); } catch (e) { t = ''; }
    if (/^Imported |^Nothing /.test(t)) return t;
    await p.waitForTimeout(150);
  }
  try { return await msgOf(p); } catch (e) { return ''; }
}
(async () => {
  const srv = await serve(); const origin = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const problems = [];
  try {
    // a real backup of this app, so the file is one the app made
    const A = await boot(b, origin);
    const file = path.join(os.tmpdir(), 'round15459-' + process.pid + '.json');
    const dl = await Promise.all([A.p.waitForEvent('download'), A.p.click('#libExport')]).then((x) => x[0]);
    await dl.saveAs(file);
    const base = JSON.parse(fs.readFileSync(file, 'utf8'));
    await A.c.close();

    // 1. a note filed under a name the app cannot keep, and one it can
    const longKey = 'file:' + 'x'.repeat(320) + '.mp4';
    const d = JSON.parse(JSON.stringify(base));
    d.notes = { [longKey]: 'note for a file with a very long name' };
    const f1 = path.join(os.tmpdir(), 'round15459-long-' + process.pid + '.json');
    fs.writeFileSync(f1, JSON.stringify(d));
    const B = await boot(b, origin);
    await B.p.setInputFiles('#libImportFile', f1);
    const line = await confirmAndWait(B.p);
    const notes = await B.p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-notes.v1') || 'null'); } catch (e) { return 'THREW'; } });
    assert.equal(notes && notes[longKey] ? 'stored' : 'absent', 'absent', 'the premise: this name is one the app does not keep, got ' + JSON.stringify(notes && Object.keys(notes)));
    assert.ok(/cannot be kept: 1\./.test(line), 'the line names the one note it could not file: ' + JSON.stringify(line));
    await B.c.close();

    // 2. a note the app can file is counted and the sentence is absent
    const d2 = JSON.parse(JSON.stringify(base));
    d2.notes = { [VID]: 'a note that fits' };
    const f2 = path.join(os.tmpdir(), 'round15459-ok-' + process.pid + '.json');
    fs.writeFileSync(f2, JSON.stringify(d2));
    const C = await boot(b, origin);
    await C.p.setInputFiles('#libImportFile', f2);
    const line2 = await confirmAndWait(C.p);
    assert.ok(line2.indexOf('cannot be kept') < 0, 'a note that fits is not called unfilable: ' + JSON.stringify(line2));
    assert.ok(/Notes restored: 1/.test(line2), 'the note that fits is named as restored: ' + JSON.stringify(line2));
    await C.c.close();
  } finally { await b.close(); await new Promise((r) => srv.close(r)); }
  assert.deepEqual(problems, []);
  console.log('round 15459 ok: an import names the notes it cannot file');
})().catch((e) => { console.error(String((e && e.message) || e)); process.exitCode = 1; });
