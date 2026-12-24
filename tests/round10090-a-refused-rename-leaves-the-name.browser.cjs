// Run: node tests/round10090-a-refused-rename-leaves-the-name.browser.cjs
// Round 10090: the Rename chip sets pl.name, saves and only speaks when the write lands, so a refused write left the card
// showing a name the store did not hold and a reload put the old one back. The restore is exact - the old name is one
// value, and the plan rename that followed it goes back too. The refusal is injected on the playlists key: a rename of the
// same length needs no new room, so filling the device cannot refuse it (round 10087's rule).
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Seed', items: [{ id: 'aaaaaaaaaaa', title: 'One' }] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const refuseWrites = () => p.evaluate(() => {
    if (!window.__setItem10090) window.__setItem10090 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError'); return window.__setItem10090.call(this, k, v); };
  });
  const allowWrites = () => p.evaluate(() => { if (window.__setItem10090) Storage.prototype.setItem = window.__setItem10090; });
  const stored = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]') || []).map(x => x.name); } catch (e) { return ['unreadable']; } });
  const onCard = () => p.evaluate(() => {
    const b = document.getElementById('plList'); if (!b) return [];
    return Array.prototype.slice.call(b.querySelectorAll('*')).filter(e => e.children.length === 0 && /Fresh name|Seed/.test(e.textContent || '')).map(e => (e.textContent || '').trim());
  });
  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent.trim());
  const rename = async to => {
    const opened = await p.evaluate(() => {
      const b = Array.prototype.slice.call(document.querySelectorAll('button')).filter(x => /^Rename:/.test(x.getAttribute('aria-label') || ''))[0];
      if (!b) return 'no chip'; b.click(); return 'clicked';
    });
    await p.waitForTimeout(400);
    const typed = await p.evaluate(v => {
      const inp = document.querySelector('#vpAskBg input'); if (!inp) return 'no input';
      inp.value = v;
      const btns = Array.prototype.slice.call(document.querySelectorAll('#vpAskBg button'));
      const ok = btns.filter(b => /^(Save|Rename|OK)$/i.test((b.textContent || '').trim()))[0] || btns[btns.length - 1];
      if (!ok) return 'no ok button'; ok.click(); return 'clicked';
    }, to);
    await p.waitForTimeout(500);
    return opened + '/' + typed;
  };

  await refuseWrites();
  assert.equal(await rename('Fresh name'), 'clicked/clicked', 'the rename chip and its question are both there');
  const afterRefusal = await onCard();
  assert.ok(afterRefusal.every(t => !/Fresh name/.test(t)), 'the card does not show a name the store refused: ' + JSON.stringify(afterRefusal));
  assert.ok(afterRefusal.some(t => /Seed/.test(t)), 'it still shows the old name: ' + JSON.stringify(afterRefusal));
  assert.deepEqual(await stored(), ['Seed'], 'and the store holds the old name');
  assert.match(await msg(), /Could not save/, 'and the refusal is named: ' + JSON.stringify(await msg()));

  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325);
  assert.deepEqual(await onCard(), afterRefusal, 'the card after the refusal matches what a reload shows');

  await allowWrites();
  assert.equal(await rename('Fresh name'), 'clicked/clicked', 'the same chip with room');
  assert.deepEqual(await stored(), ['Fresh name'], 'the new name is written: ' + JSON.stringify(await stored()));

  assert.deepEqual(errors, []);
  console.log('PASS a refused rename leaves the name as it was, and a rename that lands still renames');
}).catch(e => { console.error(e); process.exitCode = 1; });
