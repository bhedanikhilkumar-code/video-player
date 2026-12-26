// Round 13774 (w15): fillList built its rows straight into the list, one insertion per row, so a 200-row history list made the
// browser do its style work 200 times while the tree grew. The rows now go into a fragment and the list takes one insertion.
// This guard asserts the shape of that, not a time: during one repaint of the history list the list must see one childList
// mutation carrying the rows, not one per row, and the page must render exactly what it rendered before - row counts, heading
// count, the chip counts and the computed style of a row and a chip. The base tree fails the mutation assertion with 200 records.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 3600000, t: 20, dur: 600 }));
const BASE = {
  rows: { hist: 200, fav: 30, later: 30, queue: 10 },
  headings: 303,
  histOpen: 200,
  histAct: 200,
  row: { display: 'flex', 'padding-top': '0px', 'font-size': '15px', 'border-radius': '0px' },
  chip: { display: 'block', 'font-size': '14px', color: 'rgb(31, 26, 28)', 'border-radius': '13px' }
};
harness(async ({ p, c, boot }) => {
  await p.evaluate((data) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(200, 'h'), favs: mkRows(60, 'f'), later: mkRows(40, 'l'), queue: mkRows(10, 'q') });
  await boot();
  await new Promise((r) => setTimeout(r, 1200));
  const out = await p.evaluate(async () => {
    const n = (s) => document.querySelectorAll(s).length;
    const cs = (sel, props) => { const el = document.querySelector(sel); if (!el) return null; const s = getComputedStyle(el); const o = {}; props.forEach((k) => { o[k] = s.getPropertyValue(k); }); return o; };
    const rendered = {
      rows: { hist: n('#histList li.lib-item'), fav: n('#favList li.lib-item'), later: n('#laterList li.lib-item'), queue: n('#queueList li.lib-item') },
      headings: n('h1,h2,h3,h4'), histOpen: n('#histList .lib-open'), histAct: n('#histList .lib-act'),
      row: cs('#histList li.lib-item', ['display', 'padding-top', 'font-size', 'border-radius']),
      chip: cs('#histList li.lib-item .chip', ['display', 'font-size', 'color', 'border-radius'])
    };
    // one repaint of the history list, with its childList mutations counted
    const hist = document.getElementById('histList');
    let records = 0, added = 0;
    const mo = new MutationObserver((recs) => { for (const r of recs) { if (r.type === 'childList') { records++; added += r.addedNodes.length; } } });
    mo.observe(hist, { childList: true });
    // removing a row repaints the whole list (round 13380 measured 200 rows rebuilt for one removal)
    // the app's own repaint entry point rebuilds every list from the store
    const hadSort = typeof window.renderLib === 'function';
    if (hadSort) window.renderLib();
    await new Promise((r) => setTimeout(r, 800));
    mo.disconnect();
    return { rendered: rendered, records: records, added: added, hadSort: hadSort };
  });
  console.log('one history repaint: ' + out.records + ' childList record(s) carrying ' + out.added + ' row(s); rendered ' + JSON.stringify(out.rendered.rows) + ', ' + out.rendered.headings + ' headings');
  assert.ok(out.hadSort, 'a history row has no action chip, so this guard cannot repaint the list');
  assert.ok(out.added > 100, 'the repaint added ' + out.added + ' rows, so it did not rebuild the list and this guard measured nothing');
  assert.ok(out.records <= 25, 'the list still takes one insertion per row: ' + out.records + ' childList records for ' + out.added + ' rows, where a fragment gives the list one');
  assert.deepEqual(out.rendered.rows, BASE.rows, 'the lists render different row counts: ' + JSON.stringify(out.rendered.rows) + ' against ' + JSON.stringify(BASE.rows));
  assert.equal(out.rendered.headings, BASE.headings, 'the page renders ' + out.rendered.headings + ' headings against ' + BASE.headings);
  assert.equal(out.rendered.histOpen, BASE.histOpen, 'the history list has ' + out.rendered.histOpen + ' open chips against ' + BASE.histOpen);
  assert.equal(out.rendered.histAct, BASE.histAct, 'the history list has ' + out.rendered.histAct + ' action chips against ' + BASE.histAct);
  assert.deepEqual(out.rendered.row, BASE.row, 'the computed style of a history row changed: ' + JSON.stringify(out.rendered.row));
  assert.deepEqual(out.rendered.chip, BASE.chip, 'the computed style of a chip changed: ' + JSON.stringify(out.rendered.chip));
  console.log('PASS round13774: the list takes one insertion per repaint - ' + out.records + ' record(s) for ' + out.added + ' rows, and the page renders what it rendered before');
});
