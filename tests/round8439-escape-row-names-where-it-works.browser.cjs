// The shortcuts sheet said "Esc: ... or clear the library search box", listing it beside three jobs
// Esc does from anywhere. That one only works while the box has focus: click a row, press Esc and the
// search stays. Following the row left the screen as it was. The row now names where it works, the way
// the file-open rows do, and this drives both states so the row and the key agree. Round 8439.
const assert = require('node:assert/strict');
const item = (id, title) => ({ id: (id + '0000abcdefghij').slice(0, 11), title, dur: 600, ts: Date.now() });

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const LIB = {
    queue: [], hist: [item('h1', 'history zebra')],
    favs: [item('f1', 'zebra clip one'), item('f2', 'alpha clip two')], later: []
  };
  const boot = async (lang) => {
    await p.evaluate((a) => {
      localStorage.clear();
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: a.lang, histCap395: 200 }));
      localStorage.setItem('vp-library.v1', JSON.stringify(a.lib));
    }, { lang, lib: LIB });
    await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(700);
  };
  const row = () => p.evaluate(() => {
    const li = document.getElementById('sc58');
    return li ? (li.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });
  const box = () => p.evaluate(() => document.getElementById('libSearch').value);
  const favRows = () => p.evaluate(() => [...document.querySelectorAll('#favList li')]
    .filter((li) => li.getBoundingClientRect().height > 0 && !li.querySelector('.lib-empty')).length);
  const type = async () => {
    await p.evaluate(() => {
      const s = document.getElementById('libSearch');
      s.focus(); s.value = 'zebra'; s.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.waitForTimeout(400);
  };
  const esc = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(400); };

  await boot('en');
  const text = await row();
  assert.match(text, /clear the library search box while you are typing in it/, 'the row names where the search clause works: ' + text);
  assert.match(text, /command palette/, 'and still names the other three jobs: ' + text);

  // While typing: Esc clears the box and the list comes back.
  await type();
  assert.equal(await box(), 'zebra', 'the box holds the word');
  assert.equal(await favRows(), 1, 'and the list is filtered to the match');
  await esc();
  assert.equal(await box(), '', 'Esc while typing clears the box');
  assert.equal(await favRows(), 2, 'and the full list is back');

  // With the focus elsewhere: the box stays, which is what the row now says.
  await type();
  await p.evaluate(() => document.getElementById('libSearch').blur());
  await p.waitForTimeout(200);
  await esc();
  assert.equal(await box(), 'zebra', 'Esc outside the box leaves the word alone, as the row now says');
  assert.equal(await favRows(), 1, 'and the filtered list stays filtered');

  // The translations carry the same condition, so no language promises more than the key does.
  await boot('hi');
  assert.match(await row(), /लिखते समय/, 'the Hindi row names the condition too: ' + await row());
  await boot('gu');
  assert.match(await row(), /લખતી વખતે/, 'the Gujarati row names the condition too: ' + await row());

  assert.deepEqual(errors, []);
  console.log('PASS the Esc row names where the search clause works, the key matches the row in both states, and all three languages carry the condition');
}).catch((e) => { console.error(e); process.exitCode = 1; });
