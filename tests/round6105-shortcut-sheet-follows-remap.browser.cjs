// Round 6105 fix (w2): the Customize shortcuts card can move any of the twelve remappable
// keys, and a moved key blocks its old letter - but the keyboard shortcut list above kept
// printing the default letter, so after moving play to V the list still said "Space or K"
// and K did nothing. The list now shows the key you actually have, in all three languages.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, open }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  const sheet = () => p.evaluate(() => ({
    sc1: document.getElementById('sc1').textContent.replace(/\s+/g, ' ').trim(),
    sc3: document.getElementById('sc3').textContent.replace(/\s+/g, ' ').trim(),
    sc5: document.getElementById('sc5').textContent.replace(/\s+/g, ' ').trim()
  }));
  const before = await sheet();
  assert.match(before.sc1, /Space.*K/, 'the list starts on the default key: ' + before.sc1);
  // move play / pause from K to V in the Customize shortcuts card
  await open();
  await p.evaluate(() => { const c = document.getElementById('keymapCard'); if (c && !c.open) c.open = true; });
  await p.evaluate(() => { const b = document.querySelector('#kmGrid .km-key[data-act="play"]'); if (b) b.click(); });
  await p.keyboard.press('v');
  await p.waitForTimeout(150);
  const saved = await p.evaluate(() => localStorage.getItem('vp-keymap.v1'));
  assert.equal(saved, '{"play":"v"}', 'the remap is saved');
  const after = await sheet();
  assert.ok(!/\bK\b/.test(after.sc1), 'the list no longer names the dead key: ' + after.sc1);
  assert.match(after.sc1, /\bV\b/, 'the list names the key you moved play to: ' + after.sc1);
  assert.equal(after.sc3, before.sc3, 'a row whose key did not move is untouched');
  assert.equal(after.sc5, before.sc5, 'the mute / full screen / loop / next row is untouched');
  // and the same list in Hindi, where the row text is replaced again on a language switch
  await p.evaluate(() => window.__vpSetLangOnce('hi'));
  await p.waitForFunction(() => document.documentElement.lang === 'hi', null, { timeout: 15000 });
  await p.waitForTimeout(400);
  const hi = await sheet();
  assert.ok(!/\bK\b/.test(hi.sc1), 'the Hindi row does not name the dead key: ' + hi.sc1);
  assert.match(hi.sc1, /\bV\b/, 'the Hindi row names the moved key: ' + hi.sc1);
  console.log('PASS the shortcut list follows a remapped key, in English and Hindi');
});
