// Round 9509 (w2): the transcript reader counted nothing at the top of an empty card.
//
// With no subtitle file open it printed "No subtitle file loaded." and, right below, "0 lines · page 1 of 1" - a
// count and a page number for a list that is not there, with nothing to page. A search that matched nothing printed
// the same counter above "No matching lines.", which says the same thing twice.
//
// The counter now appears when it has something to count: with the first line, and never at zero.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const status = () => p.evaluate(() => {
    const el = document.getElementById('trStatus261');
    return { hidden: el.hidden, text: (el.textContent || '').replace(/\s+/g, ' ').trim() };
  });
  for (const lang of ['en', 'hi']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { const d = document.getElementById('transcriptCard261'); if (d && !d.open) d.open = true; });
    await p.waitForTimeout(400);

    // The disagreement: an empty card counted zero lines and offered page 1 of 1.
    const empty = await status();
    assert.ok(empty.hidden, lang + ': an empty card shows no line counter (it read "' + empty.text + '")');
    assert.equal(empty.text, '', lang + ': and no counter text behind it');

    // A file with lines still gets the counter, in the right form.
    await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9508-late.vtt'));
    await p.waitForTimeout(900);
    const two = await status();
    assert.ok(!two.hidden, lang + ': a loaded file gets its counter back');
    assert.ok(/^2 /.test(two.text) && /1\s*(\/|of)\s*1/.test(two.text), lang + ': two lines, page one of one (' + two.text + ')');

    // A search that matches nothing is explained by its own line, not by a counter reading zero.
    await p.evaluate(() => { const i = document.getElementById('trSearch261'); i.value = 'zzzz'; i.dispatchEvent(new Event('input')); });
    await p.waitForTimeout(400);
    const none = await status();
    assert.ok(none.hidden, lang + ': no counter when the search matches nothing');
    const told = await p.evaluate(() => { const l = document.getElementById('trLines261'); return l ? l.textContent.trim() : ''; });
    assert.ok(told.length > 0, lang + ': and the card still says why the list is empty (' + told + ')');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the transcript counter appears with the first line and never at zero');
}).catch((e) => { console.error(e); process.exitCode = 1; });
