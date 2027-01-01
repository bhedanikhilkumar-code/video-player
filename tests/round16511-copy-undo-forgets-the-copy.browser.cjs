// GUARD-BUDGET: 200 s - it boots the page, makes a copy, presses Undo, and boots once more to read what a reload shows.
// Run: node tests/round16511-copy-undo-forgets-the-copy.browser.cjs
// Round 16511 (w2): the Undo under "Make a copy" took the copy off the card and said "Copy removed", but the save after it
// merged the store back and the copy returned on the next load. Measured at 390x844 on the base: CopyMix -> Make a copy ->
// Undo -> the card showed one playlist, the store held two, and a reload showed both again. The Undo drops the mark that
// tells the merge this tab wrote the copy just now, the same fix Split's Undo already carries.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.addInitScript(() => {
    try {
      if (!localStorage.getItem('vp-guard-seeded')) {
        Object.keys(localStorage).forEach((k) => { if (k.indexOf('vp-') === 0) localStorage.removeItem(k); });
        localStorage.setItem('vp-guard-seeded', '1');
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'CopyMix', items: [
          { id: 'vid00abcdef', title: 'V 0' }, { id: 'vid01abcdef', title: 'V 1' }, { id: 'vid02abcdef', title: 'V 2' }
        ] }]));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], hist: [], later: [], favs: [] }));
      }
    } catch (e) {}
  });
  const read = () => p.evaluate(() => {
    const pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    const t = document.getElementById('vpToast');
    const names = [...document.querySelectorAll('#plList .pl-name')].map((e) => (e.textContent || '').trim());
    return { store: pls.map((x) => x.name), card: names, toast: t ? t.textContent.trim().slice(0, 120) : '' };
  });
  const openLibrary = async () => {
    await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
    await p.waitForTimeout(700);
  };

  await boot();
  await p.waitForTimeout(1600);
  await openLibrary();
  const start = await read();
  assert.deepEqual(start.store, ['CopyMix'], 'the guard starts from one playlist, got ' + JSON.stringify(start.store));

  await p.evaluate(() => {
    const rows = [...document.querySelectorAll('#plList > *')].filter((e) => (e.textContent || '').includes('CopyMix'));
    const row = rows[rows.length - 1];
    const b = row && [...row.querySelectorAll('button')].find((e) => /^More/.test((e.textContent || '').trim()));
    if (b) b.click();
  });
  await p.waitForTimeout(600);
  const made = await p.evaluate(() => {
    const b = [...document.querySelectorAll('.pl-more-menu button')].find((e) => (e.textContent || '').trim() === 'Make a copy' && e.offsetParent);
    if (!b) return 'no item';
    b.click();
    return 'ok';
  });
  assert.equal(made, 'ok', 'the More menu offers Make a copy');
  await p.waitForTimeout(900);
  const copied = await read();
  assert.deepEqual(copied.store.slice().sort(), ['CopyMix', 'CopyMix copy'], 'the copy is in the store before Undo, got ' + JSON.stringify(copied.store));

  const undone = await p.evaluate(() => {
    const t = document.getElementById('vpToast');
    const b = t && [...t.querySelectorAll('button, [role="button"]')].find((e) => /undo/i.test((e.textContent || '') + (e.getAttribute('aria-label') || '')));
    if (!b) return 'no chip';
    b.click();
    return 'undo';
  });
  assert.equal(undone, 'undo', 'the copy toast offers Undo');
  await p.waitForTimeout(1200);
  const after = await read();
  assert.deepEqual(after.store, ['CopyMix'], 'Undo leaves the store with one playlist, got ' + JSON.stringify(after.store));

  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 }).catch(() => {});
  await p.waitForTimeout(1200);
  await openLibrary();
  const reloaded = await read();
  assert.deepEqual(reloaded.store, ['CopyMix'], 'and the copy stays gone after a reload, got ' + JSON.stringify(reloaded.store));
  assert.deepEqual(reloaded.card, ['CopyMix'], 'and the card shows one playlist after a reload, got ' + JSON.stringify(reloaded.card));
  console.log('PASS Undo under Make a copy removes the copy from the store, not only from the card');
});
