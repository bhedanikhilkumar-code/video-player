// Round 10067: a tag the device refused keeps the typed tag and says why.
//
// With the tags store refusing every write, adding a tag cleared the box, left the card saying "No tags yet." and said
// nothing at its own line - the only word was the app-wide toast. The typed tag was gone and the card's own place explained
// nothing, which is the save-path seam's second and first questions failing together.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const start = async () => {
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], later: [], favs: [], hist: [], playlists: [] }));
    });
    await boot();
    await p.waitForTimeout(1200);
    await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
    await p.waitForTimeout(1400);
  };
  const addTag = (word) => p.evaluate(async (w) => {
    const inp = document.getElementById('tgIn'), add = document.getElementById('tgAdd'), msg = document.getElementById('tgMsg');
    inp.value = w; inp.dispatchEvent(new Event('input', { bubbles: true }));
    add.click();
    await new Promise(r => setTimeout(r, 900));
    return { box: inp.value, msg: msg ? msg.textContent.trim().slice(0, 140) : 'missing', stored: localStorage.getItem('vp-tags.v1') };
  }, word);

  await start();
  const ok = await addTag('guitar');
  assert.ok(ok.msg.indexOf('Tagged: guitar') >= 0, 'a tag the device took is announced: ' + JSON.stringify(ok));
  assert.equal(ok.box, '', 'a tag that landed clears the box: ' + JSON.stringify(ok));

  await start();
  await p.evaluate(() => {
    window.__realSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (String(k) === 'vp-tags.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return window.__realSet.call(this, k, v); };
  });
  const refused = await addTag('guitar');
  assert.ok(refused.msg.indexOf('Tagged:') < 0, 'a refused tag is not announced as tagged: ' + JSON.stringify(refused));
  assert.equal(refused.box, 'guitar', 'the refused tag stays in the box: ' + JSON.stringify(refused));
  assert.ok(refused.msg.indexOf('Could not save: browser storage is full or blocked.') >= 0, 'the card says why at its own line: ' + JSON.stringify(refused));

  assert.deepEqual(errors, []);
  console.log('PASS a refused tag keeps the typed tag and says why');
}).catch(e => { console.error(e); process.exitCode = 1; });
