const assert = require('node:assert/strict');
const fx = require('./vp-fixtures.cjs');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3526: in the subtitle workbench, typing a new line and then picking another line from the list threw the
// typed text away without a word - the change handler refilled the box from the newly selected cue. A reader who
// tabbed to the list mid-edit lost the edit silently. Switching now asks first, and the line being edited stays
// on screen until the question is answered.

await p.setViewportSize({ width: 390, height: 844 });
await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
await p.goto('http://localhost:8538/?cb=r3526', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.__vpMainOk325);
await p.waitForTimeout(700);
await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
await p.waitForTimeout(1600);
// Round 8517: the cue file came from another lane's /tmp, so this could not run anywhere else.
await p.setInputFiles('#trFile261', fx.srt('cues.srt'));
await p.waitForTimeout(1800);
const ready = await p.evaluate(() => {
  const c = document.getElementById('subtitleEdit262');
  if (!c) return null;
  const d = c.closest('details'); if (d && !d.open) d.querySelector('summary').click();
  const sel = document.getElementById('edCue262');
  return { options: sel ? sel.options.length : 0 };
});
assert.ok(ready && ready.options >= 2, 'the workbench did not load two cues (' + JSON.stringify(ready) + ')');
await p.waitForTimeout(500);

const edit = 'Edited line that is not applied yet';
await p.evaluate(t => { const ta = document.getElementById('edText262'); ta.focus(); ta.value = t; ta.dispatchEvent(new Event('input', { bubbles: true })); }, edit);
await p.waitForTimeout(300);

// Switching lines with an unapplied edit must ask, not throw the edit away.
const asked = await p.evaluate(() => {
  const sel = document.getElementById('edCue262');
  sel.value = '1';
  sel.dispatchEvent(new Event('change', { bubbles: true }));
  return { selected: sel.value, text: document.getElementById('edText262').value };
});
await p.waitForTimeout(500);
const dialog = await p.evaluate(() => {
  const card = document.querySelector('#vpAskBg .vp-ask-card');
  if (!card) return null;
  const lb = card.getAttribute('aria-labelledby');
  return { message: lb ? (document.getElementById(lb) || {}).textContent : card.textContent.trim().slice(0, 60), selected: document.getElementById('edCue262').value, text: document.getElementById('edText262').value };
});
assert.ok(dialog, 'switching lines with an unapplied edit did not ask - the edit was replaced with "' + asked.text + '"');
assert.ok(/discard/i.test(dialog.message), 'the question does not mention the edit: "' + dialog.message + '"');
assert.equal(dialog.text, edit, 'the line being edited was replaced while the question was still up');

// Cancelling keeps the edit and the line being edited.
await p.evaluate(() => { const card = document.querySelector('#vpAskBg .vp-ask-card'); const b = [...card.querySelectorAll('button')].find(x => !/discard/i.test(x.textContent || '')); b.click(); });
await p.waitForTimeout(500);
const kept = await p.evaluate(() => ({ selected: document.getElementById('edCue262').value, text: document.getElementById('edText262').value, apply: document.getElementById('edApply262').disabled }));
assert.equal(kept.selected, '0', 'cancelling the question still moved to another line');
assert.equal(kept.text, edit, 'cancelling the question still lost the edit');
assert.equal(kept.apply, false, 'the edit can no longer be applied after cancelling');

// Confirming moves to the other line and loads its text.
await p.evaluate(() => { const sel = document.getElementById('edCue262'); sel.value = '1'; sel.dispatchEvent(new Event('change', { bubbles: true })); });
await p.waitForTimeout(400);
await p.evaluate(() => { const card = document.querySelector('#vpAskBg .vp-ask-card'); const b = [...card.querySelectorAll('button')].find(x => /discard/i.test(x.textContent || '')); b.click(); });
await p.waitForTimeout(600);
const moved = await p.evaluate(() => ({ selected: document.getElementById('edCue262').value, text: document.getElementById('edText262').value }));
assert.equal(moved.selected, '1', 'confirming the question did not move to the chosen line');
assert.equal(moved.text, 'Second caption line', 'the chosen line\'s text did not load: "' + moved.text + '"');

assert.deepEqual(errors, []);
console.log('PASS: switching lines in the subtitle workbench asks before discarding an unapplied edit, keeps it when the question is cancelled, and moves on when it is confirmed.');
});
