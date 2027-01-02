// Round 16216 (w15): a recovered copy is never destroyed by the next damage of the same store.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const harness = require('./round538-harness.cjs');
const good = { queue: [{ id: 'aaaaaaaaaaa', title: 'Alpha', url: 'https://youtu.be/aaaaaaaaaaa' }], hist: [], favs: [], later: [] };
const bad2 = { queue: [] };
(async () => {
  await harness(async ({ p }) => {
    const errs = []; p.on('pageerror', e => errs.push(String(e && e.message)));
    const seed = () => p.evaluate((g) => {
      localStorage.clear();
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
      localStorage.setItem('vp-corrupt-vp-library.v1', JSON.stringify(g));
      localStorage.setItem('vp-library.v1', '{oops');
    }, good);
    const load = async () => {
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
      await p.evaluate(() => { for (const d of document.querySelectorAll('details')) d.open = true; });
      await p.waitForTimeout(400);
    };
    const state = () => p.evaluate(() => ({
      keys: Object.keys(localStorage).filter(k => k.startsWith('vp-corrupt-')).sort(),
      first: localStorage.getItem('vp-corrupt-vp-library.v1'),
      rows: [...document.querySelectorAll('#storageRows298 .row')].map(r => ({
        label: (r.querySelector('.label') || {}).textContent,
        btns: [...r.querySelectorAll('button')].map(b => b.textContent.trim())
      }))
    }));
    const damage = (raw) => p.evaluate((x) => localStorage.setItem('vp-library.v1', x), raw);

    // 1. A copy kept from an earlier damage is still there after the next one.
    await seed(); await load();
    const first = await state();
    assert.equal(first.first, JSON.stringify(good),
      'the next damage replaced the copy the notice told the person about: ' + JSON.stringify(first));
    const extra1 = first.keys.filter(k => k !== 'vp-corrupt-vp-library.v1');
    assert.equal(extra1.length, 1, 'the damage kept no copy of its own: ' + JSON.stringify(first.keys));
    assert.equal(await p.evaluate((k) => localStorage.getItem(k), extra1[0]), '{oops',
      'the damage copy holds the wrong bytes');

    // 2. The second damage goes to its own key too, and that row still names the store it came from.
    await damage('[['); await load();
    const second = await state();
    assert.equal(second.first, JSON.stringify(good), 'the first copy reads ' + second.first);
    const extra2 = second.keys.filter(k => k !== 'vp-corrupt-vp-library.v1');
    assert.equal(extra2.length, 2, 'the second damage kept no copy of its own: ' + JSON.stringify(second.keys));
    const newest = extra2.sort().slice(-1)[0];
    assert.equal(await p.evaluate((k) => localStorage.getItem(k), newest), '[[',
      'the newest copy holds the wrong bytes: ' + newest);
    const recoveredRows = second.rows.filter(r => /Recovered copy/.test(r.label || ''));
    assert.equal(recoveredRows.length, second.keys.length, 'the card lists ' + recoveredRows.length + ' rows for ' + second.keys.length + ' copies');
    assert.ok(recoveredRows.every(r => (r.label || '').includes('Library')),
      'a recovered copy row does not name its store: ' + JSON.stringify(recoveredRows.map(r => r.label)));

    // 3. A third damage does not take any of them, and neither does a fourth once every slot is used.
    await damage('{oops3'); await load();
    const third = await state();
    assert.equal(third.first, JSON.stringify(good), 'the third damage took the first copy: ' + JSON.stringify(third.keys));
    assert.equal(third.keys.filter(k => k !== 'vp-corrupt-vp-library.v1').length, 3,
      'the third damage kept no copy of its own: ' + JSON.stringify(third.keys));
    await damage('{oops4'); await load();
    const fourth = await state();
    assert.equal(fourth.first, JSON.stringify(good), 'a fourth damage took the first copy: ' + JSON.stringify(fourth.keys));
    assert.equal(fourth.keys.length, third.keys.length,
      'a fourth damage wrote over an older copy: ' + JSON.stringify(fourth.keys));
    for (const k of third.keys) {
      assert.ok(fourth.keys.includes(k), 'a fourth damage lost ' + k + ': ' + JSON.stringify(fourth.keys));
    }
    const third2 = fourth;

    // 4. A copy saved out of a suffixed row still says which store it is, so Put it back can use it.
    const saved = third2.rows.filter(r => /Recovered copy/.test(r.label || '') && r.btns.includes('Save a copy'));
    assert.ok(saved.length >= 2, 'the extra copies have no Save a copy: ' + JSON.stringify(third2.rows));
    const dl = p.waitForEvent('download');
    await p.locator('#storageRows298 .row', { hasText: /Recovered copy/ }).last().locator('button', { hasText: 'Save a copy' }).click();
    const d = await dl; const path = '/tmp/w15-16216-copy.txt'; await d.saveAs(path);
    const head = fs.readFileSync(path, 'utf8').split('\n')[0].trim();
    assert.equal(head, '# video-player-recovered vp-library.v1',
      'a copy saved from a suffixed row names "' + head + '", so Put it back would refuse it');

    // 5. Control: with no copy yet, the first damage keeps one under the plain key and says so.
    await p.evaluate(() => localStorage.clear());
    await p.evaluate(() => { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true })); localStorage.setItem('vp-library.v1', '{oops'); });
    await load();
    const control = await p.evaluate(() => ({ keys: Object.keys(localStorage).filter(k => k.startsWith('vp-corrupt-')), raw: localStorage.getItem('vp-corrupt-vp-library.v1') }));
    assert.deepEqual(control.keys, ['vp-corrupt-vp-library.v1'], 'a first damage did not keep its copy under the plain key: ' + JSON.stringify(control.keys));
    assert.equal(control.raw, '{oops', 'the first copy holds ' + control.raw);
    console.log('PASS round16216: a copy kept from an earlier damage survives three more damages (the newest goes to its own key, and once every slot is used nothing is overwritten), every copy still names its store, a copy saved from a suffixed row says vp-library.v1 so Put it back can use it, and a first damage still keeps the plain key');
  });
})().catch(e => { console.error(e); process.exitCode = 1; });
