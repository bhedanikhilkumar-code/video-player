// Round 9379: the question was whether restoring a cleared list duplicates a row that is already there, inserts one
// twice, or skips it. Measured on the restore point round 9378 added: none of those. The restore REPLACES the list
// with the rows it saved, so a row the person added between the clear and the restore is discarded - not duplicated,
// not merged, and not mentioned. This pin holds the reading, so a later change that starts duplicating fails here,
// and so does one that silently starts merging. Whether replacing is the right behaviour is a product question and is
// reported rather than decided here.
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
  const favs = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').favs || []).map(r => ({ id: r.id, title: r.title })));
  const boot2 = async () => { await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(900); };
  await boot();
  await seed();
  await boot2();
  assert.deepEqual((await favs()).map(r => r.title), ['Alpha', 'Beta'], 'seeded two favourites');
  await p.evaluate(() => document.querySelector('#favClearBtn').click());
  await p.waitForTimeout(900);
  assert.deepEqual(await favs(), [], 'the clear emptied the list');
  const saved = await p.evaluate(() => {
    for (const li of [...document.querySelectorAll('#histList li')]) {
      if (!/Gamma/.test(li.textContent)) continue;
      const b = [...li.querySelectorAll('button')].find(x => /Save/.test(x.textContent));
      if (b) { b.click(); return true; }
    }
    return false;
  });
  assert.equal(saved, true, 'Gamma was favourited from its history row, the list changing between the clear and the restore');
  await p.waitForTimeout(900);
  assert.deepEqual((await favs()).map(r => r.title), ['Gamma'], 'the list holds the newer row before the restore');
  await boot2();
  assert.match(await p.evaluate(() => { const r = document.getElementById('clearRestore9378'); return r && !r.hidden ? r.textContent : ''; }), /Restore Favourites \(2 videos/, 'the restore is offered after the reload');
  await p.evaluate(() => document.querySelector('#clearRestore9378 button[data-restore9378="favs"]').click());
  await p.waitForTimeout(1000);
  const after = await favs();
  assert.deepEqual(after.map(r => r.title), ['Alpha', 'Beta'], 'the restore replaces the list with what it saved (' + JSON.stringify(after) + ')');
  assert.equal(new Set(after.map(r => r.id)).size, after.length, 'no row appears twice (' + JSON.stringify(after) + ')');
  assert.equal(after.some(r => r.title === 'Gamma'), false, 'the row added after the clear is not kept - this is the reading, not a claim that it is right');
  console.log('PASS a restore replaces the list it restores, with no duplicate and no merge, and the newer row is discarded');
}).catch(e => { console.error(e); process.exitCode = 1; });
