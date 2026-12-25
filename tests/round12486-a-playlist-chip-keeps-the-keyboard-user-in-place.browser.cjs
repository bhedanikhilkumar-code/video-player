// Round 12486: a playlist chip keeps the keyboard user where they were.
//
// The chips in the playlist card repaint the card, and the repaint used to drop focus to the body: the status line still said
// what happened, and the person who pressed the chip with the keyboard was put back at the top of the page. This drives the
// card with the keyboard only, because that is who feels it, and holds focus to the same chip of the same playlist - not just
// any chip, since a pin moves the row it belongs to.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Trip list', items: [{ id: 'aaaaaaaaaaa', title: 'One' }] },
      { name: 'Other list', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }] }
    ]));
  });
  await boot();
  await p.waitForTimeout(800);

  const press = async (labelRe, name) => {
    const focused = await p.evaluate(({ labelRe, name }) => {
      const rows = [...document.querySelectorAll('#plList li.pl-item')];
      const row = rows.find((r) => { const n = r.querySelector('.pl-name'); return n && n.textContent.trim() === name; });
      if (!row) return { why: 'no row ' + name };
      const chip = [...row.querySelectorAll('button')].find((b) => new RegExp(labelRe, 'i').test(b.textContent.trim()));
      if (!chip) return { why: 'no chip ' + labelRe };
      chip.focus();
      return { ok: document.activeElement === chip, label: chip.textContent.trim() };
    }, { labelRe, name });
    assert.ok(focused.ok, 'the chip can take focus: ' + JSON.stringify(focused));
    await p.keyboard.press('Enter');
    await p.waitForTimeout(600);
    return p.evaluate(() => {
      const a = document.activeElement;
      const row = a ? a.closest('li.pl-item') : null;
      const nameEl = row ? row.querySelector('.pl-name') : null;
      return {
        tag: a ? a.tagName : 'none',
        label: a ? a.textContent.trim().slice(0, 30) : '',
        row: nameEl ? nameEl.textContent.replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim() : '',
        status: (document.getElementById('plMsg') || {}).textContent || ''
      };
    });
  };

  const pin = await press('Pin', 'Trip list');
  assert.equal(pin.tag, 'BUTTON', 'focus is on a chip after the pin, not the body: ' + JSON.stringify(pin));
  assert.match(pin.label, /Pinned|Pin/, 'focus is on the pin chip: ' + JSON.stringify(pin));
  assert.equal(pin.row, 'Trip list', 'focus is on the pin chip of the playlist that was pinned, not another row: ' + JSON.stringify(pin));
  assert.match(pin.status, /Pinned on top/, 'the status line still says what the pin did: ' + JSON.stringify(pin.status));

  const lock = await press('Lock', 'Other list');
  assert.equal(lock.tag, 'BUTTON', 'focus is on a chip after the lock: ' + JSON.stringify(lock));
  assert.match(lock.label, /Locked|Lock/, 'focus is on the lock chip: ' + JSON.stringify(lock));
  assert.equal(lock.row, 'Other list', 'focus is on the lock chip of the playlist that was locked: ' + JSON.stringify(lock));
  assert.match(lock.status, /Locked:/, 'the status line still says what the lock did: ' + JSON.stringify(lock.status));
  assert.deepEqual(errors, []);
  console.log('Round 12486: a playlist chip keeps the keyboard user where they were');
}).catch(e => { console.error(e); process.exitCode = 1; });
