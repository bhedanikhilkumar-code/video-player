// "Add links from a text file" accepts up to 200 KB but used to copy only the first 6000 characters into the
// paste box, so most of a long list was never read. Round 9458 removed the cut: the file goes through the same
// add button in chunks, so the whole file is read and the line reports what it did. This guard follows that
// decision - a long file is read whole, the queue still stops at 50, and the links that did not fit are named
// and left in the box.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => { localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const out = await p.evaluate(() => new Promise(async resolve => {
    const lines = [];
    for (let i = 0; i < 700; i++) lines.push('vid' + String(i).padStart(8, '0'));
    const body = lines.join('\n');
    const file = new File([body], 'links.txt', { type: 'text/plain' });
    const fi = document.getElementById('queueTxtFile');
    Object.defineProperty(fi, 'files', { value: [file], configurable: true });
    fi.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise(r => setTimeout(r, 1200));
    const msgEl = document.getElementById('plPasteMsg') || document.querySelector('#plPastePanel .hint');
    let q = -1; try { q = JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.length; } catch (e) {}
    resolve({ body: body.length, msg: msgEl ? msgEl.textContent : 'no msg element', q });
  }));
  assert.ok(out.body > 6000, 'the test file is longer than the paste box limit: ' + out.body);
  assert.equal(out.q, 50, 'every row the queue can hold is there: ' + out.q);
  assert.match(out.msg, /Added 50 to the queue\./, 'the line reports what the whole file did: ' + String(out.msg).slice(0, 200));
  assert.match(out.msg, /650 links kept in the box/, 'and names the ones the queue could not take: ' + String(out.msg).slice(0, 200));
  assert.equal(/first 6000 characters/.test(out.msg), false, 'no cut is claimed any more: ' + String(out.msg).slice(0, 200));
  assert.deepEqual(errors, []);
  console.log('PASS a long links file is read whole, and the rows the queue cannot hold are named and kept');
}).catch(e => { console.error(e); process.exitCode = 1; });
