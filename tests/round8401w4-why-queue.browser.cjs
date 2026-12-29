// Round 8401 (worker 4): the media queue card needs two reasons, not one, and each control gets the true one.
//
// Prev and Next are disabled until the queue holds a second row - the same condition round 8659 established when
// "choose another link" was advice a person could not follow. Stop, Clear and Clear saved-link progress are disabled
// until anything is queued at all. One sentence for the card would be wrong for one group or the other.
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
    return {
      prev: read('mediaQueuePrev347'), next: read('mediaQueueNext347'),
      stop: read('mediaQueueStop347'), clear: read('mediaQueueClear347'),
      // Clear saved-link progress only exists once something has been queued, so it is checked when present rather
      // than required at load
      resume: read('mediaQueueResumeClear347'),
      // a control in neither group must not pick a queue sentence up
      add: read('mediaQueueAdd347')
    };
  });
  for (const k of ['prev', 'next', 'stop', 'clear', 'resume', 'add']) {
    console.log('  ' + k + ': disabled=' + r[k].disabled + ' ref=' + (r[k].ref || '-') + ' says "' + String(r[k].said).slice(0, 44) + '"');
  }
  for (const k of ['prev', 'next', 'stop', 'clear']) assert.ok(!r[k].missing, 'control ' + k + ' is on the page');
  assert.equal(r.prev.disabled, true, 'with an empty queue Prev is disabled');
  assert.equal(r.prev.ref, 'why-queue-next-lp', 'Prev must reference the second-link sentence');
  assert.equal(r.next.ref, 'why-queue-next-lp', 'Next must reference the second-link sentence');
  assert.ok(/Add a second media link first/.test(r.prev.said), 'Prev must say what to add: got "' + r.prev.said + '"');
  assert.equal(r.stop.ref, 'why-queue-stop-lp', 'Stop must reference the any-link sentence');
  assert.equal(r.clear.ref, 'why-queue-stop-lp', 'Clear must reference the any-link sentence');
  if (!r.resume.missing) assert.equal(r.resume.ref, 'why-queue-stop-lp', 'Clear saved-link progress must reference the any-link sentence');
  assert.ok(/Queue a media link first/.test(r.stop.said), 'Stop must say what to queue: got "' + r.stop.said + '"');
  assert.notEqual(r.prev.said, r.stop.said, 'the two groups must not share one sentence');
  assert.equal(r.add.ref, '', 'a control in neither group must not be given a queue sentence');
  console.log('PASS: the media queue card gives its two groups the two sentences that are true for them, and a control ' +
    'in neither group gets none');
});
