// Round 9443: the audio excerpt card tells the reader its undo keys, as the frame editor's card already did.
//
// Both editors answer Ctrl + Z / Ctrl + Shift + Z / Ctrl + Y (rounds 9438 and 9442 press them). The frame editor's
// card carries a hint naming those keys; the audio card never did, so its Undo and Redo buttons were the only way
// to learn that the history exists at all. The same sentence now sits at the end of the audio card, in its words,
// in all three languages.
const assert = require('node:assert/strict');
const path = require('node:path');

const HINT = '#exUndoHint943';

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9377-three-second-silence.mp4'));
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    const box = document.getElementById('audioExcerpt549');
    if (box && box.tagName === 'DETAILS') box.open = true;
  });
  await p.waitForTimeout(400);

  const read = () => p.evaluate((sel) => {
    const el = document.querySelector(sel);
    return el ? { text: (el.textContent || '').replace(/\s+/g, ' ').trim(), visible: el.offsetParent !== null } : null;
  }, HINT);

  const en = await read();
  assert.ok(en, 'the audio card carries a hint about its undo keys');
  assert.ok(en.visible, 'and it is on screen when the card is open');
  assert.match(en.text, /Ctrl\/Cmd\+Z/, 'the hint names the undo key: ' + JSON.stringify(en.text));
  assert.match(en.text, /Ctrl\+Shift\+Z or Ctrl\+Y/, 'and both redo keys: ' + JSON.stringify(en.text));
  assert.match(en.text, /range edits/, 'and says what it undoes: ' + JSON.stringify(en.text));

  // The sentence is not a copy of the frame editor's: it says "range edits", not "marks".
  const frame = await p.evaluate(() => {
    const card = document.getElementById('frameMarkup490');
    return card ? (card.textContent || '').replace(/\s+/g, ' ') : '';
  });
  assert.doesNotMatch(frame, /range edits/, 'the frame card still speaks of marks, not ranges');

  // Both languages.
  for (const want of ['hi', 'gu']) {
    await p.locator('#langBtn').click();
    await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') !== 'true', null,{timeout:30000});
    await p.waitForTimeout(500);
    const cur = await read();
    assert.equal(await p.evaluate(() => document.documentElement.lang), want, 'switched to ' + want);
    assert.match(cur.text, /Ctrl\/Cmd\+Z/, 'the ' + want + ' hint keeps the keys: ' + JSON.stringify(cur.text));
    assert.notEqual(cur.text, en.text, 'and the sentence is translated into ' + want);
  }

  console.log('Round 9443: the audio excerpt card names its undo keys - ' + JSON.stringify(en.text.slice(0, 60)) + '...');
  process.exit(0);
});
