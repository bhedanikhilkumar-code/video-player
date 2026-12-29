// Round 8773 (w6): a refused library write left the surface holding rows the device never took.
//
// saveLib() has answered true/false for a long time, and round 8851 taught the undo paths to read that answer. Every
// other path was left alone: with the library store refusing, removing a row took it off the screen and left it in the
// store (it came back on the next open), and a favourite chip read "in" over a store that never changed. The refusal is
// now decided in one place - every list goes back to exactly what the store holds, and the one sentence for a refused
// library write is said there - so no path can show a row the device did not take.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const LIB = {
  queue: [{ id: 'M7lc1UVf-VE', title: 'A', t: 0, dur: 60 }, { id: 'aqz-KE-bpKQ', title: 'B', t: 0, dur: 60 }],
  favs: [{ id: 'jNQXAC9IVRw', title: 'C', t: 0, dur: 60 }],
  later: [],
  hist: [{ id: 'M7lc1UVf-VE', title: 'A', t: 5, dur: 60, ts: 1700000000000 }],
  playlists: []
};

function serve() {
  return new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      try {
        const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html';
        const f = path.join(ROOT, rel);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
        const ext = path.extname(f);
        r.setHeader('content-type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : 'application/octet-stream');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('err'); }
    });
    s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s));
  });
}

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  // Seed only when the key is absent: an addInitScript runs on every navigation.
  await ctx.addInitScript((lib) => { try {
    if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    if (!localStorage.getItem('vp-tour.v1')) localStorage.setItem('vp-tour.v1', '1');
    if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    // A store that refuses the next N library writes, and nothing else.
    window.__refuseLib = false; window.__refusals = 0;
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      // Round 8785: a latch, not a one-shot count. The count was spent by an earlier save before the click, so the removal
      // landed and the guard waited for a refusal that never happened - an intermittent that looked like a silent app.
      if ((k === 'vp-library.v1' || k === 'vp-playlists.v1') && window.__refuseLib === true) { window.__refusals = (window.__refusals || 0) + 1; throw new DOMException('quota', 'QuotaExceededError'); }
      return orig.apply(this, arguments);
    };
  } catch (e) {} }, LIB);

  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1000);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });

  const state = () => p.evaluate(() => {
    let lib = {}; try { lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); } catch (e) {}
    return {
      store: { queue: (lib.queue || []).length, favs: (lib.favs || []).length, later: (lib.later || []).length, playlists: (lib.playlists || []).length },
      shown: {
        queue: document.querySelectorAll('#queueList li').length,
        favs: document.querySelectorAll('#favList li').length,
        later: document.querySelectorAll('#laterList li').length
      },
      firstQueueChip: (function () { const b = document.querySelector('#queueList li .fav-row-chip'); return b ? (b.getAttribute('aria-label') || '') : null; })(),
      firstQueueAria: (function () { const b = document.querySelector('#queueList li .fav-row-chip'); return b ? /remove from favourites/i.test(b.getAttribute('aria-label') || '') : null; })(),
      toast: (function () { const t = document.getElementById('vpToast'); return t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : ''; })()
    };
  });
  const refusedSentence = () => p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    const txt = t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
    return /browser storage is full or blocked/i.test(txt) ? txt : null;
  }, null, { timeout: 8000 }).then((h) => h.jsonValue());
  const arm = () => p.evaluate(() => { window.__refuseLib = true; window.__refusals = 0; const t = document.getElementById('vpToast'); if (t) { t.textContent = ''; t.classList.remove('show'); } });
  // Round 8785: a refusal that was never attempted is a harness failure, not a silent app. Every refused action proves
  // the app tried the write, and the sentence is the one long one, said once.
  const expectRefused = async (what) => {
    const said = await refusedSentence();
    const n = await p.evaluate(() => window.__refusals || 0);
    assert.ok(n > 0, what + ': the app attempted the refused write (refusals=' + n + ')');
    assert.equal((said.match(/Could not save/g) || []).length, 1, what + ': the refusal is said once, not twice: ' + said);
    assert.match(said, /export a backup/, what + ': and it names the remedy: ' + said);
    return said;
  };
  const clickAria = async (sel, aria) => {
    await p.evaluate(([s, a]) => { const b = Array.from(document.querySelectorAll(s)).find((x) => (x.getAttribute('aria-label') || '').indexOf(a) === 0); if (b) b.scrollIntoView({ block: 'center' }); }, [sel, aria]);
    await p.click(sel + '[aria-label^="' + aria + '"]', { timeout: 8000 });
  };

  const before = await state();
  assert.equal(before.store.queue, 2, 'the seeded queue is in the store');
  assert.equal(before.shown.queue, 2, 'and on the page');

  // 0. First prove the harness can add at all, so a later refusal is a refusal and not a broken control.
  const added = await p.evaluate(() => {
    const i = document.getElementById('linkInput');
    i.value = 'https://www.youtube.com/watch?v=jNQXAC9IVRw';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    const btn = Array.from(document.querySelectorAll('button')).find((x) => /Add to queue/i.test(x.textContent || ''));
    if (btn) btn.click();
    return !!btn;
  });
  assert.ok(added, 'the add control is on the page');
  await p.waitForTimeout(900);
  const afterAdd = await state();
  assert.equal(afterAdd.store.queue, 3, 'an accepted write lands in the store: ' + JSON.stringify(afterAdd));
  assert.equal(afterAdd.shown.queue, 3, 'and on the page: ' + JSON.stringify(afterAdd));

  // 1. Remove a queue row while the store refuses the write: the row must stay on the page, because it is still in the store.
  await arm();
  await clickAria('#queueList li button.lib-act', 'Remove:');
  await expectRefused('remove a queue row');
  const afterRemove = await state();
  assert.equal(afterRemove.store.queue, 3, 'the store kept the row: ' + JSON.stringify(afterRemove));
  assert.equal(afterRemove.shown.queue, 3, 'so the page still shows it, instead of showing a removal the device did not take: ' + JSON.stringify(afterRemove));

  // 2. Favourite a row while the store refuses: the chip must not read "in" over a store that never changed.
  await arm();
  await clickAria('#queueList li .fav-row-chip', 'Add to favourites:');
  await expectRefused('favourite a row');
  const afterFav = await state();
  assert.equal(afterFav.store.favs, 1, 'the store kept one favourite: ' + JSON.stringify(afterFav));
  assert.equal(afterFav.firstQueueAria, false, 'and the chip still offers to add it, because it was never added: ' + JSON.stringify(afterFav));

  // 3. Save the queue as a playlist while the store refuses: no playlist appears in the store.
  await arm();
  // Round 8785: this case never really ran. The save button needs a name in #plName, and without one it answers "Type a
  // name first" and writes nothing - so the old wait matched a leftover toast and the third scenario was vacuous.
  await p.evaluate(() => { const n = document.getElementById('plName'); if (n) { n.value = 'Study'; n.dispatchEvent(new Event('input', { bubbles: true })); } });
  await p.evaluate(() => { const b = document.getElementById('plSaveBtn'); if (b) { b.scrollIntoView({ block: 'center' }); b.click(); } });
  await expectRefused('save the queue as a playlist');
  const afterPl = await state();
  assert.equal(afterPl.store.playlists, 0, 'no playlist was stored: ' + JSON.stringify(afterPl));

  await browser.close(); srv.close();
  console.log('round8773: a refused library write leaves the lists as they were -', JSON.stringify({ afterAdd, afterRemove, afterFav, afterPl }));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
