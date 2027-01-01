// Round 17569 (w13): the pass that copies a heading's own text onto its title re-scanned the whole document for
// `.vp-name-head` on every mutation batch - 7 scans at boot, 14 more in four idle seconds, 22 for twenty added rows - and
// each scan had nothing new to do. A batch now looks only at what it added or retyped; the full scan still runs once a
// second as the backstop for a heading that starts matching without a child or text change.
// This guard adds twenty headings one at a time and counts the whole-document scans they cause, then holds that both a
// heading added after boot and one that gains its class later still get their title.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(1500);
  const out = await p.evaluate(async () => {
    window.__nhScans = 0;
    const oq = Document.prototype.querySelectorAll;
    Document.prototype.querySelectorAll = function (s) {
      const r = oq.call(this, s);
      if (s === '.vp-name-head') window.__nhScans++;
      return r;
    };
    const heads = [];
    for (let i = 0; i < 20; i++) {
      const box = document.createElement('div');
      const h = document.createElement('span');
      h.className = 'vp-name-head';
      h.textContent = 'heading added after boot ' + i;
      box.appendChild(h);
      document.body.appendChild(box);
      heads.push(h);
      await new Promise((r) => setTimeout(r, 30));
    }
    await new Promise((r) => setTimeout(r, 300));
    const titled = heads.filter((h) => h.getAttribute('title') === (h.textContent || '').trim()).length;
    return { scans: window.__nhScans, titled };
  });
  assert.equal(out.titled, 20, 'every heading added after boot gets its title at once (' + out.titled + ' of 20)');
  assert.ok(out.scans <= 6, 'twenty added headings do not cost twenty whole-document scans (' + out.scans + ' scans)');

  const late = await p.evaluate(async () => {
    const box = document.createElement('div');
    const h = document.createElement('span');
    h.textContent = 'a heading that gains its class later';
    box.appendChild(h);
    document.body.appendChild(box);
    await new Promise((r) => setTimeout(r, 300));
    const before = h.getAttribute('title');
    h.className = 'vp-name-head';
    await new Promise((r) => setTimeout(r, 1600));
    return { before, after: h.getAttribute('title') };
  });
  assert.equal(late.before, null, 'the heading has no title before it matches anything');
  assert.equal(late.after, 'a heading that gains its class later', 'a heading that gains its class later is still titled by the one-second sweep');
  console.log('PASS twenty added headings cost ' + out.scans + ' whole-document scans, all 20 are titled, and a late class still is');
});
