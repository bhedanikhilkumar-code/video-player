// Round 17570 (w13): the pass that names each row's checkbox re-scanned the whole document on every mutation batch -
// 8 scans at boot, 13 more in four idle seconds, 22 for twenty added rows - and rewrote names that were already right. A
// batch now names only the checkboxes it can have changed.
// This guard adds twenty rows one at a time and counts the whole-document scans they cause, then holds that each row's
// checkbox gets exactly the name its visible title carries, and that a row whose title arrives after the row does is named
// when the title arrives.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(1500);
  const out = await p.evaluate(async () => {
    window.__cbScans = 0;
    const oq = Document.prototype.querySelectorAll;
    Document.prototype.querySelectorAll = function (s) {
      const r = oq.call(this, s);
      if (typeof s === 'string' && s.indexOf('#laterList .sel-cb') >= 0) window.__cbScans++;
      return r;
    };
    const cbs = [];
    for (let i = 0; i < 20; i++) {
      const li = document.createElement('li');
      li.className = 'lib-item';
      const t = document.createElement('span');
      t.className = 'lib-t-split';
      t.textContent = 'row name number ' + i;
      li.appendChild(t);
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'sel-cb';
      li.appendChild(cb);
      document.body.appendChild(li);
      cbs.push({ cb, want: 'row name number ' + i });
      await new Promise((r) => setTimeout(r, 30));
    }
    await new Promise((r) => setTimeout(r, 300));
    const named = cbs.filter((x) => x.cb.getAttribute('aria-label') === x.want).length;
    const wrong = cbs.filter((x) => x.cb.getAttribute('aria-label') !== x.want)
      .map((x) => x.cb.getAttribute('aria-label'));
    return { scans: window.__cbScans, named, wrong: wrong.slice(0, 3) };
  });
  assert.equal(out.named, 20, 'every row added after boot names its checkbox exactly (' + out.named + ' of 20, got '
    + JSON.stringify(out.wrong) + ')');
  assert.ok(out.scans <= 6, 'twenty added rows do not cost twenty whole-document scans (' + out.scans + ' scans)');

  const late = await p.evaluate(async () => {
    const li = document.createElement('li');
    li.className = 'lib-item';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.className = 'sel-cb';
    li.appendChild(cb);
    document.body.appendChild(li);
    await new Promise((r) => setTimeout(r, 200));
    const before = cb.getAttribute('aria-label');
    const t = document.createElement('span');
    t.className = 'lib-t-split';
    t.textContent = 'a title that arrives later';
    li.insertBefore(t, cb);
    await new Promise((r) => setTimeout(r, 300));
    return { before, after: cb.getAttribute('aria-label') };
  });
  assert.equal(late.before, null, 'a row with no title names nothing');
  assert.equal(late.after, 'a title that arrives later', 'a row whose title arrives later is named when it arrives');
  console.log('PASS twenty added rows cost ' + out.scans + ' whole-document scans, all 20 are named exactly, and a late title still names its row');
});
