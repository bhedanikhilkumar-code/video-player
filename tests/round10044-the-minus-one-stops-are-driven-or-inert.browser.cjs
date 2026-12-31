// Round 10044: a roving tabindex is only correct where the arrows work.
//
// A control at tabindex="-1" is skipped by Tab, so the only things that can reach it are the arrow keys or something
// that puts it back at 0. The audit behind this test found three such sets in the whole page - the calendar grid, the
// sleep pill's three buttons, and the back-to-top button - and each one is correct, but only for a reason that lives
// somewhere else: an arrow handler for the grid, an inert state for the two that are invisible until they are not.
// Nothing stopped the next roving tabindex from being added without its arrows, and that failure is silent: the cells
// simply cannot be reached by keyboard and no test says so.
//
// So: group every element at tabindex="-1", and for each group require one of two things.
//   - the script names the group's container next to a keydown handler that mentions the arrow keys, and then the arrows
//     are DRIVEN here: focus moves within the container on a real ArrowRight press; or
//   - every element in the group is inert at rest, with its container aria-hidden, and the group is DRIVEN back on where
//     the trigger is cheap: the back-to-top button flips to 0 when the page is scrolled past its line.
//
// What this cannot see, and does not pretend to: an arrow handler that exists and does nothing. The static half only
// proves the handler is written; the drive is what proves it works, and it only drives groups it classified as arrow
// driven. A group whose arrows are bound dynamically, or whose reachability comes from something other than inert or a
// handler this reads, will be reported rather than excused - that is the point of the list being short.
const assert = require('node:assert/strict');
const pageSource = require('./page-source.cjs');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const page = pageSource();
  const blocks = [...page.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const src = blocks.sort((a, b) => b.length - a.length)[0];

  await boot();
  await p.waitForTimeout(1400);

  const groups = await p.evaluate(() => {
    const ctl = document.getElementById('controls');
    if (ctl) { ctl.hidden = false; ctl.style.display = 'block'; }
    [...document.querySelectorAll('details')].forEach((d) => { d.open = true; });
    const neg = [...document.querySelectorAll('[tabindex="-1"]')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
    const by = new Map();
    for (const e of neg) {
      let c = e.parentElement, key = null;
      while (c && c !== document.body) {
        const role = c.getAttribute && c.getAttribute('role');
        if (role || c.id) { key = (c.id || c.tagName.toLowerCase()); break; }
        c = c.parentElement;
      }
      key = key || '(no container)';
      if (!by.has(key)) by.set(key, { key, ids: [], inert: true, hidden: true });
      const g = by.get(key);
      g.ids.push(e.id || '');
      if (!(e.inert || e.closest('[inert]'))) g.inert = false;
      // A hidden stop is either inert itself, inside something inert, or marked aria-hidden - on itself or on the
      // container it sits in. Any of those takes it out of the screen-reader tree as well as the tab order.
      const holder = document.getElementById(key);
      const ownHidden = e.getAttribute('aria-hidden') === 'true' || !!e.closest('[aria-hidden="true"]');
      const holderHidden = holder ? holder.getAttribute('aria-hidden') === 'true' : false;
      if (!(ownHidden || holderHidden)) g.hidden = false;
    }
    return [...by.values()];
  });

  assert.ok(groups.length > 0, 'the page still has at least one roving set, so this test is not vacuous: ' + JSON.stringify(groups));
  const arrowDriven = [];
  const inertGated = [];
  const unexplained = [];
  const namesKey = (key) => src.indexOf('"' + key + '"') >= 0 || src.indexOf("'" + key + "'") >= 0;
  const hasArrowHandler = /keydown/.test(src) && /Arrow(Left|Right|Up|Down)/.test(src);
  for (const g of groups) {
    // The static half only says the script has an arrow handler and names this container. Whether the handler actually
    // moves anything is the drive below; if the drive does not move, the group has to fall back to being inert.
    if (hasArrowHandler && namesKey(g.key)) { arrowDriven.push(g); continue; }
    if (g.inert && g.hidden) inertGated.push(g);
    else unexplained.push(g);
  }

  // The arrows are driven, not just read.
  const arrowFailed = [];
  for (const g of arrowDriven) {
    const moved = await p.evaluate((g) => {
      const holder = document.getElementById(g.key);
      const cell = holder && [...holder.querySelectorAll('[tabindex="0"]')][0];
      if (!cell) return { skipped: true };
      cell.focus();
      const cells = [...holder.querySelectorAll('.ac-d, [tabindex]')];
      return { before: cells.indexOf(document.activeElement), holder: g.key };
    }, g);
    if (moved.skipped) { arrowFailed.push({ key: g.key, why: 'no cell at 0 to drive from' }); continue; }
    await p.keyboard.press('ArrowRight');
    const after = await p.evaluate((key) => {
      const holder = document.getElementById(key);
      const el = document.activeElement;
      // A cell that keeps focus on itself is not a move: the arrow has to take focus to a different cell in the set.
      const cells = holder ? [...holder.querySelectorAll('.ac-d, [tabindex]')] : [];
      return { id: el.id || el.className, text: (el.textContent || '').trim().slice(0, 4), inside: !!(holder && holder.contains(el)), index: cells.indexOf(el) };
    }, g.key);
    if (!after.inside || after.index === moved.before) arrowFailed.push({ key: g.key, why: 'ArrowRight did not move focus to another cell', after, moved });
  }
  assert.deepEqual(arrowFailed, [], 'every set the script drives with arrows really moves focus: ' + JSON.stringify(arrowFailed));

  assert.deepEqual(unexplained.map((g) => g.key + ' (' + g.ids.length + ' at -1)'), [],
    'every set at tabindex="-1" is either arrow-driven or inert while it is at -1, so nothing is skipped by Tab and unreachable by every other key: ' + JSON.stringify(groups));

  // The inert gate is driven where the trigger is cheap: the back-to-top button flips when the page scrolls.
  const toTop = inertGated.filter((g) => g.key === 'featBand');
  for (const g of toTop) {
    const atTop = await p.evaluate(() => { const b = document.getElementById('toTop'); return b ? b.tabIndex : null; });
    await p.evaluate(async () => { window.scrollTo(0, 1400); await new Promise((r) => setTimeout(r, 600)); });
    const scrolled = await p.evaluate(() => { const b = document.getElementById('toTop'); return b ? { tab: b.tabIndex, inert: b.inert } : null; });
    assert.equal(atTop, -1, 'the back-to-top button is out of the tab order at the top of the page: ' + atTop);
    assert.ok(scrolled && scrolled.tab === 0 && scrolled.inert === false, 'and comes back into it when it is visible: ' + JSON.stringify(scrolled));
  }

  assert.deepEqual(errors, []);
  console.log('PASS ' + groups.length + ' roving set(s): ' + groups.map((g) => g.key + '=' + (arrowDriven.some((a) => a.key === g.key) ? 'arrows driven' : 'inert at -1')).join(', '));
}).catch((e) => { console.error(e); process.exitCode = 1; });
