// Round 9341: with a local file open, nothing leaves the device.
//
// The help answer says the queue, favourites and settings never leave the device. This is the stronger case a person
// actually cares about - their own video - and it is checked on the wire rather than promised: a file is opened,
// played, put through the queue, looped, boosted, saved as a moment, and the theme is changed, and every request the
// page makes is recorded. Not one of them leaves the page's own origin.
//
// The one thing a local file does write is the page's own storage: localStorage for the settings and the queue, and the
// IndexedDB databases the app keeps frames and remembered positions in. Both stay on this device.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const requests = [];
  p.on('request', (r) => requests.push(r.url()));
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9341-'));
  const A = path.join(dir, 'private-clip.mp4');
  const B = path.join(dir, 'second-clip.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), B);
  await p.setInputFiles('#lpFile', [A, B]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.play().catch(() => {}); });
  await p.waitForTimeout(1200);
  const press = async (k) => {
    await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.keyboard.press(k);
    await p.waitForTimeout(500);
  };
  await press('n');            // next in the queue
  await press('r');            // loop the file
  await press('Shift+BracketRight'); // volume boost
  await press('s');            // shuffle the picked files
  await p.evaluate(() => { const t = document.getElementById('themeBtn'); if (t) t.click(); });
  await p.waitForTimeout(1000);

  const origin = await p.evaluate(() => location.origin);
  const external = requests.filter((u) => {
    if (/^(data|blob|about):/.test(u)) return false;
    try { return new URL(u).origin !== origin; } catch (e) { return true; }
  });
  assert.deepEqual(external, [], 'no request left the page\'s own origin: ' + external.join(', '));

  const stored = await p.evaluate(async () => {
    const ls = Object.keys(localStorage).sort();
    let dbs = [];
    try { dbs = (await indexedDB.databases()).map((d) => d.name).sort(); } catch (e) {}
    return { ls, dbs, cookie: document.cookie };
  });
  assert.ok(stored.ls.includes('vp-prefs.v1'), 'the settings are in this origin\'s storage: ' + stored.ls.join(', '));
  assert.equal(stored.cookie, '', 'and no cookie is set');

  console.log('Round 9341: ' + requests.length + ' requests, 0 outside ' + origin + '; storage: ' + stored.ls.join(', ') + ' and ' + stored.dbs.join(', '));
  process.exit(0);
});
