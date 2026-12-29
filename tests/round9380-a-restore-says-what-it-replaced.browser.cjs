// Round 9380: the restore replaces the list - right, because a merge would invent an order nobody chose - but it was
// dropping a row added after the clear without a word. It says what it did now: the count it restored, and only when
// it applies, how many rows it removed (round 9381 put the removal verb in - "replaced" described a change that
// did not happen, and round 9382 put the verb first so it needs no agreement with the count). Two branches,
// both asserted, and the removed row proved gone so the
// sentence is true.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = () => p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.removeItem('vp-clear-restore.v1');
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [{ id: 'AAAAAAAAAAA', title: 'Alpha', t: Date.now() }, { id: 'BBBBBBBBBBB', title: 'Beta', t: Date.now() - 1000 }, { id: 'CCCCCCCCCCC', title: 'Gamma', t: Date.now() - 2000 }],
      favs: [{ id: 'AAAAAAAAAAA', title: 'Alpha' }, { id: 'BBBBBBBBBBB', title: 'Beta' }], later: [], queue: [], playlists: []
    }));
  });
  const favs = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').favs || []).map(r => r.title));
  const said = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t && t.classList.contains('show') ? (t.textContent || '').replace(/\s+/g, ' ').replace(/Undo \(Alt\+Z\)$/, '').trim() : ''; });
  const boot2 = async () => { await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(900); };
  await boot();
  // branch 1: nothing added since the clear - the plain sentence, no second clause
  await seed(); await boot2();
  await p.evaluate(() => document.querySelector('#favClearBtn').click());
  await p.waitForTimeout(800);
  await p.evaluate(() => document.querySelector('#clearRestore9378 button[data-restore9378="favs"]').click());
  // notes queue behind one another, so the restore sentence is waited for rather than assumed to be on the line
  await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return t && t.classList.contains('show') && /restored/.test(t.textContent || ''); }, null, { timeout: 15000 });
  const plain = await said();
  assert.match(plain, /Favourites restored · 2 videos/, 'the restore names how many it restored (' + JSON.stringify(plain) + ')');
  assert.equal(/removed/.test(plain), false, 'and says nothing about replacing when nothing was added since (' + JSON.stringify(plain) + ')');
  assert.deepEqual(await favs(), ['Alpha', 'Beta'], 'the rows are back');
  // branch 2: a row added after the clear - the sentence says how many it replaced, and the row is gone
  await seed(); await boot2();
  await p.evaluate(() => document.querySelector('#favClearBtn').click());
  await p.waitForTimeout(800);
  const added = await p.evaluate(() => {
    for (const li of [...document.querySelectorAll('#histList li')]) {
      if (!/Gamma/.test(li.textContent)) continue;
      const b = [...li.querySelectorAll('button')].find(x => /Save/.test(x.textContent));
      if (b) { b.click(); return true; }
    }
    return false;
  });
  assert.equal(added, true, 'Gamma was favourited after the clear');
  await p.waitForTimeout(800);
  assert.deepEqual(await favs(), ['Gamma'], 'the list holds the newer row');
  await boot2();
  await p.evaluate(() => document.querySelector('#clearRestore9378 button[data-restore9378="favs"]').click());
  await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return t && t.classList.contains('show') && /restored/.test(t.textContent || ''); }, null, { timeout: 15000 });
  const withClause = await said();
  assert.match(withClause, /Favourites restored · 2 videos · removed 1 added later/, 'the restore names the removal with the verb first, so the count needs no agreement (' + JSON.stringify(withClause) + ')');
  const after = await favs();
  assert.deepEqual(after, ['Alpha', 'Beta'], 'and the replaced row really is gone, so the sentence is true (' + JSON.stringify(after) + ')');
  console.log('PASS a restore names its count, names the rows it removed only when it removed some, and the sentence is true');
}).catch(e => { console.error(e); process.exitCode = 1; });
