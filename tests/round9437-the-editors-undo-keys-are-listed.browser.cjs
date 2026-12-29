// Round 9437: the Keyboard shortcuts list names the undo keys the two editors answer.
//
// The frame editor and the audio excerpt editor both handle Ctrl + Z and Ctrl + Shift + Z (the audio one also
// Ctrl + Y), and the list of every shortcut never said so - the same gap round 9434 closed for Ctrl + K. A person
// working in either editor reaches for the standard undo keys and the list was the one place that could not
// confirm them.
const assert = require('node:assert/strict');

const ROW = '#sc9437';

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(2000);

  const row = await p.evaluate((sel) => {
    const el = document.querySelector(sel);
    return el ? { text: (el.textContent || '').replace(/\s+/g, ' ').trim(), keys: Array.from(el.querySelectorAll('b')).map((b) => b.textContent.trim()) } : null;
  }, ROW);
  assert.ok(row, 'the list has a row for the editors\' undo keys');
  assert.deepEqual(row.keys, ['Ctrl + Z', 'Ctrl + Shift + Z'], 'the row names both keys: ' + JSON.stringify(row.keys));
  assert.match(row.text, /undo \/ redo/, 'and says what they do: ' + JSON.stringify(row.text));
  assert.match(row.text, /frame editor/, 'and where: ' + JSON.stringify(row.text));
  assert.match(row.text, /audio excerpt editor/, 'both editors are named: ' + JSON.stringify(row.text));

  // The list's own find box finds it by the key and by the words.
  for (const q of ['ctrl + z', 'undo']) {
    const hit = await p.evaluate(({ sel, word }) => {
      const box = document.getElementById('scFind');
      box.value = word;
      box.dispatchEvent(new Event('input'));
      const el = document.querySelector(sel);
      return el ? !el.hidden : false;
    }, { sel: ROW, word: q });
    assert.ok(hit, 'the find box keeps the row for "' + q + '"');
  }
  await p.evaluate(() => { const b = document.getElementById('scFind'); b.value = ''; b.dispatchEvent(new Event('input')); });

  // The ? sheet carries it too.
  await p.keyboard.press('?');
  await p.waitForTimeout(700);
  const sheet = await p.evaluate((sel) => {
    const ov = document.getElementById('scHelpOverlay');
    const el = ov ? ov.querySelector(sel) : null;
    return { open: !!ov, there: !!el, text: el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '' };
  }, ROW);
  assert.ok(sheet.open && sheet.there, 'the ? sheet lists the row');
  assert.match(sheet.text, /Ctrl \+ Z/, 'with the same words: ' + JSON.stringify(sheet.text));
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);

  // And it speaks both languages.
  await p.locator('#langBtn').click();
  await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') !== 'true', null,{timeout:30000});
  await p.waitForTimeout(600);
  const hi = await p.evaluate((sel) => (document.querySelector(sel) || {}).textContent || '', ROW);
  assert.match(hi, /Ctrl \+ Z/, 'the Hindi row keeps the keys: ' + JSON.stringify(hi));
  assert.notEqual(hi.trim(), row.text, 'and the sentence is translated: ' + JSON.stringify(hi));

  console.log('Round 9437: the list names Ctrl + Z / Ctrl + Shift + Z for both editors, in both languages and the ? sheet');
  process.exit(0);
});
