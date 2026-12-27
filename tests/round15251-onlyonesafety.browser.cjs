/* Round 15251 (w3-storage): "Only this list" keeps the safety point its confirm promises, even with every list empty. */
require('./round538-harness.cjs')(async ({ p }) => {
  const assert = require('node:assert/strict');
  const boot = async () => { await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 }); await p.waitForTimeout(1200); };
  const now = Date.now();
  const point = { ts: now - 120000, kind: 'manual', d: { queue: [{ id: 'dQw4w9WgXcQ', title: 'OLDQ' }], favs: [{ id: 'dQw4w9WgXcR', title: 'OLDF' }], later: [], playlists: [] } };
  const seed = (lib) => p.evaluate(({ point, lib }) => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, rpOff: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    localStorage.setItem('vp-restorepoints.v1', JSON.stringify([point]));
  }, { point, lib });
  const openCard = () => p.evaluate(() => {
    const d = [...document.querySelectorAll('details')].find(x => /Restore points/.test(x.textContent || ''));
    if (d) d.open = true;
    return !!d;
  });

  // "Only this list" from the peek, the way a person reaches it: the row's Peek chip, then the list's own chip, then the
  // confirm's Restore button. The promise the dialog makes is read before it is accepted, because that sentence is the
  // reason the safety point has to exist.
  const onlyThisList = async () => {
    const peek = await p.evaluate(() => {
      const rows = [...document.querySelectorAll('#rpRows > *')];
      const r = rows[0];
      const b = r && [...r.querySelectorAll('button, .chip')].find(x => /^\s*Peek\s*$/i.test((x.textContent || '').trim()));
      if (!b) return 'no peek chip';
      b.click(); return 'peeked';
    });
    assert.equal(peek, 'peeked', 'the point offers its Peek chip');
    await p.waitForTimeout(700);
    const chip = await p.evaluate(() => {
      const all = [...document.querySelectorAll('button, .chip')].filter(x => /^\s*Only this list\s*$/i.test((x.textContent || '').trim()));
      if (!all.length) return 'no only-this-list chip';
      all[0].click(); return 'clicked';
    });
    assert.equal(chip, 'clicked', 'the peek offers "Only this list" on the queue');
    await p.waitForTimeout(600);
    const promise = await p.evaluate(() => (document.getElementById('vpAskBg') ? document.getElementById('vpAskBg').textContent : '').replace(/\s+/g, ' ').trim());
    assert.match(promise, /saved as a restore point first/i, 'the confirm promises a safety point (it said: ' + JSON.stringify(promise.slice(0, 140)) + ')');
    const ok = await p.evaluate(() => {
      const b = [...document.querySelectorAll('#vpAskBg button')].find(x => /^\s*Restore\s*$/i.test((x.textContent || '').trim()));
      if (!b) return 'no confirm button';
      b.click(); return 'confirmed';
    });
    assert.equal(ok, 'confirmed', 'the confirm can be accepted');
    await p.waitForTimeout(2800);
  };
  const read = () => p.evaluate(() => {
    const v = JSON.parse(localStorage.getItem('vp-restorepoints.v1') || '[]');
    const L = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { kinds: v.map(x => x.kind), n: v.length,
      before: v.filter(x => x.kind === 'before').map(x => ({ q: ((x.d && x.d.queue) || []).map(q => q.title) })),
      queue: (L.queue || []).map(x => x.title),
      msg: (document.getElementById('rpMsg') ? document.getElementById('rpMsg').textContent : '').replace(/\s+/g, ' ').trim() };
  });

  // Pass 1: every list empty, so the state the person is about to replace holds nothing. This is the case round 14888
  // forced the safety save for on the full restore, and it is the case a per-list restore still skipped.
  await seed({ queue: [], favs: [], later: [], hist: [] });
  await p.reload({ waitUntil: 'load' });
  await boot();
  assert.equal(await openCard(), true, 'the restore points card is on the page');
  await p.waitForTimeout(400);
  await onlyThisList();
  const one = await read();
  assert.deepEqual(one.queue, ['OLDQ'], 'the queue came back from the point');
  assert.equal(one.before.length, 1,
    'the safety point the confirm promised exists after restoring one list from empty lists (points now: ' + JSON.stringify(one.kinds) + ')');
  assert.deepEqual(one.before[0].q, [], 'the safety point holds the empty state the person was looking at');
  assert.match(one.msg, /Lists restored/i, 'the card says what happened (it said: ' + JSON.stringify(one.msg) + ')');

  // Pass 2: with lists to save, the same chip still writes the safety point and the restore still lands.
  await seed({ queue: [{ id: 'dQw4w9WgXcS', title: 'CURQ' }], favs: [], later: [], hist: [] });
  await p.reload({ waitUntil: 'load' });
  await boot();
  assert.equal(await openCard(), true, 'the card is on the page for the second pass');
  await p.waitForTimeout(400);
  await onlyThisList();
  const two = await read();
  assert.equal(two.before.length, 1, 'a safety point is still written when there was something to save');
  assert.deepEqual(two.before[0].q, ['CURQ'], 'the safety point holds the queue that was there before the restore');
  assert.deepEqual(two.queue, ['OLDQ'], 'the queue still comes back from the point');
  console.log('round 15251: "Only this list" writes the safety point its confirm promises');
});
