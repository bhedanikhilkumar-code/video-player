// Emptying the Recently removed bin was the one destructive list action with no Undo: one tap and up to 20
// recoverable videos were gone. The bin restores now.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const bin = [1, 2, 3].map(i => ({ list: 'later', at: now - i * 60000, item: { id: 'binitem' + String(i).padStart(4, '0'), title: 'removed ' + i, ts: now } }));
    localStorage.setItem('vp-bin.v1', JSON.stringify(bin));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const out = await p.evaluate(() => new Promise(async resolve => {
    const readBin = () => { try { return JSON.parse(localStorage.getItem('vp-bin.v1') || '[]').length; } catch (e) { return -1; } };
    const before = readBin();
    document.getElementById('binBtn').click();
    await new Promise(r => setTimeout(r, 300));
    const eb = document.getElementById('binEmpty');
    if (!eb) return resolve({ before, afterEmpty: -1, afterUndo: -1, note: 'no empty button' });
    eb.click();
    await new Promise(r => setTimeout(r, 400));
    const afterEmpty = readBin();
    const undo = document.querySelector('#vpToast .vp-undo');
    if (!undo) return resolve({ before, afterEmpty, afterUndo: -1, note: 'no undo button' });
    undo.click();
    await new Promise(r => setTimeout(r, 400));
    resolve({ before, afterEmpty, afterUndo: readBin(), note: 'ok' });
  }));
  assert.equal(out.before, 3, 'the bin starts with three rows: ' + out.before + ' (' + out.note + ')');
  assert.equal(out.afterEmpty, 0, 'Empty clears the bin: ' + out.afterEmpty);
  assert.equal(out.afterUndo, 3, 'Undo brings every row back: ' + out.afterUndo + ' (' + out.note + ')');
  assert.deepEqual(errors, []);
  console.log('PASS emptying the bin can be undone');
}).catch(e => { console.error(e); process.exitCode = 1; });
