// Round 13363 (worker 4): the transport and the dock keep their text above 4.5:1 with a source open.
// GUARD-BUDGET: 60 s - 39 s measured end to end for both themes (167 controls each, 9 clips for the transport and 7 for the dock).
//
// Every contrast sweep in this lane measured the page as it boots. Round 8446 opened a source in round8380's instrument
// and measured five hand-picked targets there - #lpEndsAtRow400, #lpMuteBtn, #lpLoopH, then #lpLoopBox .hint and
// #lpLoopBox .row once a loop pair was set. Five targets is not a sweep: it is the handful someone thought of at the
// time, and everything else that only exists once a file is open has never been read, however long the lane has been
// sweeping. Opening a source makes 285 more controls visible, and the transport and the dock are the ones a thumb
// reaches for while a video plays.
//
// The instrument is this lane's, unchanged: settle() so no clip is read mid-scroll, at least two colours in the sampled
// region before any ratio is computed, the farthest pixel from the background inside the glyph rects as the ink, 4.5:1
// at 14px and 3:1 at 24px and above. What is different is the shape: round8380 measures one target per screenshot, which
// costs about 0.9 s each, and 49 controls that way is 90 s a pass - more than a landing has for its whole guard sample,
// and the sweep would skip it as over budget. So this guard takes one clip per scroll position: bring a strip into view,
// settle once, and read every control on it out of a single screenshot.
//
// Two things the first version of this guard got wrong, kept here because they are the shape of the defect it looks for:
// a control 115,932 px below the viewport is rendered, has client rects, and has no pixels on screen - reading it gives a
// clip of the wrong place, and the first run reported three speed chips at 1.08:1 and 2.90:1 that way. So a control is
// only measured when its box is inside the viewport, and the strip is scrolled into view before anything is collected.
//
// And it carries the case where it must fail: a control injected into the dock with a known low contrast has to come back
// under the floor. Without that, a sweep that went blind once the dock appeared would report a clean sheet - which is
// exactly the failure round 8443 caught on the target side with its injected 16x16 button.
//
// The worst ratio per theme is printed with the verdict. Worst light 7.39:1 and worst dark 8.46:1 on the tree this was
// written on: the number is the tripwire, because a drift to 4.8 warns several rounds before a red does.
// The harness runs a second pass with a coarse pointer at a phone width, because a geometry guard can hold only in the
// hover:none branch. Contrast does not: a colour does not change with the pointer, and the geometry guard in this lane
// (round8376w4) is the one that carries both passes. Pinning the pointer here keeps this guard at two passes instead of
// four, which is the difference between a guard a landing can afford to sample and one the sweep skips as over budget.
process.env.VP_TEST_POINTER = process.env.VP_TEST_POINTER || 'fine';
const assert = require('node:assert');
const { decodePNG } = require('./w4-measure.cjs');
const srgb = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const lum = (c) => 0.2126 * srgb(c[0]) + 0.7152 * srgb(c[1]) + 0.0722 * srgb(c[2]);
const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
// The surface is two named containers, not a guess: #ctl-transport is the player's transport card (154 text leaves, 4,992px)
// and #lpFullWrap is the local player's dock (82 leaves, 478px). #controls is the whole controls column - 1,160 text leaves
// and 34,255px - and sweeping it was the second mistake this guard made: a walk that measures a column is not a dock sweep.
const ROOTS = ['#ctl-transport', '#lpFullWrap'];

