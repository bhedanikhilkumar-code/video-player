// Round 9634 (w2): the five cue selects are reused, not rebuilt, when the cue count does not change.
//
// An edit to one line's text on a 2,000-cue file rebuilt all five selects from scratch - 2,000
// appendChild calls each, about 620 ms per select measured in the page, and the edit took 1.4 s to
// paint. The options themselves are the same list every time; only the labels of the rows that
// changed differ. Rebuilding is only needed when a cue appears or disappears.
//
// Measured, not guessed: on 2,000 cues an apply was 503 ms of script and 1,419 ms to paint, against
// 7 ms and 101 ms on 14 cues; rewriting 2,000 labels in place cost 3-8 ms against 615-702 ms for a
// rebuild. Nothing else rebuilt these selects - a search keystroke, a page change, an offset apply
// and a language repaint all left them untouched.
const assert = require('node:assert/strict');
const path = require('node:path');

const IDS = ['edCue262', 'czCue262', 'caOne263', 'caTwo263', 'csLine263'];

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  p.on('dialog', async (d) => { await d.accept(); });
  await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9634-cues.vtt'));
  await p.waitForTimeout(2500);

  const before = await p.evaluate((ids) => {
    window.__keep9634 = {};
    return ids.map((id) => {
      const b = document.getElementById(id);
      window.__keep9634[id] = { first: b.options[0], fourth: b.options[3] };
      return [id, b.options.length];
    });
  }, IDS);
  for (const [id, n] of before) assert.equal(n, 40, id + ': the fixture has forty cues');

  await p.evaluate(() => {
    const b = document.getElementById('edCue262');
    b.value = '3';
    b.dispatchEvent(new Event('change'));
    document.getElementById('edText262').value = 'reused option check';
    document.getElementById('edApply262').click();
  });
  await p.waitForTimeout(900);

  const after = await p.evaluate((ids) => {
    const out = {};
    for (const id of ids) {
      const b = document.getElementById(id), k = window.__keep9634[id];
      out[id] = { n: b.options.length, sameFirst: b.options[0] === k.first, sameFourth: b.options[3] === k.fourth, label: b.options[3].textContent };
    }
    return out;
  }, IDS);
  for (const id of IDS) {
    assert.equal(after[id].n, 40, id + ': an edit changes no cue count');
    assert.equal(after[id].sameFirst, true, id + ': the first option is the same element after an edit');
    assert.equal(after[id].sameFourth, true, id + ': and so is the edited row');
    assert.match(after[id].label, /reused option check/, id + ': the edited row shows the new text');
  }

  const recon = await p.evaluate(() => {
    const box = document.createElement('select');
    document.body.appendChild(box);
    const cues = (n) => Array.from({ length: n }, (_, i) => ({ start: i, text: 'cue ' + i }));
    window.fillCueBox262(box, cues(3), 65, String);
    const first = box.options[0];
    const three = { n: box.options.length, value: box.options[2].value, label: box.options[2].textContent };
    window.fillCueBox262(box, cues(1), 65, String);
    const shrink = { n: box.options.length, same: box.options[0] === first, value: box.options[0].value };
    window.fillCueBox262(box, cues(4), 65, String);
    const grow = { n: box.options.length, same: box.options[0] === first, value: box.options[3].value, label: box.options[3].textContent };
    box.remove();
    return { three, shrink, grow };
  });
  assert.equal(recon.three.n, 3, 'three cues fill three options');
  assert.equal(recon.three.value, '2', 'each option carries its index as the value');
  assert.match(recon.three.label, /^3\. .*cue 2$/, 'and its own number and text');
  assert.deepEqual(recon.shrink, { n: 1, same: true, value: '0' }, 'a shorter list removes the extras and keeps the rest');
  assert.equal(recon.grow.n, 4, 'a longer list grows to four');
  assert.equal(recon.grow.same, true, 'and keeps the options it already had');
  assert.equal(recon.grow.value, '3', 'the new options are numbered from their index');
  assert.match(recon.grow.label, /cue 3/, 'and carry their own label');

  assert.deepEqual(errors, []);
  console.log('PASS the cue selects are reused across an edit and reconciled when the count changes');
}).catch((e) => { console.error(e); process.exitCode = 1; });
