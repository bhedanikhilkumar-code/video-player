// Round 13752 (w19), from measuring the panel this lane shipped with a full refused store: twenty rows, long titles.
// The chip that opens the panel sits in the library line at y=20877 (320 wide) and the panel it opens lands at y=37753 -
// 16,876 px below the thing the person pressed, so tapping it changes nothing they can see. The panel is also 2704 px tall
// with no scrolling inside it, so a full store pours two and a half screens of rows into the card.
//
// The guard drives the full store, opens the panel the way a person does, and requires two things: the panel is on screen
// where they are looking, and a full store scrolls inside it instead of pushing the page down.
const R = __dirname + '/';
const LONG = 'A really long lecture recording title about thermodynamics chapter seventeen part two final version';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  const width = Number(process.env.W || 320);
  await p.setViewportSize({ width, height: 844 });
  await boot();
  await p.evaluate((long) => {
    const bad = [];
    for (let i = 0; i < 20; i++) bad.push({ id: 'short' + i, url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', title: long + ' ' + i });
    localStorage.setItem('vp-library.refused.v1', JSON.stringify({ v: 1, rows: [], dropped: 0 }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: bad, favs: [], queue: [], later: [] }));
  }, LONG);
  await boot();
  await p.waitForTimeout(1300);

  const chipTop = await p.evaluate(() => Math.round(document.getElementById('refusedShow9418').getBoundingClientRect().top + scrollY));
  await p.evaluate(() => { const c = document.getElementById('refusedShow9418'); if (c) c.click(); });
  await p.waitForTimeout(700);

  const view = await p.evaluate(() => {
    const panel = document.getElementById('refusedPanel9418');
    const list = document.getElementById('refusedList9418');
    const r = panel.getBoundingClientRect();
    return {
      panelTop: Math.round(r.top), panelH: Math.round(r.height),
      inView: r.top < innerHeight && r.bottom > 0,
      listScrolls: list ? list.scrollHeight > list.clientHeight + 1 : false,
      listH: list ? Math.round(list.getBoundingClientRect().height) : 0,
      vh: innerHeight, rows: document.querySelectorAll('#refusedList9418 [data-refused9418]').length
    };
  });

  assert1(view.rows === 20, 'the full store is listed: ' + JSON.stringify(view));
  assert1(view.inView, 'opening the list puts it where the person is looking, not 17,000 px below the chip that opened it: ' + JSON.stringify({ chipTop, ...view }));
  assert1(view.listScrolls, 'a full store scrolls inside the list instead of pushing the page down: ' + JSON.stringify(view));
  assert1(view.panelH <= view.vh, 'the list fits the screen height: ' + JSON.stringify(view));
  console.log('PASS the list opens where the person is looking and a full store scrolls inside it: ' + JSON.stringify(view));

  for (const w of [390, 320]) {
    await p.setViewportSize({ width: w, height: 844 });
    await p.waitForTimeout(300);
    // a resize moves the page under the panel, so open it again the way a person would at this width
    await p.evaluate(() => { const panel = document.getElementById('refusedPanel9418'); if (panel && !panel.hidden) document.getElementById('refusedShow9418').click(); });
    await p.waitForTimeout(200);
    await p.evaluate(() => document.getElementById('refusedShow9418').click());
    await p.waitForTimeout(500);
    const v = await p.evaluate(() => {
      const panel = document.getElementById('refusedPanel9418');
      const list = document.getElementById('refusedList9418');
      const r = panel.getBoundingClientRect();
      return { panelTop: Math.round(r.top), panelH: Math.round(r.height), inView: r.top < innerHeight && r.bottom > 0,
        scrolls: list ? list.scrollHeight > list.clientHeight + 1 : false, overflowX: document.documentElement.scrollWidth - innerWidth };
    });
    assert1(v.inView && v.scrolls && v.overflowX === 0, 'still on screen and scrolling at ' + w + ' wide: ' + JSON.stringify(v));
    console.log('PASS at ' + w + ': ' + JSON.stringify(v));
  }
  // the page itself must not grow with the row count: twenty rows and two rows leave it the same height
  const tallPage = await p.evaluate(() => document.documentElement.scrollHeight);
  await p.evaluate((long) => {
    const bad = [{ id: 'short0', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', title: long + ' 0' },
                 { id: 'short1', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', title: long + ' 1' }];
    localStorage.setItem('vp-library.refused.v1', JSON.stringify({ v: 1, rows: [], dropped: 0 }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: bad, favs: [], queue: [], later: [] }));
  }, LONG);
  await boot();
  await p.waitForTimeout(1300);
  // both pages are measured with the list open, so the comparison is the row count and nothing else
  await p.evaluate(() => { const c = document.getElementById('refusedShow9418'); if (c) c.click(); });
  await p.waitForTimeout(500);
  const shortPage = await p.evaluate(() => document.documentElement.scrollHeight);
  assert1(tallPage - shortPage < 400, 'the page does not grow with the number of refused rows: ' + JSON.stringify({ tallPage, shortPage }));
  console.log('PASS the page is the same height with 20 refused rows as with 2: ' + JSON.stringify({ tallPage, shortPage }));
  console.log('the refused list opens in front of the person, and a full store scrolls inside it');
});
function assert1(cond, msg) { if (!cond) { const e = new Error(msg); e.name = 'AssertionError'; throw e; } }
