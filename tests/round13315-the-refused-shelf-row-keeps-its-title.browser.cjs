// Round 13315 (worker 8): a refused shelf row is named by the video's title, not by its id.
//
// Round 13284 promises that a device which will not store part of the shelf names the videos it refused, because those
// are the ones a person has to carry by hand. It named them with nameFor(id), which is titleFor(id), and titleFor reads
// THIS device's history, favourites, queue, Watch later, playlists and archive. On the device that has just refused a row
// there is no local record of it, so titleFor returns nothing and the refusal printed the eleven-character video id at the
// one moment a person has lost something. The file already carries the title - buildFile writes row.title from the source
// device - and the bring path never read it.
//
// What the guard drives: a device whose zoom memory will not store, and a shelf file with two rows - one this device can
// take whole, one it must refuse, each carrying the title the source device wrote. It requires the storable row to LAND
// and to be counted (so the guard proves the import, not only the sentence), the refused row to stay out, and the note to
// name the refused video by the title the file carried. Two rows, not one row with two stores: a row is counted only when
// every store in it landed, so a single mixed row would print "Brought 0" while half of it had in fact been stored.
//
// GUARD-BUDGET: 60 s - one boot, one import.
const assert = require('node:assert/strict');

const KEPT = 'keepBB0002';
const KEPT_TITLE = 'Kept video';
const REFUSED = 'refuseAA001';
const REFUSED_TITLE = 'Deep Work lecture';

async function toastText(p) {
  return p.evaluate(() => {
    const el = document.getElementById('vpToast');
    return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });
}

async function waitNote(p, re, ms) {
  try {
    await p.waitForFunction((src) => new RegExp(src).test(String((document.getElementById('vpToast') || {}).textContent || '')), re, { timeout: ms || 6000 });
  } catch (e) {}
  return toastText(p);
}

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], favs: [], hist: [] }));
  });
  await boot();
  await p.waitForTimeout(1200);

  // This device will not store zoom memory: the row that needs it is the one it refuses.
  await p.evaluate(() => {
    const real = localStorage.setItem.bind(localStorage);
    window.__realSetShelf13315 = real;
    localStorage.setItem = function (k, v) {
      if (k === 'vp-zoommem.v1') { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; }
      return real(k, v);
    };
  });

  const dispatched = await p.evaluate(async ({ kept, keptTitle, refused, refusedTitle }) => {
    const file = {
      vp: 1, kind: 'shelf', ver: 1, at: Date.now(), count: 2,
      items: [
        { vp: 1, id: kept, title: keptTitle, at: Date.now(), rows: { 'vp-rotmem.v1': 45 } },
        { vp: 1, id: refused, title: refusedTitle, at: Date.now(), rows: { 'vp-zoommem.v1': 1.9 } }
      ]
    };
    const input = document.querySelector('input.vp-shelf-bring-file[type=file]');
    const dt = new DataTransfer();
    dt.items.add(new File([JSON.stringify(file)], 'part.json', { type: 'application/json' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change'));
    return 'dispatched';
  }, { kept: KEPT, keptTitle: KEPT_TITLE, refused: REFUSED, refusedTitle: REFUSED_TITLE });
  assert.equal(dispatched, 'dispatched', 'the bring chip takes the file: ' + JSON.stringify(dispatched));
  await p.waitForTimeout(1200);

  const state = await p.evaluate(({ kept, refused }) => {
    const rot = JSON.parse(localStorage.getItem('vp-rotmem.v1') || '{}');
    const zoom = JSON.parse(localStorage.getItem('vp-zoommem.v1') || '{}');
    return { kept: rot[kept] === undefined ? 'absent' : rot[kept], refused: zoom[refused] === undefined ? 'absent' : zoom[refused] };
  }, { kept: KEPT, refused: REFUSED });
  assert.equal(state.kept, 45, 'the row this device could take landed: ' + JSON.stringify(state));
  assert.equal(state.refused, 'absent', 'and the row it refused stayed out: ' + JSON.stringify(state));

  const said = await waitNote(p, 'would not store');
  assert.ok(/would not store/.test(said), 'the note says what did not fit instead of claiming it all came in: ' + JSON.stringify(said));
  assert.ok(/Brought 1 video memory, but the memory for Deep Work lecture would not store here/.test(said),
    'and it counts the row that did land in the singular, so the guard stands for the import and not only for the sentence: ' + JSON.stringify(said));
  assert.ok(said.indexOf(REFUSED_TITLE) >= 0,
    'the refused video is named by the title the file carried, not by its id: ' + JSON.stringify(said));
  assert.equal(said.indexOf(REFUSED), -1,
    'and the eleven-character id does not stand in for the name: ' + JSON.stringify(said));

  await p.evaluate(() => { if (window.__realSetShelf13315) localStorage.setItem = window.__realSetShelf13315; });
  assert.deepEqual(errors, []);
  console.log('PASS a refused shelf row is named by the title the file carried, the row the device could take still lands and is counted');
}).catch((e) => { console.error(e); process.exitCode = 1; });