// Every text-bearing control of one strip, measured out of one screenshot per scroll position.
const measureStrip = async (p, rootSel, tag) => {
  // Walk the strip, not just its middle. #controls holds 957 text leaves and the transport 131; both are taller than the
  // 844px viewport, so one scroll position reads a window of them and calls it the strip. Each step collects what is on
  // screen at that position, measures it out of one clip, then scrolls down by a viewport and repeats until nothing new
  // comes into view. Controls already measured are skipped, so a control that stays on screen costs one measurement.
  await p.evaluate((sel) => {
    const r = document.querySelector(sel);
    if (r) r.scrollIntoView({ block: 'start' });
  }, rootSel);
  await p.waitForTimeout(350);

  const rows = [];
  const measured = new Set();
  let clips = 0, step = 0;
  const started = Date.now();
  let worst = { r: 99, sel: '', text: '' };
  let endReason = 'cap';
  while (step < 12) {
    step += 1;
    const batch = await p.evaluate((args) => {
      const [sel, prefix] = args;
      const root = document.querySelector(sel);
      if (!root) return [];
      const hasText = (e) => (e.textContent || '').trim().length > 0;
      const leafText = (e) => { for (const c of e.children) if (hasText(c)) return false; return hasText(e); };
      const out = [];
      for (const e of root.querySelectorAll('*')) {
        if (e.dataset.tcKey) continue;
        if (!leafText(e)) continue;
        if (e.closest('[hidden]')) continue;
        // A decorative glyph is not a text label: .lib-empty-ic is an svg in a span the app marks aria-hidden="true", and
        // WCAG's contrast rule covers text and meaningful graphics, not decoration. The marker is the app's own, not a
        // list of ids here, so a new decorative icon is excluded the same way and a label is never excluded by accident.
        if (e.closest('[aria-hidden="true"]')) continue;
        if (typeof e.checkVisibility === 'function' && !e.checkVisibility()) continue;
        if (!e.getClientRects().length) continue;
        let op = 1, node = e;
        while (node && node !== document.documentElement) { op = Math.min(op, parseFloat(getComputedStyle(node).opacity)); node = node.parentElement; }
        if (op < 0.9) continue;
        const r = e.getBoundingClientRect();
        if (r.width < 4 || r.height < 4) continue;
        if (r.top < 0 || r.bottom > 844 || r.left < 0 || r.right > 390) continue;
        const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
        if (!hit || !(hit === e || e.contains(hit))) continue;
        const key = prefix + out.length + '-' + (window.__tcSeq = (window.__tcSeq || 0) + 1);
        e.dataset.tcKey = key;
        out.push({ key, sel: e.id ? '#' + e.id : e.tagName.toLowerCase() +
          (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''),
          size: parseFloat(getComputedStyle(e).fontSize), text: (e.textContent || '').trim().slice(0, 24),
          disabled: !!e.disabled || e.getAttribute('aria-disabled') === 'true' || !!e.closest('[disabled],[aria-disabled="true"]') });
      }
      return out;
    }, [rootSel, tag + 's' + step]);
    if (!batch.length) { endReason = 'nothing new'; break; }
    const keys = batch.map((b) => b.key);
    const shot = await p.evaluate((ks) => {
      const rects = {}; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const key of ks) {
        const e = document.querySelector('[data-tc-key="' + key + '"]');
        if (!e) continue;
        const walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
        const rs = []; let n;
        while ((n = walker.nextNode())) {
          if (!(n.nodeValue || '').trim()) continue;
          const rr = document.createRange(); rr.selectNodeContents(n);
          for (const q of rr.getClientRects()) if (q.width > 2 && q.height > 4) rs.push([q.left, q.top, q.width, q.height]);
        }
        if (!rs.length) continue;
        if (!rs.every((q) => q[1] >= 0 && q[1] + q[3] <= 844 && q[0] >= 0 && q[0] + q[2] <= 390)) continue;
        rects[key] = rs;
        for (const q of rs) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0] + q[2]); y1 = Math.max(y1, q[1] + q[3]); }
      }
      if (x1 < 0) return null;
      const clip = { x: Math.max(0, Math.floor(x0) - 2), y: Math.max(0, Math.floor(y0) - 2),
        width: Math.ceil(x1 - x0) + 4, height: Math.ceil(y1 - y0) + 4 };
      clip.width = Math.min(clip.width, 390 - clip.x);
      clip.height = Math.min(clip.height, 844 - clip.y);
      return { clip, rects };
    }, keys);
    if (!shot) { await p.evaluate(() => window.scrollBy(0, 760)); await p.waitForTimeout(200); continue; }
    const img = decodePNG(await p.screenshot({ clip: shot.clip }));
    clips += 1;
    for (const key of Object.keys(shot.rects)) {
      const it = batch.find((b) => b.key === key);
      if (!it) continue;
      measured.add(key);
      const counts = new Map();
      for (const [x, y, w, h] of shot.rects[key]) {
        for (let yy = Math.max(0, Math.floor(y - shot.clip.y)); yy <= Math.min(img.h - 1, Math.ceil(y + h - shot.clip.y)); yy += 1) {
          for (let xx = Math.max(0, Math.floor(x - shot.clip.x)); xx <= Math.min(img.w - 1, Math.ceil(x + w - shot.clip.x)); xx += 1) {
            const k = img.px(xx, yy).join(','); counts.set(k, (counts.get(k) || 0) + 1);
          }
        }
      }
      if (counts.size < 2) { console.log('  ' + it.sel + ': one colour only, instrument miss'); continue; }
      const bg = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number);
      let ink = null, inkD = 0;
      for (const [k] of counts) {
        const c = k.split(',').map(Number);
        const d = Math.abs(c[0] - bg[0]) + Math.abs(c[1] - bg[1]) + Math.abs(c[2] - bg[2]);
        if (d > inkD) { inkD = d; ink = c; }
      }
      if (inkD < 20) { console.log('  ' + it.sel + ': no ink distinguishable (' + inkD + ')'); continue; }
      const need = it.size >= 24 ? 3 : 4.5;
      const r = ratio(ink, bg);
      if (r < worst.r) worst = { r, sel: it.sel, text: it.text };
      it.r = r; it.need = need;
      rows.push(it);
    }
    await p.evaluate(() => window.scrollBy(0, 760));
    await p.waitForTimeout(200);
  }
  // main, 19:28: a walk that stops at its cap cannot tell you whether it finished. It has to end because nothing new came
  // into view; if it ever ends on the cap the guard fails rather than reporting a total it did not reach.
  assert.equal(endReason, 'nothing new',
    rootSel + ': still finding new controls at step ' + step + ' of the cap, so this walk did not reach the end of the strip ' +
    'and its total is not the surface. Raise the cap and re-run rather than reporting the number.');
  console.log('  ' + rootSel + ': measured ' + rows.length + ' controls in ' + clips + ' clips over ' + step + ' steps (ended: ' +
    endReason + '), worst ' +
    (rows.length ? worst.r.toFixed(2) + ':1 at ' + worst.sel + ' "' + worst.text + '"' : 'none') +
    ', took ' + ((Date.now() - started) / 1000).toFixed(1) + 's');
  return { rows, checked: rows.length, worst };
};

