// Round 13327 (w15): a recent-row chip is built before the row has a box, and the split that gives a long name a head and a
// tail found its box by reading clientWidth every 250 ms for up to a minute (240 tries). A read on a dirty page flushes the
// style, so at 10,000 favourites the boot spent 534 ms in 9 forced flushes inside that function - a quarter of its 2,200 ms
// of forced layout. The box arriving is a size change, so a ResizeObserver sees it without a read.
//
// The guard builds the row's chips with no box at all (the row is display:none while a re-render runs) and counts what each
// chip reads while it is boxless: one read to notice there is no box, and every read after that is a poll, which is a flush.
// Then it gives the row its box back and requires the chips to be fitted anyway, because a bare observer that never fires is
// a row of names with no tail. It also proves the fit runs when nothing changes the box, because a language change rewrites
// the chip's font without resizing it - the case a bare observer loses.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject whose name is far too long for a two hundred pixel chip', ts: Date.now() - i * 60000, t: 0, dur: 600 }));

harness(async ({ p, boot }) => {
  await p.addInitScript(() => {
    window.__cw = []; window.__cwIds = new WeakMap(); window.__cwNext = 1;
    const d = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth');
    Object.defineProperty(Element.prototype, 'clientWidth', {
      configurable: true,
      get() {
        const v = d.get.call(this);
        try {
          if (this.classList && this.classList.contains('chip')) {
            if (!window.__cwIds.has(this)) window.__cwIds.set(this, window.__cwNext++);
            window.__cw.push({ id: window.__cwIds.get(this), w: v, t: performance.now(), split: this.classList.contains('rr-split') });
          }
        } catch (e) {}
        return v;
      }
    });
  });
  await p.evaluate((data) => {
    localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(6, 'h'), favs: mkRows(200, 'f'), later: mkRows(5, 'l'), queue: mkRows(5, 'q') });
  await boot();
  await p.evaluate(() => new Promise((r) => setTimeout(r, 400)));
  const settled = await p.evaluate(() => {
    const row = document.getElementById('recentRow');
    const list = row ? Array.from(row.querySelectorAll('.chip')) : [];
    return { n: list.length, split: list.filter((c) => c.classList.contains('rr-split')).length };
  });
  assert.ok(settled.n >= 3, 'the recent row has ' + settled.n + ' chips, so this guard cannot see the case it exists for');
  assert.equal(settled.split, settled.n, 'not every chip was fitted at boot: ' + JSON.stringify(settled));

  // build the chips with no box: display:none keeps the row out of layout, and a re-render replaces every chip
  const boxless = await p.evaluate(async () => {
    const row = document.getElementById('recentRow');
    row.style.display = 'none';
    window.__cw.length = 0;
    document.getElementById('langBtn').click();
    await new Promise((r) => setTimeout(r, 200));
    const built = Array.from(row.querySelectorAll('.chip'));
    const mark = window.__cw.length;
    await new Promise((r) => setTimeout(r, 1200));
    const byId = new Map();
    window.__cw.slice(mark).forEach((r) => { if (r.w <= 0) byId.set(r.id, (byId.get(r.id) || 0) + 1); });
    return { chips: built.length, ids: byId.size, worst: Math.max(0, ...byId.values()), reads: [...byId.values()].reduce((a, b) => a + b, 0) };
  });
  assert.ok(boxless.chips >= 3, 'the re-render built ' + boxless.chips + ' chips, so the boxless case did not happen');
  assert.ok(boxless.worst <= 1,
    'a chip with no box was read ' + boxless.worst + ' times over 1.2 s (' + boxless.reads + ' boxless reads across ' + boxless.ids +
    ' chips), so the fit is polling for a box and every one of those reads is a forced style flush: ' + JSON.stringify(boxless));

  // the box comes back: the fit has to happen, and it has to happen without a poll
  const shown = await p.evaluate(async () => {
    const row = document.getElementById('recentRow');
    const before = window.__cw.length;
    row.style.display = '';
    await new Promise((r) => setTimeout(r, 800));
    const list = Array.from(row.querySelectorAll('.chip'));
    const boxlessAfter = window.__cw.slice(before).filter((r) => r.w <= 0).length;
    return { n: list.length, split: list.filter((c) => c.classList.contains('rr-split')).length, boxlessAfter };
  });
  assert.equal(shown.split, shown.n, 'the row got its box back and the chips were not fitted: ' + JSON.stringify(shown));

  // a language change rewrites the font without resizing the chip, so a bare observer never fires for it
  const lang = await p.evaluate(async () => {
    const mark = performance.now();
    document.documentElement.lang = 'hi';
    (window.__relang || []).forEach((f) => { try { f(); } catch (e) {} });
    await new Promise((r) => setTimeout(r, 500));
    // a language change may re-render the row (a fresh chip measures itself), or re-fit the chip in place (the same element
    // reads again); either is a fit measured for the new font, and a chip that did neither keeps the old one
    return Array.from(document.querySelectorAll('#recentRow .chip')).map((c) => {
      const id = window.__cwIds.get(c);
      const reads = window.__cw.filter((r) => r.id === id);
      return { id, reads: reads.length, sinceMark: reads.filter((r) => r.t >= mark).length, stillSplit: c.classList.contains('rr-split') };
    });
  });
  assert.ok(lang.length > 0, 'no split chip was left to re-fit');
  const missed = lang.filter((c) => c.sinceMark === 0);
  assert.equal(missed.length, 0, 'a language change did not re-fit ' + missed.length + ' of ' + lang.length + ' split chips, so the chip keeps a fit measured for the old font: ' + JSON.stringify(lang));
  assert.ok(lang.every((c) => c.stillSplit), 'a re-fit left a chip unsplit: ' + JSON.stringify(lang));
  console.log('PASS round13327: ' + boxless.chips + ' chips built with no box made ' + boxless.reads + ' boxless reads (' + boxless.worst + ' at worst) instead of one per 250 ms, they were fitted when the box came back, and a language change re-fitted all ' + lang.length + ' split chips without a resize');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
