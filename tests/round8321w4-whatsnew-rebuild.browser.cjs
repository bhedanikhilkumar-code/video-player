// Round 8321 (worker 4): the What's new card was rebuilt once per staggered announcement, hundreds of times, for a
// card nobody could see.
//
// Every feature module announces itself with a setTimeout staggered 100ms apart after load, and each announcement
// calls wnewRender(), which tore down and rebuilt the ten-row list and the thirty-row "earlier additions" fold.
// Round 3293 added a signature check for exactly this, but the signature changes on every announcement because the
// announcements ARE the change, so it never short-circuited. Measured on an idle page at a 160px viewport before the
// fix: 280 DOM mutations in 3 seconds at t=11s, of which 66 + 66 were childList on #whatsNewList and
// #wnewArchList475, still running after 24 seconds.
//
// Row 1 is the defect: an idle page must not rebuild those two lists at all.
// Row 2 is the other half: the card still has to render when it is actually in view - a deferral that never renders
// would pass row 1 and leave the card empty.
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 160, height: 800 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto('http://localhost:8538/?cb=r8321', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);

  // Row 1: count rebuilds of the two lists for six seconds while nothing happens.
  const idle = await p.evaluate(() => new Promise((res) => {
    let listMutations = 0, allMutations = 0;
    const obs = new MutationObserver((l) => {
      allMutations += l.length;
      for (const m of l) {
        const t = m.target;
        if (t && (t.id === 'whatsNewList' || t.id === 'wnewArchList475')) listMutations++;
      }
    });
    obs.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    setTimeout(() => { obs.disconnect(); res({ listMutations, allMutations }); }, 6000);
  }));
  assert.strictEqual(idle.listMutations, 0, 'the What\'s new card was rebuilt ' + idle.listMutations + ' times in six idle seconds');

  // Row 2: the card renders when a person opens the Help section and it comes into view. It ships collapsed, so the
  // card is display:none until then - which is exactly why rendering it hundreds of times at load was waste.
  await p.evaluate(() => {
    // open the Help section the way its own toggle does
    const sec = document.getElementById('help');
    if (sec) { sec.classList.remove('sec-collapsed'); const tog = sec.querySelector('.sec-toggle, [aria-expanded]'); if (tog) tog.setAttribute('aria-expanded', 'true'); }
    const body = document.getElementById('help-body');
    if (body) body.style.display = '';
  });
  await p.waitForTimeout(400);
  await p.mouse.move(80, 400);
  let rows = 0;
  for (let i = 0; i < 40 && rows < 5; i++) {
    await p.mouse.wheel(0, 600);
    await p.waitForTimeout(150);
    rows = await p.evaluate(() => {
      const ul = document.getElementById('whatsNewList');
      if (!ul) return 0;
      const b = ul.getBoundingClientRect();
      if (b.top > innerHeight || b.bottom < 0) return 0;
      return ul.children.length;
    });
  }
  assert.ok(rows >= 5, 'the What\'s new card did not render when scrolled into view: ' + rows + ' rows');

  console.log('PASS round8321: ' + idle.listMutations + ' What\'s new rebuilds in six idle seconds (was 132 in three), card renders ' + rows + ' rows when in view; ' + idle.allMutations + ' mutations total on the page meanwhile');
  process.exit(0);
}).catch((e) => { console.error(e); process.exit(1); });
