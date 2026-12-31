// "Save search matches to Watch later" rebuilt each hit as {id, title, ts}, so a pinned favourite found by the search
// arrived in Watch later unpinned and without its note - and Tidy Watch later and the 50-cap trim may then drop it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], hist: [], later: [],
      favs: [{ id: 'smp00000001', title: 'Search lecture pin', pin: true, why: 'exam revision', ts: Date.now() }]
    }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const s = document.getElementById('libSearch');
    if (!s) return { why: 'no search box' };
    s.value = 'search lecture';
    s.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(r => setTimeout(r, 300));
    const btn = document.getElementById('libLaterMatchBtn');
    if (!btn) return { why: 'no watch later matches chip' };
    btn.click();
    await new Promise(r => setTimeout(r, 400));
    return { later: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later || [] };
  });
  assert.ok(!out.why, out.why);
  assert.equal(out.later.length, 1, 'the match reached Watch later: ' + JSON.stringify(out.later));
  assert.equal(out.later[0].pin, true, 'the pin survives: ' + JSON.stringify(out.later[0]));
  assert.equal(out.later[0].why, 'exam revision', 'the note survives: ' + JSON.stringify(out.later[0]));
  assert.deepEqual(errors, []);
  console.log('PASS search matches saved to Watch later keep a pinned row pinned');
}).catch(e => { console.error(e); process.exitCode = 1; });
