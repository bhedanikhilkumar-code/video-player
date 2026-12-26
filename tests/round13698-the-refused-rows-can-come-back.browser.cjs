// Round 13698 (w19): the rows the load refused were kept and could not be seen or restored. The library line named the
// count, and that was all: vp-library.refused.v1 had no reader that rendered it and no way back for a row whose eleven-
// character id was sitting in the link it already carried.
//
// This guard proves the repair rather than the panel. Three rows go in: one refused for an id of the wrong shape but
// carrying a watch link, one refused for a missing id but carrying a short link, one that is not a row at all. Restore
// brings the first two back into the live library with their titles untouched and takes them off the refused list; the
// third still refuses, in words, and stays. Every reason the panel shows is the one the load recorded.
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  const YT = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
  const YT2 = 'https://youtu.be/aBcDeFgHiJk';
  await boot();
  // the rows go into the library store the way a damaged store holds them, and the load refuses them itself - so the
  // reasons the panel shows are the ones the load recorded, not reasons this guard wrote
  await p.evaluate(([yt, yt2]) => {
    localStorage.setItem('vp-library.refused.v1', JSON.stringify({ v: 1, rows: [], dropped: 0 }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [
        { id: 'shortid12', url: yt, title: 'Wrong-shape id row', t: 11 },
        { url: yt2, title: 'Missing id row', t: 22 },
        'just a string'
      ], favs: [], queue: [], later: []
    }));
  }, [YT, YT2]);
  await boot();
  await p.waitForTimeout(1300);

  // the line names the count and offers the rows
  const chip = await p.evaluate(() => {
    const b = document.getElementById('refusedShow9418');
    const le = document.getElementById('libError');
    return b ? { text: (b.textContent || '').trim(), expanded: b.getAttribute('aria-expanded'), line: (le.textContent || '').trim().slice(0, 160) } : null;
  });
  assert1(chip, 'the library line offers the rows it left out: ' + JSON.stringify(chip));

  await p.evaluate(() => document.getElementById('refusedShow9418').click());
  await p.waitForTimeout(500);

  const listed = () => p.evaluate(() => {
    const panel = document.getElementById('refusedPanel9418');
    const rows = [...document.querySelectorAll('#refusedList9418 [data-refused9418]')].map(r => ({
      text: (r.textContent || '').replace(/\s+/g, ' ').trim(),
      restore: !!r.querySelector('[data-restore9418]')
    }));
    return { hidden: panel ? panel.hidden : null, rows, say: (document.getElementById('refusedSay9418') || {}).textContent || '' };
  });
  const before = await listed();
  assert1(before.rows.length === 3, 'the panel lists all three refused rows: ' + JSON.stringify(before));
  assert1(/reason: id/.test(before.rows[0].text) && /reason: no id/.test(before.rows[1].text) && /reason: not a row/.test(before.rows[2].text),
    'each row carries the reason the load recorded: ' + JSON.stringify(before.rows.map(r => r.text)));

  // restore the two repairable ones
  await p.evaluate(() => { const b = document.querySelector('#refusedList9418 [data-refused9418="0"] [data-restore9418]'); if (b) b.click(); });
  // the repair reopens the app, so wait for it to boot again before reading anything
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(800);
  const afterOne = await p.evaluate(() => ({
    lib: JSON.parse(localStorage.getItem('vp-library.v1') || '{}'),
    store: JSON.parse(localStorage.getItem('vp-library.refused.v1') || '{}')
  }));
  assert1((afterOne.lib.hist || []).some(r => r.id === 'dQw4w9WgXcQ' && r.title === 'Wrong-shape id row'),
    'the wrong-shape id row is back in history with the id from its own link and its title untouched: ' + JSON.stringify(afterOne.lib.hist));
  assert1((afterOne.store.rows || []).length === 2, 'and it has left the refused list: ' + JSON.stringify((afterOne.store.rows || []).length));

  // the app was reopened by the first repair, so the list is opened again the way a person would
  await p.evaluate(() => { const c = document.getElementById('refusedShow9418'); if (c) c.click(); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const b = document.querySelector('#refusedList9418 [data-refused9418="0"] [data-restore9418]'); if (b) b.click(); });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(800);
  await p.evaluate(() => { const c = document.getElementById('refusedShow9418'); if (c) c.click(); });
  await p.waitForTimeout(500);
  const afterTwo = await p.evaluate(() => ({
    lib: JSON.parse(localStorage.getItem('vp-library.v1') || '{}'),
    store: JSON.parse(localStorage.getItem('vp-library.refused.v1') || '{}'),
    rows: [...document.querySelectorAll('#refusedList9418 [data-refused9418]')].map(r => (r.textContent || '').replace(/\s+/g, ' ').trim())
  }));
  assert1((afterTwo.lib.hist || []).some(r => r.id === 'aBcDeFgHiJk' && r.title === 'Missing id row'),
    'the missing-id row is back in history with the id from its own link: ' + JSON.stringify(afterTwo.lib.hist));
  assert1((afterTwo.store.rows || []).length === 1 && /not a row/.test((afterTwo.store.rows[0] || {}).why || ''),
    'the row that is not a row is still refused, with its reason: ' + JSON.stringify(afterTwo.store.rows));
  assert1(afterTwo.rows.length === 1 && /not a row/.test(afterTwo.rows[0]),
    'and it is still on the list, saying why: ' + JSON.stringify(afterTwo.rows));

  for (const w of [390, 320]) {
    await p.setViewportSize({ width: w, height: 844 });
    await p.waitForTimeout(250);
    const v = await p.evaluate(() => {
      const el = document.getElementById('refusedPanel9418');
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), overflowX: document.documentElement.scrollWidth - innerWidth };
    });
    assert1(v.w > 0 && v.w <= w && v.overflowX === 0, 'the panel fits at ' + w + ' wide: ' + JSON.stringify(v));
    console.log('PASS at ' + w + ': the panel is ' + v.w + 'x' + v.h + ' with no horizontal overflow');
  }
  console.log('the refused rows can be listed with their reasons and the repairable ones come back');
});
function assert1(cond, msg) { if (!cond) { const e = new Error(msg); e.name = 'AssertionError'; throw e; } }
