// Round 9218: a key with two meanings is named twice in the sheet.
//
// E does two different things depending on what is open: with a file open it says how much time is left, with a
// link open it adds the playing video to the end of the queue. The sheet printed only the link meaning, so a
// person who loaded a file and then a link pressed the key the help named and got the meaning the help never
// mentions - a key that acts, and acts in a way the list does not describe.
//
// The test drives the key and reads the sheet: E with a file open must produce the time-left line, and the
// sheet must carry a row naming that meaning, in the page's language on a Hindi page.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const sheetRows = () => p.evaluate(() => {
    const box = document.getElementById('scBox');
    if (box && !box.open) box.open = true;
    return [...document.querySelectorAll('#scBox li')].map((li) => li.textContent.replace(/\s+/g, ' ').trim());
  });

  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.src && !v.hidden; }, null, { timeout: 30000 });
  await p.waitForTimeout(900);

  const rows = await sheetRows();
  const eRows = rows.filter((r) => /^E\b/.test(r));
  assert.ok(eRows.length >= 2, 'the sheet names both meanings of E, it names: ' + JSON.stringify(eRows));
  assert.ok(eRows.some((r) => /file open/i.test(r) && /time is left/i.test(r)), 'one of them is the file meaning: ' + JSON.stringify(eRows));
  assert.ok(eRows.some((r) => /link open/i.test(r) && /queue/i.test(r)), 'and the other is the link meaning: ' + JSON.stringify(eRows));

  // The key really does what the new row says with a file open.
  await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.textContent = ''; });
  await p.keyboard.press('e');
  await p.waitForTimeout(400);
  const toast = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.ok(/^(Left|बाक़ी|બાકી)/.test(toast.trim()) || /\d+:\d\d/.test(toast), 'E with a file open says how much is left (' + JSON.stringify(toast) + ')');

  // On a Hindi page the row is drawn in Hindi, not left in English.
  await p.evaluate(() => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'hi'; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  const hiRows = await sheetRows();
  const hiE = hiRows.filter((r) => /^E\b/.test(r));
  assert.ok(hiE.length >= 2, 'both meanings are still named on a Hindi page: ' + JSON.stringify(hiE));
  assert.ok(hiE.some((r) => /[\u0900-\u097F]/.test(r) && /[\u092b\u093c]/.test(r)), 'the file meaning is drawn in Hindi: ' + JSON.stringify(hiE));
  console.log('PASS the sheet names both meanings of E, E says the time left with a file open, and the row reads Hindi on a Hindi page');
});
