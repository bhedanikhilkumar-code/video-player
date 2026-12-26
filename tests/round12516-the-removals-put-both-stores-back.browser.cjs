// Round PENDING (worker 19), driven: the extra-copies removal writes the library and the playlists. With the playlist store
// refusing, it left the library cleaned and the playlists not, and still offered the Undo toast. It now puts both back, says
// nothing was removed, and offers no undo. The unavailable-video removal gets its own assertion below - a pin on the code,
// because driving it needs YouTube's check to answer.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [], favs: [{ id: 'aaaaaaaaaa1', title: 'A long duplicate title' }], later: [],
      queue: [{ id: 'bbbbbbbbbb1', title: 'A long duplicate title' }], qcur: 'bbbbbbbbbb1'
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(600);

  const card = await p.evaluate(() => {
    const c = document.querySelector('#repeatCard');
    if (!c) return { found: false };
    c.open = true;
    return { found: true, text: (c.textContent || '').replace(/\s+/g, ' ').slice(0, 160), buttons: [...c.querySelectorAll('button')].map((b) => (b.textContent || '').trim().slice(0, 24)) };
  });
  assert.equal(card.found, true, 'the extra-copies card is on the page: ' + JSON.stringify(card));
  assert.ok((card.buttons || []).some((t) => /keep/i.test(t)), 'and offers a keep-one control: ' + JSON.stringify(card));

  const before = await p.evaluate(() => {
    const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { queue: (l.queue || []).map((r) => r.id), favs: (l.favs || []).map((r) => r.id) };
  });
  // the playlist store refuses writes
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-playlists.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
      return orig.call(this, k, v);
    };
  });
  const pressed = await p.evaluate(() => {
    const c = document.querySelector('#repeatCard');
    const b = c && [...c.querySelectorAll('button')].find((x) => /keep/i.test(x.textContent || ''));
    if (!b) return 'no button';
    b.click(); return (b.textContent || '').trim().slice(0, 24);
  });
  await p.waitForTimeout(900);
  const after = await p.evaluate(() => {
    const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return {
      queue: (l.queue || []).map((r) => r.id), favs: (l.favs || []).map((r) => r.id),
      msg: (document.querySelector('#rtMsg') || {}).textContent || '',
      undoOffered: !!document.querySelector('.vp-undo')
    };
  });
  console.log('pressed:', pressed, '| before:', JSON.stringify(before));
  assert.deepEqual({ queue: after.queue, favs: after.favs }, before, 'both stores are put back when the playlists cannot be written: ' + JSON.stringify(after));
  assert.match(after.msg, /nothing was removed/i, 'and the card says nothing was removed: ' + JSON.stringify(after));
  assert.equal(after.undoOffered, false, 'and no undo is offered for a removal that did not land: ' + JSON.stringify(after));

  // the unavailable-video removal, its own assertion: a pin on the code, since driving it needs YouTube's check to answer
  const src = fs.readFileSync(path.join(__dirname, '..', 'app-1.' + fs.readdirSync(path.join(__dirname, '..')).filter((f) => /^app-1\.[0-9a-f]{10}\.js$/.test(f))[0].split('.')[1] + '.js'), 'utf8');
  const at = src.indexOf('function removeFound()');
  assert.ok(at > 0, 'the unavailable-video removal is in the bundle');
  const body = src.slice(at, at + 4000);
  assert.match(body, /okLib7440_5 === false \|\| okPl7440_5 === false/, 'it checks both verdicts');
  assert.match(body, /nothing was removed/, 'and says nothing was removed');
  assert.match(body, /return;/, 'and leaves before the undo toast is offered');
  console.log('PASS the removals put both stores back');
}).catch((e) => { console.error(e); process.exitCode = 1; });
