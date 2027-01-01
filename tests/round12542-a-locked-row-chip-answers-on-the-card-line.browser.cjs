// Round 12542 (playlists lane): a locked playlist's row chips answer on the card line, like the fifteen other chips.
//
// Locking a playlist makes fifteen chips refuse with "This playlist is locked. Unlock it with the Lock chip on the
// playlist." on the card's status line. The Videos box's two row chips - the arrows that move a row and the ✕ that
// removes it - say the same sentence in a toast, so the same refusal arrives in a different place depending on which
// chip a person pressed. A refusal carries no Undo, so by the card's own rule it belongs on the card line.
//
// Mutation check: put either toast back and this test names it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Lesson', lock: true, items: [
      { id: 'fff00000001', title: 'c' }, { id: 'fff00000002', title: 'a' }, { id: 'fff00000003', title: 'b' }
    ] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const press = (which) => p.evaluate(async (want) => {
    const li = document.querySelector('#plList .pl-item');
    if (!li.querySelector('.plv-row')) {
      const openBtn = Array.prototype.slice.call(li.querySelectorAll('button')).filter((b) => /Videos/.test((b.textContent || '')))[0];
      if (!openBtn) return { err: 'no Videos chip' };
      openBtn.click();
      await new Promise((r) => setTimeout(r, 500));
    }
    const row = li.querySelector('.plv-row');
    if (!row) return { err: 'no row' };
    const buttons = Array.prototype.slice.call(row.querySelectorAll('.plv-acts button'));
    const hit = buttons.filter((b) => (b.textContent || '').trim() === want)[0];
    if (!hit) return { err: 'no ' + want + ' chip: ' + buttons.map((b) => (b.textContent || '').trim()).join('|') };
    hit.click();
    await new Promise((r) => setTimeout(r, 500));
    return {
      card: (document.getElementById('plMsg') || {}).textContent || '',
      toast: (document.querySelector('#vpToast') || {}).textContent || '',
      rows: li.querySelectorAll('.plv-row').length
    };
  }, which);

  for (const which of ['▼', '✕']) {
    const out = await press(which);
    assert.ok(!out.err, out.err);
    assert.match(String(out.card), /This playlist is locked\./, which + ' says the lock on the card line: ' + JSON.stringify(out.card));
    assert.doesNotMatch(String(out.toast), /This playlist is locked\./, which + ' does not say it in a toast as well: ' + JSON.stringify(out.toast));
    assert.equal(out.rows, 3, which + ' left the rows alone');
  }
  console.log('PASS a locked playlist row chips answer on the card line, like every other chip');
}).catch((e) => { console.error(e); process.exitCode = 1; });
