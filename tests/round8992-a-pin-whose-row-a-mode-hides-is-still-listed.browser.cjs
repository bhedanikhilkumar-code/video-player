// Round 8992: a pin whose row Simple mode hides was dropped from the Pinned group without a word, so the
// pin outlived the way to undo it - a setting a person cannot see is a setting they cannot change. The row
// is listed in Pinned now, the group carries the line saying the mode is why it is not in the list below,
// and picking it takes the person to the Simple mode switch instead of flipping the setting itself.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', simpleMode: true, histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], hist: [], favs: [], later: [] }));
    localStorage.setItem('vp-pal-pins.v1', JSON.stringify(['feat:#pcSaved509']));
  });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  assert.equal(await p.evaluate(() => document.documentElement.classList.contains('simple-mode')), true, 'the page is in the state this case is about');

  const open = async () => {
    await p.evaluate(() => { if (!document.getElementById('vpPal')) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); });
    await p.waitForTimeout(300);
  };
  await open();
  const group = () => p.evaluate(() => {
    const caps = [...document.querySelectorAll('#vpPalList .vp-pal-grp')];
    const cap = caps.find((g) => (g.firstChild ? g.firstChild.textContent.trim() : '') === 'Pinned');
    if (!cap) return null;
    const wrap = cap.parentNode;
    return {
      sub: cap.querySelector('.vp-pal-grpsub') ? cap.querySelector('.vp-pal-grpsub').textContent.trim() : '',
      rows: [...wrap.querySelectorAll('.vp-pal-item')].map((r) => r.textContent.replace(/[\u2606\uD83D\uDCCC]/g, '').replace(/\s+/g, ' ').trim())
    };
  });
  const g = await group();
  assert.ok(g, 'the Pinned group is listed');
  assert.deepEqual(g.rows, ['Saved cues for this file'], 'the pin is listed even though the mode hides the row (' + JSON.stringify(g.rows) + ')');
  assert.equal(g.sub, 'Simple mode hides this - the pin is kept.', 'and the group says why it is not in the list below (' + g.sub + ')');

  // Picking it goes to the switch and changes nothing by itself.
  await p.evaluate(() => {
    const row = [...document.querySelectorAll('#vpPalList .vp-pal-item')].find((r) => r.textContent.indexOf('Saved cues for this file') >= 0);
    if (row) row.click();
  });
  await p.waitForTimeout(700);
  const after = await p.evaluate(() => ({
    simple: document.documentElement.classList.contains('simple-mode'),
    focused: document.activeElement ? document.activeElement.id : '',
    paletteOpen: !!document.getElementById('vpPal'),
  }));
  assert.equal(after.simple, true, 'picking the row does not turn Simple mode off by itself');
  assert.equal(after.focused, 'simpleModeBtn', 'it puts the person on the switch that brings the row back (' + after.focused + ')');
  assert.equal(after.paletteOpen, false, 'and the finder closes as it does for any pick');
  // The line is read in the language the person picked. The finder's block cannot reach the page's own
  // string table, so the line is registered through the shared hook the rest of that block uses.
  const readLang = async () => {
    await p.click('#langBtn');
    await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') === 'false', null, { timeout: 8000 });
    await p.waitForTimeout(900);
    return p.evaluate(() => window.T('Simple mode hides this - the pin is kept.'));
  };
  assert.match(await readLang(), /[\u0900-\u097F]/, 'the line is Hindi, not English left in place');
  assert.match(await readLang(), /[\u0A80-\u0AFF]/, 'and Gujarati');
  assert.deepEqual(errors, []);
  console.log('PASS a pin whose row a mode hides is still listed, says why, and leads to the switch');
}).catch((e) => { console.error(e); process.exitCode = 1; });
