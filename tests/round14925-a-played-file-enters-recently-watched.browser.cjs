// GUARD-BUDGET: 90 s - one boot, the fixture watched to its end twice, then Clear; measured 45 s on this box 2026-12-27
// Round 14925 (lane w17): a file played from this device enters Recently watched, once, and a replay moves it to the top.
//
// Measured on main: playing the 30 s fixture to its end left vp-library.v1's hist empty - every path that writes a
// history row uses a YouTube id, so a file opened from this device was watched and never appeared in "Recently watched".
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], favs: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  const hist = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []).map(x => ({ id: x.id, title: x.title })));
  const watchToEnd = async () => {
    await p.setInputFiles('#lpFile', '/tmp/fixture-30s.mp4');
    await p.evaluate(() => { const el = document.getElementById('lpFile'); if (el) el.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc && v.readyState >= 2; }, null, { timeout: 20000 });
    await p.waitForTimeout(700);
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); if (v) { v.muted = true; v.currentTime = Math.max(0, v.duration - 2); v.play().catch(() => {}); } });
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.ended; }, null, { timeout: 15000 });
    await p.waitForTimeout(900);
  };
  await watchToEnd();
  const once = await hist();
  console.log('after one play: ' + JSON.stringify(once));
  assert.equal(once.length, 1, 'the file was not filed in Recently watched: ' + JSON.stringify(once));
  assert.ok(/^file:/.test(once[0].id), 'the row is not keyed by the file identity: ' + JSON.stringify(once[0].id));
  assert.ok(/fixture-30s\.mp4/.test(once[0].title), 'the row does not carry the file name: ' + JSON.stringify(once[0].title));

  await watchToEnd();
  const twice = await hist();
  console.log('after the same file again: ' + JSON.stringify(twice));
  assert.equal(twice.length, 1, 'playing the same file again made a second row: ' + JSON.stringify(twice));
  assert.equal(twice[0].id, once[0].id, 'the second play filed a different row: ' + JSON.stringify(twice));

  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button,a,[role=tab]')).find(x => /^Library$/i.test((x.textContent || '').trim())); if (b) b.click(); });
  await p.waitForTimeout(1000);
  const drawn = await p.evaluate(() => {
    const ul = document.getElementById('histList');
    return ul ? Array.from(ul.querySelectorAll('li.lib-item')).filter(li => li.getClientRects().length).map(li => (li.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60)) : [];
  });
  console.log('rows drawn: ' + JSON.stringify(drawn));
  assert.ok(drawn.some(t => /fixture-30s\.mp4/.test(t)), 'the file is not drawn in the history list: ' + JSON.stringify(drawn));

  const clicked = await p.evaluate(() => {
    const b = document.getElementById('clearHistBtn');
    if (!b) return 'no clearHistBtn';
    b.click();
    return (b.textContent || '').trim();
  });
  await p.waitForTimeout(900);
  const said = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    if (!bg || !bg.getClientRects().length) return 'no dialog';
    const btns = Array.from(bg.querySelectorAll('button')).filter(x => x.getClientRects().length);
    const yes = btns.find(x => /clear|remove|ok|yes|haan/i.test((x.textContent || '').trim())) || btns[btns.length - 1];
    if (!yes) return 'no button';
    yes.click();
    return (yes.textContent || '').trim();
  });
  console.log('clear: ' + JSON.stringify(clicked) + ' confirm: ' + JSON.stringify(said));
  await p.waitForTimeout(1400);
  const afterClear = await hist();
  console.log('after clear: ' + JSON.stringify(afterClear));
  assert.equal(afterClear.length, 0, 'Clear left rows behind: ' + JSON.stringify(afterClear));
  console.log('PASS: a played file is filed once, drawn in the history list, and Clear empties it.');
});
