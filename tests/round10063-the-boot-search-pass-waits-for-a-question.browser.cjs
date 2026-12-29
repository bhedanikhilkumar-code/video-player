// Round 10063 (w15): the boot search pass walked every row to hide nothing.
//
// applyLibSearch() ran at boot and again on every repaint, with an empty box and the scope on "all" - walking every row
// in every list to set visibility it was already at, and 658 ms of round 10062's boot profile at 10,000 favourites.
// Nothing a person can see depends on that pass: the lists are drawn visible, each header carries its own count, and the
// summary line is empty.
//
// Row 1 is the guard: at boot, with nothing asked, the lists are fully drawn and visible and the summary is empty.
// Row 2 is the other half - the first word in the box runs the pass and filters as before, summary and all.
// Row 3 is the way back: clearing the box restores every row.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 60000, t: 0, dur: 600 }));

harness(async ({ p, boot }) => {
  await p.evaluate((data) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(200, 'h'), favs: mkRows(300, 'f'), later: mkRows(50, 'l'), queue: mkRows(50, 'q') });
  await boot();

  const look = () => p.evaluate(() => {
    const rows = [...document.querySelectorAll('#histList .lib-item')];
    return {
      drawn: rows.length,
      visible: rows.filter((e) => e.offsetParent !== null).length,
      msg: (document.getElementById('libSearchMsg') || {}).textContent,
      favDrawn: document.querySelectorAll('#favList .lib-item').length,
      favVisible: [...document.querySelectorAll('#favList .lib-item')].filter((e) => e.offsetParent !== null).length,
    };
  });

  // Row 1: nothing asked, so nothing hidden and nothing said - and the pass itself has not run.
  const guard = await p.evaluate(() => ({ ran: window.__vpLibSearchOn10063 === true, deferred: window.__vpLibDirty10063 === true }));
  assert.strictEqual(guard.ran, false, 'the boot search pass ran before anything asked it to: ' + JSON.stringify(guard));
  assert.strictEqual(guard.deferred, true, 'the boot search pass was not deferred at all (this is the base behaviour): ' + JSON.stringify(guard));
  const boot1 = await look();
  assert.strictEqual(boot1.drawn, 200, 'the history list was not drawn at boot: ' + JSON.stringify(boot1));
  assert.strictEqual(boot1.visible, boot1.drawn, 'rows were hidden at boot with an empty box: ' + JSON.stringify(boot1));
  assert.strictEqual(boot1.favVisible, boot1.favDrawn, 'favourite rows were hidden at boot: ' + JSON.stringify(boot1));
  assert.strictEqual(boot1.msg, '', 'the summary said something at boot with an empty box: ' + JSON.stringify(boot1.msg));

  // Row 2: the first word runs the pass.
  const typed = await p.evaluate(async () => {
    const s = document.getElementById('libSearch');
    s.value = 'Video 199';
    s.dispatchEvent(new Event('input', { bubbles: true }));
    for (let i = 0; i < 200; i++) { if ((document.getElementById('libSearchMsg') || {}).textContent) break; await new Promise((r) => setTimeout(r, 25)); }
    const rows = [...document.querySelectorAll('#histList .lib-item')];
    return { drawn: rows.length, visible: rows.filter((e) => e.offsetParent !== null).length, msg: (document.getElementById('libSearchMsg') || {}).textContent };
  });
  assert.ok(typed.visible > 0 && typed.visible < typed.drawn, 'the search hid nothing after the boot pass was deferred: ' + JSON.stringify(typed));
  const afterTyping = await p.evaluate(() => window.__vpLibSearchOn10063 === true);
  assert.strictEqual(afterTyping, true, 'the deferred pass did not run when the box was used');
  assert.ok(/^Showing \d+ of \d+/.test(typed.msg || ''), 'the summary did not run when the box was used: ' + JSON.stringify(typed.msg));

  // Row 3: clearing brings everything back.
  const cleared = await p.evaluate(async () => {
    const s = document.getElementById('libSearch');
    s.value = '';
    s.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 400));
    const rows = [...document.querySelectorAll('#histList .lib-item')];
    return { drawn: rows.length, visible: rows.filter((e) => e.offsetParent !== null).length };
  });
  assert.strictEqual(cleared.visible, cleared.drawn, 'clearing the box did not restore every row: ' + JSON.stringify(cleared));

  console.log('PASS round10063: boot draws ' + boot1.drawn + ' history rows with none hidden and an empty summary; "Video 199" shows ' + typed.visible + ' of ' + typed.drawn + ' with "' + typed.msg + '"; clearing restores all ' + cleared.drawn);
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
