// Round 9434: the Keyboard shortcuts list names the key that opens the feature finder.
//
// Ctrl + K has opened the search box since the finder was added, and the list never had a row for it - while the
// tip card says "Press the ? key to see every keyboard shortcut". The list names Ctrl + V for pasting a link and
// nothing for the finder, so the one place to look a key up was missing the app's most used one.
const assert = require('node:assert/strict');

const ROW = '#sc9434';

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(2000);

  // The row exists, names the key and says what it does.
  const row = await p.evaluate((sel) => {
    const el = document.querySelector(sel);
    return el ? { text: (el.textContent || '').replace(/\s+/g, ' ').trim(), hidden: el.hidden } : null;
  }, ROW);
  assert.ok(row, 'the list has a row for the finder key');
  assert.match(row.text, /Ctrl \+ K/, 'the row names the key: ' + JSON.stringify(row.text));
  assert.match(row.text, /search box/i, 'and says what it opens: ' + JSON.stringify(row.text));

  // The row is true: the key really does open the search box.
  await p.keyboard.press('Control+k');
  await p.waitForTimeout(500);
  const opened = await p.evaluate(() => !!document.getElementById('vpPalIn'));
  assert.ok(opened, 'Ctrl + K opens the search box, as the row says');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(400);

  // The list's own find box finds the row by the key and by its words.
  for (const q of ['ctrl', 'search box']) {
    const hit = await p.evaluate(({ sel, word }) => {
      const box = document.getElementById('scFind');
      box.value = word;
      box.dispatchEvent(new Event('input'));
      const el = document.querySelector(sel);
      return el ? !el.hidden : false;
    }, { sel: ROW, word: q });
    assert.ok(hit, 'the find box keeps the row for "' + q + '"');
  }

  // The sheet the ? key opens carries the same row, because it copies the list.
  await p.evaluate(() => { const b = document.getElementById('scFind'); b.value = ''; b.dispatchEvent(new Event('input')); });
  await p.keyboard.press('?');
  await p.waitForTimeout(700);
  const sheet = await p.evaluate(() => {
    const ov = document.getElementById('scHelpOverlay');
    const el = ov ? ov.querySelector('#sc9434') : null;
    return { open: !!ov, there: !!el, text: el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '' };
  });
  assert.ok(sheet.open, 'the ? key opens the shortcut sheet');
  assert.ok(sheet.there, 'the sheet lists the new row');
  assert.match(sheet.text, /Ctrl \+ K/, 'with the same words: ' + JSON.stringify(sheet.text));
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);

  // And it speaks both languages: Hindi keeps the key names and translates the sentence.
  await p.locator('#langBtn').click();
  await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') !== 'true', null,{timeout:30000});
  await p.waitForTimeout(600);
  const hi = await p.evaluate((sel) => (document.querySelector(sel) || {}).textContent || '', ROW);
  assert.match(hi, /Ctrl \+ K/, 'the Hindi row keeps the key: ' + JSON.stringify(hi));
  assert.notEqual(hi.trim(), row.text, 'and the sentence is translated: ' + JSON.stringify(hi));

  console.log('Round 9434: the Keyboard shortcuts list names Ctrl + K, in both languages and in the ? sheet');
  process.exit(0);
});
