// Round 9532 (w2): opening another subtitle file asks first when the open one has edits.
//
// Measured before this: open first.vtt, change a line in the workbench and apply it, then open second.vtt - the list
// becomes the new file's lines, the workbench message is empty, and no dialog appeared. The edit was gone with no word.
// The workbench already asked before switching lines with an edit in hand (round 3526); opening a file walked past it.
//
// The reader keeps the lines as they were loaded and asks only when they differ, so opening a second file in a plain
// session stays one click. Both questions and both buttons are translated now - the older "Discard your edit to this
// line?" had never been, so on a Hindi page it read English.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'round9532-'));
const CUES = fs.readFileSync(path.join(__dirname, 'cues9527.vtt'), 'utf8');
fs.writeFileSync(path.join(DIR, 'first.vtt'), CUES);
fs.writeFileSync(path.join(DIR, 'second.vtt'), CUES.replace('Cue one text', 'Second file one'));

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  const openCards = () => p.evaluate(() => {
    document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    const c = document.getElementById('transcriptCard261'); if (c) c.open = true;
    const e = document.getElementById('subtitleEdit262'); if (e) e.open = true;
  });
  await openCards();
  await p.waitForTimeout(700);

  const lines = () => p.evaluate(() => [].map.call(document.querySelectorAll('#trLines261 > *'), (r) => (r.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40)));
  const askOpen = () => p.evaluate(() => !!document.getElementById('vpAskBg'));
  const askText = () => p.evaluate(() => ((document.getElementById('vpAskMessage') || {}).textContent || '').trim());
  const answer = async (label) => {
    await p.evaluate((t) => {
      const bg = document.getElementById('vpAskBg');
      const btn = [].slice.call(bg.querySelectorAll('button')).filter((b) => (b.textContent || '').trim() === t)[0];
      if (btn) btn.click();
    }, label);
    await p.waitForTimeout(500);
  };

  // A plain second open: no question, one click.
  await p.locator('#trFile261').setInputFiles(path.join(DIR, 'first.vtt'));
  await p.waitForTimeout(1200);
  await p.locator('#trFile261').setInputFiles(path.join(DIR, 'second.vtt'));
  await p.waitForTimeout(1200);
  assert.equal(await askOpen(), false, 'a plain second open asks nothing');
  assert.ok((await lines())[0].indexOf('Second file one') >= 0, 'and the new file is open');

  // With an edit in hand: the question comes first, and Cancel keeps the edit.
  await p.locator('#trFile261').setInputFiles(path.join(DIR, 'first.vtt'));
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    const s = document.getElementById('edCue262'); s.value = '0'; s.dispatchEvent(new Event('change', { bubbles: true }));
    const t = document.getElementById('edText262'); t.value = 'MY EDIT'; t.dispatchEvent(new Event('input', { bubbles: true }));
    const b = document.getElementById('edApply262'); if (b) b.click();
  });
  await p.waitForTimeout(600);
  assert.ok((await lines())[0].indexOf('MY EDIT') >= 0, 'the edit is applied');

  await p.locator('#trFile261').setInputFiles(path.join(DIR, 'second.vtt'));
  await p.waitForTimeout(800);
  assert.equal(await askOpen(), true, 'opening a file over an edit asks first');
  assert.ok(/lose the edits/i.test(await askText()), 'and says what is at stake ("' + (await askText()) + '")');
  await answer('Cancel');
  assert.ok((await lines())[0].indexOf('MY EDIT') >= 0, 'Cancel keeps the edit');

  await p.locator('#trFile261').setInputFiles(path.join(DIR, 'second.vtt'));
  await p.waitForTimeout(800);
  await answer('Load');
  assert.ok((await lines())[0].indexOf('Second file one') >= 0, 'Load opens the new file');

  // The question is in the page's language, like the rest of the card.
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'hi'; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await openCards();
  await p.waitForTimeout(700);
  await p.locator('#trFile261').setInputFiles(path.join(DIR, 'first.vtt'));
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    const s = document.getElementById('edCue262'); s.value = '0'; s.dispatchEvent(new Event('change', { bubbles: true }));
    const t = document.getElementById('edText262'); t.value = 'EDIT'; t.dispatchEvent(new Event('input', { bubbles: true }));
    const b = document.getElementById('edApply262'); if (b) b.click();
  });
  await p.waitForTimeout(600);
  await p.locator('#trFile261').setInputFiles(path.join(DIR, 'second.vtt'));
  await p.waitForTimeout(800);
  const hiText = await askText();
  assert.ok(/[\u0900-\u097F]/.test(hiText), 'on a Hindi page the question is in Hindi ("' + hiText + '")');

  assert.deepEqual(errors, []);
  console.log('PASS opening a file over an edit asks first, Cancel keeps it, Load opens it, and the question is translated');
}).catch((e) => { console.error(e); process.exitCode = 1; });
