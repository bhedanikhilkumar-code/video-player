// Round 13348 (worker 8): one landed row reads as one.
//
// The partial-bring sentences 13284 wrote have no singular form: they are "{n} video memories", so a device that keeps
// one row and refuses another prints "Brought 1 video memories" - at the exact moment a person is being told what they
// lost. The all-success pair already has its singular ("Brought 1 video memory."), so only the refusal path is wrong.
//
// What the guard drives: a device that will not store zoom memory, and two shelf files - one with a single refused row,
// one with two - each also carrying a row the device can take. It requires the singular sentence in both shapes, and it
// requires the count in that sentence to be "1 video memory" rather than "1 video memories".
//
// GUARD-BUDGET: 60 s - one boot, two imports.
const assert = require('node:assert/strict');

const KEEP = 'keepBB0002';
const REF1 = 'refuseAA001', T1 = 'Deep Work lecture';
const REF2 = 'refuseCC003', T2 = 'Long documentary';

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

  // The refusal has to be installed after boot: the app captures its own writer while it starts, so a stub put in
  // place before the first load is not the writer the restore hooks call.
  await p.evaluate(() => {
    const real = localStorage.setItem.bind(localStorage);
    window.__realSet13348 = real;
    localStorage.setItem = function (k, v) {
      if (k === 'vp-zoommem.v1' || k === 'vp-picmem.v1') { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; }
      return real(k, v);
    };
  });

  const bring = async (rows) => p.evaluate(async ({ rows }) => {
    const file = { vp: 1, kind: 'shelf', ver: 1, at: Date.now(), count: rows.length, items: rows.map((r) => ({ vp: 1, id: r.id, title: r.title, at: Date.now(), rows: r.rows })) };
    const input = document.querySelector('input.vp-shelf-bring-file[type=file]');
    const dt = new DataTransfer();
    dt.items.add(new File([JSON.stringify(file)], 'shelf.json', { type: 'application/json' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change'));
    return 'dispatched';
  }, { rows });

  // One row the device can take, one it refuses: the sentence must read "1 video memory", not "1 video memories".
  assert.equal(await bring([
    { id: KEEP, title: 'Kept video', rows: { 'vp-rotmem.v1': 45 } },
    { id: REF1, title: T1, rows: { 'vp-zoommem.v1': 1.9 } }
  ]), 'dispatched', 'the first file goes in');
  await p.waitForTimeout(1200);
  const one = await waitNote(p, 'would not store');
  assert.ok(/Brought 1 video memory, but the memory for Deep Work lecture would not store here/.test(one),
    'one landed row is named in the singular, and the refused video keeps its title: ' + JSON.stringify(one));
  assert.equal(/1 video memories/.test(one), false,
    'and the plural is not used for a count of one: ' + JSON.stringify(one));

  // One row the device can take, two it refuses: the same singular count with the many-names shape.
  assert.equal(await bring([
    { id: 'keepDD005', title: 'Another kept', rows: { 'vp-rotmem.v1': 90 } },
    { id: REF1, title: T1, rows: { 'vp-zoommem.v1': 2.1 } },
    { id: REF2, title: T2, rows: { 'vp-picmem.v1': { b: 1, c: 1, s: 1 } } }
  ]), 'dispatched', 'the second file goes in');
  await p.waitForTimeout(1200);
  const many = await waitNote(p, 'would not store');
  assert.ok(/Brought 1 video memory, but 2 would not store here/.test(many),
    'and the many-names shape counts its one landed row in the singular too: ' + JSON.stringify(many));

  await p.evaluate(() => { if (window.__realSet13348) localStorage.setItem = window.__realSet13348; });
  assert.deepEqual(errors, []);
  console.log('PASS one landed row reads as one, in both refusal shapes, and the refused video keeps its title');
}).catch((e) => { console.error(e); process.exitCode = 1; });
