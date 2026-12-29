// Round 9342: the Settings sentence names the things the app actually remembers.
//
// It said: "Everything the app remembers is stored on this device only: volume, speed, theme, language, queue modes, the
// sleep timer and saver choices." The first half is true - all of it is on this device - but the list after the colon
// reads as the whole of what is remembered, and it is not: the app also keeps your lists, what you watched recently,
// your watch stats and where you stopped. A person reading the sentence would not expect a watch history to exist.
//
// This drives a short session, reads what the app really stored, and holds the sentence to it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9342-'));
  const A = path.join(dir, 'watched.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  await p.setInputFiles('#lpFile', [A]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.currentTime = 9; v.play().catch(() => {}); });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const t = document.getElementById('themeBtn'); if (t) t.click(); });
  await p.waitForTimeout(600);

  const stored = await p.evaluate(async () => {
    const ls = Object.keys(localStorage).sort();
    let dbs = [];
    try { dbs = (await indexedDB.databases()).map((d) => d.name).sort(); } catch (e) {}
    return { ls, dbs };
  });
  // What the app really keeps, by the keys it writes for them.
  assert.ok(stored.ls.includes('vp-lphist.v1'), 'the app keeps what you opened recently (' + stored.ls.join(', ') + ')');
  assert.ok(stored.ls.includes('vp-stats.v1'), 'and watch stats');
  assert.ok(stored.dbs.includes('vp-remember.v1'), 'and where you stopped, in its own database');

  const sentence = await p.evaluate(() => document.getElementById('settingsHint').textContent.replace(/\s+/g, ' ').trim());
  assert.match(sentence, /stored on this device only/i, 'the sentence still says it stays on this device: ' + sentence);
  assert.match(sentence, /recently|history/i, 'and names the recently watched list it keeps: ' + sentence);
  assert.match(sentence, /stats/i, 'and the watch stats: ' + sentence);
  assert.match(sentence, /where you stopped|resume/i, 'and the remembered position: ' + sentence);

  console.log('Round 9342: the sentence names ' + ['recently watched', 'stats', 'where you stopped'].join(', ') + ' as well as the settings: "' + sentence + '"');
  process.exit(0);
});
