// Round w27 (lane w27, the recently removed bin): a video the undo put back is not still "recently removed", and its
// Restore chip is not a dead button.
//
// Measured on 360325488 (163.6.0), twice, with one favourite "Fav mango":
//
//   Remove the row            bin "Recently removed (1)", toast "Removed from favourites ... press Alt+Z to undo."
//   Alt+Z                     "Fav mango" is drawn in Favourites again, toast "Favourites restored"
//                             - and the bin still reads "Recently removed (1)" with the row
//                               "Fav mango - Favourites · today · 30 days left" and a Restore chip
//   press that Restore        nothing: bin still (1), the row still there, Favourites still holds the video,
//                             no toast and no sentence - two seconds later, the same
//
// The same happens when the undo is pressed after a reload. So the screen calls one video both "back in Favourites" and
// "recently removed", and the chip it offers for that row does nothing at all.
//
// This guard reads the screen: the rows the four lists draw, the bin's own rows and its button, and what a press says.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const vid = (pre, i) => (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11);
  const lib = { queue: [], favs: [{ id: vid('f', 1), title: 'Fav mango', dur: 600 }], later: [], hist: [], playlists: [] };
  await p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, lib);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(300);

  // The bin sits in the sticky side column and its rows carry content-visibility:auto, so a row that is off the screen has
  // no box and its innerText is empty. The panel is scrolled into view, and the rows are read from the DOM (textContent),
  // which is what the panel is showing.
  const screen = () => p.evaluate(() => {
    const drawn = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const txt = (el) => (el ? (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim() : '');
    const favRows = Array.from(document.querySelectorAll('#favList li.lib-item')).filter(drawn).map((li) => txt(li).slice(0, 40));
    const binBtn = txt(document.getElementById('binBtn'));
    const panel = document.getElementById('binPanel');
    const panelShown = panel ? (!panel.hidden && drawn(panel)) : false;
    const binRows = panelShown
      ? Array.from(document.querySelectorAll('#binList .bin-row')).map((r) => ({
          text: (r.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80),
          restore: Array.from(r.querySelectorAll('button')).filter((b) => /restore/i.test((b.textContent || '').trim())).length
        }))
      : [];
    const count = /\((\d+)\)/.exec(binBtn);
    return { favRows, binBtn, binCount: count ? Number(count[1]) : 0, panelShown, binRows,
      panelText: panelShown ? (panel.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 300) : '' };
  });


  // The bin sits in the sticky side column, and its rows carry content-visibility:auto - a row off the screen has no box,
  // so the panel is scrolled into view before any row is read.
  const openBin = async () => {
    await p.evaluate(() => { const b = document.getElementById('binBtn'); if (b) b.scrollIntoView({ block: 'center' }); });
    await p.waitForTimeout(300);
    const already = await p.evaluate(() => { const panel = document.getElementById('binPanel'); return !!(panel && !panel.hidden); });
    if (!already) {
      try { await p.click('#binBtn', { timeout: 5000 }); }
      catch (e) { await p.evaluate(() => { const b = document.getElementById('binBtn'); if (b) b.click(); }); }
    }
    await p.waitForTimeout(900);
    await p.evaluate(() => { const panel = document.getElementById('binPanel'); if (panel) panel.scrollIntoView({ block: 'center' }); });
    for (let i = 0; i < 20; i++) {
      const n = await p.evaluate(() => document.querySelectorAll('#binList .bin-row').length);
      if (n) break;
      await p.waitForTimeout(200);
    }
    await p.waitForTimeout(200);
  };

  // A: the row leaves Favourites and the bin says one video is removed.
  const removed = await p.evaluate(() => {
    const drawn = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const li = Array.from(document.querySelectorAll('#favList li.lib-item')).filter(drawn)[0];
    if (!li) return false;
    const b = Array.from(li.querySelectorAll('button')).find((x) => /remove/i.test(x.getAttribute('aria-label') || x.textContent || ''));
    if (!b) return false;
    b.click();
    return true;
  });
  assert.equal(removed, true, 'the favourite row offers its own Remove chip');
  await p.waitForTimeout(1000);
  await openBin();
  const a = await screen();
  console.log('A after the remove: ' + JSON.stringify(a));
  if (0) console.log('DEBUG ' + JSON.stringify(await p.evaluate(() => {
    const list = document.getElementById('binList');
    const panel = document.getElementById('binPanel');
    return { listHtml: list ? list.innerHTML.replace(/\s+/g, ' ').slice(0, 300) : null,
      listChildren: list ? list.children.length : null,
      panelHidden: panel ? panel.hidden : null,
      panelRect: panel ? (() => { const r = panel.getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height); })() : null,
      binStore: (localStorage.getItem('vp-bin.v1') || '').slice(0, 200),
      rowsAnywhere: document.querySelectorAll('.bin-row').length };
  })));
  assert.equal(a.favRows.length, 0, 'the removed video is no longer drawn in Favourites: ' + JSON.stringify(a.favRows));
  assert.equal(a.binCount, 1, 'and the bin counts one removed video: ' + JSON.stringify(a.binBtn));
  assert.equal(a.binRows.length, 1, 'and draws one row for it: ' + JSON.stringify(a.binRows));
  assert.equal(a.binRows[0].restore, 1, 'with a Restore chip: ' + JSON.stringify(a.binRows));

  // B: the undo the toast promised puts the video back.
  await p.keyboard.press('Alt+z');
  await p.waitForTimeout(1400);
  await openBin();
  const b = await screen();
  console.log('B after the undo: ' + JSON.stringify(b));
  assert.equal(b.favRows.length, 1, 'the undo draws the video in Favourites again: ' + JSON.stringify(b.favRows));

  // C: the bin must not keep calling it removed, and the chip it shows must do something or say why not.
  assert.equal(b.binRows.length, b.binCount, 'the bin counts the rows it draws: ' + JSON.stringify({ btn: b.binBtn, rows: b.binRows }));
  if (b.binRows.length) {
    const before = b.binRows.length;
    const pressed = await p.evaluate(() => {
      const drawn = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      const row = Array.from(document.querySelectorAll('#binList .bin-row')).filter(drawn)[0];
      if (!row) return null;
      const chip = Array.from(row.querySelectorAll('button')).find((x) => /restore/i.test((x.innerText || x.textContent || '').trim()));
      if (!chip) return null;
      const label = (chip.getAttribute('aria-label') || chip.textContent || '').trim();
      chip.click();
      return label;
    });
    assert.ok(pressed, 'a bin row that is drawn offers a Restore chip: ' + JSON.stringify(b.binRows));
    await p.waitForTimeout(1800);
    const c = await screen();
    console.log('C after pressing Restore on a video that is back in Favourites: ' + JSON.stringify(c));
    const saidSomething = c.panelText !== b.panelText;
    assert.ok(c.binRows.length < before || saidSomething,
      'a Restore chip on a video that is already back in Favourites either takes the row out of the bin or says why not - '
      + 'here it did neither: ' + JSON.stringify({ pressed, before, after: c.binRows, btn: c.binBtn, panelBefore: b.panelText, panelAfter: c.panelText }));
  }

  // D: waiting does not change it.
  await p.waitForTimeout(2500);
  const d = await screen();
  assert.equal(d.binRows.length, d.binCount, 'two and a half seconds later the bin still counts the rows it draws: '
    + JSON.stringify({ btn: d.binBtn, rows: d.binRows }));
});
