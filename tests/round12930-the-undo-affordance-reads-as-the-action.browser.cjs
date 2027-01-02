// Round 12930 (w3-storage): the undo toast held its sentence, its dismiss glyph and its undo chip at one weight.
//
// The undo is the one action in that note; the dismiss is the way out of it. The test drives a real undoable action - a
// restore point deleted - and reads what the browser computes for the undo chip against the note's own text and the
// dismiss button, so it fails both when the treatment stops applying and when it leaks onto the other two.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-restorepoints.v1', JSON.stringify([{ ts: Date.now(), kind: 'manual', d: { queue: [], favs: [], later: [], playlists: [] } }]));
  });
  await boot();
  await p.evaluate(() => { const d = document.getElementById('restoreCard'); if (d) d.open = true; });
  await p.waitForTimeout(300);
  const drove = await p.evaluate(() => {
    const row = document.querySelector('#rpRows .row');
    if (!row) return 'no row';
    const del = Array.from(row.querySelectorAll('button')).find(b => /delete/i.test(b.textContent));
    if (!del) return 'no delete';
    del.click(); return 'clicked';
  });
  await p.waitForTimeout(600);
  const out = await p.evaluate(() => {
    const t = document.getElementById('vpToast');
    if (!t) return { missing: true };
    const undo = t.querySelector('.vp-undo');
    const close = t.querySelector('.vp-toast-x3503');
    const span = t.querySelector('span') || t.firstElementChild;
    const cs = (el) => el ? getComputedStyle(el) : null;
    return {
      hasUndo: !!undo,
      undoColor: undo ? cs(undo).color : null, undoBorder: undo ? cs(undo).borderTopColor : null,
      undoW: undo ? Math.round(undo.getBoundingClientRect().width) : null, undoH: undo ? Math.round(undo.getBoundingClientRect().height) : null,
      textColor: span ? cs(span).color : null,
      closeColor: close ? cs(close).color : null,
      label: undo ? (undo.getAttribute('aria-label') || undo.textContent.trim()) : null
    };
  });
  assert.equal(drove, 'clicked', 'the test drove a real undoable action: ' + drove);
  assert.ok(!out.missing && out.hasUndo, 'the undo toast carries an undo chip');
  assert.notEqual(out.undoColor, out.textColor, 'the undo does not read like the sentence beside it; undo ' + out.undoColor + ' vs text ' + out.textColor);
  assert.notEqual(out.undoColor, out.closeColor, 'and does not read like the dismiss glyph; undo ' + out.undoColor + ' vs close ' + out.closeColor);
  assert.equal(out.undoColor, 'rgb(58, 138, 119)', 'it takes the app\'s accent; it reads ' + out.undoColor);
  assert.ok(out.undoH >= 44, 'and it is still a tap target; it reads ' + out.undoH + 'px tall');
  assert.ok(/undo/i.test(out.label || ''), 'and it is still named for a screen reader; it reads ' + JSON.stringify(out.label));
  assert.deepEqual(errors, []);
  console.log('PASS the undo affordance reads as the action: undo ' + out.undoColor + ' vs text ' + out.textColor + ' vs close ' + out.closeColor + ', ' + out.undoW + 'x' + out.undoH);
}).catch(error => { console.error(error); process.exitCode = 1; });
