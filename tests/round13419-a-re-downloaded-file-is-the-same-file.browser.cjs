// GUARD-BUDGET: 60 s - measured against a 5 s default; it opens one file three times with a second between the opens.
// Run: node tests/round13419-a-re-downloaded-file-is-the-same-file.browser.cjs
// Round 13419 (lane 13): a device file's row is keyed by name, size and last-modified. A re-download, a copy or a sync gives the
// same file a new modified time, so it arrived as a new identity and the shelf listed it again from "Opened once" - three opens
// of one file read as three files, each saying it had been opened once. A row under the same name and size is the same file; that
// is the rule the saved position already uses (round 13047), and the history row has to use it too.
const assert = require('node:assert/strict');
const fs = require('node:fs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const bytes = fs.readFileSync(__dirname + '/round9218-thirty-seconds.mp4');
  for (let i = 1; i <= 3; i++) {
    await p.locator('#lpFile').setInputFiles({ name: 'clip.mp4', mimeType: 'video/mp4', buffer: bytes });
    await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
    await p.evaluate(() => lpVideo.play().catch(() => {}));
    await p.waitForTimeout(1100);
  }

  const hist = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}'); } catch (e) { return {}; } });
  const rows = Object.keys(hist).filter((k) => hist[k] && hist[k].n === 'clip.mp4');
  assert.equal(rows.length, 1,
    'the shelf keeps one row for one file, so the same bytes opened three times with a new modified time each time are one row, saw ' + JSON.stringify(hist));
  assert.equal(hist[rows[0]].p, 3,
    'and that row says the file was opened three times, saw ' + JSON.stringify(hist[rows[0]]));

  console.log('PASS 13419: a re-downloaded file is the same file - one row, and the count of every open on it');
  process.exit(0);
}).catch((e) => { console.error('FAIL 13419: ' + e.message); process.exit(1); });
