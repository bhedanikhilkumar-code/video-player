// Round 9526 (w2): a card a person can see has to answer to its own title in Search everything.
//
// Round 9215 indexed every heading on the page and FEATS carries hand-written rows, but a details card's title lives
// in its <summary>, which is neither - so a card built with createElement and a summary was invisible to the finder.
// Measured before this round, every section opened: 113 cards rendered, 8 of them answered nothing that named them,
// and four returned no rows at all ("Favourites duel", "Trends", "Goals", "Handout options").
//
// What this pins, in the order the conditions were set:
//   1. every rendered card is typed in as the page draws it, state suffix and all - a title that only matches after
//      something is stripped is a pass here and a fail in the real finder, so nothing is stripped;
//   2. exactly one row carries that title, so a card that also has a hand-written Features row shows one row;
//   3. picking the row lands on the card itself, not on the section around it.
const assert = require('node:assert/strict');

// The cards that answered nothing before this round. Named by id so a renamed title cannot quietly leave them out.
const WAS_MISSING = ['duelCard', 'statsSecTrends', 'statsSecGoals', 'hoOptions263', 'clipTypedBox586', 'offlineRepair342', 'wnewArch475'];

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  // Every section opened, so every card is on the page and its title is the title a person reads.
  await p.evaluate(() => { document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); }); });
  await p.waitForTimeout(1500);

  const cards = await p.evaluate(() => {
    const out = [];
    document.querySelectorAll('details[id]').forEach((d) => {
      if (!d.offsetParent) return;
      const s = d.querySelector(':scope > summary');
      const t = s ? (s.textContent || '').replace(/\s+/g, ' ').trim() : '';
      if (t) out.push({ id: d.id, title: t });
    });
    return out;
  });
  assert.ok(cards.length > 90, 'the page has its cards (' + cards.length + ' found)');

  await p.evaluate(() => window.__vpPalette.open());
  await p.waitForTimeout(300);

  const rowsFor = (title) => p.evaluate((q) => {
    const i = document.getElementById('vpPalIn');
    i.value = q;
    i.dispatchEvent(new Event('input', { bubbles: true }));
    return [].slice.call(document.querySelectorAll('.vp-pal-item')).map((r) => (r.getAttribute('aria-label') || r.textContent || '').replace(/ - Pinned$/, '').replace(/\s+/g, ' ').trim());
  }, title);

  const misses = [];
  const doubles = [];
  for (const c of cards) {
    const rows = await rowsFor(c.title);
    if (!rows.some((r) => r.startsWith(c.title))) misses.push(c.id + ' "' + c.title + '"');
    if (rows.filter((r) => r === c.title).length > 1) doubles.push(c.id + ' "' + c.title + '"');
  }
  assert.deepEqual(misses, [], 'every card is found by the title the page draws: ' + misses.join(', '));
  assert.deepEqual(doubles, [], 'and only once, so a hand-written row is not doubled: ' + doubles.join(', '));

  // Picking the row has to land on the card. Done on the cards that answered nothing before, plus the two whose
  // title carries a state suffix, because those are the ones a stripped label would have broken.
  for (const id of WAS_MISSING) {
    const title = await p.evaluate((i) => {
      const d = document.getElementById(i);
      if (!d) return '';
      const s = d.querySelector(':scope > summary');
      return s ? (s.textContent || '').replace(/\s+/g, ' ').trim() : '';
    }, id);
    assert.ok(title, id + ' is on the page');
    await p.evaluate(() => { if (!document.getElementById('vpPalIn')) window.__vpPalette.open(); });
    await p.waitForTimeout(250);
    await p.locator('#vpPalIn').fill(title);
    await p.waitForTimeout(250);
    const picked = await p.evaluate((t) => {
      const row = [].slice.call(document.querySelectorAll('.vp-pal-item')).filter((r) => (r.getAttribute('aria-label') || '').replace(/ - Pinned$/, '') === t)[0];
      if (!row) return false;
      row.click();
      return true;
    }, title);
    assert.ok(picked, id + ': a row carries its title');
    // The jump flashes the element it landed on ("vp-find-flash"), which is the target itself rather than a
    // scroll position - so this is the check that the row points at the card and not at the section around it.
    // The flash is applied on an 80ms timer inside the jump, so it is read after that has run.
    await p.waitForTimeout(350);
    const landed = await p.evaluate((i) => {
      const d = document.getElementById(i);
      const sec = d.closest('section');
      return { card: d.classList.contains('vp-find-flash'), section: !!(sec && sec.classList.contains('vp-find-flash')) };
    }, id);
    assert.ok(landed.card, id + ': the pick flashes the card itself');
    assert.equal(landed.section, false, id + ': and not the section that holds it');
    // The jump also scrolls the card into view. A section that builds its content on the way open keeps moving the
    // card after the scroll (measured: the page was already at the right offset while the card came down from 7608
    // to 11), so this polls instead of sleeping a fixed time and calling a moving page a miss.
    let where = null;
    for (let t = 0; t < 20; t++) {
      await p.waitForTimeout(200);
      where = await p.evaluate((i) => {
        const r = document.getElementById(i).getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: window.innerHeight };
      }, id);
      if (where.bottom > 0 && where.top < where.vh) break;
    }
    assert.ok(where.bottom > 0 && where.top < where.vh, id + ': the card itself is on screen after the pick (top ' + where.top + ', viewport ' + where.vh + ')');
  }

  assert.deepEqual(errors, []);
  console.log('PASS all ' + cards.length + ' card titles are findable, once each, and picking one lands on the card');
}).catch((e) => { console.error(e); process.exitCode = 1; });
