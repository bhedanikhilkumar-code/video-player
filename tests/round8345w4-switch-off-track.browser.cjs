// Round 8345 (worker 4): the light-theme switch track was 1.18:1 against its own thumb, so the control's position -
// which is the only thing that carries its state - could not be seen. Measured, not guessed: the thumb is a 22px
// ::before filled linear-gradient(#ffffff, #e9e9f2) and the track was linear-gradient(rgba(125,125,140,.30),
// rgba(125,125,140,.16)) over the white card, so both ends of the off state landed within 20 grey levels of each
// other. The 0 2px 7px shadow that was meant to separate them is soft: its darkest painted pixel measured 197,197,202
// against a 225,225,228 track, which is 1.34:1 - not a boundary either.
//
// Numbers at the time of writing, mode colour of the thumb region vs the track region of the same row, both themes:
//   light off  thumb 243,243,248  track 225,225,228  = 1.18:1   <- the defect this round fixes
//   light on   thumb 244,244,248  track  58,138,119  = 3.74:1
//   dark  off  thumb 225,225,233  track  56,54,63    = 9.14:1
//   dark  on   thumb 225,225,233  track  58,138,119  = 3.18:1
// 3:1 is the WCAG 1.4.11 floor for the parts of a control that identify it. In a two-state switch the thumb against
// the track is that part: the track alone says nothing about which state the control is in.
//
// EXEMPT, do not re-report: #clipAudio277, #clipMerge586, #mediaQueueAuto347 and #mediaResumeOn347 measured 1.53:1 in
// the dark theme between the painted box (59,59,59) and the card (31,26,29). They are exempt under WCAG 1.4.11's
// user-agent-appearance note, and that was proven rather than assumed: their computed appearance is "auto", and an
// inline background:magenta and an inline border:2px solid magenta both left the painted pixel at 59,59,59 - the UA
// draws these boxes and ignores the author's background and border, so their appearance is not author-modified. The
// author's background declaration on them is inert: .lp-workbench input sets background:var(--chipbg), which computes
// to #2a2427 there but never paints.
const assert = require('node:assert');

const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const ratio = (a, b) => { const la = lum(a), lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); };

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const fx = require('./vp-fixtures.cjs');
  const { decodePNG } = require('./w4-measure.cjs');

  // Mode colour of a region. A single pixel can land on the gradient's midpoint or an antialiased edge, so the region
  // is counted and the most common colour wins; the regions are chosen to sit wholly inside the thumb or the track.
  const mode = (img, x0, y0, x1, y1) => {
    const seen = {}; let best = null, bestN = 0;
    for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) {
      if (x < 0 || y < 0 || x >= img.w || y >= img.h) continue;
      const v = img.px(x, y); const k = v.join(',');
      seen[k] = (seen[k] || 0) + 1;
      if (seen[k] > bestN) { bestN = seen[k]; best = v; }
    }
    return best;
  };

  const inView = async (sel) => {
    for (let i = 0; i < 3; i++) {
      await p.evaluate((s) => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center', behavior: 'instant' }); }, sel);
      await p.waitForTimeout(300);
      const b = await p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect();
        return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), vw: innerWidth, vh: innerHeight }; }, sel);
      if (b && b.y > 4 && b.y + b.h < b.vh - 4 && b.x > 2 && b.x + b.w < b.vw - 2) return b;
    }
    return null;
  };

  const state = async (sel, want) => {
    const cur = await p.evaluate((s) => document.querySelector(s).checked, sel);
    if (cur !== (want === 'on')) { await p.evaluate((s) => document.querySelector(s).click(), sel); await p.waitForTimeout(340); }
    const b = await inView(sel);
    assert.ok(b, sel + ': could not bring the switch into view to measure it');
    const img = decodePNG(await p.screenshot({ animations: 'disabled' }));
    const y0 = b.y + 8, y1 = b.y + b.h - 8;
    const thumb = want === 'off' ? mode(img, b.x + 4, y0, b.x + 21, y1) : mode(img, b.x + b.w - 21, y0, b.x + b.w - 4, y1);
    const track = want === 'off' ? mode(img, b.x + b.w - 11, y0, b.x + b.w - 4, y1) : mode(img, b.x + 4, y0, b.x + 12, y1);
    assert.ok(thumb && track, sel + ' (' + want + '): sampled region fell outside the screenshot');
    return { thumb, track, r: Math.round(ratio(thumb, track) * 100) / 100 };
  };

  const rows = [];
  for (const theme of ['light', 'dark']) {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate((t) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: t })); }, theme);
    await p.goto(origin + '?cb=r8345' + theme, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(600);
    await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
    await p.waitForTimeout(1400);
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.documentElement.classList.add('low-fx');
      document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(500);
    for (const id of ['#switchSpeak431', '#dlBulkMp3']) {
      for (const want of ['off', 'on']) {
        const m = await state(id, want);
        rows.push({ theme, id, want, ...m });
      }
    }
  }

  const show = (r) => r.theme + ' ' + r.want + ' ' + r.id + ' thumb ' + r.thumb.join(',') + ' track ' + r.track.join(',') + ' = ' + r.r.toFixed(2) + ':1';
  const bad = rows.filter((r) => r.r < 3);
  for (const r of rows) console.log('  ' + (r.r < 3 ? 'FAIL' : 'ok  ') + ' ' + show(r));
  assert.deepStrictEqual(bad.map(show), [], 'switch thumb must stay at or above 3:1 against its track in both states and themes');
  console.log('PASS round 8345: switch thumb vs track >= 3:1 in both themes and both states - ' + rows.map((r) => r.theme + '/' + r.want + ' ' + r.r.toFixed(2)).join(', '));
  process.exit(0);
}).catch((e) => { console.error(e && e.message); process.exit(1); });
