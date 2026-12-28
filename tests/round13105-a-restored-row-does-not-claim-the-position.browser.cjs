// Round 13105: a history row that comes back without its saved position must not be called "History restored".
//
// The undo writes the history row, then the saved position, then the library. The position write sits in a try/catch
// that names the refusal, but saveLib() after it sets the shared refusal flag from its own successful write - so the
// done sentence printed anyway. Measured on main: 120 ms after Undo the note says "History restored", 400 ms still, and
// only at 1400 ms does the refusal sentence replace it, while the saved position was never written.
//
// What this drives: a history row is removed, the saved position refuses every write, and the Undo is taken. The claim
// checked is what the person is told and when: the done sentence must not appear at all, the refusal sentence must, the
// row must come back and the position must not.
// Run: NODE_PATH=/tmp/vp6/node_modules node tests/round13105-a-restored-row-does-not-claim-the-position.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

harness(async ({ p }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], later: [], playlists: [], hist: [{ id: 'dQw4w9WgXcQ', title: 'Half watched', t: 42 }],
    }));
    localStorage.setItem('vp-resume.v1', JSON.stringify({ id: 'dQw4w9WgXcQ', t: 42, title: 'Half watched', ts: Date.now() }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1400);

  const out = await p.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const lib = document.getElementById('library'); if (lib && 'open' in lib) lib.open = true;
    await sleep(400);
    const row = [...document.querySelectorAll('li')].find((r) => /Half watched/.test(r.textContent) && /Remove/.test(r.textContent));
    if (!row) return { why: 'no history row' };
    [...row.querySelectorAll('button')].find((x) => /Remove/.test(x.textContent)).click();
    await sleep(700);
    const toast = document.getElementById('vpToast');
    const realSet = Storage.prototype.setItem;
    let refused = 0;
    Storage.prototype.setItem = function (k, v) { if (String(k).indexOf('vp-resume.v1') === 0) { refused++; throw new DOMException('quota', 'QuotaExceededError'); } return realSet.call(this, k, v); };
    const undo = toast ? [...toast.querySelectorAll('button')].find((x) => /Undo/i.test(x.textContent)) : null;
    if (undo) undo.click();
    const early = await new Promise((r) => setTimeout(() => r(toast.textContent.replace(/\s+/g, ' ').trim()), 120));
    const mid = await new Promise((r) => setTimeout(() => r(toast.textContent.replace(/\s+/g, ' ').trim()), 400));
    const late = await new Promise((r) => setTimeout(() => r(toast.textContent.replace(/\s+/g, ' ').trim()), 1400));
    Storage.prototype.setItem = realSet;
    const lib2 = JSON.parse(localStorage.getItem('vp-library.v1') || 'null');
    return { refused, undoFound: !!undo, early, mid, late, rowBack: !!(lib2 && lib2.hist.find((h) => h.id === 'dQw4w9WgXcQ')), resume: localStorage.getItem('vp-resume.v1') };
  });

  assert.ok(!out.why, 'the history row was reachable: ' + out.why);
  assert.ok(out.undoFound && out.refused > 0, 'the Undo ran and the saved position refused a write');
  assert.equal(out.rowBack, true, 'the history row came back');
  assert.equal(out.resume, null, 'the saved position did not');
  assert.ok(!/History restored/.test(out.early + out.mid + out.late),
    'the note never claims the history was restored while the position was refused; it said: ' + [out.early, out.mid, out.late].join(' | '));
  assert.ok(/Could not save: browser storage is full or blocked/.test(out.late),
    'the refusal sentence is what the person is left with: ' + out.late);
  console.log('Round 13105: a row restored without its position does not claim "History restored" (' + out.late.slice(0, 60) + ')');
}).catch((e) => { console.error(e); process.exit(1); });
