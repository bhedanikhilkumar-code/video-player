// Round 9113: the long-press action sheet is a flex column (display:flex; flex-direction:column; gap:8px) capped
// to the viewport since 9112, so the sheet itself was one scroller holding the title, the seven actions and
// Cancel. A capped flex column takes the room it lacks out of its children before it scrolls, and the title is the
// one child with no minimum: on a sideways phone the sheet is 354 tall for 414 of content, the title collapses to
// a 0px box with "Video 1" still inside it, and Cancel opens at 371..417 against a sheet ending at 372 - one pixel
// of the escape hatch on screen, its centre not hittable.
//
// Measured on merged main 42dbe770 at 844x390: title 0px, Cancel 1px visible and not hittable, sheet scrolling.
// Portrait 390x844 was fine (title 19px, Cancel 48px), so only the capped case was ever bitten.
//
// The actions now scroll in their own box: the title keeps its height above it, Cancel sits below it and never
// moves, and the sheet itself no longer scrolls. Below 200px of viewport height there is no arithmetic that fits a
// title, a Cancel and a 44px action into a sheet of vh-36 (at 160px the list would be 3px tall), so there the
// sheet is one scroller again and Cancel is reached at the end of its scroll - the backdrop tap closes the sheet
// at any size, so the escape hatch is never only the button.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, errors }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

  const open = async () => {
    await p.evaluate(() => {
      const row = document.querySelector('.lib-item[data-vid]') || document.querySelector('[data-vid]');
      const r = row.getBoundingClientRect();
      window.scrollTo({ top: window.scrollY + r.top - 150, behavior: 'instant' });
    });
    await p.waitForTimeout(450);
    await p.evaluate(() => {
      const row = document.querySelector('.lib-item[data-vid]') || document.querySelector('[data-vid]');
      row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
    });
    await p.waitForTimeout(850);
  };
  const read = () => p.evaluate(() => {
    const s = document.querySelector('.lpa-sheet281');
    if (!s) return { open: false };
    const sb = s.getBoundingClientRect();
    const t = s.querySelector('.lpa-title');
    const tb = t.getBoundingClientRect();
    const c = s.querySelector('.lpa-cancel');
    const cb = c.getBoundingClientRect();
    const acts = s.querySelector('.lpa-acts281') || s;
    const ab = acts.getBoundingClientRect();
    const hitOf = (el, r) => { const e = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)); return e ? (e === el || el.contains(e)) : false; };
    const inBand = (r) => r.top >= sb.top - 0.5 && r.bottom <= sb.bottom + 0.5;
    return {
      open: true, vw: innerWidth, vh: innerHeight,
      sheet: { t: Math.round(sb.top), b: Math.round(sb.bottom), h: Math.round(sb.height), sh: s.scrollHeight, ch: s.clientHeight, scrolls: s.scrollHeight > s.clientHeight + 1, top: Math.round(s.scrollTop) },
      title: { text: (t.textContent || ''), h: Math.round(tb.height), inBand: inBand(tb), hit: hitOf(t, tb) },
      acts: { t: Math.round(ab.top), b: Math.round(ab.bottom), h: Math.round(ab.height), sh: acts.scrollHeight, ch: acts.clientHeight, scrolls: acts.scrollHeight > acts.clientHeight + 1, top: Math.round(acts.scrollTop) },
      cancel: { t: Math.round(cb.top), b: Math.round(cb.bottom), h: Math.round(cb.height), inBand: inBand(cb), hit: hitOf(c, cb), x: Math.round(cb.left + cb.width / 2), y: Math.round(cb.top + cb.height / 2) },
      buttons: [].slice.call(s.querySelectorAll('button')).map((b) => { const r = b.getBoundingClientRect(); return { a: b.getAttribute('data-a') || (b.classList.contains('lpa-cancel') ? 'cancel' : '?'), h: Math.round(r.height), hit: hitOf(b, r) }; })
    };
  });

  // Every action reachable by scrolling the list itself: each one's centre lands on it when the list is scrolled
  // to it, and Cancel is not covering anything.
  const reachEach = () => p.evaluate(async () => {
    const s = document.querySelector('.lpa-sheet281');
    const acts = s.querySelector('.lpa-acts281') || s;
    const out = [];
    const btns = [].slice.call(acts.querySelectorAll('button'));
    for (const b of btns) {
      const br = b.getBoundingClientRect();
      const ar = acts.getBoundingClientRect();
      acts.scrollTop = Math.max(0, acts.scrollTop + (br.top - ar.top) - (ar.height - br.height) / 2);
      await new Promise((r) => requestAnimationFrame(r));
      const r2 = b.getBoundingClientRect();
      const hit = document.elementFromPoint(Math.round(r2.left + r2.width / 2), Math.round(r2.top + r2.height / 2));
      out.push({ a: b.getAttribute('data-a') || (b.classList.contains('lpa-cancel') ? 'cancel' : '?'), reachable: hit ? (hit === b || b.contains(hit)) : false, top: Math.round(r2.top) });
    }
    acts.scrollTop = 0;
    return out;
  });

  const frames = [[844, 390], [390, 844], [320, 160]];
  const rows = [];

  await p.setViewportSize({ width: 844, height: 390 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    const hist = [];
    for (let i = 0; i < 20; i++) hist.push({ id: 'dQw4w9WgXcQ', title: 'Video ' + (i + 1) });
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist, favs: [], queue: [], later: [] }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1500);

  const fontModes = [[16, '100%'], [32, '200%']];
  for (const [standard, fontLabel] of fontModes) {
    await cdp.send('Page.enable');
    await cdp.send('Page.setFontSizes', { fontSizes: { standard, fixed: Math.round(standard * 0.8) } });
    await p.waitForTimeout(350);
    for (const [w, h] of frames) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await open();
      const m = await read();
      const label = w + 'x' + h + ' at ' + fontLabel;
      assert.ok(m.open, label + ': the long-press sheet opened');
      assert.equal(m.vh, h, label + ': the viewport is ' + h + ' CSS px tall (' + m.vh + ')');
      assert.equal(m.buttons.length, 7, label + ': all seven actions are there (' + m.buttons.length + ')');
      for (const b of m.buttons) assert.ok(b.h >= 44, label + ': "' + b.a + '" clears 44px (' + b.h + ')');

      // the title keeps its own height and its text at every size
      assert.equal(m.title.text, 'Video 1', label + ': the sheet names the video (' + m.title.text + ')');
      assert.ok(m.title.h >= 16, label + ': the title keeps a real height (' + m.title.h + 'px)');
      assert.ok(m.title.inBand, label + ': the title is inside the sheet (' + JSON.stringify(m.title) + ')');

      if (h > 200) {
        // the sheet holds still and the list scrolls inside it, so Cancel cannot scroll away
        assert.equal(m.sheet.scrolls, false, label + ': the sheet itself does not scroll (' + m.sheet.sh + ' in ' + m.sheet.ch + ')');
        assert.ok(m.acts.scrolls || m.acts.sh <= m.acts.ch + 1, label + ': the action list either fits or scrolls inside the sheet (' + m.acts.sh + ' in ' + m.acts.ch + ')');
        assert.ok(m.cancel.inBand, label + ': Cancel is inside the sheet without scrolling it (' + JSON.stringify(m.cancel) + ', sheet ' + m.sheet.t + '..' + m.sheet.b + ')');
        assert.ok(m.cancel.hit, label + ': a press at the middle of Cancel lands on Cancel');
        const reach = await reachEach();
        for (const r of reach) assert.ok(r.reachable, label + ': "' + r.a + '" is reachable by scrolling the list (' + r.top + ')');
        assert.ok(m.buttons[0].hit, label + ': the first action is reachable at the top of the list, not covered by Cancel');
        // and Cancel works
        const before = await p.evaluate(() => localStorage.getItem('vp-library.v1'));
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: m.cancel.x, y: m.cancel.y }] });
        await p.waitForTimeout(70);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await p.waitForTimeout(600);
        assert.equal((await read()).open, false, label + ': tapping Cancel closes the sheet');
        assert.equal(await p.evaluate(() => localStorage.getItem('vp-library.v1')), before, label + ': Cancel changes nothing in the library');
      } else {
        // short viewport: one scroller, Cancel at the end of it, the title and the first action on screen at the top
        assert.ok(m.sheet.scrolls, label + ': on a ' + h + 'px screen the sheet itself scrolls (' + m.sheet.sh + ' in ' + m.sheet.ch + ')');
        assert.ok(m.buttons[0].hit, label + ': the first action is reachable at the top of the sheet');
        const cancelAtEnd = await p.evaluate(() => {
          const s = document.querySelector('.lpa-sheet281');
          s.scrollTop = s.scrollHeight;
          const c = s.querySelector('.lpa-cancel');
          const r = c.getBoundingClientRect();
          const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
          return { reachable: hit ? (hit === c || c.contains(hit)) : false, top: Math.round(r.top) };
        });
        assert.ok(cancelAtEnd.reachable, label + ': Cancel is reachable at the end of the sheet\'s scroll (' + cancelAtEnd.top + ')');
      }
      rows.push(label + ': title ' + m.title.h + 'px, sheet ' + (m.sheet.scrolls ? 'scrolls ' + m.sheet.sh + ' in ' + m.sheet.ch : 'fixed ' + m.sheet.ch) + ', list ' + (m.acts.scrolls ? 'scrolls ' + m.acts.sh + ' in ' + m.acts.ch : 'fits ' + m.acts.ch) + ', Cancel ' + m.cancel.t + '..' + m.cancel.b + (m.cancel.hit ? ' hittable' : ' off screen'));
    }
  }
  for (const r of rows) console.log('  ' + r);
  assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
});
