// Run: node tests/round10095-a-refused-merge-leaves-the-target.browser.cjs
// Round 10095: Merge into pushes one playlist's videos into another and, on a refused write, only returned - the target
// kept the merged rows on the card while the store still held the old list. This write grows the store, so a real fill
// refuses it. The snapshot the Undo uses is the exact restore.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Seed', items: [{ id: 'aaaaaaaaaaa', title: 'One' }] },
      { name: 'Other', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }] }
    ]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const fill = () => p.evaluate(() => {
    const sizes = [256 * 1024, 64 * 1024, 16 * 1024, 4096, 1024, 256, 64, 16, 4];
    let n = 0;
    for (const sz of sizes) { for (let i = 0; i < 400; i++) { try { localStorage.setItem('filler' + (n++), 'x'.repeat(sz)); } catch (e) { break; } } }
    for (const sz of [512, 128, 64, 32, 16, 8, 4, 2, 1]) { try { localStorage.setItem('tight' + sz, 'x'.repeat(sz)); } catch (e) {} }
    let full = false; try { localStorage.setItem('probe', 'x'); localStorage.removeItem('probe'); } catch (e) { full = true; }
    return { full, keys: n };
  });
  const unfill = () => p.evaluate(() => { Object.keys(localStorage).filter(k => /^(filler|tight)/.test(k)).forEach(k => localStorage.removeItem(k)); });
  const target = () => p.evaluate(() => { try { return ((JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]')[1] || {}).items || []).map(x => x.id); } catch (e) { return ['unreadable']; } });
  const covers = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('.pl-cover')).map(c => c.querySelectorAll('img').length));
  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent.trim());
  const merge = async () => {
    await p.evaluate(() => {
      const b = Array.prototype.slice.call(document.querySelectorAll('button')).filter(x => /^Merge into:/.test(x.getAttribute('aria-label') || ''))[0];
      if (b) b.click();
    });
    await p.waitForTimeout(400);
    await p.evaluate(() => {
      const inp = document.querySelector('#vpAskBg input'); if (inp) inp.value = 'Other';
      const btns = Array.prototype.slice.call(document.querySelectorAll('#vpAskBg button'));
      const ok = btns.filter(b => /^(Save|Merge|OK)$/i.test((b.textContent || '').trim()))[0] || btns[btns.length - 1];
      if (ok) ok.click();
    });
    await p.waitForTimeout(500);
  };

  const beforeCovers = await covers();
  const filled = await fill();
  assert.equal(filled.full, true, 'the device store is full: ' + JSON.stringify(filled));
  await merge();
  assert.deepEqual(await target(), ['bbbbbbbbbbb'], 'a refused merge leaves the target as it was: ' + JSON.stringify(await target()));
  assert.deepEqual(await covers(), beforeCovers, 'and the card shows the same rows: ' + JSON.stringify(await covers()));
  assert.match(await msg(), /Could not save/, 'and the refusal is named: ' + JSON.stringify(await msg()));

  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325);
  assert.deepEqual(await covers(), beforeCovers, 'the card after the refusal matches what a reload shows');

  await unfill();
  await merge();
  assert.deepEqual(await target(), ['bbbbbbbbbbb', 'aaaaaaaaaaa'], 'with room the merge lands: ' + JSON.stringify(await target()));

  assert.deepEqual(errors, []);
  console.log('PASS a refused merge leaves the target as it was, and a merge that lands still merges');
}).catch(e => { console.error(e); process.exitCode = 1; });
