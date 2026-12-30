// Run: node tests/round7477-playlist-to-top-survives-save.browser.cjs
// Round 7477: round 7473's playlist merge took the lower of a playlist's two positions for every playlist, so a
// playlist moved to the top in this tab was written back in its old place - the chip said "Moved to the top"
// and the list came back as it was. The merge keeps the queue's rule from round 7476: a deliberate reorder (the
// relative order of the playlists this tab and its baseline share changing) makes this tab's order win, and a
// playlist merely shifting because another was added or removed is not a reorder. This test holds that.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'First', items: [{ id: 'fff00000001', title: 'a' }] },
      { name: 'Second', items: [{ id: 'fff00000002', title: 'b' }, { id: 'fff00000003', title: 'c' }] }
    ]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const res = await p.evaluate(async () => {
    const acts = Array.prototype.slice.call(document.querySelectorAll('#plList .pl-acts'));
    if (acts.length < 2) return { err: 'expected two playlist action rows, saw ' + acts.length };
    const more = Array.prototype.slice.call(acts[1].querySelectorAll('button')).filter(function (b) { return /^More/.test((b.textContent || '').trim()); })[0];
    if (!more) return { err: 'the second playlist More chip was not found' };
    more.click();
    await new Promise(function (r) { setTimeout(r, 300); });
    const top = Array.prototype.slice.call(acts[1].querySelectorAll('button')).filter(function (b) { return (b.textContent || '').trim() === 'To top'; })[0];
    if (!top) return { err: 'the To top chip was not found' };
    top.click();
    await new Promise(function (r) { setTimeout(r, 400); });
    return { names: JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').map(function (x) { return x.name; }) };
  });
  assert.ok(!res.err, res.err);
  assert.deepEqual(res.names, ['Second', 'First'], 'To top must reach the store, saw ' + JSON.stringify(res.names));
  await boot();
  const reloaded = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').map(function (x) { return x.name; }));
  assert.deepEqual(reloaded, ['Second', 'First'], 'and must survive the reload, saw ' + JSON.stringify(reloaded));
  assert.deepEqual(errors, []);
  console.log('PASS a playlist moved to the top survives the save and the reload');
}).catch(e => { console.error(e); process.exitCode = 1; });
