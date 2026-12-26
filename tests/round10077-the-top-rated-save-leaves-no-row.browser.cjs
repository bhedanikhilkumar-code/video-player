// Run: node tests/round10077-the-top-rated-save-leaves-no-row.browser.cjs
// Round 10077: the Rate backlog card's "Save top rated as a playlist" reads savePlaylists()'s verdict before announcing
// the save, but never takes the new playlist back out. With the device store full the card's list showed "Top rated",
// vp-playlists.v1 held nothing, and a reload lost it - the same shape as the Music save in round 10075, one site along.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [{ id: 'aaaaaaaaaaa', title: 'One' }, { id: 'bbbbbbbbbbb', title: 'Two' }], later: [], hist: []
    }));
    localStorage.setItem('vp-rate.v1', JSON.stringify({ aaaaaaaaaaa: 5, bbbbbbbbbbb: 4 }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const fill = () => p.evaluate(() => {
    const sizes = [256 * 1024, 64 * 1024, 16 * 1024, 4096, 1024, 256, 64, 16, 4, 1];
    let n = 0, full = false;
    for (const sz of sizes) { for (let i = 0; i < 400; i++) { try { localStorage.setItem('filler' + (n++), 'x'.repeat(sz)); } catch (e) { full = sz <= 1; break; } } }
    try { localStorage.setItem('filler-last', 'x'); localStorage.removeItem('filler-last'); full = false; } catch (e) { full = true; }
    return { full, keys: n };
  });
  const unfill = () => p.evaluate(() => { Object.keys(localStorage).filter(k => k.startsWith('filler')).forEach(k => localStorage.removeItem(k)); });
  const stored = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]') || []).map(x => x.name); } catch (e) { return ['unreadable']; } });
  const onCard = () => p.evaluate(() => {
    const box = document.getElementById('plList'); if (!box) return [];
    return Array.prototype.slice.call(box.querySelectorAll('*')).filter(e => e.children.length === 0 && /Top rated/.test(e.textContent || '')).map(e => (e.textContent || '').trim());
  });
  const toastText = () => p.evaluate(() => ((document.querySelector('#vpToast.show .vp-toast-text3391') || {}).textContent || '').trim());
  const openCard = () => p.evaluate(() => { const c = document.getElementById('rateBacklogCard'); if (c) { c.open = true; } });

  const filled = await fill();
  assert.equal(filled.full, true, 'the device store is full: ' + JSON.stringify(filled));
  await openCard();
  await p.click('#rbSavePlBtn');
  await p.waitForTimeout(700);
  const refused = await toastText();
  assert.match(refused, /Could not save/, 'a refused write is named: ' + JSON.stringify(refused));
  assert.doesNotMatch(refused, /Saved the playlist/, 'and the save is not announced: ' + JSON.stringify(refused));
  const afterRefusal = await onCard();
  assert.equal(afterRefusal.length, 0, 'the card shows no Top rated playlist: ' + JSON.stringify(afterRefusal));
  assert.deepEqual(await stored(), [], 'and the store holds none');

  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325);
  assert.deepEqual(await onCard(), afterRefusal, 'the card after the refusal matches what a reload shows');

  await unfill();
  await openCard();
  await p.click('#rbSavePlBtn');
  await p.waitForTimeout(700);
  assert.match(await toastText(), /Saved the playlist: Top rated/, 'a save that lands is still announced: ' + JSON.stringify(await toastText()));
  assert.deepEqual(await stored(), ['Top rated'], 'and the playlist is in the device store');
  assert.ok((await onCard()).length > 0, 'and the card shows it');

  assert.deepEqual(errors, []);
  console.log('PASS a refused Top rated save leaves no row, and the card matches a reload');
}).catch(e => { console.error(e); process.exitCode = 1; });
