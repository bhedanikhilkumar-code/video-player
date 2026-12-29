// Round 14333 (queue lane): the sheet's two helpers, measured on 2026-12-25 and pinned so no lane can quietly break them.
//   - "Copy the list" copies every row the sheet shows, and its note names the same count it copied;
//   - a word in the find box still finds the rows that mention it, and the count line agrees with the rows on screen.
// Nothing in the page changes: every case below was measured true first.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);

  const rows = await p.evaluate(() => Array.prototype.map.call(document.querySelectorAll('#scBox ul li'), (li) => (li.textContent || '').replace(/\s+/g, ' ').trim()));
  assert.ok(rows.length >= 60, 'the sheet carries the app\'s shortcut rows: ' + rows.length);

  const copied = await p.evaluate(async () => {
    const b = document.getElementById('scCopyBtn');
    b.scrollIntoView({ block: 'center' });
    b.click();
    await new Promise((r) => setTimeout(r, 900));
    const msg = document.getElementById('scCopyMsg');
    let clip = '';
    try { clip = await navigator.clipboard.readText(); } catch (e) { clip = 'READ-FAILED'; }
    return { msg: (msg && msg.textContent || '').replace(/\s+/g, ' ').trim(), clip: String(clip) };
  });
  assert.ok(/Copied \d+ shortcuts?\./.test(copied.msg), 'the note says what it copied: ' + copied.msg);
  const said = Number((/Copied (\d+)/.exec(copied.msg) || [])[1]);
  assert.equal(said, rows.length, 'the note counts every row the sheet shows');
  assert.notEqual(copied.clip, 'READ-FAILED', 'the clipboard could be read back');
  const missing = rows.filter((r) => copied.clip.indexOf(r) < 0);
  assert.deepEqual(missing, [], 'every row the sheet shows is in the copied text, whole');

  const find = async (q) => p.evaluate(async (q) => {
    const box = document.getElementById('scSheetFind');
    box.value = q;
    box.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 400));
    const lis = Array.prototype.slice.call(document.querySelectorAll('#scHelpOverlay .sc-help-list li'));
    return {
      shown: lis.filter((li) => !li.hidden).map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim()),
      count: (document.getElementById('scSheetFindCount') || {}).textContent || ''
    };
  }, q);

  await p.evaluate(() => document.body.focus());
  await p.keyboard.press('?');
  await p.waitForTimeout(700);
  assert.equal(await p.evaluate(() => !!document.getElementById('scHelpOverlay')), true, '? opens the full-size sheet');

  const vol = await find('volume');
  assert.ok(vol.shown.length >= 3, 'a word still finds the rows that mention it: ' + vol.shown.length);
  assert.ok(vol.shown.every((t) => /volume/i.test(t)), 'and every row it shows mentions the word');
  assert.ok(new RegExp('Showing (one|' + vol.shown.length + ') of ' + (await p.evaluate(() => document.querySelectorAll('#scHelpOverlay .sc-help-list li').length)) + ' shortcuts').test(vol.count),
    'the count line agrees with the rows on screen: ' + vol.count);

  const home = await find('home');
  assert.ok(home.shown.some((t) => /Home \/ End/.test(t)), 'typing a key\'s name still finds its row');

  console.log('sheetcopy: the list copies whole, and a word still finds its rows');
});
