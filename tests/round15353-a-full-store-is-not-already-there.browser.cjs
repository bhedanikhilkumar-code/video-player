// A shared queue link into a queue that is already full said "Nothing new to add: those videos are already in your
// queue." about videos that were not there at all - the cap was what stopped them, and the sentence named the wrong
// reason. The same sentence sits on the Watch later mirror. Round 15353.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors, origin }) => {
  // The note is written into sessionStorage and the page reloads at once, so it is read from a recorder that watches
  // the two places it lands (the toast and the queue-mode line) from before the app boots.
  await p.addInitScript(() => {
    window.__vpNotes = [];
    const grab = () => {
      const t = (document.getElementById('vpToast') || {}).textContent || '';
      const m = (document.getElementById('queueModeMsg') || {}).textContent || '';
      const line = (t + ' | ' + m).trim();
      if (line !== ' | ' && window.__vpNotes[window.__vpNotes.length - 1] !== line) window.__vpNotes.push(line);
    };
    document.addEventListener('DOMContentLoaded', () => setInterval(grab, 80));
  });

  const payload = (items) => Buffer.from(JSON.stringify({ v: items })).toString('base64url');
  const shared = [['sqf00000001', 'Shared one'], ['sqf00000002', 'Shared two'], ['sqf00000003', 'Shared three']];
  const fill = (n, idOf) => { const q = []; for (let i = 1; i <= n; i++) q.push({ id: idOf(i), title: 'Seed ' + i }); return q; };

  // (a) a full queue and three videos that are not in it. The store is seeded before the page boots: an app that is
  // already running writes its own copy back on the way out and would clobber a seed set under it.
  await p.addInitScript((queue) => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue, hist: [], favs: [], later: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, fill(50, (i) => 'sqfseed' + String(i).padStart(4, '0')));
  await p.goto(origin + '/?q=' + payload(shared), { waitUntil: 'domcontentloaded', timeout: 20000 });
  const add = p.locator('.plshare-banner button', { hasText: 'Add to my queue' }).first();
  await add.waitFor({ state: 'visible', timeout: 8000 });
  await add.click();
  await p.waitForLoadState('load', { timeout: 20000 });
  await p.waitForTimeout(700);
  const full = await p.evaluate(() => ({
    note: (window.__vpNotes || []).join(' || '),
    queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []
  }));
  assert.equal(full.queue.length, 50, 'the queue stayed at its cap: ' + full.queue.length);
  assert.ok(!full.queue.some(x => /^sqf0000000/.test(x.id)), 'none of the shared videos landed: ' + JSON.stringify(full.queue.slice(-3)));
  assert.match(full.note, /3 not added/, 'the note names the three that did not fit: ' + full.note);
  assert.match(full.note, /full at 50/, 'and why: ' + full.note);
  assert.doesNotMatch(full.note, /Nothing new to add/, 'and does not claim they were already there: ' + full.note);

  // (b) the duplicates sentence is still said when the videos really are already in the queue
  await p.addInitScript((queue) => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue, hist: [], favs: [], later: [] }));
  }, fill(3, (i) => shared[i - 1][0]));
  await p.goto(origin + '/?q=' + payload(shared), { waitUntil: 'domcontentloaded', timeout: 20000 });
  const add2 = p.locator('.plshare-banner button', { hasText: 'Add to my queue' }).first();
  await add2.waitFor({ state: 'visible', timeout: 8000 });
  await add2.click();
  await p.waitForLoadState('load', { timeout: 20000 });
  await p.waitForTimeout(700);
  const dup = await p.evaluate(() => (window.__vpNotes || []).join(' || '));
  assert.match(dup, /Nothing new to add/, 'the already-there sentence is kept where it is true: ' + dup);

  // (c) the Watch later mirror, with the list already full
  const wl = [['swf00000001', 'Shared one'], ['swf00000002', 'Shared two']];
  await p.addInitScript((later) => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], hist: [], favs: [], later }));
  }, fill(50, (i) => 'swfseed' + String(i).padStart(4, '0')));
  await p.goto(origin + '/?wl=' + payload(wl), { waitUntil: 'domcontentloaded', timeout: 20000 });
  const add3 = p.locator('.plshare-banner button', { hasText: /Add to my Watch later|Add to my queue|Add them/i }).first();
  await add3.waitFor({ state: 'visible', timeout: 8000 });
  await add3.click();
  await p.waitForLoadState('load', { timeout: 20000 });
  await p.waitForTimeout(700);
  const wlOut = await p.evaluate(() => ({
    note: (window.__vpNotes || []).join(' || '),
    later: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later || []
  }));
  assert.equal(wlOut.later.length, 50, 'Watch later stayed at its cap: ' + wlOut.later.length);
  assert.match(wlOut.note, /2 not added/, 'the Watch later note names the two that did not fit: ' + wlOut.note);
  assert.doesNotMatch(wlOut.note, /Nothing new to add/, 'and does not claim they were already there: ' + wlOut.note);

  assert.deepEqual(errors, []);
  console.log('PASS a full store is not reported as already-there');
}).catch(e => { console.error(e); process.exitCode = 1; });
