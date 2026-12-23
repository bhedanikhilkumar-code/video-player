// Round 9222: a snapshot holding one video says "1 video", not "1 videos".
//
// The same count-by-glue as round 9221, in two more places: the snapshot rows in the queue card, and the line the
// watch chart draws when two days tie. Both stuck a number in front of the plural word. The snapshot row is the one
// a person can read with a single video in it, so it carries the proof; the chart label goes through the same call.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    const i = document.getElementById('linkInput') || document.querySelector('#link input');
    i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    (document.getElementById('loadBtn') || document.querySelector('#link button')).click();
  });
  await p.waitForTimeout(1400);
  await p.keyboard.press('e');          // one video in the queue
  await p.waitForTimeout(600);
  const queued = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.length);
  assert.equal(queued, 1, 'the queue holds one video');

  await p.evaluate(() => { const b = document.getElementById('snapSave269'); if (b) b.click(); });
  await p.waitForTimeout(700);
  const label = await p.evaluate(() => {
    const list = document.getElementById('snapList269');
    return list ? list.textContent.replace(/\s+/g, ' ').trim() : '';
  });
  assert.ok(label, 'the snapshot row is drawn: ' + JSON.stringify(label));
  assert.ok(/\b1 video\b|\bOne video\b/.test(label), 'one video reads as one video (' + JSON.stringify(label) + ')');
  assert.ok(!/\b1 videos\b/.test(label), 'and not as "1 videos" (' + JSON.stringify(label) + ')');
  console.log('PASS a snapshot holding one video reads ' + JSON.stringify(label.slice(0, 60)));
});
