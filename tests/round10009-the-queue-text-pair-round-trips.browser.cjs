// Run: node tests/round10009-the-queue-text-pair-round-trips.browser.cjs
// Round 10009: the queue's own text file, exported and then imported back into an empty queue. The export writes
// "1. Title" above each link and says "Queue saved as a text file"; the import reads titles from exactly that shape and
// says "Added N to the queue." This pins that the two sentences describe the same two rows, titles included.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const rows = [{ id: 'aaaaaaaaaaa', title: 'First video' }, { id: 'bbbbbbbbbbb', title: 'Second video' }];
  await p.evaluate(r => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: r, favs: [], later: [], hist: [] }));
  }, rows);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);

  // capture the file the chip writes, without a download folder
  await p.evaluate(() => {
    window.__cap = null;
    const orig = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (!this.download) return orig.call(this);
      const href = this.href;
      fetch(href).then(r => r.text()).then(t => { window.__cap = t; }).catch(() => {});
    };
  });
  await p.click('#queueTxtBtn');
  await p.waitForFunction(() => window.__cap);
  const text = await p.evaluate(() => window.__cap);
  const toast = await p.evaluate(() => ((document.querySelector('#vpToast.show .vp-toast-text3391') || {}).textContent || '').trim());
  assert.match(toast, /Queue saved as a text file/, 'the export says what it saved: ' + JSON.stringify(toast));
  assert.match(text, /1\. First video\nhttps:\/\/youtu\.be\/aaaaaaaaaaa/, 'the file holds the first row with its title: ' + JSON.stringify(text));
  assert.match(text, /2\. Second video\nhttps:\/\/youtu\.be\/bbbbbbbbbbb/, 'the file holds the second row with its title: ' + JSON.stringify(text));

  // empty queue, same page, then import the app's own file back
  await p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    lib.queue = [];
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325);
  const file = '/tmp/round10009-queue.txt';
  fs.writeFileSync(file, text);
  await p.setInputFiles('#queueTxtFile', file);
  await p.waitForTimeout(1200);
  const msg = await p.evaluate(() => (document.getElementById('plPasteMsg') || {}).textContent.trim());
  const queue = await p.evaluate(() => ((JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue) || []).map(x => ({ id: x.id, title: x.title })));
  assert.match(msg, /Added 2 to the queue\./, 'the import says what it took: ' + JSON.stringify(msg));
  assert.deepEqual(queue.map(x => x.id), ['aaaaaaaaaaa', 'bbbbbbbbbbb'], 'the same two videos are back, in order: ' + JSON.stringify(queue));
  assert.deepEqual(queue.map(x => x.title), ['First video', 'Second video'], 'with the titles the file carried: ' + JSON.stringify(queue));

  assert.deepEqual(errors, []);
  console.log('PASS the queue text file round-trips: two rows out, two rows back, titles and order kept');
}).catch(e => { console.error(e); process.exitCode = 1; });
