// "Include notes is off, so your notes were not searched" is advice, and advice is only honest if taking it
// would change the screen. With the search scoped to Favourites and the note sitting on a history row, the
// line offered a setting that could not help: turning notes on showed nothing, because the note it meant was
// in another list. The question is now asked inside the scope the search is in, the same way the filter
// sentence beside it is. Round 8433.
const assert = require('node:assert/strict');
const mk = (k, prefix) => Array.from({ length: k }, (_, i) => ({ id: (prefix + String(i).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: prefix + ' clip ' + i, dur: 300, ts: Date.now() - i * 60000 }));
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const hist = mk(2, 'watched'), favs = mk(2, 'fave');
  await p.evaluate((d) => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], hist: d.hist, favs: d.favs, later: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ [d.hist[0].id]: 'remember the zebra crossing' }));
  }, { hist, favs });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  const msg = () => p.evaluate(() => (document.getElementById('libSearchMsg') || {}).textContent || '');
  const scopeTo = (s) => p.evaluate((want) => {
    [...document.querySelectorAll('#libScope button')].find((b) => b.dataset.scope === want).click();
  }, s);
  const search = (q) => p.evaluate((v) => {
    const s = document.getElementById('libSearch');
    s.value = v; s.dispatchEvent(new Event('input', { bubbles: true }));
  }, q);
  const notesBtn = () => p.evaluate(() => document.getElementById('libNotesBtn').click());

  // Scoped to Favourites: the note is in History, so the notes setting cannot help here.
  await scopeTo('favs');
  await p.waitForTimeout(250);
  await search('zebra');
  await p.waitForTimeout(450);
  const said = await msg();
  assert.doesNotMatch(said, /Include notes is off/, 'a setting that cannot change this screen is not offered: ' + JSON.stringify(said));
  assert.doesNotMatch(said, /Try another word/, 'it does not blame the word when the match is a note in another list: ' + JSON.stringify(said));
  assert.match(said, /Nothing in this list/, 'it names the scope, and the chip that leads to it: ' + JSON.stringify(said));

  // The chip the line names leads to every list, where the setting becomes the honest answer.
  await p.evaluate(() => document.getElementById('libSearchAllBtn5551').click());
  await p.waitForTimeout(450);
  assert.match(await msg(), /Include notes is off/, 'with every list in scope the notes setting is named (' + await msg() + ')');

  // And taking that advice really does show the row - which is what makes it honest advice.
  await notesBtn();
  await p.waitForTimeout(450);
  assert.match(await msg(), /Showing 1 of/, 'turning notes on shows the row (' + await msg() + ')');
  await scopeTo('favs');
  await p.waitForTimeout(300);
  await notesBtn();
  await p.waitForTimeout(300);

  // Scoped to History, where the note lives: the setting is offered, because taking it does change the screen.
  await scopeTo('hist');
  await p.waitForTimeout(300);
  await search('');
  await p.waitForTimeout(200);
  // Make sure the setting is off before testing the sentence that offers it.
  const notesOn = await p.evaluate(() => /on/.test(document.getElementById('libNotesBtn').textContent));
  if (notesOn) { await notesBtn(); await p.waitForTimeout(250); }
  await search('zebra');
  await p.waitForTimeout(450);
  const said2 = await msg();
  assert.match(said2, /Include notes is off/, 'with the note in scope the setting is named: ' + JSON.stringify(said2));
  await notesBtn();
  await p.waitForTimeout(450);
  assert.match(await msg(), /Showing 1 of/, 'and taking the advice really does show the row (' + await msg() + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the notes setting is named only where turning it on would show a row');
}).catch((e) => { console.error(e); process.exitCode = 1; });
