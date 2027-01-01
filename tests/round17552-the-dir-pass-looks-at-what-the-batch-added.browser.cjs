// Round 17552 (w13): the dir="auto" pass re-scanned the whole document for its eight selectors on every mutation batch -
// 44 full scans in the five seconds after __vpMainOk on an 800-row library, 53 ms of querySelectorAll, each scan returning
// one element. A batch now looks only at what it added or retyped; the full scan still runs once a second as the backstop
// for an element that starts matching without a child or text change.
// This guard adds twenty rows one at a time and counts the whole-document scans they cause, then holds that both a row
// added after boot and a name that gains its class later still get dir="auto".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(1500);
  const out = await p.evaluate(async () => {
    window.__dirScans = 0;
    const oq = Document.prototype.querySelectorAll;
    Document.prototype.querySelectorAll = function (s) {
      const r = oq.call(this, s);
      if (typeof s === 'string' && s.indexOf('#recoverySource346') >= 0) window.__dirScans++;
      return r;
    };
    const spans = [];
    for (let i = 0; i < 20; i++) {
      const li = document.createElement('li');
      li.className = 'lib-item';
      const span = document.createElement('span');
      span.className = 'lib-t-split';
      span.textContent = 'row added after boot ' + i;
      li.appendChild(span);
      document.body.appendChild(li);
      spans.push(span);
      await new Promise((r) => setTimeout(r, 30));
    }
    await new Promise((r) => setTimeout(r, 300));
    const marked = spans.filter((s) => s.getAttribute('dir') === 'auto').length;
    return { scans: window.__dirScans, marked };
  });
  assert.equal(out.marked, 20, 'every row added after boot gets dir="auto" at once (' + out.marked + ' of 20)');
  assert.ok(out.scans <= 6, 'twenty added rows do not cost twenty whole-document scans (' + out.scans + ' scans)');

  const late = await p.evaluate(async () => {
    const box = document.createElement('div');
    const span = document.createElement('span');
    span.textContent = 'a name that gains its class later';
    box.appendChild(span);
    document.body.appendChild(box);
    await new Promise((r) => setTimeout(r, 300));
    const before = span.getAttribute('dir');
    span.className = 'file-name';
    await new Promise((r) => setTimeout(r, 1600));
    return { before, after: span.getAttribute('dir') };
  });
  assert.equal(late.before, null, 'the name is not marked before it matches anything');
  assert.equal(late.after, 'auto', 'a name that gains its class later is still marked by the one-second sweep');
  console.log('PASS twenty added rows cost ' + out.scans + ' whole-document scans, all 20 got dir="auto", and a late class still does');
});
