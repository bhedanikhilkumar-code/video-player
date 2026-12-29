// Round 9615 (w2): a dead search on the parallel card told a person to open files that were already open.
//
// The card's status line did two jobs in one condition: "no transcript lines" and "no second file" both printed
// "Open both subtitle files to compare." With both files open, typing a word that matches nothing emptied the list
// and printed that same line - advice for a problem the person did not have. The two cases now say what they are, and
// the dead-search wording is the transcript card's own row, so both cards answer a search the same way.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const read = () => p.evaluate(() => ({
    msg: (document.getElementById('paMsg262').textContent || '').replace(/\s+/g, ' ').trim(),
    rows: document.querySelectorAll('#paRows262 > *').length,
  }));
  for (const lang of ['en', 'hi']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { const c = document.getElementById('parallel262'); if (c && !c.open) c.open = true; });
    await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9508-late.vtt'));
    await p.waitForTimeout(900);
    const asks = await p.evaluate(() => window.T('Open both subtitle files to compare.'));
    const none = await p.evaluate(() => window.T('No matching lines.'));

    // With no second file the card still asks for it.
    const missing = await read();
    assert.equal(missing.msg, asks, lang + ': with one file open the card asks for the second');

    // Both files open and a search that matches nothing: the search is the reason, and the card says so.
    await p.locator('#paFile262').setInputFiles(path.join(__dirname, 'round9508-inside.vtt'));
    await p.waitForTimeout(900);
    await p.fill('#paSearch262', 'zzz');
    await p.waitForTimeout(400);
    const dead = await read();
    assert.equal(dead.rows, 0, lang + ': the search empties the list');
    assert.equal(dead.msg, none, lang + ': and the line says no line matches, not to open files already open');

    // A search that does match brings the counter back.
    await p.fill('#paSearch262', 'First');
    await p.waitForTimeout(400);
    const hit = await read();
    assert.ok(hit.rows > 0, lang + ': a matching search lists lines');
    assert.ok(hit.msg.indexOf(none) < 0 && hit.msg !== asks, lang + ': and the counter is back ("' + hit.msg + '")');
  }
  assert.deepEqual(errors, []);
  console.log('PASS a dead search says so instead of asking for files already open');
}).catch((e) => { console.error(e); process.exitCode = 1; });
