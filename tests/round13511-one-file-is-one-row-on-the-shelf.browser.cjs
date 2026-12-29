// GUARD-BUDGET: 45 s - one open, one stop mid-file, one reload.
// Round NUM (lane 13): one file is one row on the Recommended shelf.
const assert = require('node:assert/strict');
const fs = require('node:fs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const bytes = fs.readFileSync(__dirname + '/round9218-thirty-seconds.mp4');
  await p.locator('#lpFile').setInputFiles({ name: 'halfway.mp4', mimeType: 'video/mp4', buffer: bytes });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.evaluate(() => { lpVideo.currentTime = 15; return lpVideo.play().catch(() => {}); });
  await p.waitForTimeout(1400);
  await p.evaluate(() => lpVideo.pause());
  await p.waitForTimeout(700);
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(2600);
  const rows = await p.evaluate(() => Array.from(document.querySelectorAll('#lpRecsList505 li')).map((li) => li.textContent.replace(/\s+/g, ' ').trim()));
  const mine = rows.filter((r) => r.indexOf('halfway.mp4') === 0);
  assert.equal(mine.length, 1, 'one file with a saved place is one row on the shelf, saw ' + JSON.stringify(rows));
  assert.ok(mine[0].indexOf('Continue from ') > 0 && mine[0].indexOf('Opened') === -1,
    'and it is the Continue row, because there is a place to go back to, saw ' + JSON.stringify(mine[0]));
  assert.ok(/Continue from 0:1[0-9] · [0-9]{2}%/.test(mine[0]),
    'and it says how far in the file the place is, now that it finds the length, saw ' + JSON.stringify(mine[0]));
  console.log('PASS NUM: one file with a saved place is one row, and the row says where the place is');
  process.exit(0);
}).catch((e) => { console.error('FAIL NUM: ' + e.message); process.exit(1); });
