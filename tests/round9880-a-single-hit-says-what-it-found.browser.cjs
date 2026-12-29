// Round 9804 taught the four find-in-all boxes to say their answer on a status line of their own. It said nothing
// about the answer that matters most often: one match. "Showing N of M" was printed only when the list was cut, so a
// search that found exactly one thing put a chip on the page and left the line empty - a screen reader user types,
// hears silence, and cannot tell "one result" from "the finder is broken" without leaving the box and walking the
// page. The count is printed for any match now, so the line always answers the question the box was given.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    const vid = (i) => 'vid' + String(i).padStart(8, '0');
    localStorage.setItem('vp-marks.v1', JSON.stringify({ [vid(1)]: [{ t: 12, name: 'chorus' }] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ [vid(1)]: 'chorus note' }));
    localStorage.setItem('vp-tnotes306.v1', JSON.stringify({ [vid(1)]: [{ t: 12, x: 'chorus timed note' }] }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    const panel = document.getElementById('controls');
    if (panel) panel.hidden = false;
    [...document.querySelectorAll('details')].forEach((d) => { d.open = true; });
  });

  const say = (inp, msg, word) => p.evaluate(([i, m, w]) => new Promise((res) => {
    const box = document.querySelector(i);
    box.value = w;
    box.dispatchEvent(new Event('input', { bubbles: true }));
    setTimeout(() => {
      const out = document.querySelector(m);
      res({ text: (out ? out.textContent : '').replace(/\s+/g, ' ').trim() });
    }, 900);
  }), [inp, msg, word]);

  const one = await say('#markFindIn', '#markFindMsg', 'chorus');
  assert.equal(one.text, 'Showing 1 of 1', 'one moment found is one moment said (' + JSON.stringify(one.text) + ')');

  const oneNote = await say('#noteFindIn', '#noteFindMsg', 'chorus');
  assert.equal(oneNote.text, 'Showing 1 of 1', 'one note found is one note said (' + JSON.stringify(oneNote.text) + ')');

  const oneTimed = await say('#tnoteFindIn383', '#tnoteFindMsg383', 'chorus');
  assert.equal(oneTimed.text, 'Showing 1 of 1', 'one timed note found is one timed note said (' + JSON.stringify(oneTimed.text) + ')');

  // Find everywhere counts across stores, so the number is whatever the three seeds add up to - the point is that
  // the two numbers agree and the line is not empty.
  const all = await say('#findAllIn388', '#findAllMsg388', 'chorus');
  const m = /^Showing (\d+) of (\d+)$/.exec(all.text);
  assert.ok(m, 'find everywhere says how many it found (' + JSON.stringify(all.text) + ')');
  assert.equal(m[1], m[2], 'and the two numbers agree when nothing was cut (' + all.text + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a single match says what it found in all four finders');
}).catch((e) => { console.error(e); process.exitCode = 1; });
