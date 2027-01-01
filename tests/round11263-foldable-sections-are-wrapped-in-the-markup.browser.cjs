/* Round 11263 (w4): the seven foldable sections carry their wrapper in the markup, so the page the reader first sees is
   the shape it settles into - setup() adopts that wrapper instead of moving every following sibling into a new one.

   Two loads, because the claim is about the served markup, not about the settled DOM:
   - with scripting off, each of the seven sections must already hold exactly one .sec-body > .sec-body-in carrying the
     section's text. Before this round the count is zero, which is the failure this guard exists to catch.
   - with scripting on, each section still holds exactly one .sec-body (a lane that adds the markup and forgets the
     adopting setup() gets two), the body's first element child is the one the markup gave it, and folding still works:
     the toggle closes the section and opening it brings the body back.

   The ids and the keep selector per section are the app's own fold table (DEFS in index.html); if a section is renamed
   the guard goes red on purpose, because a foldable section that no longer folds is the defect.
*/
// GUARD-BUDGET: 40 s - measured 15.5 s on this box (1 CPU, cpu.pressure some avg10 0.0%, 0 live chrome, 13 zombie) at
// merge 1a2f82be on 2026-12-17, because it loads the page twice: once with scripting off and once booted.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, origin }) => {
  const IDS = ['backgroundHelp', 'dl', 'study261', 'lp', 'help', 'library', 'about'];

  const shape = (ids) => ids.map((id) => {
    const sec = document.getElementById(id);
    if (!sec) return { id, missing: true };
    const bodies = sec.querySelectorAll('.sec-body');
    const first = bodies[0] ? bodies[0].querySelector('.sec-body-in') : null;
    const kid = first ? first.firstElementChild : null;
    return {
      id,
      bodies: bodies.length,
      inners: bodies[0] ? bodies[0].querySelectorAll('.sec-body-in').length : 0,
      chars: first ? first.textContent.trim().length : 0,
      kid: kid ? kid.tagName + '#' + (kid.id || '') + '.' + (kid.className || '') : '',
      collapsed: sec.classList.contains('sec-collapsed'),
    };
  });

  // 1. the served markup, with scripting unavailable
  // the harness hands out the page, not the browser; the context it came from still reaches the browser,
  // so the scripting-off load is a second context on the same Chrome rather than a second Chrome.
  const plain = await p.context().browser().newContext({ javaScriptEnabled: false, serviceWorkers: 'block' });
  const nojs = await plain.newPage();
  try {
    await nojs.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    const rows = await nojs.evaluate(shape, IDS);
    for (const r of rows) {
      assert.equal(r.missing, undefined, 'section #' + r.id + ' is in the markup');
      assert.equal(r.bodies, 1, '#' + r.id + ' carries exactly one .sec-body in the served markup (found ' + r.bodies + ')');
      assert.equal(r.inners, 1, '#' + r.id + "'s wrapper holds exactly one .sec-body-in (found " + r.inners + ')');
      assert.ok(r.chars > 20, '#' + r.id + "'s wrapper holds the section's content (" + r.chars + ' characters)');
    }
    var served = rows;
  } finally {
    await plain.close();
  }

  // 2. the same page with the app running
  await boot();
  const live = await p.evaluate(shape, IDS);
  for (let i = 0; i < IDS.length; i++) {
    const a = served[i], z = live[i];
    assert.equal(z.bodies, 1, '#' + z.id + ' still has exactly one .sec-body once the app has run (found ' + z.bodies +
      ' - a second one means setup() wrapped a section that was already wrapped)');
    assert.equal(z.kid, a.kid, '#' + z.id + "'s body still starts with the child the markup gave it (" + a.kid + ' -> ' + z.kid + ')');
  }

  // 3. folding still works on the adopted wrapper
  const before = await p.evaluate(() => document.getElementById('dl').classList.contains('sec-collapsed'));
  assert.equal(before, false, 'the downloader section starts open');
  await p.locator('#dl .sec-toggle').click();
  await p.waitForTimeout(600);
  const shut = await p.evaluate(() => ({
    collapsed: document.getElementById('dl').classList.contains('sec-collapsed'),
    hidden: document.getElementById('dl-body').hidden,
    expanded: document.querySelector('#dl .sec-toggle').getAttribute('aria-expanded'),
  }));
  assert.equal(shut.collapsed, true, 'the toggle folds the downloader section');
  assert.equal(shut.hidden, true, 'and its body is taken out of the layout');
  assert.equal(shut.expanded, 'false', 'and the toggle says so');
  await p.locator('#dl .sec-toggle').click();
  await p.waitForTimeout(600);
  const open = await p.evaluate(() => ({
    collapsed: document.getElementById('dl').classList.contains('sec-collapsed'),
    hidden: document.getElementById('dl-body').hidden,
  }));
  assert.equal(open.collapsed, false, 'the toggle opens it again');
  assert.equal(open.hidden, false, 'and the body is back in the layout');

  console.log('PASS all seven sections carry their wrapper in the markup (' +
    served.map((r) => r.id + ':' + r.chars).join(' ') + ' characters), the app keeps it, and folding still works');
});
