// GUARD-BUDGET: 120 s - two boots (568x200 landscape with larger text, and 320x480 portrait) at about 13 s each, twice
// over for the fine and the coarse-pointer pass.
// Round 13867 (worker 8): on the shortest landscape screen the car stage's stack is taller than the viewport.
// Measured on 2026-12-24: at 568x200 with larger text the stage's content is 220px against a 200px viewport - the title
// sits at y -10..14 and the exit button at y 162..210, so the title loses its first line off the top and the exit button
// its last 10px off the bottom. Tightening the stage's own padding and gap moved its box from 218 to 214 and moved the
// content nowhere, and the play button going 64 -> 52 would still leave 8px over: the stack cannot fit at that height
// without a control under the 44px floor or a row gone. Main's decision: the title gives way, the controls do not - the
// title is either one ellipsized line that does not cover the strip, or it is absent, and never a half-clipped glyph.
//
// This guard holds the three properties and the portrait case, not any pixel offset: a person must be able to read every
// control, press every control, and never see a cut glyph in the title.
const fx = require('./vp-fixtures.cjs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, origin }) => {
  const CONTROLS = '.car-prev, .car-back, .car-play, .car-fwd, .car-next, .car-exit';

  const read = () => p.evaluate((c) => {
    const ov = document.getElementById('vpCar287');
    const vw = window.innerWidth, vh = window.innerHeight;
    const glyphs = (e) => {
      const walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT, null);
      const rects = [];
      let n;
      while ((n = walker.nextNode())) {
        if (!n.nodeValue || !n.nodeValue.trim()) continue;
        const rg = document.createRange();
        rg.selectNodeContents(n);
        for (const q of rg.getClientRects()) if (q.width > 0.5 && q.height > 0.5) rects.push({ top: q.top, bottom: q.bottom, left: q.left, right: q.right });
      }
      const lines = [];
      for (const q of rects.sort((a, b) => a.top - b.top)) {
        const hit = lines.find((l) => Math.abs(l.top - q.top) <= 2);
        if (hit) { hit.bottom = Math.max(hit.bottom, q.bottom); hit.left = Math.min(hit.left, q.left); hit.right = Math.max(hit.right, q.right); }
        else lines.push({ top: q.top, bottom: q.bottom, left: q.left, right: q.right });
      }
      const g = lines.reduce((a, l) => ({ top: Math.min(a.top, l.top), bottom: Math.max(a.bottom, l.bottom), left: Math.min(a.left, l.left), right: Math.max(a.right, l.right) }), { top: 1e9, bottom: -1e9, left: 1e9, right: -1e9 });
      return { lines, g };
    };
    // the visible screen is the clipping box that matters here: the stage is fixed inset:0, so its box is the viewport
    const outside = (r) => r.top < -0.5 || r.bottom > vh + 0.5 || r.left < -0.5 || r.right > vw + 0.5;
    const controls = [...ov.querySelectorAll(c)].map((e) => {
      const b = e.getBoundingClientRect();
      const { lines, g } = glyphs(e);
      return { cls: (e.className || '').toString().split(' ').filter((x) => x.startsWith('car-')).join('.'),
        w: Math.round(b.width), h: Math.round(b.height), lines: lines.length,
        outside: lines.length ? outside(g) : false, boxOutside: outside(b) };
    });
    const t = ov.querySelector('.car-title');
    const st = ov.querySelector('.car-play');
    let title = { present: false };
    if (t) {
      const cs = getComputedStyle(t);
      const b = t.getBoundingClientRect();
      const { lines, g } = glyphs(t);
      const sb = st.getBoundingClientRect();
      const ox = Math.min(b.right, sb.right) - Math.max(b.left, sb.left);
      const oy = Math.min(b.bottom, sb.bottom) - Math.max(b.top, sb.top);
      title = {
        present: cs.display !== 'none' && b.width > 0 && b.height > 0,
        lines: lines.length, glyphsOutside: lines.length ? outside(g) : false,
        boxOutside: outside(b),
        overlapsStrip: (ox > 2 && oy > 2),
        clamp: cs.webkitLineClamp, ellipsis: cs.textOverflow,
      };
    }
    return { vw, vh, controls, title, errors: null };
  }, CONTROLS);

  const open = async (w, h, bigText, lang) => {
    await p.setViewportSize({ width: w, height: h });
    await p.evaluate(({ b, l }) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true, bigText: b }));
    }, { b: bigText, l: lang });
    await p.goto(origin + '?cb=r13867', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1500);
    await p.evaluate(() => { const b = document.getElementById('carBtn287'); b.scrollIntoView({ block: 'center', behavior: 'instant' }); b.focus(); b.click(); });
    await p.waitForTimeout(800);
    let last = null, same = 0;
    for (let i = 0; i < 8 && same < 4; i++) {
      const m = await read();
      const k = JSON.stringify(m);
      if (k === last) same++; else { same = 0; last = k; }
      if (same < 4) await p.waitForTimeout(220);
    }
    return JSON.parse(last);
  };

  // 1. the shortest landscape screen, larger text on: nothing clipped, nothing under 44, the title clean or gone
  const short = await open(568, 200, true, 'hi');
  for (const c of short.controls) {
    assert.ok(!c.boxOutside && !c.outside, '568x200 larger text: ' + c.cls + ' is not fully on the screen');
    assert.ok(c.w >= 44 && c.h >= 44, '568x200 larger text: ' + c.cls + ' is ' + c.w + 'x' + c.h + ', under the 44px tap target');
  }
  if (short.title.present) {
    assert.ok(short.title.lines <= 1, '568x200 larger text: the title takes ' + short.title.lines + ' lines on a screen with room for one');
    assert.ok(!short.title.glyphsOutside && !short.title.boxOutside, '568x200 larger text: the title is clipped by the screen edge - a cut glyph is worse than no title');
    assert.ok(!short.title.overlapsStrip, '568x200 larger text: the title covers the transport strip');
  }
  const titleState = short.title.present ? 'one ellipsized line, clear of the strip' : 'absent';

  // 2. portrait must be untouched by the rule that fixes the landscape case
  const portrait = await open(320, 480, true, 'hi');
  for (const c of portrait.controls) {
    assert.ok(c.w >= 44 && c.h >= 44, '320x480 larger text: ' + c.cls + ' is ' + c.w + 'x' + c.h + ', under the 44px tap target');
    assert.ok(!c.outside, '320x480 larger text: ' + c.cls + ' is not fully on the screen');
  }
  assert.ok(portrait.title.present, '320x480 larger text: the title is gone in portrait, which the short-landscape rule must not touch');
  assert.ok(portrait.title.lines >= 1 && !portrait.title.glyphsOutside, '320x480 larger text: the title is clipped in portrait');

  console.log('PASS on the shortest landscape screen (568x200 with larger text) every car control is fully on screen and at ' +
    'least 44px, and the title is ' + titleState + '; in portrait (320x480) the title is still there and nothing shrank (' +
    short.controls.length + ' controls checked at 568x200, ' + portrait.controls.length + ' at 320x480)');
});
