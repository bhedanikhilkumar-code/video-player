// GUARD-BUDGET: 60 s - one open stopped halfway, one reload, one replay.
// Round NUM (lane 13): a hidden row stays hidden until the file is played again.
const assert = require('node:assert/strict');
const fs = require('node:fs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const bytes = fs.readFileSync(__dirname + '/round9218-thirty-seconds.mp4');
  const open = async () => {
    await p.locator('#lpFile').setInputFiles({ name: 'hideme.mp4', mimeType: 'video/mp4', buffer: bytes });
    await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
    await p.evaluate(() => { lpVideo.currentTime = 15; return lpVideo.play().catch(() => {}); });
    await p.waitForTimeout(1300);
    await p.evaluate(() => lpVideo.pause());
    await p.waitForTimeout(600);
  };
  const shelf = async () => p.evaluate(() => { const b = document.getElementById('lpRecs505'); return b ? b.textContent.replace(/\s+/g, ' ').trim() : ''; });
  await open();
  assert.ok((await shelf()).indexOf('Continue from') > 0, 'the file is on the shelf with a place to go back to, saw ' + (await shelf()).slice(-160));
  const hid = await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#lpRecs505 button')).find((x) => /Hide/i.test(x.textContent));
    if (!b) return 'no hide'; b.click(); return 'clicked';
  });
  assert.equal(hid, 'clicked', 'the shelf offers Hide on the row, saw ' + hid);
  await p.waitForTimeout(700);
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(2600);
  const afterReload = await shelf();
  assert.equal(afterReload.indexOf('hideme.mp4'), -1, 'a hidden row stays hidden after a reload, saw ' + afterReload.slice(-200));
  await open();
  await p.waitForTimeout(700);
  const afterPlay = await shelf();
  assert.ok(afterPlay.indexOf('hideme.mp4') > 0, 'and playing the file again brings it back, saw ' + afterPlay.slice(-200));
  console.log('PASS NUM: a hidden row stays hidden across a reload, and playing the file again brings it back');
  process.exit(0);
}).catch((e) => { console.error('FAIL NUM: ' + e.message); process.exit(1); });
