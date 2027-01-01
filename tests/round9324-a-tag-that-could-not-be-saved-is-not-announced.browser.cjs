// Round 9324: a tag the device refused is not announced as added.
//
// The per-store merge helper (round 467) caught the refused write, warned, and then returned the merged value anyway,
// so every caller put a change the device never took into its own store. In the tags card that showed up as the
// sentence "Tagged: alpha - ..." over a tag that was nowhere: the card was repainted from memory, the store still had
// nothing, and a reload lost the tag the person had just been told about. The helper now returns the value the store
// now holds - the merged one when the write landed, the stored one when it was refused - and the sentence asks it
// before it speaks.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [{ id: 'fffffffffff', title: 'Tag me', dur: 600 }], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);

  const denyKey = (key) => p.evaluate((k) => {
    if (!window.__origSet9324) window.__origSet9324 = Storage.prototype.setItem;
    window.__denyKey9324 = k;
    Storage.prototype.setItem = function (kk, vv) {
      if (window.__denyKey9324 && kk === window.__denyKey9324) throw new DOMException('quota', 'QuotaExceededError');
      return window.__origSet9324.call(this, kk, vv);
    };
  }, key);
  const addTag = (tag) => p.evaluate(async (t) => {
    const card = document.getElementById('tagsCard');
    card.open = true;
    window.renderLib();
    await new Promise(r => setTimeout(r, 200));
    const sel = document.getElementById('tgVid');
    if (sel && !sel.value && sel.options.length) sel.value = sel.options[0].value;
    document.getElementById('tgIn').value = t;
    document.getElementById('tgAdd').click();
    await new Promise(r => setTimeout(r, 500));
    return {
      msg: (document.getElementById('tgMsg') || {}).textContent || '',
      chips: Array.prototype.slice.call(document.querySelectorAll('#tgChips .chip')).map(c => (c.textContent || '').trim()),
      stored: localStorage.getItem('vp-tags.v1')
    };
  }, tag);

  await denyKey('vp-tags.v1');
  const refused = await addTag('alpha');
  assert.ok(!/^Tagged:/.test(refused.msg), 'a tag the device refused is not announced as added: ' + JSON.stringify(refused.msg));
  assert.ok(!refused.chips.includes('alpha'), 'and the card does not show it: ' + JSON.stringify(refused.chips));
  assert.ok(!/alpha/.test(refused.stored || ''), 'and the device store has no such tag: ' + JSON.stringify(refused.stored));

  // Room again: the same tap tags the video and says so.
  await denyKey(null);
  const done = await addTag('alpha');
  assert.match(done.msg, /^Tagged: alpha/, 'a tag that landed is announced: ' + JSON.stringify(done.msg));
  assert.match(done.stored || '', /alpha/, 'and it is in the device store: ' + JSON.stringify(done.stored));

  assert.deepEqual(errors, []);
  console.log('PASS a tag that could not be saved is not announced as added');
}).catch(e => { console.error(e); process.exitCode = 1; });
