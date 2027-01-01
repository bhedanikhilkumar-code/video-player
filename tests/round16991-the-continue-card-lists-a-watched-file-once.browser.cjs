/* Round 16991 (w19): a local file that was watched is listed by the Continue watching card, with what it needs. */
require('./round538-harness.cjs')(async ({ p }) => {
  const assert = require('node:assert/strict');
  const boot = async () => {
    await p.reload({ waitUntil: 'load', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(2200);
  };
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    /* the shape the app writes for a local file: vp-lp-pos.v1 keyed "name|size|stamp", vp-lphist.v1 the same key
       under "file:" with the name and duration. */
    localStorage.setItem('vp-lp-pos.v1', JSON.stringify({
      'holiday-clip.mp4|94872|1798339170183': { t: 11, a: Date.now() },
      'finished-clip.mp4|5000|1798339170184': { t: 29, a: Date.now() }
    }));
    localStorage.setItem('vp-lphist.v1', JSON.stringify({
      'file:holiday-clip.mp4|94872|1798339170183': { p: 1, t: Math.floor(Date.now() / 1000), d: 30, n: 'holiday-clip.mp4', pf: 'aa11bb22' },
      'file:finished-clip.mp4|5000|1798339170184': { p: 1, t: Math.floor(Date.now() / 1000), d: 30, n: 'finished-clip.mp4', pf: 'cc33dd44' }
    }));
  });
  await boot();
  const card = await p.evaluate(() => {
    const ul = document.getElementById('continueFiles9421');
    const rows = ul ? Array.from(ul.querySelectorAll('li')).map((li) => ({
      text: (li.textContent || '').replace(/\s+/g, ' ').trim(),
      btn: (li.querySelector('button') || {}).textContent || ''
    })) : [];
    return { present: !!ul, hidden: ul ? ul.hidden : null, rows, emptyHidden: (document.getElementById('continueEmpty') || {}).hidden };
  });
  console.log('DIAG ' + JSON.stringify(await p.evaluate(() => {
    const ul = document.getElementById('continueFiles9421'), w = document.getElementById('continueWrap');
    const li = ul && ul.querySelector('li');
    return {ulHidden: ul && ul.hidden, wrapHidden: w && w.hidden, liHtml: li ? li.innerHTML.slice(0,160) : null,
            liDisplay: li ? getComputedStyle(li).display : null, ulDisplay: ul ? getComputedStyle(ul).display : null,
            wrapDisplay: w ? getComputedStyle(w).display : null, parentHidden: w && w.parentElement ? w.parentElement.hidden : null};
  })));
  assert.ok(card.present, 'the card carries a list for local files');
  assert.equal(card.hidden, false, 'a watched local file is offered by the Continue watching card');
  assert.equal(card.rows.length, 1, 'only the file that is not finished is offered: ' + JSON.stringify(card.rows));
  assert.match(card.rows[0].text, /holiday-clip\.mp4/, 'the row names the file: ' + JSON.stringify(card.rows[0]));
  assert.match(card.rows[0].text, /left at 0:11/, 'the row says where it stopped: ' + JSON.stringify(card.rows[0]));
  assert.match(card.rows[0].btn, /Pick the file again to continue/, 'the row says the file has to be chosen again: ' + JSON.stringify(card.rows[0]));
  assert.doesNotMatch(JSON.stringify(card.rows), /finished-clip/, 'a file that was watched to the end is not offered back');
  assert.equal(card.emptyHidden, true, 'the card does not say "Nothing to continue" while it offers a file');
  const fc = p.waitForEvent('filechooser', { timeout: 8000 });
  await p.locator('#continueFiles9421 li button').first().click({ timeout: 8000 });
  const ch = await fc;
  assert.ok(ch, 'the row opens the file picker, which is the only way a local file comes back');
  console.log('the Continue card lists a watched local file, says where it stopped, and opens the picker');
  // the same file watched before and after it changed is one row, and the row says the file changed
  await p.evaluate(() => {
    localStorage.setItem('vp-lp-pos.v1', JSON.stringify({
      'clip.mp4|1000|111': { t: 11, a: 1000 },
      'clip.mp4|2000|222': { t: 20, a: 2000 },
      'other.mp4|3000|333': { t: 15, a: 1500 }
    }));
    localStorage.setItem('vp-lphist.v1', JSON.stringify({
      'file:clip.mp4|1000|111': { p: 1, t: 1000, d: 30, n: 'clip.mp4', pf: 'aa' },
      'file:clip.mp4|2000|222': { p: 1, t: 2000, d: 60, n: 'clip.mp4', pf: 'bb' },
      'file:other.mp4|3000|333': { p: 1, t: 1500, d: 40, n: 'other.mp4', pf: 'cc' }
    }));
  });
  await boot();
  const dup = await p.evaluate(() => {
    const ul = document.getElementById('continueFiles9421');
    return ul ? Array.from(ul.querySelectorAll('li')).map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim()) : [];
  });
  assert.equal(dup.filter((t) => /clip\.mp4/.test(t)).length, 1, 'a file watched before and after it changed is one row: ' + JSON.stringify(dup));
  assert.match(dup.find((t) => /clip\.mp4/.test(t)) || '', /left at 0:20/, 'the row offers the newest position: ' + JSON.stringify(dup));
  assert.match(dup.find((t) => /clip\.mp4/.test(t)) || '', /changed since/, 'the row says the file changed rather than silently offering the old place: ' + JSON.stringify(dup));
  console.log('one row per file, the newest place, and the changed file says so');
});
