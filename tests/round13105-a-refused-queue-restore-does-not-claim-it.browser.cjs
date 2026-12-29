// Round 13105: clearing the upcoming queue and then undoing it must not say "Queue restored" when the queue write was refused.
//
// This undo writes the queue store itself (the restore has to keep the order it placed), and then the library. Its queue
// write sits in a try/catch that names the refusal; the library save after it sets the shared refusal flag from its own
// result, so a refused queue write still printed "Queue restored". The refusal here is a one-shot one - the first write to
// vp-library.v1 after the Undo is refused and the next is allowed - because a store that refuses everything also fails the
// library save, and that case was already handled by the flag.
//
// What this drives: three rows are queued, "Clear upcoming" drops them, the queue write is refused once, and the Undo is
// taken. The claim checked: the note does not say "Queue restored" and does say what went wrong.
// Run: NODE_PATH=/tmp/vp6/node_modules node tests/round13105-a-refused-queue-restore-does-not-claim-it.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

harness(async ({ p, openSource }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      favs: [], later: [], playlists: [], hist: [],
      qcur: 'dQw4w9WgXcQ',
      queue: [
        { id: 'dQw4w9WgXcQ', title: 'Playing now' },
        { id: 'aqz-KE-bpKQ', title: 'Second one' },
        { id: 'M7lc1UVf-VE', title: 'Third one' },
      ],
    }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1400);
  // Round 15433 (w3-storage): with nothing open, the Undo of a cleared queue takes the page with it - measured: the click
  // navigates, the execution context this guard reads from is destroyed, and the note it asserts on is gone after the
  // reload. A person doing this has something open, and with a local file playing the same Undo stays on the page (a
  // marker set before the click survived, the same source stayed loaded, the position advanced), so the guard opens one
  // first and reads the note where the app writes it. The claim is unchanged: a refused queue write is never called
  // "Queue restored", and the note names what went wrong.
  await openSource();
  await p.evaluate(() => { try { lpVideo.play(); } catch (e) {} });
  await p.waitForTimeout(900);

  const out = await p.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const btn = document.getElementById('clearUpcomingBtn');
    if (!btn) return { why: 'no clear upcoming control' };
    btn.click();
    await sleep(800);
    const toast = document.getElementById('vpToast');
    const said = toast ? toast.textContent.replace(/\s+/g, ' ').trim() : '';
    const realSet = Storage.prototype.setItem;
    let refused = 0;
    Storage.prototype.setItem = function (k, v) {
      if (String(k) === 'vp-library.v1' && refused === 0) { refused++; throw new DOMException('quota', 'QuotaExceededError'); }
      return realSet.call(this, k, v);
    };
    const undo = toast ? [...toast.querySelectorAll('button')].find((x) => /Undo/i.test(x.textContent)) : null;
    if (undo) undo.click();
    const early = await new Promise((r) => setTimeout(() => r(toast.textContent.replace(/\s+/g, ' ').trim()), 150));
    const late = await new Promise((r) => setTimeout(() => r(toast.textContent.replace(/\s+/g, ' ').trim()), 1500));
    Storage.prototype.setItem = realSet;
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || 'null');
    return { said, refused, undoFound: !!undo, early, late, queueLen: lib && lib.queue ? lib.queue.length : -1 };
  });

  assert.ok(!out.why, 'the clear-upcoming control was reachable: ' + out.why);
  assert.ok(out.undoFound && out.refused > 0, 'the Undo ran and the queue write was refused once');
  assert.ok(!/Queue restored/.test(out.early + out.late),
    'the note never claims the queue was restored when its write was refused; it said: ' + [out.early, out.late].join(' | '));
  assert.ok(/Could not save: browser storage is full or blocked|queue is full/.test(out.late),
    'the note names what went wrong: ' + out.late);
  console.log('Round 13105: a refused queue restore does not claim it (' + out.late.slice(0, 70) + ')');
}).catch((e) => { console.error(e); process.exit(1); });
