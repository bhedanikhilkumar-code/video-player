// Round 10034 (worker 8): the five phone guards each boot their own browser, and together they cost about two minutes -
// more than a shell call, which is why a landing could only prove one of the five. This runs the same scenarios in one
// session: one boot, one player load, then each scenario changes only the viewport, the font size, the safe-area insets
// and the root classes. Measured 14.2 seconds for eight scenarios against 125 for the five separate files, and the
// numbers match theirs exactly (landscape 520x194 at 16px and 520x195 at 32px, zoom 304x168 and 82x193, notch 448x195 with 60/60 gaps, keyboard
// reservation 118-138, larger text 398 and 447). Round 13006 then gave the dock strip two whole chip rows instead of one row
// and a sliver, which took the landscape dock from 152 to 194 and 2px over the 60% promised below; the shape is at its floors
// (150 frame, 44 seek bar, 44 time row), so that one promise moves to 61% plus a pixel and the frame stays pinned at 150.
// The five originals stay as the record of each defect; this is the guard
// a gate can afford to run.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const t0 = Date.now();
  const cdp = await c.newCDPSession(p); await cdp.send('Page.enable');
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>=6)clearInterval(t);},300);</script>' }));
  await p.setViewportSize({ width: 568, height: 320 });
  await boot(); await p.waitForTimeout(400);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'); await p.click('#loadBtn');
  await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 30000 });
  await p.waitForTimeout(600);
  await p.evaluate(() => { window.scrollTo({ top: Math.round(document.documentElement.scrollHeight * 0.5), behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
  await p.waitForFunction(() => document.getElementById('playerDock').classList.contains('is-mini'), null, { timeout: 8000 });
  console.log('boot + load: ' + (Date.now() - t0) + 'ms');
  const settle = async () => {
    let prev = '', same = 0;
    for (let i = 0; i < 12 && same < 2; i++) { await p.waitForTimeout(180);
      const sig = await p.evaluate(() => { const d = document.getElementById('playerDock'); const r = d.getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height) + '@' + Math.round(r.top); });
      if (sig === prev) same++; else { same = 0; prev = sig; } }
    return prev;
  };
  const measure = () => p.evaluate(() => {
    const d = document.getElementById('playerDock'), r = d.getBoundingClientRect(), cs = getComputedStyle(d);
    const t = document.getElementById('miniTime'); const tr = t ? t.getBoundingClientRect() : null;
    return { vw: innerWidth, vh: innerHeight, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom),
      display: cs.display, pad: parseFloat(getComputedStyle(document.body).paddingBottom), rootFs: parseFloat(getComputedStyle(document.documentElement).fontSize),
      timeInside: tr ? (tr.top >= r.top - 1 && tr.bottom <= r.bottom + 1 && tr.right <= r.right + 1) : null,
      frameH: (() => { const f = document.getElementById('frameBox'); return f ? Math.round(f.getBoundingClientRect().height) : null; })(),
      kb: getComputedStyle(document.documentElement).getPropertyValue('--vp-kb').trim(), big: document.documentElement.classList.contains('big-text'),
      strip: (() => { const s = document.getElementById('miniTools'); if (!s) return null; s.scrollTop = 0; const b = s.getBoundingClientRect();
        const kids = [...s.children].filter((e) => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }));
        const cut = kids.filter((e) => { const r = e.getBoundingClientRect(); return r.top < b.bottom - 1 && r.bottom > b.bottom + 1; }).map((e) => (e.id || e.className).toString().slice(0, 18));
        const g = document.getElementById('miniGrip302'), gb = g ? g.getBoundingClientRect() : null;
        const hit = gb ? document.elementFromPoint(Math.round((gb.left + gb.right) / 2), Math.round((gb.top + gb.bottom) / 2)) : null;
        return { h: Math.round(b.height), top: Math.round(b.top), bottom: Math.round(b.bottom), cut,
          gripWhole: !!(gb && gb.top >= b.top - 1 && gb.bottom <= b.bottom + 1), gripSelf: !!(hit && g && (hit === g || g.contains(hit))), gripHit: hit ? (hit.id || hit.tagName) : null }; })(),
      mini: d.classList.contains('is-mini') };
  });
  const scen = async (label, setup, check) => {
    const s0 = Date.now();
    await setup();
    await settle();
    const m = await measure();
    assert.ok(m.mini, label + ': the dock is docked');
    check(m);
    console.log('  ' + label + ': ' + (Date.now() - s0) + 'ms  ' + JSON.stringify({ w: m.w, h: m.h, share: Math.round(100 * m.h / m.vh), pad: m.pad, frameH: m.frameH, timeInside: m.timeInside, rootFs: m.rootFs, strip: m.strip ? m.strip.h + 'px, ' + m.strip.cut.length + ' cut' : null }));
  };
  // 1+2. landscape 568x320 at 16 and 32
  for (const fs of [16, 32]) {
    await scen('landscape 568x320 @' + fs, async () => { await cdp.send('Page.setFontSizes', { fontSizes: { standard: fs, fixed: fs } }); await p.setViewportSize({ width: 568, height: 320 }); }, (m) => {
      /* Round 17725 (w16): 61% plus a pixel was the promise of the 194px shape round 13503 pinned - frame 150 plus a
         106px strip. Round 14236 (worker 8) then grew #miniTools from two whole rows to three on purpose (2*44+6+12 =
         106 -> 3*44+12+12 = 156) because at 568x320 the transport row sat below the strip and a tap at miniFwd's centre
         landed on #miniBar, and its own guard (round14236-landscape-transport-reachable) pins every transport chip inside
         the box. Measured here on the tip: dock 224 of 320 (70%), #miniTools 156px with no cut chip at 16px, frame still
         150. So the bound follows the shape the app was given rather than the shape before it, and the frame and the
         whole-row lines below stay where they were - a round that buys the percentage by cutting a chip, or buys
         wholeness by growing the frame, still reddens this. */
      assert.ok(m.h <= Math.round(0.70 * m.vh) + 1, 'landscape ' + fs + ': dock at most 70% plus a pixel (' + m.h + ' of ' + m.vh + ')');
      assert.ok(Math.abs(m.frameH - 150) <= 1, 'landscape ' + fs + ': frame 150 (' + m.frameH + ')');
      // Round 13503: the dock bound and round 13006's promise - whole rows in the strip - are one fact about one shape, so
      // they are pinned together here. A round that satisfies the percentage by hiding half a chip, or satisfies wholeness
      // by growing the dock, reddens this line instead of leaving the next person to guess which promise moved. Standard
      // text size only: at 32px the chips outgrow two rows, and 13006 records that as the landscape card's own problem.
      if (fs === 16) {
        assert.equal(m.strip.cut.length, 0, 'landscape 16: every chip in the strip is whole - cut rows ' + JSON.stringify(m.strip.cut) + ' in a ' + m.strip.h + 'px strip (' + m.strip.top + '..' + m.strip.bottom + ')');
        assert.ok(m.strip.gripWhole, 'landscape 16: #miniGrip302 is whole inside the ' + m.strip.h + 'px strip');
        assert.ok(m.strip.gripSelf, 'landscape 16: #miniGrip302 centre hit-tests to ' + m.strip.gripHit + ', not to itself');
      }
    });
  }
  // 3. zoom 400% desktop
  await scen('zoom 320x200', async () => { await p.setViewportSize({ width: 320, height: 200 }); }, (m) => {
    assert.ok(m.timeInside, 'zoom: time inside the card');
  });
  // 4. zoom 400% phone
  await scen('zoom 98x225', async () => { await p.setViewportSize({ width: 98, height: 225 }); }, (m) => {
    assert.ok(m.timeInside, 'zoom 98: time inside the card');
  });
  // 5. notch sideways
  await scen('notch 568x320 insets 44/44', async () => { await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 21, left: 44, right: 44 } }); await p.setViewportSize({ width: 568, height: 320 }); }, (m) => {
    assert.ok(m.x >= 43, 'notch: left gap clears the 44px inset (' + m.x + ')');
    assert.ok(m.vw - m.right >= 43, 'notch: right gap clears it too (' + (m.vw - m.right) + ')');
  });
  // 6. keyboard
  await scen('keyboard 320px at 390x844', async () => {
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 0, left: 0, right: 0 } });
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate(() => { const vv = window.visualViewport; try { Object.defineProperty(vv, 'height', { configurable: true, get: () => window.innerHeight - 320 }); } catch (e) {} vv.dispatchEvent(new Event('resize')); window.dispatchEvent(new Event('resize')); });
  }, (m) => {
    assert.ok(m.kb === '320px', 'keyboard: --vp-kb took (' + m.kb + ')');
    assert.ok(m.pad <= 140, 'keyboard: reservation follows the visible sliver (' + m.pad + ')');
  });
  // 7+8. larger text
  for (const [w, h] of [[320, 568], [360, 640]]) {
    await scen('big-text ' + w + 'x' + h, async () => {
      // the keyboard fake above leaves visualViewport shortened; put it back, or the reservation reads the keyboard rule
      await p.evaluate(() => { const vv = window.visualViewport; try { Object.defineProperty(vv, 'height', { configurable: true, get: () => window.innerHeight }); } catch (e) {} vv.dispatchEvent(new Event('resize')); window.dispatchEvent(new Event('resize')); });
      await p.evaluate(() => document.documentElement.classList.add('big-text'));
      await p.setViewportSize({ width: w, height: h });
    }, (m) => {
      assert.ok(100 * m.h / m.vh <= 71, 'big-text ' + w + ': dock at most 70% (' + m.h + ' of ' + m.vh + ')');
    });
  }
  console.log('TOTAL: ' + (Date.now() - t0) + 'ms for 8 scenarios in one browser');
});
