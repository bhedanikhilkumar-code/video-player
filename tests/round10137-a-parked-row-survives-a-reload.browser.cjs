// Round 10137: "keep it saved" has to mean saved across a reload, or a parked row is a row the person cannot find
// again. Measured on the tip before writing it: archiving a Watch later row, reloading the page, and opening the
// Archived chip gives the chip back its count, lists the row by name with its archTs still on the entry, and the
// Unarchive button still puts it back in Watch later. The two caps (200 on the shelf, 50 in Watch later) already
// have their own guard in tests/round7333-archive-full-refuses.browser.cjs, so this round does not repeat them.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [{ id: 'aaaaaaaaaa3', title: 'Later one' }] }));
  });
  await boot();
  await p.waitForTimeout(700);
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#laterList .lib-item button')).find(x => /^Archive/.test(x.getAttribute('aria-label') || '')); if (b) b.click(); });
  await p.waitForTimeout(900);
  const parked = await p.evaluate(() => {
    let a = []; try { a = JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]'); } catch (e) { a = []; }
    return { chip: document.getElementById('laterArchBtn388').textContent.trim(), store: (Array.isArray(a) ? a : []).map(x => ({ t: x.title, ts: x.archTs })) };
  });
  assert.equal(parked.chip, '📥 Archived (1)', 'the row is parked before the reload: ' + parked.chip);
  assert.equal(typeof parked.store[0].ts, 'number', 'with the time it was parked');
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2200);
  const after = await p.evaluate(() => {
    const chip = document.getElementById('laterArchBtn388'), ul = document.getElementById('archList388');
    let a = []; try { a = JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]'); } catch (e) { a = []; }
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { chip: chip.textContent.trim(), pressed: chip.getAttribute('aria-pressed'), ulHidden: ul.hidden, later: (lib.later || []).map(x => x.title), store: (Array.isArray(a) ? a : []).map(x => ({ t: x.title, ts: x.archTs })) };
  });
  assert.equal(after.chip, '📥 Archived (1)', 'the chip still counts the parked row after the reload: ' + after.chip);
  assert.deepEqual(after.later, [], 'and the row did not fall back into Watch later');
  assert.deepEqual(after.store.map(x => x.t), ['Later one'], 'the store still holds it: ' + JSON.stringify(after.store));
  assert.equal(typeof after.store[0].ts, 'number', 'with its parked time intact');
  assert.equal(after.ulHidden, true, 'the shelf starts shut again, as it did the first time');
  await p.click('#laterArchBtn388');
  await p.waitForTimeout(800);
  const shelf = await p.evaluate(() => {
    const ul = document.getElementById('archList388');
    return { head: document.getElementById('lhArch388').textContent.trim(), rows: Array.from(ul.querySelectorAll('.lib-item')).map(r => (r.querySelector('button') || {}).textContent), unarch: Array.from(ul.querySelectorAll('button')).map(b => b.getAttribute('aria-label') || '').filter(a => /^Unarchive/.test(a)) };
  });
  assert.equal(shelf.head, 'Archived (1)', 'the heading counts it too: ' + shelf.head);
  assert.deepEqual(shelf.rows, ['Later one'], 'and the parked row is listed by name after the reload: ' + JSON.stringify(shelf.rows));
  assert.deepEqual(shelf.unarch, ['Unarchive: Later one'], 'with the way back still on it: ' + JSON.stringify(shelf.unarch));
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#archList388 button')).find(x => /^Unarchive/.test(x.getAttribute('aria-label') || '')); if (b) b.click(); });
  await p.waitForTimeout(900);
  const back = await p.evaluate(() => {
    let a = []; try { a = JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]'); } catch (e) { a = []; }
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { later: (lib.later || []).map(x => x.title), arch: (Array.isArray(a) ? a : []).map(x => x.title), chip: document.getElementById('laterArchBtn388').textContent.trim() };
  });
  assert.deepEqual(back.later, ['Later one'], 'Unarchive still works after the reload');
  assert.deepEqual(back.arch, [], 'and empties the shelf');
  assert.equal(back.chip, '📥 Archived', 'the count drops back: ' + back.chip);
  assert.deepEqual(errors, []);
  console.log('PASS a parked row survives a reload and is still restorable');
}).catch(error => { console.error(error); process.exitCode = 1; });
