// Round 14074 (w19): clearing the favourites or Watch later asks first, because the undo does not survive a reload.
// Measured before this round: Clear emptied two favourites (and separately two Watch later rows) on the click with no
// question, and the undo that appears is gone after a reload - clear, reload, and the list stays empty with no way back.
const R = __dirname + '/';
const assert = require('node:assert/strict');

require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  const fake = require(R + 'fake-player-iframe.cjs');
  const play = require(R + 'play-link.cjs');
  await p.setViewportSize({ width: 390, height: 844 });
  await p.context().route('**/oembed**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ title: 'Fake player video', author_name: 'Probe' }) }));
  const seed = async () => {
    await boot();
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
    await boot();
    await fake.install(p);
    for (const u of ['https://www.youtube.com/watch?v=aaaaaaaaaaa', 'https://www.youtube.com/watch?v=bbbbbbbbbbb']) {
      await play.playLink(p, { url: u, installed: true });
      await p.waitForTimeout(700);
      await p.evaluate(() => { const f = document.getElementById('favBtn'); if (f) { f.scrollIntoView({ block: 'center' }); f.click(); } });
      await p.waitForTimeout(500);
      await p.evaluate(() => { const l = document.getElementById('laterBtn'); if (l) l.click(); });
      await p.waitForTimeout(500);
    }
  };
  const lists = () => p.evaluate(() => { const v = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); return { favs: (v.favs || []).map((x) => x.id), later: (v.later || []).map((x) => x.id) }; });
  const ask = () => p.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0; };
    const box = [...document.querySelectorAll('dialog,[role=dialog],.sheet,.modal,[class*=confirm],#vpAskBg')].filter(vis)[0];
    return box ? box.textContent.trim().slice(0, 110) : null;
  });
  const press = (label) => p.evaluate((lbl) => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0; };
    const box = [...document.querySelectorAll('dialog,[role=dialog],.sheet,.modal,[class*=confirm],#vpAskBg')].filter(vis)[0];
    if (!box) return 'no box';
    const b = [...box.querySelectorAll('button')].filter(vis).find((x) => new RegExp('^' + lbl + '$', 'i').test((x.textContent || '').trim()));
    if (!b) return 'no ' + lbl;
    b.click(); return 'pressed ' + lbl;
  }, label);
  // The toast advertises the keyboard shortcut, so the guard uses it: the undo is
  // a chip inside a toast that expires, and a click that races the toast is not
  // the path a person takes. Presence is polled on its own, 200 ms up to 3 s.
  const undoOffered = async () => {
    for (let i = 0; i < 15; i += 1) {
      const seen = await p.evaluate(() => {
        const vis = (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0; };
        return [...document.querySelectorAll('[class*=toast],[class*=vp-drain],.chip,button,a')].filter(vis)
          .some((x) => /undo/i.test(x.textContent || ''));
      });
      if (seen) return true;
      await p.waitForTimeout(200);
    }
    return false;
  };
  const undoViaKey = async () => {
    await p.keyboard.press('Alt+KeyZ');
    await p.waitForTimeout(300);
  };

  await seed();
  const before = await lists();
  assert.equal(before.favs.length, 2, 'two favourites before the clear: ' + JSON.stringify(before));
  assert.equal(before.later.length, 2, 'two Watch later rows before the clear: ' + JSON.stringify(before));

  await p.evaluate(() => { const b = document.getElementById('favClearBtn'); if (b) { b.scrollIntoView({ block: 'center' }); b.click(); } });
  await p.waitForTimeout(700);
  const favAsk = await ask();
  assert.ok(favAsk, 'clearing the favourites asks first: ' + JSON.stringify(favAsk));
  assert.ok(/favourites/i.test(favAsk), 'and it names the list: ' + favAsk);
  await press('cancel');
  await p.waitForTimeout(600);
  const afterCancel = await lists();
  assert.deepEqual(afterCancel.favs, before.favs, 'Cancel leaves the favourites as they were: ' + JSON.stringify(afterCancel));

  await p.evaluate(() => { const b = document.getElementById('favClearBtn'); if (b) b.click(); });
  await p.waitForTimeout(600);
  await press('clear');
  await p.waitForTimeout(900);
  const afterClear = await lists();
  assert.equal(afterClear.favs.length, 0, 'confirming clears them: ' + JSON.stringify(afterClear));
  const undoOfferedNow = await undoOffered();
  assert.ok(undoOfferedNow, 'the undo is still offered after a confirmed clear');
  await undoViaKey();
  await p.waitForTimeout(1200);
  const afterUndo = await lists();
  assert.deepEqual(afterUndo.favs, before.favs, 'and it puts the same two back: ' + JSON.stringify(afterUndo));

  await p.evaluate(() => { const b = document.getElementById('laterClearBtn'); if (b) { b.scrollIntoView({ block: 'center' }); b.click(); } });
  await p.waitForTimeout(700);
  const laterAsk = await ask();
  assert.ok(laterAsk, 'clearing Watch later asks first: ' + JSON.stringify(laterAsk));
  assert.ok(/watch later/i.test(laterAsk), 'and it names Watch later: ' + laterAsk);
  await press('cancel');
  await p.waitForTimeout(600);
  const laterKept = await lists();
  assert.deepEqual(laterKept.later, before.later, 'Cancel leaves Watch later as it was: ' + JSON.stringify(laterKept));

  console.log('PASS clear-favs-later favAsk=' + JSON.stringify(favAsk) + ' laterAsk=' + JSON.stringify(laterAsk) + ' undo=' + JSON.stringify(afterUndo.favs));
}).catch((e) => { console.log('FAILED ' + (e && e.message || e)); process.exit(1); });
