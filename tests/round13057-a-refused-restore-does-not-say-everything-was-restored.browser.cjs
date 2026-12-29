// Round 13057: an Undo that could not put the per-video memories back must not say everything was restored.
//
// The batch forget ("Forget the playing video") writes four per-video stores and then the library. Its Undo put those
// stores back through a saver that recorded the refusal, but the callback ended in saveLib(), and saveLib sets the shared
// refusal flag from its own write - a successful library save wiped the refusal, and "Everything restored." was printed
// over stores the device had refused. Measured here: the stores stay empty and the note still claims the restore.
//
// What this drives: the history row opens the video, #forgetVid281 forgets it, the confirm dialog answers, and the Undo is
// taken with the four per-video stores refusing every write. The claim checked is what the person is told: not
// "Everything restored." and, instead, the app's own storage sentence. The other three sites the same round touches (the
// single forget, the card-level forget, the Continue card's Start over) are the same helper and the same sentence; they
// are named in the note as covered and not individually driven.
// Run: NODE_PATH=/tmp/vp6/node_modules node tests/round13057-a-refused-restore-does-not-say-everything-was-restored.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const FAIL_SENTENCE = /Could not save: browser storage is full or blocked/;

harness(async ({ p }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], later: [], playlists: [],
      hist: [{ id: 'dQw4w9WgXcQ', title: 'Half watched', t: 42 }],
    }));
    localStorage.setItem('vp-resume.v1', JSON.stringify({ id: 'dQw4w9WgXcQ', t: 42, title: 'Half watched', ts: Date.now() }));
    localStorage.setItem('vp-vmem.v1', JSON.stringify({ dQw4w9WgXcQ: { speed: 1.5 } }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1400);

  const out = await p.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const lib = document.getElementById('library'); if (lib && 'open' in lib) lib.open = true;
    await sleep(400);
    const row = [...document.querySelectorAll('li')].find((r) => /Half watched/.test(r.textContent));
    if (!row) return { why: 'no history row' };
    (row.querySelector('button') || row).click();
    await sleep(2000);
    const forget = document.getElementById('forgetVid281');
    if (!forget) return { why: 'no forget control for the playing video' };
    forget.click();
    await sleep(700);
    const ask = document.getElementById('vpAskBg');
    const ok = ask ? [...ask.querySelectorAll('button')].find((x) => /Forget everything/i.test(x.textContent)) : null;
    if (!ok) return { why: 'no confirm button' };
    ok.click();
    await sleep(1200);
    const toast = document.getElementById('vpToast');
    const said = toast ? toast.textContent.replace(/\s+/g, ' ').trim() : '';
    const emptied = localStorage.getItem('vp-vmem.v1');
    const realSet = Storage.prototype.setItem;
    let refused = 0;
    Storage.prototype.setItem = function (k, v) {
      if (/^vp-(vmem|abmem|rotmem|picmem)\.v1$/.test(String(k))) { refused++; throw new DOMException('quota', 'QuotaExceededError'); }
      return realSet.call(this, k, v);
    };
    const undo = toast ? [...toast.querySelectorAll('button')].find((x) => /Undo/i.test(x.textContent)) : null;
    if (undo) undo.click();
    await sleep(1800);
    const after = toast ? toast.textContent.replace(/\s+/g, ' ').trim() : '';
    const store = localStorage.getItem('vp-vmem.v1');
    Storage.prototype.setItem = realSet;
    return { forgotSaid: said, emptied, refused, undoFound: !!undo, after, store };
  });

  assert.ok(!out.why, 'the forget path was reachable: ' + out.why);
  assert.ok(out.undoFound, 'the Undo was offered for the forget');
  assert.ok(out.refused > 0, 'the per-video stores were actually refused a write');
  assert.equal(out.store, '{}', 'the refused restore left the store empty, so nothing was restored');
  assert.ok(!/Everything restored\./.test(out.after),
    'the note must not claim everything was restored when the device refused the writes; it said: ' + out.after);
  assert.ok(FAIL_SENTENCE.test(out.after),
    'the note names the refusal instead: ' + out.after);
  console.log('Round 13057: a refused per-video restore says so and does not claim the restore (' + out.after.slice(0, 90) + ')');
}).catch((e) => { console.error(e); process.exit(1); });