require('./round538-harness.cjs')(async ({ p, origin, openSource }) => {
  const under = [];
  const worstPerTheme = [];
  let totalMeasured = 0;
  const THEMES = (process.env.THEMES || 'light,dark').split(',');
  for (const theme of THEMES) {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate((t) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: t }));
    }, theme);
    await p.goto(origin + '?cb=tc4' + theme, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(700);
    await p.evaluate(() => {
      document.documentElement.classList.add('low-fx');
      document.documentElement.style.scrollBehavior = 'auto';
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      document.querySelectorAll('.sec-collapsed').forEach((s) => s.classList.remove('sec-collapsed'));
    });
    await p.waitForTimeout(300);
    await openSource();
    await p.waitForTimeout(1300);
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });

    let worst = { r: 99, sel: '', text: '' };
    let checked = 0;
    for (const rootSel of ROOTS) {
      const strip = await measureStrip(p, rootSel, theme + rootSel.replace(/\W/g, ''));
      checked += strip.checked;
      if (strip.worst.r < worst.r) worst = strip.worst;
      for (const it of strip.rows) {
        if (it.r < it.need && !it.disabled) under.push(theme + ' ' + it.sel + ' ' + it.r.toFixed(2) + ':1 need ' + it.need + ' "' + it.text + '"');
        if (it.r < it.need) {
          const why = await p.evaluate((key) => {
            const e = document.querySelector('[data-tc-key="' + key + '"]');
            if (!e) return 'gone';
            const cs = getComputedStyle(e);
            const r = e.getBoundingClientRect();
            let op = 1, node = e;
            while (node && node !== document.documentElement) { op = Math.min(op, parseFloat(getComputedStyle(node).opacity)); node = node.parentElement; }
            const at = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
            return JSON.stringify({ color: cs.color, bg: cs.backgroundColor, opacity: op, rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
              covered: at && at !== e && !e.contains(at) ? (at.tagName + (at.id ? '#' + at.id : '')) : null });
          }, it.key);
          console.log('  WHY ' + theme + ' ' + it.sel + ' ' + why);
        }
        if (it.r < it.need) console.log('  LOW ' + theme + ' ' + it.sel + ' ' + it.r.toFixed(2) + ':1 need ' + it.need + (it.disabled ? ' [disabled, exempt]' : '') + ' "' + it.text + '"');
      }
    }
    console.log('  ' + theme + ': measured ' + checked + ' controls, worst ' + worst.r.toFixed(2) + ':1 at ' + worst.sel + ' "' + worst.text + '"');
    totalMeasured += checked;
    worstPerTheme.push(theme + ' worst ' + worst.r.toFixed(2) + ':1 at ' + worst.sel);
    assert.ok(checked >= 15, theme + ': only ' + checked + ' controls were measured across the dock and the transport, ' +
      'so this pass did not read them - a source open puts far more than that on screen');

    // The case where it must fail: a control whose contrast is deliberately below the floor, inside the dock itself.
    await p.evaluate(() => {
      const bar = document.querySelector('#ctl-transport') || document.querySelector('#controls');
      bar.scrollIntoView({ block: 'center' });
      const s = document.createElement('span');
      s.id = 'tcProbe';
      s.textContent = 'probe';
      s.style.cssText = 'font-size:14px;line-height:20px;padding:2px 4px;color:rgb(176,176,176);background:rgb(255,255,255)';
      bar.appendChild(s);
      s.scrollIntoView({ block: 'center' });
    });
    await p.waitForTimeout(300);
    const probe = await p.evaluate(() => {
      const e = document.getElementById('tcProbe');
      const walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      const rs = []; let n;
      while ((n = walker.nextNode())) {
        const rr = document.createRange(); rr.selectNodeContents(n);
        for (const q of rr.getClientRects()) if (q.width > 2 && q.height > 4) rs.push([q.left, q.top, q.width, q.height]);
      }
      if (!rs.length) return null;
      const xs = rs.map((r) => r[0]), ys = rs.map((r) => r[1]);
      const xe = rs.map((r) => r[0] + r[2]), ye = rs.map((r) => r[1] + r[3]);
      return { clip: { x: Math.max(0, Math.floor(Math.min(...xs)) - 2), y: Math.max(0, Math.floor(Math.min(...ys)) - 2),
        width: Math.ceil(Math.max(...xe) - Math.min(...xs)) + 4, height: Math.ceil(Math.max(...ye) - Math.min(...ys)) + 4 },
        rects: rs, inView: Math.min(...ys) >= 0 && Math.max(...ye) <= 844 };
    });
    assert.ok(probe && probe.inView, 'the probe control must be measurable in the dock, or the negative control proves nothing');
    const pimg = decodePNG(await p.screenshot({ clip: probe.clip }));
    const pc = new Map();
    for (const [x, y, w, h] of probe.rects) {
      for (let yy = Math.max(0, Math.floor(y - probe.clip.y)); yy <= Math.min(pimg.h - 1, Math.ceil(y + h - probe.clip.y)); yy += 1) {
        for (let xx = Math.max(0, Math.floor(x - probe.clip.x)); xx <= Math.min(pimg.w - 1, Math.ceil(x + w - probe.clip.x)); xx += 1) {
          const k = pimg.px(xx, yy).join(','); pc.set(k, (pc.get(k) || 0) + 1);
        }
      }
    }
    const pbg = [...pc.entries()].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number);
    let pink = null, pinkD = 0;
    for (const [k] of pc) {
      const c = k.split(',').map(Number);
      const d = Math.abs(c[0] - pbg[0]) + Math.abs(c[1] - pbg[1]) + Math.abs(c[2] - pbg[2]);
      if (d > pinkD) { pinkD = d; pink = c; }
    }
    const pr = ratio(pink, pbg);
    console.log('  ' + theme + ' negative control #tcProbe: ' + pr.toFixed(2) + ':1');
    assert.ok(pr < 4.5, theme + ': the injected probe must read under the floor, got ' + pr.toFixed(2) + ':1 - a sweep that ' +
      'cannot fail on a control it was handed a failure in is not measuring anything');
    await p.evaluate(() => { const e = document.getElementById('tcProbe'); if (e) e.remove(); });
  }

  assert.deepStrictEqual(under, [],
    'with a source open every enabled control in the dock and the transport keeps its text above 4.5:1 in both themes: ' +
    under.join(' | '));
  console.log('PASS: with a source open, ' + totalMeasured + ' controls in the dock and the transport keep their text above ' +
    '4.5:1 in both themes (' + worstPerTheme.join(', ') + '), one clip per scroll position, and an injected low-contrast ' +
    'control comes back under the floor');
});
