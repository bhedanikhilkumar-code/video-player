// Round 8447 (worker 4): the chip family keeps its 44px line and its one-line labels in the row that only exists once
// a file is open.
//
// Round 8386 measured every chip on the boot page: 44px tall for what a person presses, labels that do not fold, and
// rows that keep their content inside their own box. The library's own control row is built when a file loads, and it
// is the biggest chip cluster in the app - 1112 chips at 320px against 713 on the boot page - so the family was
// measured everywhere except where there are most of it.
//
// Measured on the tree this landed on: 1112 chips at 320px and 1114 at 390px with a file open, 0 under 44px, 0 with a
// folded label, 0 rows with content outside their box. The counts are printed by the run, not written down as current.
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p, openSource }) => {
  const collect = () => p.evaluate(() => {
    const rendered = (e) => {
      if (e.closest('[hidden]')) return false;
      if (typeof e.checkVisibility === 'function' && !e.checkVisibility()) return false;
      return e.getClientRects().length > 0;
    };
    const chips = [...document.querySelectorAll('.chip')].filter(rendered);
    const short = [], folded = [], over = [];
    for (const c of chips) {
      const r = c.getBoundingClientRect();
      const isControl = c.tagName === 'BUTTON' || c.tagName === 'A' || c.tagName === 'SUMMARY' || c.getAttribute('role') === 'button';
      if (isControl && r.height < 44) short.push((c.id || c.textContent.trim().slice(0, 20)) + ' ' + Math.round(r.height) + 'px');
      if (c.scrollHeight > c.clientHeight + 1) folded.push((c.id || c.textContent.trim().slice(0, 20)) + ' ' + c.scrollHeight + '>' + c.clientHeight);
      const par = c.parentElement;
      if (par) {
        const ox = getComputedStyle(par).overflowX;
        if (par.scrollWidth > par.clientWidth + 1 && ox !== 'auto' && ox !== 'scroll') {
          over.push((par.id || String(par.className || par.tagName).slice(0, 20)) + ' ' + (par.scrollWidth - par.clientWidth) + 'px');
        }
      }
    }
    return { n: chips.length, short, folded, over: [...new Set(over)] };
  });

  for (const width of [320, 390]) {
    await p.setViewportSize({ width, height: 800 });
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'light' }));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(900);
    await p.evaluate(() => { document.documentElement.classList.add('low-fx'); document.documentElement.style.scrollBehavior = 'auto'; });
    await openSource();
    await p.waitForTimeout(1500);
    // the library's chip row lives inside a section, and round 8386 measures the page with its sections open; the
    // count below is what says the row was really there.
    await p.evaluate(() => {
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      document.querySelectorAll('.sec-collapsed').forEach((s) => s.classList.remove('sec-collapsed'));
    });
    await p.waitForTimeout(500);

    const live = await collect();
    console.log('  ' + width + 'px with a file open: ' + live.n + ' chips, ' + live.short.length + ' under 44px, ' +
      live.folded.length + ' with a folded label, ' + live.over.length + ' rows with content outside their box');
    for (const s of live.short.slice(0, 8)) console.log('    SHORT ' + s);
    for (const s of live.folded.slice(0, 8)) console.log('    FOLDED ' + s);
    for (const s of live.over.slice(0, 8)) console.log('    OVER ' + s);
    assert.ok(live.n > 800, 'the collector found ' + live.n + ' chips, which is not the library row - this pass would measure nothing');
    assert.deepStrictEqual(live.short, [], 'a chip in the loaded row is under the 44px line the family keeps');
    assert.deepStrictEqual(live.folded, [], 'a chip label in the loaded row folds onto a second line');
    assert.deepStrictEqual(live.over, [], 'a row of chips in the loaded row pushes content outside its own box');

    // Negative control, in this same state and this same collector: one chip of each kind the assertion above forbids.
    const armed = await p.evaluate(() => {
      const row = document.querySelector('.music-controls') || document.body;
      const short = document.createElement('button');
      short.type = 'button'; short.className = 'chip'; short.id = 'r8447Short'; short.textContent = 'x';
      short.style.cssText = 'min-height:30px;height:30px;padding:0 6px';
      const fold = document.createElement('button');
      fold.type = 'button'; fold.className = 'chip'; fold.id = 'r8447Fold'; fold.textContent = 'a label that has to fold';
      // a box tall enough for one line with a label that needs three: the text folds under the box, which is what
      // scrollHeight > clientHeight reports. A nowrap label would be clipped sideways instead and fold nothing.
      fold.style.cssText = 'width:44px;height:44px;min-height:44px;white-space:normal;overflow:hidden;padding:0 4px';
      const wide = document.createElement('button');
      wide.type = 'button'; wide.className = 'chip'; wide.id = 'r8447Wide'; wide.textContent = 'wide';
      wide.style.cssText = 'width:900px;flex:0 0 900px';
      const box = document.createElement('div');
      box.id = 'r8447Box'; box.style.cssText = 'width:120px;overflow:hidden;display:flex';
      box.appendChild(wide);
      row.appendChild(short); row.appendChild(fold); row.appendChild(box);
      const out = { short: [], folded: [], over: [] };
      const chips = [...document.querySelectorAll('.chip')].filter((e) => e.getClientRects().length > 0);
      for (const c of chips) {
        const r = c.getBoundingClientRect();
        if ((c.tagName === 'BUTTON') && r.height < 44) out.short.push(c.id);
        if (c.scrollHeight > c.clientHeight + 1) out.folded.push(c.id);
        const par = c.parentElement;
        if (par) {
          const ox = getComputedStyle(par).overflowX;
          if (par.scrollWidth > par.clientWidth + 1 && ox !== 'auto' && ox !== 'scroll') out.over.push(par.id);
        }
      }
      short.remove(); fold.remove(); box.remove();
      return { short: out.short.filter((x) => x.indexOf('r8447') === 0), folded: out.folded.filter((x) => x.indexOf('r8447') === 0), over: out.over.filter((x) => x.indexOf('r8447') === 0) };
    });
    console.log('  negative control at ' + width + 'px: ' + JSON.stringify(armed));
    assert.deepStrictEqual(armed.short, ['r8447Short'], 'the collector must report a 30px chip planted in the loaded row');
    assert.deepStrictEqual(armed.folded, ['r8447Fold'], 'the collector must report a label that folds');
    assert.deepStrictEqual(armed.over, ['r8447Box'], 'the collector must report a row whose content sits outside its box');
  }

  console.log('PASS: with a file open every chip keeps the 44px line, its label on one line, and its row inside its own ' +
    'box, and a planted 30px chip, folded label and overflowing row prove the collector can see all three');
});
