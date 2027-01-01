// Round 14453 (w12): an untouched note box must never write an older note.
const path = require('node:path');
const assert = require('node:assert/strict');
const harness = require('./round538-harness.cjs');
process.chdir(path.resolve(__dirname, '..'));
const vid = 'ccccccccccc';
const old = 'First saved note';
const fresh = 'New note saved in tab B';
const ready = async q => {
  await q.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await q.evaluate(() => { for (const d of document.querySelectorAll('details')) d.open = true; const c = document.querySelector('#controls'); if (c) { c.hidden = false; c.style.display = ''; } });
  /* Round 16194 (w15): the fake YouTube iframe cost more than this box can pay - with it the guard never reached an assertion
     inside a two-minute call, so it was red on every sweep without pinning anything. A device file opens the same note box with no
     iframe at all. The storage-event half is gone too: in this fixture A never recorded the trusted event inside 8 s, so the same
     claim is read from the store and the box instead. */
  await q.locator('#lpFile').setInputFiles('/tmp/fixture30.mp4');
  await q.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await q.waitForFunction(() => !document.querySelector('#noteBox').disabled, null, { timeout: 30000 });
};
const read = q => q.evaluate(id => ({
  value: document.querySelector('#noteBox').value,
  active: document.activeElement === document.querySelector('#noteBox'),
  stored: (() => { const k = (typeof window.__vpNoteKey10490 === 'function') ? window.__vpNoteKey10490() : id; return JSON.parse(localStorage.getItem('vp-notes.v1') || '{}')[k]; })(),
  status: document.querySelector('#noteStatus').textContent,
  events: window.noteEvents || []
}), vid);
(async () => {
  await harness(async ({ p, c, origin }) => {
    await p.evaluate(({ vid, old }) => {
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
      localStorage.setItem('vp-notes.v1', JSON.stringify({ [vid]: old }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: vid, title: 'Gamma' }], hist: [], favs: [], later: [] }));
    }, { vid, old });
    await ready(p);
    /* a device file's note key is the file's own identity, so the old note is written under the key the app reports */
    const noteKey = await p.evaluate(() => (typeof window.__vpNoteKey10490 === 'function' ? window.__vpNoteKey10490() : null));
    await p.evaluate(({ k, old }) => { localStorage.setItem('vp-notes.v1', JSON.stringify({ [k]: old })); }, { k: noteKey, old });
    await p.reload({ waitUntil: 'domcontentloaded' }); await ready(p);
    const b = await c.newPage(); await b.goto(origin, { waitUntil: 'domcontentloaded' }); await ready(b);
    await p.evaluate(() => document.getElementById('noteBox').focus());
    assert.equal((await read(p)).value, old);
    await b.evaluate((t) => { const x = document.getElementById('noteBox'); x.focus(); x.value = t; x.dispatchEvent(new Event('input', { bubbles: true })); x.blur(); }, fresh);
    await p.waitForFunction((t) => { const k = (typeof window.__vpNoteKey10490 === 'function') ? window.__vpNoteKey10490() : null;
      return JSON.parse(localStorage.getItem('vp-notes.v1') || '{}')[k] === t && document.getElementById('noteBox').value === t; }, fresh, { timeout: 20000 });
    const whileFocused = await read(p);
    assert.equal(whileFocused.active, true, 'A is still focused but did not type');
    assert.equal(whileFocused.stored, fresh, 'B saved its edit and A received the real storage event');
    await p.evaluate(() => document.getElementById('noteBox').blur());
    const [inA, inB] = await Promise.all([read(p), read(b)]);
    assert.equal(inA.stored, fresh, 'an untouched blur must not write the old note back: ' + JSON.stringify({ whileFocused, inA, inB }));
    assert.equal(inB.stored, fresh, 'B still reads its edit from storage');
    assert.equal(whileFocused.value, fresh, 'even the focused field follows the saved note when no typing is in progress');
    assert.equal(inA.value, fresh, 'A displays the saved note after blur');
    assert.notEqual(inA.status, 'Note saved', 'leaving an untouched field did not claim a save');
    if (process.env.VP_NOTE_SCREENSHOT) await p.locator('#noteBox').screenshot({ path: process.env.VP_NOTE_SCREENSHOT });
    await p.reload({ waitUntil: 'domcontentloaded' }); await ready(p);
    assert.equal((await read(p)).value, fresh, 'B’s edit survives A reloading');
    // Control: a real edit still saves and appears in the other tab.
    const after = 'An actual edit in tab A';
    await p.evaluate((t) => { const x = document.getElementById('noteBox'); x.focus(); x.value = t; x.dispatchEvent(new Event('input', { bubbles: true })); }, after);
    await p.evaluate(() => document.getElementById('noteBox').blur());
    await b.waitForFunction(text => document.querySelector('#noteBox').value === text, after, { timeout: 20000 });
    assert.equal((await read(b)).stored, after);
    console.log('PASS a focused clean note follows storage and an untouched blur cannot undo another tab’s save');
  });
})().catch(e => { console.error(e); process.exitCode = 1; });
