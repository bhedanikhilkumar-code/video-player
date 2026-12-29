// Round 9108: does each gesture change the state it claims?
//
// This is a wiring harness, not a feel harness. A synthetic gesture proves the handler runs, not that a thumb's
// gesture feels right, so each check asks one question per gesture: after this, did the state the gesture claims
// to change actually change? A handler that never fires is a real defect and it is invisible to every size,
// anchoring and rotation check this lane has run.
//
// Gestures in this lane:
//   long-press on a library row -> the row's action sheet opens, and Cancel closes it with the library untouched
//   fullscreen                  -> the control enters full screen or says it cannot; never nothing
//   safe areas                  -> the surfaces this lane anchors to the bottom edge declare the bottom inset
//
// Two gestures named in the brief are not in this app at all: there is no swipe-to-dismiss on a row and no pull
// gesture anywhere in index.html (no touchstart/pointerdown handler implements either outside the local player's
// own swipe pad and the dock's drag, both other lanes'). So there is nothing to wire and nothing to assert - the
// absence is reported rather than papered over with a synthetic gesture against a handler that does not exist.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, errors }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const rows = [];

  // ---- long-press: the sheet opens, Cancel closes it, the library is untouched ----
  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [{ id: 'dQw4w9WgXcQ', title: 'A video title' }], favs: [], queue: [], later: [] }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(700);
  const libBefore = await p.evaluate(() => localStorage.getItem('vp-library.v1'));
  const opened = await p.evaluate(async () => {
    const row = document.querySelector('.lib-item[data-vid]') || document.querySelector('[data-vid]');
    if (!row) return 'no row';
    // the event a device's long press produces, which is what the app listens for
    row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
    await new Promise(r => setTimeout(r, 500));
    return !!document.querySelector('.lpa-sheet281');
  });
  assert.equal(opened, true, 'long-press opens the row\'s action sheet (' + opened + ')');
  const closed = await p.evaluate(async () => {
    const s = document.querySelector('.lpa-sheet281');
    const cancel = [].slice.call(s.querySelectorAll('button')).pop();
    cancel.click();
    await new Promise(r => setTimeout(r, 500));
    return { gone: !document.querySelector('.lpa-sheet281'), cancelText: (cancel.textContent || '').trim() };
  });
  assert.equal(closed.gone, true, 'and its Cancel closes it ("' + closed.cancelText + '")');
  const libAfter = await p.evaluate(() => localStorage.getItem('vp-library.v1'));
  assert.equal(libAfter, libBefore, 'the library is unchanged by opening and cancelling the sheet');
  rows.push('long-press: sheet opened, Cancel closed it, vp-library.v1 byte-identical');

  // ---- fullscreen: the control either enters it or says it cannot ----
  const fs = await p.evaluate(async () => {
    const btn = document.getElementById('fsBtn');
    if (!btn || btn.hidden) return { noControl: true };
    const toastBefore = (document.getElementById('vpToast') || {}).textContent || '';
    btn.click();
    await new Promise(r => setTimeout(r, 900));
    const toastEl = document.getElementById('vpToast');
    const toastAfter = toastEl ? (toastEl.textContent || '') : '';
    return { noControl: false, inFull: !!document.fullscreenElement, toastBefore: toastBefore.trim(), toastAfter: toastAfter.trim(), toastShown: toastEl ? getComputedStyle(toastEl).opacity : '0' };
  });
  assert.equal(fs.noControl, false, 'the full-screen control is there');
  const said = /full screen/i.test(fs.toastAfter) && fs.toastAfter !== fs.toastBefore;
  assert.ok(fs.inFull || said, 'tapping full screen enters it or says it cannot - it is never nothing (' + JSON.stringify(fs) + ')');
  if (fs.inFull) {
    const out = await p.evaluate(async () => { await document.exitFullscreen().catch(() => {}); await new Promise(r => setTimeout(r, 500)); return !!document.fullscreenElement; });
    assert.equal(out, false, 'and leaving full screen clears the state');
    rows.push('fullscreen: entered (document.fullscreenElement set) and left cleanly');
  } else {
    rows.push('fullscreen: the browser refused, and the page said so ("' + fs.toastAfter.slice(0, 40) + '")');
  }

  // ---- safe areas: the surfaces this lane anchors to the bottom declare the inset ----
  const insets = await p.evaluate(() => {
    const wanted = ['#sleepPill', '#vpToast', '.rate-after281'];
    const found = {};
    for (const sheet of [].slice.call(document.styleSheets)) {
      let rules;
      try { rules = sheet.cssRules; } catch (e) { continue; }
      for (const r of [].slice.call(rules || [])) {
        const text = r.cssText || '';
        for (const w of wanted) {
          if (text.indexOf(w) < 0) continue;
          if (/bottom\s*:[^;}]*env\(\s*safe-area-inset-bottom/.test(text)) found[w] = true;
        }
      }
    }
    return { wanted: wanted, found: found };
  });
  for (const w of insets.wanted) {
    assert.ok(insets.found[w], w + ' anchors to the bottom edge with env(safe-area-inset-bottom) declared');
  }
  rows.push('safe areas: ' + insets.wanted.join(', ') + ' each declare env(safe-area-inset-bottom)');

  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS each gesture changes the state it claims\n  ' + rows.join('\n  ') +
    '\n  not in this app, so not asserted: swipe-to-dismiss on a row, and any pull gesture');
});
