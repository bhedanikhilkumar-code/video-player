// GUARD-BUDGET: 60 s - measured against a 5 s default; it seeds the store at its cap and opens one file.
// Run: node tests/round13422-the-cap-names-the-file-it-forgot.browser.cjs
// Round 13422 (lane 13): when the Recommended shelf is full, the sentence that says so names the file that dropped off it. That
// sentence is handed the row's KEY, and round 13391 changed a device file's key from its name to "file:<name>|<size>|<modified>" -
// so the sentence now reads out a store key instead of a file name. The sentence has to name the file the way the person knows it.
const assert = require('node:assert/strict');
const fs = require('node:fs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  // Fill the shelf to its cap with rows for files that are gone, oldest first, then open one more.
  const CAP = await p.evaluate(() => window.__vpRecentMax12836);
  await p.evaluate((cap) => {
    const m = {};
    for (let i = 0; i < cap; i++) m['file:old-' + i + '.mp4|1000|' + (1700000000 + i)] = { p: 1, t: 1700000000 + i, d: 10, n: 'old-' + i + '.mp4' };
    localStorage.setItem('vp-lphist.v1', JSON.stringify(m));
  }, CAP);
  await p.reload();
  await p.waitForFunction(() => window.lpVideo, null, { timeout: 60000 });

  // The cap also tells the app's own notes about the file it dropped, by name.
  await p.evaluate(() => { window.__forgot = []; window.__vpForgetObserved13109 = function (n) { window.__forgot.push(String(n)); }; });

  const bytes = fs.readFileSync(__dirname + '/round9218-thirty-seconds.mp4');
  await p.locator('#lpFile').setInputFiles({ name: 'new.mp4', mimeType: 'video/mp4', buffer: bytes });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(1500);

  const said = await p.evaluate(() => {
    const t = Array.from(document.querySelectorAll('[role="status"], .toast, #toast, [id*=toast]'))
      .map((e) => e.textContent.trim()).filter((s) => /Recommended holds/.test(s));
    return t.length ? t[t.length - 1] : '';
  });
  assert.ok(said, 'the cap says which file it dropped, saw no sentence at all');
  assert.ok(!/file:/.test(said), 'the sentence names the file, not its store key, saw: ' + said);
  assert.ok(!/\|/.test(said), 'and no part of the key leaks into the sentence, saw: ' + said);
  assert.ok(/old-0\.mp4/.test(said), 'and it names the oldest file, saw: ' + said);
  const forgot = await p.evaluate(() => window.__forgot || []);
  assert.ok(forgot.indexOf('old-0.mp4') >= 0, 'and the app forgets the file by its name, not its key, saw ' + JSON.stringify(forgot));
  assert.ok(!forgot.some((n) => n.indexOf('file:') === 0 || n.indexOf('|') >= 0), 'and no key is handed to the forget path, saw ' + JSON.stringify(forgot));

  console.log('PASS 13422: the cap names the file it forgot - "' + said + '"');
  process.exit(0);
}).catch((e) => { console.error('FAIL 13422: ' + e.message); process.exit(1); });
