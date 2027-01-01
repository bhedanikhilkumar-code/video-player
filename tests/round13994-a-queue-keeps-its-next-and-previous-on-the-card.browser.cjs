// GUARD-BUDGET: 75 s - one boot, a queue, a local file, a card press; then the same with a one-row queue.
// Round 13994 (lane 13): a queue's next and previous stay on the media card while the app can still step.
//
// Measured on the tip: with a two-row queue behind a playing local file the app registered play, pause and the three seeks and then
// REMOVED previoustrack and nexttrack, while its own next/previous chips were visible and enabled - so a lock screen had no way to
// reach the next track. The instrument here is the one that was settled: wrap navigator.mediaSession.setActionHandler AFTER boot and
// BEFORE anything loads, record every call in order, and read the last event per action. It is the app's own registration, not a
// guess about the browser.
const assert = require('node:assert/strict');
const path = require('node:path');

const WRAP = () => {
  window.__msLog = [];
  window.__ms = {};
  const ms = navigator.mediaSession;
  const orig = ms.setActionHandler.bind(ms);
  ms.setActionHandler = function (a, fn) { window.__msLog.push(a + (fn ? '+on' : '-off')); if (fn) window.__ms[a] = fn; else delete window.__ms[a]; return orig(a, fn); };
};

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const last = () => p.evaluate(() => {
    const out = {};
    (window.__msLog || []).forEach((e) => { const m = /^(.+)([+-])(on|off)$/.exec(e); if (m) out[m[1]] = m[2] === '+' ? 'on' : 'off'; });
    return out;
  });
  const card = () => p.evaluate(() => {
    const m = navigator.mediaSession.metadata;
    const v = document.getElementById('lpVideo');
    return { title: m ? m.title : null, t: v ? Math.round(v.currentTime * 10) / 10 : null };
  });

  // ---- case 1: two rows behind a local file - the card must offer next and previous
  await p.evaluate(() => localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [
    { id: 'dQw4w9WgXcQ', title: 'Track one' },
    { id: 'aaaaaaaaaaa', title: 'Track two' },
  ] })));
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1800);
  await p.evaluate(WRAP);
  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.videoWidth > 0; },null,  { timeout: 20000 });
  await p.evaluate(async () => { const v = document.getElementById('lpVideo'); try { await v.play(); } catch (e) {} });
  await p.waitForTimeout(1500);
  const two = await last();
  const before = await card();

  // the card's own next, called the way the OS calls it
  await p.evaluate(() => { try { window.__ms.nexttrack && window.__ms.nexttrack(); } catch (e) { window.__e1 = String(e).slice(0, 80); } });
  await p.waitForTimeout(2500);
  const after = await card();

  // ---- case 2: one row behind a local file - the card must offer neither
  await p.evaluate(() => localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'Only one' }] })));
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1800);
  await p.evaluate(WRAP);
  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9248-black-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.videoWidth > 0; },null,  { timeout: 20000 });
  await p.evaluate(async () => { const v = document.getElementById('lpVideo'); try { await v.play(); } catch (e) {} });
  await p.waitForTimeout(1500);
  const one = await last();

  console.log('two rows ' + JSON.stringify(two) + '\nbefore ' + JSON.stringify(before) + '\nafter next ' + JSON.stringify(after) +
              '\none row ' + JSON.stringify(one));

  assert.equal(two.previoustrack, 'on', 'a two-row queue keeps previous on the card: ' + JSON.stringify(two));
  assert.equal(two.nexttrack, 'on', 'a two-row queue keeps next on the card: ' + JSON.stringify(two));
  assert.equal(two.play, 'on', 'and play is still there: ' + JSON.stringify(two));
  assert.equal(two.seekto, 'on', 'and seek is still there: ' + JSON.stringify(two));

  // The queue moved: the card now names a row of the queue rather than the local file. The position is not asserted here because
  // the queue's rows are links and this harness has no network, so the element keeps the file it had - that would measure the
  // network, not the app. What is claimed is that pressing the card's next actually stepped the app's queue.
  assert.notEqual(after.title, before.title, 'the card\'s next moved the queue: ' + JSON.stringify(before) + ' -> ' + JSON.stringify(after));
  assert.ok(['Track one', 'Track two'].indexOf(after.title) >= 0, 'and the card now names a queue row: ' + JSON.stringify(after));

  assert.equal(one.nexttrack, 'off', 'a one-row queue offers no next: ' + JSON.stringify(one));
  assert.equal(one.previoustrack, 'off', 'a one-row queue offers no previous: ' + JSON.stringify(one));
  assert.deepEqual(errors, []);
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
