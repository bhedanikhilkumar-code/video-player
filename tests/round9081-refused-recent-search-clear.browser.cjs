// Round 9081: a refused history write must not claim searches have been cleared.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const key = 'vp-search-hist.v1';
  await p.evaluate(key => localStorage.setItem(key, JSON.stringify(['alpha', 'bravo'])), key);
  await boot();
  const library = p.locator('#library');
  if (await library.evaluate(el => el.classList.contains('sec-collapsed'))) await library.locator('.sec-toggle').click();
  const clear = p.locator('#rsClear');
  const note = p.locator('#vpToast.show .vp-toast-text3391');
  // Round 12435: this pinned the refusal's exact English words, so improving the sentence turned the guard red. The guard's
  // subject is that a refused clear says it was refused and keeps the chips; the words are the app's to change. It asserts
  // the shape now - a "Could not save" line that says more than the bare refusal - and the chips that must survive.
  const isRefusal = (t) => /^Could not save/.test(String(t || '').trim()) && String(t || '').length > 40;
  const store = () => p.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
  await p.evaluate(key => {
    window.blockSearchWrite9081 = true;
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === key && window.blockSearchWrite9081) throw new DOMException('Storage full', 'QuotaExceededError');
      return write.call(this, k, v);
    };
  }, key);
  await clear.click();
  assert.ok(isRefusal(await note.textContent()), 'a refused clear is named as a refusal, not as a success: ' + await note.textContent());
  assert.deepEqual(await p.locator('#rsChips button').allTextContents(), ['alpha', 'bravo']);
  assert.deepEqual(await store(), ['alpha', 'bravo']);

  await p.evaluate(() => { window.blockSearchWrite9081 = false; });
  await clear.click();
  await p.waitForFunction(() => document.querySelector('#vpToast.show .vp-undo'));
  assert.equal(await note.textContent(), 'Recent searches cleared.');
  assert.deepEqual(await store(), []);
  await p.evaluate(() => { window.blockSearchWrite9081 = true; });
  await p.keyboard.press('Alt+z');
  assert.ok(isRefusal(await note.textContent()), 'a refused clear is named as a refusal, not as a success: ' + await note.textContent());
  assert.deepEqual(await store(), []);
  assert.equal(await p.locator('#rsRow').isVisible(), false);
  console.log('PASS recent searches stay in sync when Clear or Undo is refused');
}).catch(e => { console.error(e); process.exitCode = 1; });
