// GUARD-BUDGET: 150 s - measured 103, 103 and 99 s alone on 2026-12-30 (two boots, one compare press, the panel
// read). It declared nothing at all before that, so a sweep gave it the 60 s kind default and killed it at 60.1 s.
// 110 s was the first budget written here and it left under a tenth of headroom: the same guard on a busy box has
// read twice its quiet cost in this register, so the budget has to cover the box, not the best run.
// Round 16510 (lane w27): the Compare panel names the playlists that exist now.
//
// The panel read the playlist it was opened from once, and kept that object. Another tab that renamed or deleted that
// playlist left the panel printing the old name (and offering the renamed playlist in its own dropdown), or printing rows
// for a playlist that was gone; a deleted playlist on the other side emptied the panel to nothing with no word at all.
// Measured on the base: gym renamed to gym2 in another tab and the panel still said "Only in gym (1)" with gym2 offered as
// the playlist to compare against; gym deleted in another tab and all three groups still listed its rows; hindi deleted in
// another tab and the panel went blank - no groups, no line.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  const vid = (ch, n) => (ch + String(n).padStart(10, '0')).slice(0, 11);
  const base = () => ([
    { name: 'gym', items: [{ id: vid('a', 1), title: 'A1' }, { id: vid('a', 2), title: 'A2' }, { id: vid('a', 3), title: 'A3' }] },
    { name: 'hindi', items: [{ id: vid('a', 2), title: 'A2' }, { id: vid('a', 3), title: 'A3' }, { id: vid('b', 1), title: 'B1' }] }
  ]);
  let p2 = null;
  const openLib = async (pg) => { if (await pg.locator('#library').evaluate((e) => e.classList.contains('sec-collapsed'))) await pg.locator('#library .sec-toggle').click(); await pg.waitForTimeout(350); };
  const fresh = async () => {
    if (p2) { await p2.close(); p2 = null; await p.waitForTimeout(400); }
    await p.evaluate((pls) => {
      localStorage.setItem('vp-playlists.v1', JSON.stringify(pls));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    }, base());
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    p2 = await c.newPage();
    await p2.goto(origin + '/?cb=16510b', { waitUntil: 'domcontentloaded' });
    await p2.waitForFunction(() => window.__vpMainOk325);
    await openLib(p); await openLib(p2);
  };
  const openCompare = async (fromName, otherName) => {
    const opened = await p.evaluate(async ({ nm }) => {
      const li = Array.prototype.slice.call(document.querySelectorAll('#plList li')).filter((x) => ((x.querySelector('.pl-name') || {}).textContent || '').replace(/^\uD83D\uDCCC /, '') === nm)[0];
      if (!li) return false;
      li.querySelector('.pl-more-btn').click();
      await new Promise((r) => setTimeout(r, 400));
      const b = Array.prototype.slice.call(li.querySelectorAll('button')).filter((x) => /^Compare$/i.test((x.textContent || '').trim()))[0];
      if (!b) return false;
      b.click();
      await new Promise((r) => setTimeout(r, 600));
      return !!document.getElementById('plCompare202');
    }, { nm: fromName });
    assert.ok(opened, 'the Compare panel opens from ' + fromName);
    await p.evaluate(async (other) => {
      const sel = document.querySelector('#plCompare202 select');
      if (!sel) return;
      sel.value = other; sel.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 350));
    }, otherName);
  };
  const readPanel = () => p.evaluate(() => {
    const dlg = document.getElementById('plCompare202');
    if (!dlg) return { gone: true, msg: (document.getElementById('plMsg') || {}).textContent || '' };
    const sel = dlg.querySelector('select');
    return {
      options: Array.prototype.slice.call(sel.options).map((o) => o.value),
      value: sel.value,
      groups: Array.prototype.slice.call(dlg.querySelectorAll('h3')).map((h) => ({ head: h.textContent, items: Array.prototype.slice.call(h.nextElementSibling.querySelectorAll('li')).map((l) => l.textContent) })),
      text: (dlg.querySelector('[aria-live]') || {}).textContent || '',
      cards: Array.prototype.slice.call(document.querySelectorAll('#plList li .pl-name')).map((x) => x.textContent)
    };
  });
  const renameIn2 = (from, to) => p2.evaluate(async ({ from, to }) => {
    const li = Array.prototype.slice.call(document.querySelectorAll('#plList li')).filter((x) => ((x.querySelector('.pl-name') || {}).textContent || '').replace(/^\uD83D\uDCCC /, '') === from)[0];
    if (!li) return false;
    li.querySelector('.pl-more-btn').click();
    await new Promise((r) => setTimeout(r, 400));
    const b = Array.prototype.slice.call(li.querySelectorAll('button')).filter((x) => /^Rename$/i.test((x.textContent || '').trim()))[0];
    b.click();
    await new Promise((r) => setTimeout(r, 500));
    const inp = document.querySelector('#vpAskBg .vp-ask-in');
    if (!inp) return false;
    inp.value = to; inp.dispatchEvent(new Event('input', { bubbles: true }));
    Array.prototype.slice.call(document.querySelectorAll('#vpAskBg .vp-ask-row button')).filter((x) => /^Save$/i.test((x.textContent || '').trim()))[0].click();
    await new Promise((r) => setTimeout(r, 800));
    return JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').map((x) => x.name);
  }, { from, to });
  const deleteIn2 = (name) => p2.evaluate(async (nm) => {
    const li = Array.prototype.slice.call(document.querySelectorAll('#plList li')).filter((x) => ((x.querySelector('.pl-name') || {}).textContent || '').replace(/^\uD83D\uDCCC /, '') === nm)[0];
    if (!li) return false;
    li.querySelector('.pl-more-btn').click();
    await new Promise((r) => setTimeout(r, 400));
    const b = Array.prototype.slice.call(li.querySelectorAll('button')).filter((x) => /^Delete$/i.test((x.textContent || '').trim()))[0];
    b.click();
    await new Promise((r) => setTimeout(r, 500));
    const ok = Array.prototype.slice.call(document.querySelectorAll('#vpAskBg .vp-ask-row button')).filter((x) => /^(Delete|OK|Save)$/i.test((x.textContent || '').trim())).pop();
    if (!ok) return false;
    ok.click();
    await new Promise((r) => setTimeout(r, 800));
    return JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').map((x) => x.name);
  }, name);
  const GONE = /This playlist no longer exists\./;

  // R. control, honest on the base too: the playlist on the other side renamed - the panel follows the new name.
  await fresh();
  await openCompare('gym', 'hindi');
  await renameIn2('hindi', 'hindi2');
  await p.waitForTimeout(1800);
  const r = await readPanel();
  assert.ok(r.groups && r.groups.length === 3, 'R: the three groups are still drawn: ' + JSON.stringify(r.groups));
  assert.match(r.groups[2].head, /Only in hindi2/, 'R: the other side is named by its new name: ' + r.groups[2].head);
  assert.deepEqual(r.groups[2].items, ['B1'], 'R: and its rows are the same: ' + JSON.stringify(r.groups[2].items));

  // A. the playlist the panel was opened from, renamed in another tab: the panel names the new name, and never offers it
  //    as the playlist to compare against.
  await fresh();
  await openCompare('gym', 'hindi');
  const renamed = await renameIn2('gym', 'gym2');
  assert.deepEqual(renamed, ['gym2', 'hindi'], 'A: the other tab renamed gym: ' + JSON.stringify(renamed));
  await p.waitForTimeout(1800);
  const a = await readPanel();
  assert.ok(a.groups && a.groups.length === 3, 'A: the three groups are still drawn: ' + JSON.stringify(a.groups));
  assert.match(a.groups[1].head, /Only in gym2/, 'A: the side the panel was opened from is named by its new name: ' + a.groups[1].head);
  assert.doesNotMatch(a.groups[1].head, /Only in gym \(/, 'A: the panel does not print the name the playlist no longer has: ' + a.groups[1].head);
  assert.ok(a.options.indexOf('gym2') < 0, 'A: the panel does not offer its own playlist to compare against: ' + JSON.stringify(a.options));
  assert.deepEqual(a.groups[1].items, ['A1'], 'A: and its rows are the same: ' + JSON.stringify(a.groups[1].items));

  // B. the playlist on the other side deleted in another tab: with nothing left to compare against the panel says so
  //    instead of going blank.
  await fresh();
  await openCompare('gym', 'hindi');
  const delOther = await deleteIn2('hindi');
  assert.deepEqual(delOther, ['gym'], 'B: the other tab deleted hindi: ' + JSON.stringify(delOther));
  await p.waitForTimeout(1800);
  const b = await readPanel();
  assert.ok(b.groups && b.groups.length === 0, 'B: no group is drawn for a playlist that is gone: ' + JSON.stringify(b.groups));
  assert.match(b.text, GONE, 'B: the panel says the playlist is gone instead of going blank: ' + JSON.stringify(b.text));
  assert.deepEqual(b.options, [], 'B: nothing is offered to compare against: ' + JSON.stringify(b.options));

  // C. the playlist the panel was opened from, deleted in another tab: the panel stops printing its rows and says so.
  await fresh();
  await openCompare('gym', 'hindi');
  const delOrigin = await deleteIn2('gym');
  assert.deepEqual(delOrigin, ['hindi'], 'C: the other tab deleted gym: ' + JSON.stringify(delOrigin));
  await p.waitForTimeout(1800);
  const cc = await readPanel();
  assert.ok(cc.groups && cc.groups.length === 0, 'C: no group is drawn for the playlist that was deleted: ' + JSON.stringify(cc.groups));
  assert.match(cc.text, GONE, 'C: the panel says the playlist is gone: ' + JSON.stringify(cc.text));

  await p2.close();
  console.log('PASS the compare panel names the playlists that exist now');
});
