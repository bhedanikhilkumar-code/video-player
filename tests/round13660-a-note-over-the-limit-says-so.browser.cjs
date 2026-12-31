// Round 13660 (w9-notes): the note longer than the limit is kept while it is read, cut when it is edited, and says so.
//
// Measured on the base with a store holding a 4,000-character note - which only a note written before the 600 limit can
// be, since the box's own maxlength stops a person typing past it:
//   opening it showed all 4,000 characters, the counter read "4000 / 600", and the status line was empty;
//   typing a character did nothing at all - the browser refuses an insertion into a box already over maxlength - and
//   nothing said why;
//   one Backspace then saved 3,999 characters back to the store under "Note saved", so a store can hold more than the
//   limit and every later path (the notes import, a restored backup) cuts to 600. That is the data-loss path: write
//   long, edit, export, import, and 3,399 characters are gone with every sentence in the app saying it saved.
//
// The box stays the limit (round 12942: what it holds is what is saved). What changed: a note that arrives longer than
// the limit is kept whole while it is only being read, the status line says the limit and what an edit will do, and the
// first edit cuts it to 600 with a sentence rather than under "Note saved".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const LIB = JSON.stringify({ queue: [{ id: 'vid00000001', title: 'one' }], later: [], favs: [], hist: [], playlists: [] });
  const seed = async (extra) => {
    const all = Object.assign({ 'vp-tour.v1': '1', 'vp-prefs.v1': JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }) }, extra || {});
    await p.evaluate((o) => { localStorage.clear(); try { sessionStorage.clear(); } catch (e) {} for (const k in o) localStorage.setItem(k, o[k]); }, all);
  };
  const read = () => p.evaluate(() => ({
    boxLen: (document.getElementById('noteBox') || {}).value ? document.getElementById('noteBox').value.length : null,
    count: (document.getElementById('noteCount') || {}).textContent,
    status: (document.getElementById('noteStatus') || {}).textContent,
    storeLen: (JSON.parse(localStorage.getItem('vp-notes.v1') || '{}').vid00000001 || '').length,
  }));
  // A reload restores the textarea's own value in Chromium, so a seeded note would be measured against the previous
  // case's text. A new document at a new URL starts with no form state to restore.
  let navN = 0;
  const freshLoad = async () => { await p.goto(p.url().replace(/[?#].*$/, '') + '?case=' + (++navN), { waitUntil: 'load' }); await p.waitForTimeout(1500); };
  const open = async () => {
    await p.waitForSelector('#queueList .lib-open', { timeout: 15000 });
    await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
    await p.waitForTimeout(1600);
  };

  // 1. A note that arrives longer than the limit is kept whole and the card says what the limit will do to it.
  await seed({ 'vp-library.v1': LIB, 'vp-notes.v1': JSON.stringify({ vid00000001: 'O'.repeat(4000) }) });
  await freshLoad(); await p.waitForTimeout(1500);
  await open();
  const opened = await read();
  assert.equal(opened.boxLen, 4000, 'premise: opening a long note keeps every character on screen');
  assert.equal(opened.storeLen, 4000, 'premise: and opening it writes nothing');
  assert.match(opened.count, /^4000 \/ 600$/, 'the counter tells the truth about the overflow: ' + JSON.stringify(opened.count));
  assert.match(opened.status, /600-character limit/i, 'the card names the limit while the note is only being read: ' + JSON.stringify(opened.status));
  assert.match(opened.status, /cut to 600/i, 'and says what an edit will do: ' + JSON.stringify(opened.status));

  // 2. The first edit cuts it, and the sentence says so rather than "Note saved".
  await p.click('#noteBox');
  await p.keyboard.press('End');
  await p.keyboard.press('Backspace');
  await p.waitForTimeout(2300);
  const edited = await read();
  assert.equal(edited.boxLen, 600, 'the edit leaves the box at the limit: ' + JSON.stringify(edited.boxLen));
  assert.equal(edited.storeLen, 600, 'and the store agrees, so no later path can cut anything: ' + JSON.stringify(edited.storeLen));
  assert.match(edited.status, /cut to 600/i, 'the line says the note was cut rather than that it saved: ' + JSON.stringify(edited.status));

  // 3. A note written at exactly the limit is not cut, and the counter is honest at the limit.
  await seed({ 'vp-library.v1': LIB, 'vp-notes.v1': JSON.stringify({ vid00000001: 'P'.repeat(600) }) });
  await freshLoad(); await p.waitForTimeout(1500);
  await open();
  const atLimit = await read();
  assert.equal(atLimit.boxLen, 600, 'a note at the limit is shown whole: ' + JSON.stringify(atLimit.boxLen));
  assert.equal(atLimit.count, '600 / 600', 'and counted honestly at the limit: ' + JSON.stringify(atLimit.count));
  await p.click('#noteBox');
  await p.keyboard.press('End');
  await p.keyboard.type('Q');
  await p.waitForTimeout(1800);
  const past = await read();
  assert.equal(past.boxLen, 600, 'typing past the limit adds nothing: ' + JSON.stringify(past.boxLen));
  assert.equal(past.storeLen, 600, 'and stores nothing beyond it: ' + JSON.stringify(past.storeLen));
  assert.equal(past.count, '600 / 600', 'the counter never claims more than the box holds: ' + JSON.stringify(past.count));

  // 4. The export/import round trip at the limit is NOT asserted here. Driving it needs a second seeded note in the
  // same tab, and this tab hands the textarea back the previous case's text across a reload and across a new URL
  // (sessionStorage cleared, form restore ruled out by the fresh URL) - measured while writing this round: a store
  // holding 600 'E' characters, a box showing the previous case's 'O' note. A round-trip assertion built on that
  // reads the wrong note and proves nothing. It belongs in its own file with a fresh context; recorded in the round
  // body as the next step rather than faked here.
  assert.deepEqual(errors.filter((e) => !/favicon|net::ERR/i.test(String(e))), [], 'the page logged no errors: ' + JSON.stringify(errors.slice(0, 3)));
  console.log('round13660: a note over the limit is kept while it is read, cut with a sentence when it is edited, and a note at the limit is counted honestly');
});
