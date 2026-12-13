// Round 8385 (worker 4): the header changed shape at narrow widths, so the two states that depend on it are measured.
//
// The header actions row wraps now instead of scrolling sideways (round 8384). Two states could quietly undo that:
//   - car mode, which puts a full-screen stage over the page. The stage has to keep covering the screen, the header row
//     underneath still must not scroll sideways, and closing the stage through its own button still returns focus to the
//     button that opened it.
//   - the longer labels. At 200% font (a 32px default) the Hindi and Gujarati header chips are far wider than the
//     English ones, and a single chip wider than the row would overflow it on its own. Each language is loaded and
//     measured at a 320px layout: the row must not scroll sideways, every chip must be inside the viewport, every label
//     must stay on one line, and the header must stay under 40% of the screen.
//
// Car mode is entered by clicking its own button, not by adding its class: a synthetic entry point measures a state
// nobody sees (see the standing rule in tests/w4-measure.cjs).
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const cdp = await p.context().newCDPSession(p);

  async function load(width, lang, size) {
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: size, fixed: Math.round(size * 0.8125) } });
    await p.setViewportSize({ width, height: 800 });
    await p.evaluate((l) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true, theme: 'light' }));
    }, lang);
    await p.goto(origin + '?cb=r8385' + width + lang + size, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(900);
  }

  const header = () => p.evaluate(() => {
    const row = document.querySelector('.head-actions');
    const head = document.querySelector('.site-head');
    const vw = window.innerWidth;
    const chips = [...row.querySelectorAll('.chip')].filter((c) => c.getBoundingClientRect().width > 1);
    const lines = (c) => {
      const tn = [...c.childNodes].find((n) => n.nodeType === 3 && n.nodeValue.trim());
      if (!tn) return 1;
      const r = document.createRange();
      r.selectNodeContents(tn);
      return r.getClientRects().length;
    };
    return {
      rowSw: row.scrollWidth, rowCw: row.clientWidth,
      headH: Math.round(head.getBoundingClientRect().height), vh: window.innerHeight,
      past: chips.filter((c) => c.getBoundingClientRect().right > vw + 1).map((c) => c.id),
      multiline: chips.filter((c) => lines(c) > 1).map((c) => c.id),
      widest: chips.map((c) => c.id + ' ' + Math.round(c.getBoundingClientRect().width) + 'px').join(', '),
      labels: chips.map((c) => c.id + ' "' + (c.textContent || '').trim().slice(0, 24) + '"').join(' | '),
    };
  });

  for (const lang of ['hi', 'gu']) {
    await load(320, lang, 32);
    const m = await header();
    console.log('  320px, 200% font, ' + lang + ': row ' + m.rowSw + ' content in ' + m.rowCw + ', header ' + m.headH +
      ' of ' + m.vh + 'px (' + Math.round((m.headH / m.vh) * 100) + '%), widest ' + m.widest);
    console.log('    ' + m.labels);
    assert.ok(m.rowSw <= m.rowCw + 2, 'at 200% font in ' + lang + ' the header actions row must not scroll sideways (' +
      m.rowSw + ' content in a ' + m.rowCw + ' box)');
    assert.deepStrictEqual(m.past, [], 'at 200% font in ' + lang + ' every header chip must be inside the viewport');
    assert.deepStrictEqual(m.multiline, [], 'at 200% font in ' + lang + ' no chip label may wrap onto a second line');
    assert.ok(m.headH <= m.vh * 0.4, 'at 200% font in ' + lang + ' the header must stay under 40% of the screen (' +
      m.headH + 'px of ' + m.vh + 'px)');
  }

  // ---- car mode, entered through its own button ----
  await load(320, 'en', 16);
  await p.click('#carBtn287');
  await p.waitForSelector('#vpCar287', { state: 'visible' });
  await p.waitForTimeout(700);
  const car = await p.evaluate(() => {
    const ov = document.getElementById('vpCar287');
    const r = ov.getBoundingClientRect();
    const row = document.querySelector('.head-actions');
    return { ovW: Math.round(r.width), ovH: Math.round(r.height), vw: window.innerWidth, vh: window.innerHeight,
      rowSw: row.scrollWidth, rowCw: row.clientWidth,
      headH: Math.round(document.querySelector('.site-head').getBoundingClientRect().height),
      pressed: document.getElementById('carBtn287').getAttribute('aria-pressed') };
  });
  console.log('  car mode on at 320px: stage ' + car.ovW + 'x' + car.ovH + ' of ' + car.vw + 'x' + car.vh +
    ', header row ' + car.rowSw + ' in ' + car.rowCw + ', header ' + car.headH + 'px, aria-pressed=' + car.pressed);
  assert.equal(car.pressed, 'true', 'the car mode button says it is on');
  assert.ok(car.ovW >= car.vw - 1 && car.ovH >= car.vh - 1, 'the car stage covers the screen (' + car.ovW + 'x' + car.ovH +
    ' of ' + car.vw + 'x' + car.vh + ')');
  assert.ok(car.rowSw <= car.rowCw + 2, 'the header row does not scroll sideways while car mode is on (' + car.rowSw +
    ' content in a ' + car.rowCw + ' box)');

  await p.click('#vpCar287 .car-exit');
  await p.waitForTimeout(700);
  const after = await header();
  const focus = await p.evaluate(() => (document.activeElement && document.activeElement.id) || '');
  console.log('  car mode off: header row ' + after.rowSw + ' in ' + after.rowCw + ', focus back on ' + focus);
  assert.ok(after.rowSw <= after.rowCw + 2, 'the header row does not scroll sideways after car mode closes (' +
    after.rowSw + ' content in a ' + after.rowCw + ' box)');
  assert.equal(focus, 'carBtn287', 'closing the stage returns focus to the button that opened it');

  await cdp.send('Page.setFontSizes', { fontSizes: { standard: 16, fixed: 13 } }).catch(() => {});
  console.log('PASS: the header holds in car mode and at 200% font in Hindi and Gujarati - no sideways scroll, every chip ' +
    'inside the viewport on one line, the header under 40% of the screen, and the car stage still covers it');
});
