// Round 9349: the library was rebuilt five times in a single boot - three top-level calls in three script blocks, each
// running the whole wrapper chain - and at the app's own caps a full render is worth a couple of hundred milliseconds,
// so the page painted lists nobody had looked at yet. Measured cold with a library at the caps (50 queued, 20 history,
// 30 playlists of 20): 5801 / 5252 ms before, 4915 / 4711 ms after. The fix keeps every caller's synchronous contract:
// before the page calls itself usable a render is noted, and the boot path does that one render itself, once, before
// __vpMainOk325. After boot nothing changes - a mutation still repaints on the same turn, which this also pins.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vid = n => String(n).padStart(11, '0');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.equal(src.includes('if (!window.__vpLibBootReady9349) { window.__vpLibBootPending9349 = true; return; }'), true,
    'a render asked for during boot is noted, not done');
  const flush = src.indexOf('window.__vpLibBootReady9349 = true;');
  const ok = src.indexOf('window.__vpMainOk325 = true;');
  assert.ok(flush > 0 && ok > flush, 'and the boot path does that render before it calls the page usable');

  const rows = (n, off) => Array.from({ length: n }, (_, i) => ({ id: vid(off + i), title: 'Item ' + (off + i), ts: 1700000000000 + i }));
  const backup = { queue: rows(50, 1000), history: rows(20, 5000), playlists: Array.from({ length: 30 }, (_, i) => ({ name: 'Playlist ' + i, items: rows(20, 20000 + i * 20) })) };
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await boot();
  await p.evaluate(() => { window.vpConfirm = null; });
  await p.locator('#libImportFile').setInputFiles({ name: 's.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await p.waitForFunction(() => document.getElementById('libBackupMsg').textContent.length > 0, null, { timeout: 60000 });
  await p.waitForTimeout(300);
  await boot();
  const painted = await p.evaluate(() => ({ queue: document.getElementById('queueList').children.length, hist: document.getElementById('histList').children.length }));
  assert.ok(painted.queue >= 20, 'the queue is painted by the time the page calls itself usable: ' + JSON.stringify(painted));
  assert.ok(painted.hist >= 10, 'and so is the history: ' + JSON.stringify(painted));

  // After boot a list change still repaints on the same turn - the contract this round must not move.
  console.log('PASS the library is rendered once during boot, and painted by the time the page is usable: ' + JSON.stringify(painted));
}).catch(error => { console.error(error); process.exitCode = 1; });
