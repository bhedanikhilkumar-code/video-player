// Round 14961 (w15): with nothing loaded, "Set A" recorded 0 and the panel said "A 0:00 - set B to start repeating", and "Set B"
// answered "B must be after A" - a range that does not exist on a page with no video. The B = end chip already refuses with
// "Load a video first."; the two chips beside it do not.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
const FIXTURE = '/tmp/fixture60.mp4';
const label = (p) => p.evaluate(() => { const e = document.getElementById('abLabel'); return e ? (e.innerText || e.textContent || '').trim() : ''; });

harness(async ({ p, c, boot }) => {
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
  await boot();
  await new Promise((r) => setTimeout(r, 1200));

  // Nothing is loaded yet.
  await p.evaluate(() => document.getElementById('aBtn').click());
  await new Promise((r) => setTimeout(r, 300));
  const emptyA = await label(p);
  assert.ok(!/^A 0:0/.test(emptyA), 'with nothing loaded, Set A recorded a time and said "' + emptyA + '"');
  assert.ok(/load a video|Load a video/i.test(emptyA), 'Set A with nothing loaded said "' + emptyA + '" instead of asking for a video');
  await p.evaluate(() => document.getElementById('bBtn').click());
  await new Promise((r) => setTimeout(r, 300));
  const emptyB = await label(p);
  assert.ok(!/B must be after A/.test(emptyB), 'with nothing loaded, Set B answered "' + emptyB + '" - a rule about a range that does not exist');
  assert.ok(/load a video|Load a video/i.test(emptyB), 'Set B with nothing loaded said "' + emptyB + '" instead of asking for a video');

  // Control: with a device file loaded both chips still set the range.
  await p.locator('#lpFile').setInputFiles(FIXTURE);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.evaluate(async () => {
    const v = window.lpVideo, wait = (t) => new Promise((r) => setTimeout(r, t));
    v.currentTime = 5; await wait(700); document.getElementById('aBtn').click(); await wait(300);
    v.currentTime = 8; await wait(700); document.getElementById('bBtn').click(); await wait(400); v.pause();
  });
  const loaded = await label(p);
  assert.strictEqual(loaded, 'Repeating 0:05 to 0:08', 'with a file loaded the chips did not set the range: "' + loaded + '"');
  console.log('PASS round14961: the A-B chips ask for a video - empty "' + emptyA + '" / "' + emptyB + '", loaded "' + loaded + '"');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
