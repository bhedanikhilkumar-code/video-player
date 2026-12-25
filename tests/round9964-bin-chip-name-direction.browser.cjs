// Round 9964 (worker 17): the bin row, where the name sits beside the list it came from.
//
// The row writes the name and the list into one element - "the name - Watch later" - so round 9212's rule says the row
// itself stays LTR and no dir goes on it. That left the name laid out left to right inside the row, which is the other
// half of this lane's seam: right-to-left text inside left-to-right text. The name now has its own element inside the
// row, so it lays out right to left and isolates from the separator and the label, while the row's own direction is
// unchanged. It is round 9923's split, on the first of the seven rows the round 9963 inventory listed.
//
// The test asks by measurement rather than by shape: it finds the element inside the row whose text is exactly the
// name and reads the direction it computes, so a plain span holding the name fails it.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const NAME = 'שיר ארוך בעברית';
  await p.evaluate((NAME) => {
    localStorage.setItem('vp-bin.v1', JSON.stringify([{ list: 'later', at: Date.now() - 1000, item: { id: 'bbb00000002', title: NAME } }]));
  }, NAME);
  await boot();
  await p.evaluate(() => document.getElementById('binBtn').click());
  await p.waitForTimeout(400);

  const st = await p.evaluate((NAME) => {
    const el = document.querySelector('#binList .bin-t');
    if (!el) return { missing: true };
    const r = el.getBoundingClientRect();
    let name = null;
    for (const child of el.querySelectorAll('*')) {
      if (child.children.length) continue;
      if (child.textContent.trim() === NAME) { name = child; break; }
    }
    const kids = Array.prototype.map.call(el.childNodes, (n) => n.nodeType === 3 ? 'text' : n.tagName.toLowerCase());
    return {
      visible: !!(r.width && r.height),
      rowDir: getComputedStyle(el).direction,
      text: el.textContent.trim(),
      nameFound: !!name,
      nameDirection: name ? getComputedStyle(name).direction : null,
      kids
    };
  }, NAME);

  assert.ok(!st.missing, 'the bin row is on the page');
  assert.ok(st.visible, 'the bin row is visible');
  assert.equal(st.rowDir, 'ltr', 'the row itself stays left to right, because it holds a label and a name');
  assert.ok(st.text.includes(NAME), 'the row still shows the name in its text');
  assert.ok(st.text.includes('Watch later'), 'and still names the list the video came from; it reads ' + JSON.stringify(st.text));
  assert.ok(st.nameFound, 'an element inside the row holds the name and nothing else; the row reads ' + JSON.stringify(st.text));
  assert.equal(st.nameDirection, 'rtl', 'that element lays the name out right to left');
  assert.equal(st.kids[0], 'bdi', 'the name comes first, so the separator and the label follow it; the row reads ' + JSON.stringify(st.text));

  assert.deepEqual(errors, []);
  console.log('PASS the name in the bin row lays out right to left while the row stays left to right');
}).catch((e) => { console.error(e); process.exitCode = 1; });
