// Round 14453 (w12): an untouched note box must never write an older note.
const path = require('node:path');
const assert = require('node:assert/strict');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.resolve(__dirname, '..'));
const vid = 'ccccccccccc';
const old = 'First saved note';
const fresh = 'New note saved in tab B';
const ready = async q => {
  await q.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await q.evaluate(() => { for (const d of document.querySelectorAll('details')) d.open = true; const c = document.querySelector('#controls'); c.hidden = false; c.style.display = 'flex'; });
  await q.locator('#queueList .lib-open').first().evaluate(b => b.click());
  await q.waitForFunction(() => !document.querySelector('#noteBox').disabled);
};
const read = q => q.evaluate(id => ({
  value: document.querySelector('#noteBox').value,
  active: document.activeElement === document.querySelector('#noteBox'),
  stored: JSON.parse(localStorage.getItem('vp-notes.v1') || '{}')[id],
  status: document.querySelector('#noteStatus').textContent,
  events: window.noteEvents || []
}), vid);
(async () => {
  await harness(async ({ p, c, origin }) => {
    await fake.install(p);
    await p.evaluate(({ vid, old }) => {
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
      localStorage.setItem('vp-notes.v1', JSON.stringify({ [vid]: old }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: vid, title: 'Gamma' }], hist: [], favs: [], later: [] }));
    }, { vid, old });
    await p.reload({ waitUntil: 'domcontentloaded' }); await ready(p);
    const b = await c.newPage(); await fake.install(b); await b.goto(origin, { waitUntil: 'domcontentloaded' }); await ready(b);
    await p.evaluate(() => { window.noteEvents = []; window.addEventListener('storage', e => { if (e.isTrusted && e.key === 'vp-notes.v1') window.noteEvents.push(e.newValue); }); });
    await p.locator('#noteBox').focus();
    assert.equal((await read(p)).value, old);
    await b.locator('#noteBox').fill(fresh);
    await p.waitForFunction(() => window.noteEvents.length > 0, null, { timeout: 8000 });
    const whileFocused = await read(p);
    assert.equal(whileFocused.active, true, 'A is still focused but did not type');
    assert.equal(whileFocused.stored, fresh, 'B saved its edit and A received the real storage event');
    await p.locator('#noteBox').blur();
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
    await p.locator('#noteBox').fill(after);
    await p.locator('#noteBox').blur();
    await b.waitForFunction(text => document.querySelector('#noteBox').value === text, after, { timeout: 8000 });
    assert.equal((await read(b)).stored, after);
    console.log('PASS a focused clean note follows storage and an untouched blur cannot undo another tab’s save');
  });
})().catch(e => { console.error(e); process.exitCode = 1; });
