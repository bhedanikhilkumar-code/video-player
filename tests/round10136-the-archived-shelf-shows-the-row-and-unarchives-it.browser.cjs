// Round 10136: the Archive chip says "hide from Watch later, keep it saved", and "keep it saved" is only true if the
// shelf can be opened and the row taken back. Measured first, as a person does it: archive a row, click the Archived
// chip (#laterArchBtn388, the real toggle - not a forced `open` on the panel), and the shelf lists the row with an
// Unarchive button; Unarchive puts it back in Watch later and leaves the shelf's empty sentence.
// (Round 10135's probe forced the panel open and saw zero rows; that was the probe, not the page. Corrected in
// docs/lane-notes/w3.md with this round's numbers.)
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [{ id: 'aaaaaaaaaa3', title: 'Later one' }] }));
  });
  await boot();
  await p.waitForTimeout(600);
  const shelf = () => p.evaluate(() => {
    const ul = document.getElementById('archList388'), h = document.getElementById('lhArch388'), chip = document.getElementById('laterArchBtn388');
    const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    let arch = []; try { arch = JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]'); } catch (e) { arch = []; }
    return {
      chip: chip.textContent.trim(), pressed: chip.getAttribute('aria-pressed'),
      ulHidden: ul.hidden, headHidden: h.hidden, head: h.textContent.trim(),
      rows: Array.from(ul.querySelectorAll('.lib-item')).map(r => (r.querySelector('button') || {}).textContent),
      unarchive: Array.from(ul.querySelectorAll('button')).map(b => b.getAttribute('aria-label') || '').filter(a => /^Unarchive/.test(a)),
      ulText: ul.textContent.trim(),
      later: (l.later || []).map(x => x.title), arch: (Array.isArray(arch) ? arch : []).map(x => x.title)
    };
  });
  const closed = await shelf();
  assert.equal(closed.ulHidden, true, 'the shelf starts closed');
  assert.equal(closed.headHidden, true, 'with its heading hidden too');
  assert.equal(closed.chip, '📥 Archived', 'and the chip carries no count while the shelf is empty: ' + closed.chip);
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#laterList .lib-item button')).find(x => /^Archive/.test(x.getAttribute('aria-label') || '')); if (b) b.click(); });
  await p.waitForTimeout(900);
  const archived = await shelf();
  assert.deepEqual(archived.later, [], 'the row leaves Watch later');
  assert.deepEqual(archived.arch, ['Later one'], 'and is kept in the archive store');
  assert.equal(archived.chip, '📥 Archived (1)', 'the chip counts what is on the shelf: ' + archived.chip);
  assert.equal(archived.ulHidden, true, 'but archiving alone does not open the shelf');
  await p.click('#laterArchBtn388');
  await p.waitForTimeout(800);
  const open = await shelf();
  assert.equal(open.ulHidden, false, 'the Archived chip opens the shelf');
  assert.equal(open.headHidden, false, 'and shows its heading');
  assert.equal(open.head, 'Archived (1)', 'which carries the count: ' + open.head);
  assert.equal(open.pressed, 'true', 'and the chip reports itself pressed');
  assert.deepEqual(open.rows, ['Later one'], 'the archived row is listed by name: ' + JSON.stringify(open.rows));
  assert.deepEqual(open.unarchive, ['Unarchive: Later one'], 'with the way back on it: ' + JSON.stringify(open.unarchive));
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#archList388 button')).find(x => /^Unarchive/.test(x.getAttribute('aria-label') || '')); if (b) b.click(); });
  await p.waitForTimeout(900);
  const back = await shelf();
  assert.deepEqual(back.later, ['Later one'], 'Unarchive puts the row back in Watch later');
  assert.deepEqual(back.arch, [], 'and takes it off the shelf');
  assert.equal(back.chip, '📥 Archived', 'the chip count drops back: ' + back.chip);
  assert.match(back.ulText, /Nothing archived yet/, 'and the shelf says it is empty: ' + back.ulText.slice(0, 80));
  await p.click('#laterArchBtn388');
  await p.waitForTimeout(600);
  const shut = await shelf();
  assert.equal(shut.ulHidden, true, 'the chip closes the shelf again');
  assert.equal(shut.pressed, 'false', 'and reports itself unpressed');
  assert.deepEqual(errors, []);
  console.log('PASS the archived shelf lists the row and unarchives it');
}).catch(error => { console.error(error); process.exitCode = 1; });
