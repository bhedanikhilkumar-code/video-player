// Run with: node tests/round12534-queue-all-on-an-empty-continue-card-says-why.browser.cjs
//
// Round 12534 (lane 11, the empty states). On a brand-new install the Continue watching card says "Nothing to continue
// yet. Watch any video for 10 seconds and it will wait for you here." and its Queue all chip answered "No continue watching
// videos to add - they are all queued (or the queue is full)." - two reasons that are both false when there is nothing to
// continue at all. The queued/full sentence still belongs to the case it describes: rows on the card that are already
// queued.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const queueAll = () => p.evaluate(() => {
    const b = [...document.querySelectorAll('#continueWrap button')].find((x) => /Queue all|कतार में सब|કતારમાં બધા/i.test(x.textContent));
    if (b) b.click();
    return !!b;
  });

  // A brand-new install: nothing saved at all.
  await p.evaluate(() => localStorage.clear());
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(2000);
  assert.ok(await queueAll(), 'the card offers Queue all');
  await p.waitForTimeout(600);
  const emptyMsg = await p.evaluate(() => (document.getElementById('vpToast') || {}).innerText || '');
  assert.ok(/Nothing to continue yet/.test(emptyMsg),
    'an empty card says there is nothing to continue, not that everything is queued: ' + JSON.stringify(emptyMsg));

  // A half-watched video that is already queued: the other sentence is the right one.
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'halfwatch01', title: 'Half Watched' }],
      favs: [], later: [],
      hist: [{ id: 'halfwatch01', title: 'Half Watched', dur: 100, t: 30, ts: Date.now(), done: false }]
    }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(2000);
  assert.ok(await queueAll(), 'the card offers Queue all with a row on it');
  await p.waitForTimeout(600);
  const queuedMsg = await p.evaluate(() => (document.getElementById('vpToast') || {}).innerText || '');
  assert.ok(/Already in the queue - nothing new was added\./.test(queuedMsg),
    'and a row already queued still gets the sentence that says so: ' + JSON.stringify(queuedMsg));

  assert.deepEqual(errors, []);
  console.log('round12534: Queue all tells an empty Continue card apart from one whose rows are already queued');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
