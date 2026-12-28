// Run: node tests/round10150-keep-first-and-by-length-undos-read-their-write.browser.cjs
// Round 10150: the last two Undos on the playlist card's More menu still wrote the list back and never read the write - Keep first
// and By length. The other five in the same menu went through one repair last round; these two use the same callback but need their
// own entry points (an ask box for the count, learned lengths for the sort), which is why they were left. Each is driven here through
// its own menu item and asserted under its own name.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mix', items: [
      { id: 'aaaaaaaaaaa', title: 'Zeta' }, { id: 'bbbbbbbbbbb', title: 'Alpha' }, { id: 'ccccccccccc', title: 'Mike' }
    ] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [
      { id: 'aaaaaaaaaaa', title: 'Zeta', dur: 600, t: 0 }, { id: 'bbbbbbbbbbb', title: 'Alpha', dur: 60, t: 0 }, { id: 'ccccccccccc', title: 'Mike', dur: 300, t: 0 }
    ] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const stored = () => p.evaluate(() => { try { const a = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'); return (a[0] && a[0].items || []).map(x => x.id); } catch (e) { return ['unreadable']; } });
  const rows = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('#plList .plv-box .plv-row[data-vid]')).map(r => r.getAttribute('data-vid')));
  // Round 15464 (w4): a save refusal is said on a named line, not across the page. Measured with a write refused:
  // the sentence lands in #plMsg (the playlist hint) and #vpToast; #dvMsg, #rtMsg and #libError stay empty. A
  // whole-page read answers "is this string anywhere", which a What's-new row or a help card would satisfy with no
  // refusal shown, and it cannot say which line spoke.
  const said = () => p.evaluate(() => ['plMsg', 'vpToast', 'dvMsg', 'rtMsg', 'libError'].map((id) => {
    const e = document.getElementById(id);
    return e && !e.hidden ? (e.innerText || '').trim() : '';
  }).filter(Boolean).join(' | '));
  const openMenu = async () => {
    await p.evaluate(() => {
      const b = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
        .filter(x => /^More actions: Mix$/.test((x.getAttribute('aria-label') || '').trim()))[0];
      if (b) b.click();
    });
    await p.waitForTimeout(400);
  };
  const clickItem = async (label) => {
    await openMenu();
    const r = await p.evaluate((l) => {
      const b = Array.prototype.slice.call(document.querySelectorAll('button')).filter(x => (x.textContent || '').trim() === l)[0];
      if (!b) return 'missing';
      b.click(); return 'clicked';
    }, label);
    assert.equal(r, 'clicked', 'the menu item "' + label + '" is there to click');
    await p.waitForTimeout(500);
  };
  const keepFirst = async (n) => {
    await clickItem('Keep first');
    await p.waitForSelector('#vpAskBg .vp-ask-in', { timeout: 5000 });
    await p.fill('#vpAskBg .vp-ask-in', String(n));
    await p.evaluate(() => {
      const b = Array.prototype.slice.call(document.querySelectorAll('#vpAskBg .vp-ask-row .chip')).filter(x => /^(Save|OK|Keep|Yes)$/i.test((x.textContent || '').trim()))[0];
      if (b) b.click();
    });
    await p.waitForTimeout(700);
  };
  const undo = async () => { await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); }); await p.waitForTimeout(700); };
  const refuseWrites = () => p.evaluate(() => {
    if (!window.__setItem10150) window.__setItem10150 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError'); return window.__setItem10150.call(this, k, v); };
  });
  const allowWrites = () => p.evaluate(() => { if (window.__setItem10150) Storage.prototype.setItem = window.__setItem10150; });
  const openBox = async () => {
    await p.evaluate(() => {
      const b = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
        .filter(x => (x.getAttribute('aria-label') || '').indexOf('Show the videos in this playlist: Mix') >= 0)[0];
      if (b) b.click();
    });
    await p.waitForTimeout(1100);
  };

  const reset = async () => {
    await p.evaluate(() => {
      localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mix', items: [
        { id: 'aaaaaaaaaaa', title: 'Zeta' }, { id: 'bbbbbbbbbbb', title: 'Alpha' }, { id: 'ccccccccccc', title: 'Mike' }
      ] }]));
    });
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(300);
  };

  for (const site of ['Keep first', 'By length']) {
    await reset();
    const run = site === 'Keep first' ? () => keepFirst(2) : () => clickItem('By length');
    await allowWrites();
    const before = await stored();
    await run();
    const after = await stored();
    assert.notDeepEqual(after, before, site + ': the action changes the list while the device has room (' + JSON.stringify(after) + ')');
    await undo();
    assert.deepEqual(await stored(), before, site + ': with room its Undo puts the list back (' + JSON.stringify(await stored()) + ')');

    await run();
    const landed = await stored();
    assert.notDeepEqual(landed, before, site + ': the action lands again before the refused Undo (' + JSON.stringify(landed) + ')');
    await refuseWrites();
    await undo();
    assert.deepEqual(await stored(), landed, site + ': a refused Undo leaves the store where the action left it (' + JSON.stringify(await stored()) + ')');
    assert.match(await said(), /Could not save/, site + ': and the refusal is named');
    await openBox();
    assert.deepEqual(await rows(), landed, site + ': and the box shows the rows, in the order, the store holds (' + JSON.stringify(await rows()) + ' vs ' + JSON.stringify(landed) + ')');
    await allowWrites();
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325);
  }

  assert.deepEqual(errors, []);
  console.log('PASS Keep first and By length read their write on Undo, each under its own name');
}).catch(e => { console.error(e); process.exitCode = 1; });
