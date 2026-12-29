// Round 13033 (w11): a typed edit in the workbench survives the reader's file choose, or the person is asked first.
//
// Measured on the base (e7089e5a): opened a.srt (two lines), typed "Edited first line" into #edText262 without pressing
// Apply, then chose b.srt through #trFile261. No question was asked - window.vpConfirm recorded no call at all - the card
// went to b.srt, its one line, and the box was refilled to "Other file line". A cancelable beforeunload dispatched with
// that same typed edit was not prevented, while pressing Apply first made it prevented, so the warning fired for an
// applied edit and not for a typed one.
//
// The cause is one predicate: the reader's dirty check compared the cue list against the copy it was loaded with, and the
// file choose and the beforeunload warning both read only that, so a box holding an edit Apply has not taken was invisible
// to both. The workbench now publishes that predicate and all three surfaces read it.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const cue = (i, head, text) => i + '\n' + head + '\n' + text;
const A = [
  cue(1, '00:00:01,000 --> 00:00:02,000', 'First line'),
  cue(2, '00:00:02,000 --> 00:00:03,000', 'Second line'),
].join('\n\n') + '\n';
const B = [cue(1, '00:00:01,000 --> 00:00:02,000', 'Other file line')].join('\n\n') + '\n';

const ASK = 'Load the new file and lose the edits you made to this one?';

test(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const t = document.getElementById('transcriptCard261'); if (t) t.open = true;
    const e = document.getElementById('subtitleEdit262'); if (e) e.open = true;
    // Every question the page asks lands here; the answer comes from __answer so one run can say Load and the next no.
    window.__asked = [];
    window.__answer = true;
    window.vpConfirm = function (msg) { window.__asked.push(String(msg)); return Promise.resolve(window.__answer); };
  });
  await p.waitForTimeout(300);

  const state = () => p.evaluate(() => ({
    name: (document.getElementById('trName261').textContent || '').trim(),
    lines: Array.from(document.querySelectorAll('#trLines261 .desk-cue261')).map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim()),
    box: document.getElementById('edText262').value,
    asked: window.__asked.slice(),
  }));
  const openFile = async (name, text) => {
    await p.setInputFiles('#trFile261', { name, mimeType: 'text/plain', buffer: Buffer.from(text) });
    await p.waitForTimeout(1200);
  };
  const type = (text) => p.evaluate((text) => {
    const t = document.getElementById('edText262');
    t.value = text;
    t.dispatchEvent(new Event('input', { bubbles: true }));
  }, text);
  const unloadBlocked = () => p.evaluate(() => {
    const e = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(e);
    return e.defaultPrevented;
  });

  await openFile('a.srt', A);
  const loaded = await state();
  assert.equal(loaded.name, 'a.srt', 'a.srt is the open file: ' + loaded.name);
  assert.equal(loaded.lines.length, 2, 'and both its lines are listed: ' + JSON.stringify(loaded.lines));
  assert.equal(loaded.box, 'First line', 'the box shows the line being edited: ' + loaded.box);

  // A clean card warns about nothing, and says nothing when a file is chosen.
  assert.equal(await unloadBlocked(), false, 'a card with no edit does not hold the tab open');
  await openFile('b.srt', B);
  assert.deepEqual((await state()).asked, [], 'with nothing edited, choosing a file asks nothing');

  // A typed edit alone is unsaved work: the tab warns, even though Apply was never pressed.
  await openFile('a.srt', A);
  await type('Edited first line');
  assert.equal(await unloadBlocked(), true, 'a typed edit Apply has not taken holds the tab open');

  // Choosing another file asks first, with the sentence this card already uses for a taken edit.
  await p.evaluate(() => { window.__answer = false; });
  await openFile('b.srt', B);
  const kept = await state();
  assert.deepEqual(kept.asked, [ASK], 'the file choose asked once, with the sentence it already uses: ' + JSON.stringify(kept.asked));
  assert.equal(kept.name, 'a.srt', 'saying no keeps the file that was open: ' + kept.name);
  assert.equal(kept.lines.length, 2, 'and keeps both of its lines: ' + JSON.stringify(kept.lines));
  assert.equal(kept.box, 'Edited first line', 'and keeps the typed text in the box: ' + kept.box);

  // Saying yes loads the chosen file and drops the edit, which is what the question offered.
  await p.evaluate(() => { window.__asked = []; window.__answer = true; });
  await openFile('b.srt', B);
  const took = await state();
  assert.deepEqual(took.asked, [ASK], 'the second choose asked once too: ' + JSON.stringify(took.asked));
  assert.equal(took.name, 'b.srt', 'saying yes loads the chosen file: ' + took.name);
  assert.equal(took.lines.length, 1, 'with its own lines: ' + JSON.stringify(took.lines));
  assert.equal(took.box, 'Other file line', 'and the box shows the new file\'s line: ' + took.box);

  // The reloaded card is clean again: nothing warns.
  assert.equal(await unloadBlocked(), false, 'after the load nothing is unsaved, so the tab is not held open');

  // The applied path still warns and still asks, unchanged by this round.
  await type('Applied edit');
  await p.evaluate(() => { document.getElementById('edApply262').click(); });
  await p.waitForTimeout(600);
  assert.equal(await unloadBlocked(), true, 'an applied edit still holds the tab open');
  await p.evaluate(() => { window.__asked = []; window.__answer = false; });
  await openFile('a.srt', A);
  const applied = await state();
  assert.deepEqual(applied.asked, [ASK], 'an applied edit is asked about the same way: ' + JSON.stringify(applied.asked));
  assert.equal(applied.name, 'b.srt', 'and no keeps the applied file: ' + applied.name);

  assert.deepEqual(errors, [], 'the page threw nothing');
  console.log('PASS clean=' + JSON.stringify(loaded.name) + ' typed-kept=' + JSON.stringify(kept.box)
    + ' typed-load=' + JSON.stringify(took.name + '/' + took.box) + ' asked=' + JSON.stringify(took.asked));
}).catch((e) => { console.error(e); process.exitCode = 1; });
