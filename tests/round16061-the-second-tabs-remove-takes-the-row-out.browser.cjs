// Round 16061: a row another tab added comes back the moment this tab removes it, and the toast says it went.
//
// Measured on the base with two tabs on the same store: tab A searched "mango" and pressed "Queue matches" (queue:
// Queue one, Fav mango, Fav mango two - and both tabs drew the three rows). Tab B pressed "Remove: Fav mango two":
// the toast said "Removed from queue - press Alt+Z to undo.", the row stayed in B's list, and 2.5 s later the store
// still held all three. The save's merge repairs a row it does not have in its baseline and cannot see in this tab's
// copy (libWroteFresh7472 and the "take the stored copy" path), so a removal of another tab's row is undone before
// it is written. The merge has to be told the row was removed on purpose.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const vid = (pre, i) => (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11);
  const lib = {
    queue: [{ id: vid('q', 1), title: 'Queue one', dur: 600 }],
    favs: [{ id: vid('f', 1), title: 'Fav mango', dur: 600 }, { id: vid('f', 2), title: 'Fav mango two', dur: 600 }],
    later: [], hist: [], playlists: [],
  };
  await p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, lib);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 150000 });
  await p.waitForTimeout(800);
  const b2 = await c.newPage();
  await b2.goto(p.url());
  await b2.waitForFunction(() => window.__vpMainOk325, null, { timeout: 150000 });
  await b2.waitForTimeout(800);
  const expand = async (pg) => { await pg.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} }); await pg.waitForTimeout(500); };
  await expand(p); await expand(b2);
  const store = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((x) => x.title); } catch (e) { return 'err'; } });
  const rows = (pg) => pg.evaluate(() => document.querySelectorAll('#queueList li.lib-item').length);

  await p.evaluate(() => { const b = document.querySelector('#libSearch'); b.value = 'mango'; b.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(900);
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button')).find((x) => x.offsetParent && /^Queue matches/i.test((x.innerText || '').trim())); if (b) b.click(); });
  await p.waitForTimeout(1000);
  const added = { store: await store(), aRows: await rows(p), bRows: await rows(b2) };
  console.log('A added: ' + JSON.stringify(added));
  assert.equal(added.store.length, 3, 'the first tab puts the two matches in the queue: ' + JSON.stringify(added));
  assert.equal(added.bRows, 3, 'and the second tab draws them: ' + JSON.stringify(added));

  const removed = await b2.evaluate(() => {
    const list = Array.from(document.querySelectorAll('#queueList li.lib-item'));
    /* content-visibility: auto leaves an offscreen row's innerText empty, so the row is matched by textContent. */
    const row = list.find((li) => /mango two/i.test(li.textContent || ''));
    if (!row) return 'no-row:' + list.map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24)).join(' | ');
    const chip = Array.from(row.querySelectorAll('button')).find((x) => /remove/i.test((x.getAttribute('aria-label') || '') + (x.innerText || '')));
    if (!chip) return 'no-chip:' + Array.from(row.querySelectorAll('button')).map((x) => (x.getAttribute('aria-label') || x.innerText || '').trim().slice(0, 16)).join('|');
    chip.click();
    return 'clicked';
  });
  console.log('B remove result: ' + JSON.stringify(removed));
  assert.equal(removed, 'clicked', 'the second tab offers a Remove on the row the first tab added');
  await b2.waitForTimeout(1200);
  const after = {
    toast: await b2.evaluate(() => { const t = document.getElementById('vpToast'); return t ? (t.innerText || '').replace(/\s+/g, ' ').trim() : null; }),
    store: await store(), bRows: await rows(b2), aRows: await rows(p),
  };
  console.log('B removed: ' + JSON.stringify(after));
  assert.match(after.toast || '', /Removed from queue/, 'the second tab says the row went: ' + JSON.stringify(after.toast));
  assert.equal(after.store.length, 2, 'and the store holds the two rows it kept: ' + JSON.stringify(after));
  assert.equal(after.bRows, 2, 'and the row is gone from the second tab: ' + JSON.stringify(after));

  await b2.waitForTimeout(2000);
  assert.equal((await store()).length, 2, 'two seconds later the store still holds two: ' + JSON.stringify(await store()));
  await b2.reload({ waitUntil: 'load' });
  await b2.waitForTimeout(1500);
  await expand(b2);
  const reloaded = { store: await store(), bRows: await rows(b2) };
  console.log('B reloaded: ' + JSON.stringify(reloaded));
  assert.equal(reloaded.store.length, 2, 'the next open finds two rows: ' + JSON.stringify(reloaded));
  assert.equal(reloaded.bRows, 2, 'and draws two: ' + JSON.stringify(reloaded));
});
