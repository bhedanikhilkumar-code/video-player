// Round 17000 (w11): one tap on a chapter's x removed it with no note and no undo, and when that chapter was the one the
// practice loop was set to, the loop kept running and the status line kept naming a chapter that was gone. Measured on the
// base: the loop set from "Loop this chapter 1:00", then its x - the row disappeared, the line still said "Looping chapter
// 1:00 - 4:00.", the toast was empty, and nothing offered the chapter back. The delete says so now, offers the undo, and a
// loop anchored on that chapter is released with the reason.
// GUARD-BUDGET: 150 s
// Run: NODE_PATH=/workspace/vp-test-tools/node_modules node tests/round17000-the-chapter-x-says-so.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
const LONG = path.resolve(__dirname, 'round16651-twelve-minutes.mp4');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const dismiss = async () => {
    await p.evaluate(() => { const b = document.querySelector('#lp360 .lp360-pick[data-lg="en"]'); if (b && b.getClientRects().length) b.click(); });
    await p.waitForTimeout(400);
  };
  // Round 17091 (w11): three reads of the note came after a fixed 900 ms sleep, so a loaded box could read the note
  // before the app had painted it and call a working chip broken. Each read now waits for the sentence the guard is about
  // to assert, on the app's own note, and the assertion still reports an empty note if the app never says it.
  const noteSays = (re) => p.waitForFunction((src) => new RegExp(src).test(((document.getElementById('vpToast') || {}).textContent || '')),
    re.source, { timeout: 8000 });
  const read = () => p.evaluate(() => {
    const store = (() => { try { return JSON.parse(localStorage.getItem('vp-chapters.v1') || '{}'); } catch (e) { return {}; } })();
    const lists = Object.keys(store).map((k) => (store[k] || []).length);
    return {
      toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
      undo: !!(document.querySelector('#vpToast .vp-undo')),
      session: ((document.getElementById('lpSessionMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
      loop: ((document.getElementById('lpLoopMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
      rows: [...document.querySelectorAll('#lpChList .ch-go')].map((x) => x.textContent.trim()),
      stored: lists.length ? Math.max(...lists) : 0,
      chips: [...document.querySelectorAll('#lpChList .ch-mini')].map((x) => x.getAttribute('aria-label') || ''),
    };
  });

  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await dismiss();
  await p.setInputFiles('#lpFile', [LONG]);
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.duration > 300; }, null, { timeout: 25000 });
  await p.waitForTimeout(600);
  await p.evaluate(() => { document.getElementById('lpChPasteText').value = '1:00 First\n4:00 Second'; document.getElementById('lpChPasteAdd').click(); });
  await p.waitForTimeout(700);

  // 1. The loop set from the chapter itself.
  await p.evaluate(() => { const m = [...document.querySelectorAll('#lpChList .ch-mini')].find((x) => (x.getAttribute('aria-label') || '').startsWith('Loop this chapter 1:00')); if (m) m.click(); });
  await p.waitForTimeout(700);
  const looped = await read();
  assert.match(looped.session, /Looping chapter 1:00 - 4:00\./, 'the loop chip sets the chapter loop - got ' + JSON.stringify(looped));
  assert.match(looped.loop, /A 1:00 \/ B 4:00/, 'A is the chapter start and B the next chapter - got ' + JSON.stringify(looped.loop));
  assert.match(looped.loop, /Loop active/, 'and the loop is running - got ' + JSON.stringify(looped.loop));

  // 2. Its x: the delete is said out loud, the loop is released with the reason, and the undo is offered.
  await p.evaluate(() => { const d = [...document.querySelectorAll('#lpChList .ch-mini')].find((x) => (x.getAttribute('aria-label') || '').startsWith('Delete chapter 1:00')); if (d) d.click(); });
  await noteSays(/Chapter 1:00 deleted/);
  const gone = await read();
  assert.deepEqual(gone.rows, ['4:00 · Second'], 'the chapter row is gone - got ' + JSON.stringify(gone.rows));
  assert.equal(gone.stored, 1, 'and the list holds the one chapter left - got ' + JSON.stringify(gone));
  assert.match(gone.toast, /Chapter 1:00 deleted/, 'the delete says so - got ' + JSON.stringify(gone.toast));
  assert.match(gone.toast, /loop was released too/, 'and names the loop it released - got ' + JSON.stringify(gone.toast));
  assert.ok(gone.undo, 'the undo is offered - got ' + JSON.stringify(gone.toast));
  assert.ok(!/Looping chapter 1:00/.test(gone.session), 'the status line does not name a chapter that is gone - got ' + JSON.stringify(gone.session));
  assert.match(gone.session, /Chapter loop off\./, 'it says the loop is off - got ' + JSON.stringify(gone.session));
  assert.ok(!/Loop active/.test(gone.loop), 'and the loop line does not claim a running loop - got ' + JSON.stringify(gone.loop));

  // 3. The undo puts the chapter and its loop back.
  await p.evaluate(() => { const u = document.querySelector('#vpToast .vp-undo'); if (u) u.click(); });
  await noteSays(/Chapter restored/);
  const back = await read();
  assert.deepEqual(back.rows, ['1:00 · First', '4:00 · Second'], 'the undo restores the chapter - got ' + JSON.stringify(back.rows));
  assert.equal(back.stored, 2, 'and the store holds it again - got ' + JSON.stringify(back));
  assert.match(back.session, /Looping chapter 1:00 - 4:00\./, 'and its loop comes back with it - got ' + JSON.stringify(back.session));
  assert.match(back.loop, /A 1:00 \/ B 4:00/, 'the loop line names the range again - got ' + JSON.stringify(back.loop));

  // 4. A chapter the loop is not on is deleted the same way, without claiming a loop was released.
  await p.evaluate(() => { const d = [...document.querySelectorAll('#lpChList .ch-mini')].find((x) => (x.getAttribute('aria-label') || '').startsWith('Delete chapter 4:00')); if (d) d.click(); });
  await noteSays(/Chapter 4:00 deleted/);
  const other = await read();
  assert.deepEqual(other.rows, ['1:00 · First'], 'the other chapter goes - got ' + JSON.stringify(other.rows));
  assert.match(other.toast, /Chapter 4:00 deleted/, 'and is named - got ' + JSON.stringify(other.toast));
  assert.ok(!/released/.test(other.toast), 'no loop was released, so the note does not say one was - got ' + JSON.stringify(other.toast));
  assert.match(other.session, /Looping chapter 1:00 - 4:00\./, 'the loop on the other chapter is untouched - got ' + JSON.stringify(other.session));
  assert.deepEqual(errors, []);
  console.log('round17000: the chapter x says so, offers the undo, and releases its loop');
});
