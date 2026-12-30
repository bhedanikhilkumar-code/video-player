// PageUp and PageDown did nothing in the palette, so a keyboard-only user facing 1806 rows had one row per
// ArrowDown press and the two ends via Home and End, with nothing in between. A page now moves by the rows
// that fit on screen, measured from the list rather than guessed, and both ends clamp instead of wrapping.
// Round 8415.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })));
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(700);
  await p.locator('#palBtn').click();
  await p.locator('#vpPalIn').waitFor({ state: 'visible' });
  await p.waitForTimeout(300);

  const snap = () => p.evaluate(() => {
    const items = [...document.querySelectorAll('#vpPalList .vp-pal-item')];
    const i = items.findIndex((d) => d.classList.contains('is-act'));
    const list = document.getElementById('vpPalList').getBoundingClientRect();
    const r = i >= 0 ? items[i].getBoundingClientRect() : null;
    const rowH = items.length ? items[0].getBoundingClientRect().height : 0;
    return {
      i, n: items.length,
      label: i >= 0 ? (items[i].getAttribute('aria-label') || '').replace(/[☆📌]/g, '').trim() : null,
      inView: r ? r.top >= list.top - 1 && r.bottom <= list.bottom + 1 : null,
      desc: document.getElementById('vpPalIn').getAttribute('aria-activedescendant'),
      actId: i >= 0 ? items[i].id : null,
      page: rowH ? Math.max(1, Math.floor(list.height / rowH) - 1) : 0,
    };
  });

  const start = await snap();
  assert.equal(start.i, 0, 'the first row is active on open (' + start.i + ')');
  assert.ok(start.page >= 2, 'the list shows several rows, so a page is more than one row (' + start.page + ')');

  // 1. PageDown moves a screenful, keeps the active row in view, and moves aria-activedescendant with it.
  await p.keyboard.press('PageDown');
  await p.waitForTimeout(250);
  let s = await snap();
  assert.equal(s.i, Math.min(start.n - 1, start.page), 'PageDown moves one screenful (' + s.i + ' vs page ' + start.page + ')');
  assert.ok(s.inView, 'the active row is still on screen (' + s.inView + ')');
  assert.equal(s.desc, s.actId, 'aria-activedescendant follows (' + s.desc + ' vs ' + s.actId + ')');

  // 2. PageUp comes back the same distance.
  await p.keyboard.press('PageUp');
  await p.waitForTimeout(250);
  s = await snap();
  assert.equal(s.i, 0, 'PageUp returns a screenful (' + s.i + ')');
  assert.ok(s.inView, 'and the active row is on screen (' + s.inView + ')');

  // 3. Both ends clamp rather than wrap.
  await p.keyboard.press('PageUp');
  await p.waitForTimeout(200);
  s = await snap();
  assert.equal(s.i, 0, 'PageUp at the top stays at the top (' + s.i + ')');
  await p.keyboard.press('End');
  await p.waitForTimeout(250);
  const end = await snap();
  assert.equal(end.i, end.n - 1, 'End reaches the last row (' + end.i + ' of ' + end.n + ')');
  await p.keyboard.press('PageDown');
  await p.waitForTimeout(250);
  s = await snap();
  assert.equal(s.i, end.n - 1, 'PageDown at the bottom stays at the bottom (' + s.i + ')');
  assert.ok(s.inView, 'and it is on screen (' + s.inView + ')');

  // 4. A filtered list pages within what the query left.
  await p.fill('#vpPalIn', 'volume');
  await p.waitForTimeout(400);
  const filtered = await snap();
  assert.ok(filtered.n > 2, 'the query leaves more than a couple of rows (' + filtered.n + ')');
  await p.keyboard.press('Home');
  await p.waitForTimeout(150);
  await p.keyboard.press('PageDown');
  await p.waitForTimeout(250);
  s = await snap();
  assert.ok(s.i > 0 && s.i <= filtered.n - 1, 'PageDown moves inside the filtered rows (' + s.i + ' of ' + filtered.n + ')');
  assert.ok(s.inView, 'and stays on screen (' + s.inView + ')');

  // 5. Arrows still cross a group boundary without skipping a row.
  await p.fill('#vpPalIn', '');
  await p.waitForTimeout(350);
  await p.keyboard.press('Home');
  await p.waitForTimeout(150);
  const first = await snap();
  const groups = await p.evaluate(() => [...document.querySelectorAll('#vpPalList [role="group"]')].map((g) => ({ g: g.getAttribute('aria-label'), n: g.querySelectorAll('.vp-pal-item').length })));
  const sections = groups.find((x) => x.g === 'Sections');
  assert.ok(sections && sections.n > 1, 'the Sections group is first (' + JSON.stringify(groups.slice(0, 2)) + ')');
  for (let i = 0; i < sections.n; i++) { await p.keyboard.press('ArrowDown'); await p.waitForTimeout(60); }
  s = await snap();
  assert.equal(s.i, sections.n, 'ArrowDown past the last Sections row lands on the first row after it (' + s.i + ' vs ' + sections.n + ')');
  assert.ok(s.inView, 'and that row is on screen (' + s.inView + ')');
  assert.equal(first.i, 0, 'Home put the highlight on the first row before the walk (' + first.i + ')');

  assert.deepEqual(errors, []);
  console.log('PASS PageUp and PageDown move a screenful, clamp at both ends, and arrows still cross groups cleanly');
}).catch((e) => { console.error(e); process.exitCode = 1; });
