// Round 8376 (worker 4): every visible control keeps a hit area of at least 24 by 24.
//
// WCAG 2.5.8 (Target Size, Minimum, AA in 2.2) asks for 24x24 CSS pixels, and unlike the app's own 44px line it is a floor
// rather than a preference: below it a control is not reliably hittable with a thumb. The app's 44px rule is met by width
// on most rows and missed by height (78 buttons and 30 selects measure 40px tall with the setting off), which is a
// judgement call for the design; 24 is not a judgement call.
//
// Measured on the tree this guard was written on: 154 visible controls have a hit area under 44x44, and 0 of them fall
// under 24 in either dimension. The 44px figure is not asserted here - it is a preference the lane has argued about in
// other rounds, and a guard that fails on a deliberate 40px row would be a guard nobody could keep green. What is asserted
// is the floor, with a negative control that injects a 16px button and requires the collector to catch it.
//
// Round 8443 (worker 4): the same floor on the page a person is on while a video plays. This sweep, like every other
// sweep in this lane, measured the boot page only. With a source open 285 more controls become visible, and the
// transport and the dock are the controls a thumb reaches for, so the collector now runs a second time with a source
// opened through the app's own file input, and that pass carries its own negative control. The first control it found
// there was the file player's seek slider, a 324x16 target with the pointerdown on the bar itself.
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p, origin, openSource }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'light' }));
  });
  await p.goto(origin + '?cb=r8376', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(700);
  await p.evaluate(() => {
    document.documentElement.classList.add('low-fx');
    document.documentElement.style.scrollBehavior = 'auto';
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    document.querySelectorAll('.sec-collapsed').forEach((s) => s.classList.remove('sec-collapsed'));
  });
  await p.waitForTimeout(600);

  await p.evaluate(() => {
    window.__r8376Collect = function () {
      const SEL = 'button,a[href],input:not([type=hidden]),select,textarea,[role="button"],[tabindex="0"]';
      const rendered = (e) => {
        if (e.closest('[hidden]')) return false;
        if (typeof e.checkVisibility === 'function' && !e.checkVisibility()) return false;
        return e.getClientRects().length > 0;
      };
      const visible = (e) => {
        let op = 1, node = e;
        while (node && node !== document.documentElement) { op = Math.min(op, parseFloat(getComputedStyle(node).opacity)); node = node.parentElement; }
        return op >= 0.9;
      };
      const small = [];
      const keys = [];
      let checked = 0;
      for (const e of document.querySelectorAll(SEL)) {
        if (!rendered(e) || !visible(e)) continue;
        const r = e.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        checked += 1;
        keys.push(e.id ? e.tagName.toLowerCase() + '#' + e.id : e.tagName.toLowerCase() +
          (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''));
        // The hit area a finger gets is the label that wraps the control when there is one, not the 24px box inside it.
        const lab = e.closest('label');
        const hit = lab ? lab.getBoundingClientRect() : r;
        if (hit.width >= 24 && hit.height >= 24) continue;
        let path = e.tagName.toLowerCase();
        if (e.id) path += '#' + e.id;
        else if (e.className && typeof e.className === 'string') path += '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.');
        small.push(path + ' hit ' + Math.round(hit.width) + 'x' + Math.round(hit.height));
      }
      return { checked, small, keys };
    };
  });

  const live = await p.evaluate(() => window.__r8376Collect());
  console.log('  checked ' + live.checked + ' visible controls, ' + live.small.length + ' under 24x24');
  for (const s of live.small.slice(0, 12)) console.log('    SMALL ' + s);
  assert.ok(live.checked > 50, 'the collector found fewer than fifty visible controls, so it is not measuring the page');
  assert.deepStrictEqual(live.small, [],
    'no visible control may have a hit area under 24x24, which is the WCAG 2.5.8 floor and not a preference');

  // Negative control: a 16x16 button must be reported by the same collector, or the pass above proves nothing.
  const armed = await p.evaluate(() => {
    const b = document.createElement('button');
    b.id = 'r8376Probe';
    b.textContent = 'x';
    b.style.cssText = 'position:fixed;left:8px;top:8px;width:16px;height:16px;padding:0;border:0';
    document.body.appendChild(b);
    const out = window.__r8376Collect().small.filter((s) => s.indexOf('r8376Probe') >= 0);
    b.remove();
    return out;
  });
  console.log('  negative control: ' + JSON.stringify(armed));
  assert.deepStrictEqual(armed, ['button#r8376Probe hit 16x16'],
    'the collector must report an injected 16x16 button, otherwise it cannot see a small target');

  // The same floor with a video open. The loaded page is not the boot page: the transport, the dock and the controls
  // that only exist once a source is open were never in the count above.
  await openSource();
  await p.waitForTimeout(1500);
  // Round 549's lesson, from the duration work: a state a paint sets is only there once that paint has run, and a
  // measurement taken before it reads the boot page again under a loaded name. Close files is disabled in the markup
  // and enabled by the load path, so it is the witness that the loaded state arrived; the reason it carried while it
  // was disabled has to be gone by then as well.
  const arrived = await p.evaluate(() => {
    const c = document.getElementById('lpClose');
    return { disabled: !!c.disabled, said: (c.getAttribute('aria-describedby') || '') };
  });
  assert.equal(arrived.disabled, false,
    'the load path must have enabled Close files before this pass measures, otherwise it is measuring the boot page again');
  assert.equal(arrived.said, '', 'Close files is enabled, so it must not still point at a reason for being disabled, got "' + arrived.said + '"');
  const loaded = await p.evaluate(() => window.__r8376Collect());
  const fresh = loaded.keys.filter((k) => live.keys.indexOf(k) < 0);
  console.log('  with a source open: checked ' + loaded.checked + ' visible controls, ' + fresh.length +
    ' of them not on the boot page, ' + loaded.small.length + ' under 24x24');
  for (const s of loaded.small.slice(0, 12)) console.log('    SMALL ' + s);
  assert.ok(fresh.length > 0,
    'opening a source must bring controls the boot page did not have, otherwise this pass measures the same page twice');
  assert.deepStrictEqual(loaded.small, [],
    'with a video open no visible control may have a hit area under 24x24 either: the transport and the dock are what a thumb reaches for');

  // And the negative control again in that state, so a collector that went blind once the dock was on screen cannot pass.
  const armedLoaded = await p.evaluate(() => {
    const b = document.createElement('button');
    b.id = 'r8443Probe';
    b.textContent = 'x';
    b.style.cssText = 'position:fixed;left:8px;top:8px;width:16px;height:16px;padding:0;border:0';
    document.body.appendChild(b);
    const out = window.__r8376Collect().small.filter((s) => s.indexOf('r8443Probe') >= 0);
    b.remove();
    return out;
  });
  console.log('  negative control with a source open: ' + JSON.stringify(armedLoaded));
  assert.deepStrictEqual(armedLoaded, ['button#r8443Probe hit 16x16'],
    'with a video open the collector must still report an injected 16x16 button');

  // Round 8444 (worker 4): a third state, and a different control. The local player's loop A/B handles are role=slider,
  // tabindex=0, and they only exist once a loop pair is set - so the two passes above cannot see them, however wide
  // they are. They were 16px wide. The pair is set through the app's own buttons, not by writing to its state.
  await p.evaluate(() => { document.getElementById('lpSetA').click(); });
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    v.currentTime = Math.max(0.4, (window.lpVideo.duration || 2) / 2);
  });
  await p.waitForTimeout(400);
  await p.evaluate(() => { document.getElementById('lpSetB').click(); });
  await p.waitForTimeout(900);
  const looped = await p.evaluate(() => window.__r8376Collect());
  const handles = looped.keys.filter((k) => k === 'div#lpLoopAHandle7587' || k === 'div#lpLoopBHandle7587');
  console.log('  with a loop set: checked ' + looped.checked + ' visible controls, handles in the count: ' +
    handles.join(', ') + ', ' + looped.small.length + ' under 24x24');
  for (const s of looped.small.slice(0, 12)) console.log('    SMALL ' + s);
  assert.equal(handles.length, 2,
    'both loop handles must be in the count once a loop pair is set, otherwise this pass measures a bar without them');
  assert.deepStrictEqual(looped.small, [],
    'with a loop set the two drag handles must clear 24x24 as well: they are the controls a thumb drags along the bar');

  console.log('PASS: every visible control keeps a hit area of at least 24x24, with nothing open, with a video ' +
    'loaded, and with a loop pair set, and an injected 16px button proves the measurement can see one');
});
