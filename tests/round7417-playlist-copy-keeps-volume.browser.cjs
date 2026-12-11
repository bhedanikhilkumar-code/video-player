// Make a copy and Duplicate carried a playlist's note, group and default speed but not its saved volume, so the
// copy played at the app volume instead of the one the original was set to.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ qcur: null, queue: [], hist: [], favs: [], later: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'PL7417', vol: 50, speed: 1.5, items: [{ id: 'cpa00000001', title: 'A' }, { id: 'cpa00000002', title: 'B' }] }]));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const find = re => [...document.querySelectorAll('button')].find(b => re.test(b.getAttribute('aria-label') || ''));
    const cpBtn = find(/^Make a copy: PL7417$/);
    if (!cpBtn) return { why: 'no Make a copy chip' };
    cpBtn.click();
    await new Promise(r => setTimeout(r, 400));
    const dupBtn = find(/^Duplicate: PL7417$/);
    if (!dupBtn) return { why: 'no Duplicate chip' };
    dupBtn.click();
    await new Promise(r => setTimeout(r, 400));
    const pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    return { pls: pls.map(x => ({ name: x.name, vol: x.vol, speed: x.speed })) };
  });
  assert.ok(!out.why, out.why);
  const copy = out.pls.find(x => /^PL7417 \(2\)$/.test(x.name));
  const dup = out.pls.find(x => /^PL7417 copy$/.test(x.name));
  assert.ok(copy, 'the copy was made: ' + JSON.stringify(out.pls));
  assert.ok(dup, 'the duplicate was made: ' + JSON.stringify(out.pls));
  assert.equal(copy.vol, 50, 'the copy kept the saved volume: ' + JSON.stringify(copy));
  assert.equal(copy.speed, 1.5, 'and the default speed: ' + JSON.stringify(copy));
  assert.equal(dup.vol, 50, 'the duplicate kept the saved volume: ' + JSON.stringify(dup));
  assert.deepEqual(errors, []);
  console.log('PASS a copied playlist keeps the saved volume along with the default speed');
}).catch(e => { console.error(e); process.exitCode = 1; });
