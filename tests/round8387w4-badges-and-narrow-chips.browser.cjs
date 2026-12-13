// Round 8387 (worker 4): the badge chips are 36px tall, and four controls are narrow because their labels are short.
//
// After the chip height floor (round 8386) the mobile lane's corrected sweep left two things on the tap-target axis:
// 13 badge chips at 36px tall - every one of them pressable, they toggle a badge on and off - and four controls that are
// 39-42px WIDE because their label is two or three characters: the stats card's month arrows and the "All" and "Off"
// chips in the library scope group and the auto-backup group. Height for the badges, width for the four, and the rows
// that hold them are checked for overflow at 320px so a wider pill cannot push a row over.
//
// Measured at 320px and 390px, with bigger text off and on:
//   1. every visible badge chip is at least 44px tall
//   2. the month arrows and the two short chips are at least 44x44
//   3. no row holding them pushes its content out of its own box
//   4. the wider Previous arrow still steps the month
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const cdp = await p.context().newCDPSession(p);

  async function load(width, size, big) {
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: size, fixed: Math.round(size * 0.8125) } });
    await p.setViewportSize({ width, height: 844 });
    await p.evaluate((b) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'light', bigText: b }));
    }, big);
    await p.goto(origin + '?cb=r8387' + width + size + (big ? 'b' : 'n'), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(1000);
    await p.evaluate(() => {
      document.documentElement.classList.add('low-fx');
      document.documentElement.style.scrollBehavior = 'auto';
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      const cal = document.getElementById('actCalCard');
      if (cal && !cal.open) { cal.open = true; cal.dispatchEvent(new Event('toggle')); }
    });
    await p.waitForTimeout(500);
  }

  const scan = () => p.evaluate(() => {
    const visible = (e) => {
      if (!e) return false;
      const r = e.getBoundingClientRect();
      return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden' && e.getClientRects().length > 0;
    };
    const box = (e) => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; };
    const badges = [...document.querySelectorAll('.badge-chip')].filter(visible);
    const shortBadges = badges.filter((e) => box(e).h < 43.5).map((e) => (e.textContent || '').trim().slice(0, 14) + ' ' + box(e).h + 'px');
    const byLabel = (host, label) => {
      const h = document.querySelector(host);
      if (!h) return null;
      return [...h.querySelectorAll('.chip')].find((c) => (c.textContent || '').trim() === label) || null;
    };
    const targets = [
      ['#acPrev', document.getElementById('acPrev')],
      ['#acNext', document.getElementById('acNext')],
      ['#libScope "All"', byLabel('#libScope', 'All')],
      ['#autoBkChips296 "Off"', byLabel('#autoBkChips296', 'Off')],
    ];
    const missing = targets.filter(([name, e]) => !visible(e)).map(([name]) => name);
    const small = targets.filter(([name, e]) => visible(e) && (box(e).w < 43.5 || box(e).h < 43.5))
      .map(([name, e]) => name + ' ' + box(e).w + 'x' + box(e).h);
    // the rows that actually hold these controls. #acGrid is a seven-column day grid, not one of them: it read 295 in a
    // 290 box at 390px on the tree this was written against, which was its own defect, and round 8388 fixed it.
    // tests/round8388w4-calendar-seven-columns.browser.cjs is the guard for that grid.
    const rows = [...document.querySelectorAll('.row, #libScope, #autoBkChips296, #statsBox')].filter((r) => visible(r));
    const overflowing = rows.filter((r) => r.scrollWidth > r.clientWidth + 2)
      .map((r) => (r.id || String(r.className).slice(0, 18)) + ' ' + r.scrollWidth + '>' + r.clientWidth);
    return { badgeN: badges.length, shortBadges, missing, small, overflowing,
      boxes: targets.filter(([, e]) => visible(e)).map(([name, e]) => name + ' ' + box(e).w + 'x' + box(e).h) };
  });

  for (const [width, size, big] of [[320, 16, false], [390, 16, false], [320, 32, false], [320, 16, true]]) {
    await load(width, size, big);
    const m = await scan();
    const where = 'at ' + width + 'px' + (size === 32 ? ' with a 32px default' : '') + (big ? ' with bigger text on' : '');
    console.log('  ' + where + ': ' + m.badgeN + ' badge chips, ' + m.shortBadges.length + ' under 44 tall, ' + m.missing.length +
      ' targets missing, ' + m.small.length + ' short targets, ' + m.overflowing.length + ' overflowing rows');
    console.log('    ' + m.boxes.join(' | '));
    if (m.shortBadges.length) console.log('    short badges: ' + JSON.stringify(m.shortBadges.slice(0, 6)));
    assert.ok(m.badgeN >= 10, where + ' expected the badge chips on the page, saw ' + m.badgeN);
    assert.deepStrictEqual(m.missing, [], where + ' these controls were not rendered, so measuring them would prove nothing');
    assert.deepStrictEqual(m.shortBadges, [], where + ' every badge chip must be at least 44px tall');
    assert.deepStrictEqual(m.small, [], where + ' the month arrows and the two short chips must be at least 44x44');
    assert.deepStrictEqual(m.overflowing, [], where + ' no row holding them may push its content out of its own box ' +
      JSON.stringify(m.overflowing));
  }

  // the wider arrow still does its job
  await load(320, 16, false);
  const step = await p.evaluate(async () => {
    const title = document.getElementById('acTitle');
    const before = (title.textContent || '').trim();
    document.getElementById('acPrev').click();
    await new Promise((r) => setTimeout(r, 400));
    return { before, after: (title.textContent || '').trim() };
  });
  console.log('  month step: "' + step.before + '" -> "' + step.after + '"');
  assert.notEqual(step.after, step.before, 'the wider Previous arrow still steps the month back');

  await cdp.send('Page.setFontSizes', { fontSizes: { standard: 16, fixed: 13 } }).catch(() => {});
  console.log('PASS: the badge chips are 44px tall and the month arrows, the library "All" and the auto-backup "Off" chips ' +
    'are 44x44 at 320px and 390px with bigger text off and on, their rows still fit, and the arrow still steps the month');
});
