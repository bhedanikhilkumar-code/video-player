// Round 8402 (worker 4): the media import card's two states each say what to do about them.
//
// Discard preview is disabled when there is nothing previewed or pasted; Add selected and Queue selected are disabled
// until a row in the preview is picked. Those are different conditions, so they get different sentences, and the
// controls that are not in either group must get none.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1600);
  const r = await p.evaluate(() => {
    const read = (id) => {
      const c = document.getElementById(id);
      if (!c) return { missing: true };
      const ref = c.getAttribute('aria-describedby');
      return { disabled: !!c.disabled, ref: ref || '', said: ref ? ((document.getElementById(ref) || {}).textContent || '').trim() : '' };
    };
    return { discard: read('mediaImportDiscard347'), add: read('mediaImportAdd347'), queue: read('mediaImportQueue349'), clear: read('mediaQueueClear347') };
  });
  for (const k of ['discard', 'add', 'queue']) console.log('  ' + k + ': disabled=' + r[k].disabled + ' ref=' + (r[k].ref || '-') + ' says "' + String(r[k].said).slice(0, 48) + '"');
  for (const k of ['discard', 'add', 'queue']) assert.ok(!r[k].missing, 'control ' + k + ' is on the page');
  assert.equal(r.discard.disabled, true, 'with nothing previewed Discard is disabled');
  assert.equal(r.discard.ref, 'why-import-discard-lp', 'Discard must reference the preview sentence');
  assert.ok(/Preview a folder or paste a list first/.test(r.discard.said), 'Discard must say what to do first: got "' + r.discard.said + '"');
  assert.equal(r.add.ref, 'why-import-pick-lp', 'Add selected must reference the select-a-link sentence');
  assert.equal(r.queue.ref, 'why-import-pick-lp', 'Queue selected must reference the select-a-link sentence');
  assert.ok(/Select a link in the preview first/.test(r.add.said), 'Add selected must say what to do first: got "' + r.add.said + '"');
  assert.notEqual(r.discard.said, r.add.said, 'the two states must not share one sentence');
  assert.equal(r.clear.ref, 'why-queue-stop-lp', 'a control in the queue card keeps its own sentence, not this card\'s');
  console.log('PASS: the media import card gives each of its two states the sentence that is true for it, and the ' +
    'neighbouring card keeps its own');
});
