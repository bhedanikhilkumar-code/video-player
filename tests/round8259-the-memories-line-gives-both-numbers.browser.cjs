// Round 8259: the per-video memories store already merges - a restore adds the backup's memories and keeps the ones
// this device held - but the line beside it gave a bare count, which reads as the total once the store can hold more
// than the backup brought. It gives both numbers when they differ, in a noun true of the store: videos with memories.
// Three cases: a device holding memories for one video imports a backup with another's (both kept, both numbers);
// an empty device gets the plain count; a backup with no memories leaves this device's untouched and claims nothing.
const assert = require('node:assert/strict');
const A = 'aaaaaaaaaaa', B = 'bbbbbbbbbbb', C = 'ccccccccccc';
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const restore = async (local, file) => {
    await p.evaluate((arg) => {
      if (arg.local) localStorage.setItem('vp-vmem.v1', JSON.stringify(arg.local)); else localStorage.removeItem('vp-vmem.v1');
      localStorage.removeItem('vp-lastrestore.v1');
    }, { local });
    // a settled page for each case: the previous import reloads, and a stub set mid-reload is lost
    await boot();
    await p.evaluate(() => { window.vpConfirm = function () { return Promise.resolve(true); }; });
    const settings = file ? { vmem: file } : {};
    const incoming = { app: 'hd-video-player', version: 2, queue: [{ id: C, title: 'q' }], settings };
    await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(incoming)) });
    await p.waitForTimeout(2500);
    return p.evaluate(() => ({
      stored: (() => { try { return JSON.parse(localStorage.getItem('vp-vmem.v1') || 'null'); } catch (e) { return null; } })(),
      ledger: (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || ''
    }));
  };

  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();

  // 1. the device holds memories for one video, the backup brings another's
  const both = await restore({ [A]: { speed: 1.5 } }, { [B]: { speed: 0.75 } });
  assert.ok(both.stored[A], 'the memories this device already kept survive: ' + JSON.stringify(both.stored));
  assert.ok(both.stored[B], 'and the backup\'s memories arrive: ' + JSON.stringify(both.stored));
  assert.match(both.ledger, /Per-file memories: 2 videos on this device, 1 of them from the backup\./, 'the line gives both numbers: ' + JSON.stringify(both.ledger));

  // 2. an empty device gets the plain count
  await boot();
  const fresh = await restore(null, { [B]: { speed: 0.75 } });
  assert.match(fresh.ledger, /Per-file memories restored: 1\./, 'the plain count on an empty device: ' + JSON.stringify(fresh.ledger));
  assert.doesNotMatch(fresh.ledger, /from the backup/, 'with no second number to give: ' + JSON.stringify(fresh.ledger));

  // 3. a backup with no memories leaves this device's alone
  await boot();
  const untouched = await restore({ [A]: { speed: 1.5 } }, null);
  assert.deepEqual(untouched.stored[A], { speed: 1.5 }, 'a backup with no memories does not touch this device\'s: ' + JSON.stringify(untouched.stored));
  assert.doesNotMatch(untouched.ledger, /Per-file memories/, 'and claims nothing: ' + JSON.stringify(untouched.ledger));
  assert.deepEqual(errors, []);
  console.log('PASS the memories line gives both numbers when the device holds more than the backup brought');
}).catch(e => { console.error(e); process.exitCode = 1; });
