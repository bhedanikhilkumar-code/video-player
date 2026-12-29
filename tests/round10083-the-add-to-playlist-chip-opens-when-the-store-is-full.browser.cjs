// Run: node tests/round10083-the-add-to-playlist-chip-opens-when-the-store-is-full.browser.cjs
// Round 10083: main asked whether the add-to-playlist chip opens at all when the device store is full, because a chip
// that does nothing is worse than a row that lies. Measured here: it opens, the popover carries the create form, and a
// create from it names the refusal instead of leaving a row (round 10079). The mutation that makes the open depend on a
// writable store turns this red, so the test would catch the defect if it were there.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'One' }], favs: [], later: [], hist: [] }));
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
  const stored = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]') || []).map(x => x.name); } catch (e) { return ['unreadable']; } });
  const onCard = () => p.evaluate(() => {
    const box = document.getElementById('plList'); if (!box) return [];
    return Array.prototype.slice.call(box.querySelectorAll('*')).filter(e => e.children.length === 0 && /Fresh/.test(e.textContent || '')).map(e => (e.textContent || '').trim());
  });

  await p.evaluate(() => { document.getElementById('linkInput').value = 'https://youtu.be/aaaaaaaaaaa'; });
  await p.click('#loadBtn');
  await p.waitForTimeout(1200);
  await p.evaluate(() => window.scrollTo(0, 3000));
  await p.waitForTimeout(900);

  const filled = await fill();
  assert.equal(filled.full, true, 'the device store is full: ' + JSON.stringify(filled));
  await p.waitForTimeout(300);
  const opened = await p.evaluate(() => { const b = document.getElementById('miniPl477'); if (!b) return 'no chip'; b.click(); return 'clicked'; });
  await p.waitForTimeout(600);
  const pop = await p.evaluate(() => ({ pop: document.querySelectorAll('[class*="pl-pop"]').length, inp: document.querySelectorAll('.pl-pop-new input').length }));
  assert.equal(opened, 'clicked', 'the chip is there to click');
  assert.ok(pop.pop > 0, 'with the store full the chip still opens its popover: ' + JSON.stringify(pop));
  assert.equal(pop.inp, 1, 'and the create form is in it: ' + JSON.stringify(pop));

  const made = await p.evaluate(() => {
    const inp = document.querySelector('.pl-pop-new input'); if (!inp) return 'no input';
    inp.value = 'Fresh';
    const btn = Array.prototype.slice.call(document.querySelectorAll('.pl-pop-new .chip')).filter(b => /Create/.test(b.textContent))[0];
    if (!btn) return 'no create chip';
    btn.click(); return 'clicked';
  });
  await p.waitForTimeout(500);
  assert.equal(made, 'clicked', 'the create chip runs');
  assert.equal((await onCard()).length, 0, 'and no row is left behind: ' + JSON.stringify(await onCard()));
  assert.deepEqual(await stored(), [], 'and the store holds none');

  assert.deepEqual(errors, []);
  console.log('PASS the add-to-playlist chip opens with the store full, and a create from it leaves no row');
}).catch(e => { console.error(e); process.exitCode = 1; });
