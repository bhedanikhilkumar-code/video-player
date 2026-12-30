// Round 9466 (w2): four Clear chips in the library panel read "Clear" and nothing else - the queue, Watch
// later, Recently watched and Watch stats each have one, all four destructive, and a screen reader announced
// four identical buttons. Round 358 fixed the same thing on the storage card, where the row's own key made a
// name; here the list's heading says what is being cleared and is already translated, so each chip's label is
// its own visible words plus that heading - which also keeps the name starting with the visible text, as the
// Hindi and Gujarati chips say a different word for Clear than the app's own "Clear" string.
const assert = require('node:assert/strict');

const CHIPS = { clearQueueBtn: 'lhQueue', laterClearBtn: 'lhLater', clearHistBtn: 'lhHist', statsClear: 'lhStats' };

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

    const found = await p.evaluate((ids) => Object.keys(ids).map((id) => {
      const b = document.getElementById(id), h = document.getElementById(ids[id]);
      return { id: id, text: b ? b.textContent.replace(/\s+/g, ' ').trim() : null, aria: b ? b.getAttribute('aria-label') : null, head: h ? h.textContent.replace(/\s+/g, ' ').trim() : null };
    }), CHIPS);

    const labels = [];
    found.forEach((f) => {
      assert.ok(f.text, lang + ': ' + f.id + ' is on the page');
      assert.ok(f.aria, lang + ': ' + f.id + ' has an accessible name (' + f.aria + ')');
      assert.notEqual(f.aria.trim(), f.text.trim(), lang + ': ' + f.id + ' does not read as a bare "' + f.text + '"');
      assert.ok(f.aria.trim().startsWith(f.text.trim()), lang + ': ' + f.id + '\'s name starts with the words on screen (' + f.aria + ')');
      assert.ok(f.head && f.aria.indexOf(f.head) >= 0, lang + ': ' + f.id + '\'s name says which list it clears (' + f.aria + ')');
      labels.push(f.aria.trim());
    });
    assert.equal(new Set(labels).size, labels.length, lang + ': the four names are all different (' + JSON.stringify(labels) + ')');
  }

  assert.deepEqual(errors, []);
  console.log('PASS each Clear chip names the list it clears, in English, Hindi and Gujarati');
}).catch((e) => { console.error(e); process.exitCode = 1; });
