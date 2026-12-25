// Round 9815: a refused note save does not leave the deletion in memory to land on the next write.
//
// notesSave() merges this tab's changes into the stored object and, when the device refused the write, warned and
// returned false - but it left this tab's change in memory. So the box could be emptied under a refusal, the store
// still holding the note, and the next save that did get through wrote the deletion over it: the note was gone with
// nothing having said so. Round 9813 restored the words at the Clear button; every other path into noteFlush() still
// leaves the deletion armed. The deletion a refusal refused must not stay armed.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
    status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){'
      + 'parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
      + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");'
      + 'if(++n>=6)clearInterval(t);},300);</script>'
  }));
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ dQw4w9WgXcQ: 'a note a person wrote' }));
  });
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => { const n = document.getElementById('noteBox'); return n && !n.disabled; }, null, { timeout: 20000 });
  await p.waitForTimeout(1200);

  const denyKey = (key) => p.evaluate((k) => {
    if (!window.__origSet9815) window.__origSet9815 = Storage.prototype.setItem;
    window.__denyKey9815 = k;
    Storage.prototype.setItem = function (kk, vv) {
      if (window.__denyKey9815 && kk === window.__denyKey9815) throw new DOMException('quota', 'QuotaExceededError');
      return window.__origSet9815.call(this, kk, vv);
    };
  }, key);
  const store = () => p.evaluate(() => localStorage.getItem('vp-notes.v1') || '');
  const box = () => p.evaluate(() => (document.getElementById('noteBox') || {}).value || '');
  const type = async (text) => {
    await p.evaluate((t) => {
      const b = document.getElementById('noteBox');
      b.value = t;
      b.dispatchEvent(new Event('input', { bubbles: true }));
    }, text);
    await p.waitForTimeout(900);
  };

  // Emptying the box is the path a person takes with select-all and Backspace, and it is the one that deletes a note
  // without going through the Clear button's own reading of its write.
  await denyKey('vp-notes.v1');
  await type('');
  await p.waitForTimeout(600);
  assert.match(await store(), /a note a person wrote/, 'the refused delete did not reach the store: ' + await store());

  // Room again, and a save this page makes for a DIFFERENT video: the refused deletion of the first video's note is
  // the only other change this tab is carrying, so whatever happens to it happens here.
  await denyKey(null);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=M7lc1UVf-VE');
  await p.click('#loadBtn');
  await p.waitForFunction(() => { const n = document.getElementById('noteBox'); return n && !n.disabled; }, null, { timeout: 20000 });
  await p.waitForTimeout(1200);
  await type('a note on the other video');
  const after = await store();
  assert.match(after, /a note on the other video/, 'the next save lands: ' + after);
  assert.match(after, /a note a person wrote/, 'and it did not write the refused deletion over the first note: ' + after);

  assert.deepEqual(errors, []);
  console.log('PASS a refused note save does not leave its deletion armed for the next write');
}).catch(e => { console.error(e); process.exitCode = 1; });
