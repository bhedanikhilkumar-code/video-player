// Guard: Dim watched steps the picture back and leaves the words readable.
// Round 15014 (w4): the row faded as a whole (.48 on the row, and its meta line already at .6 inside), so a watched
// row's text measured 1.85:1 in the light theme and 2.4:1 in the dark one - a list you cannot read. The guard folds every
// ancestor's opacity into the text colour before it measures, because an ancestor's fade composites the words too.
// Run with: node tests/round15014-dim-watched-dims-the-picture-not-the-words.browser.cjs
// GUARD-BUDGET 130
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  const lib = { favs: [], queue: [{ id: 'eeeeeeeeee1', title: 'Watched row title', t: 60, dur: 60, done: true },
                                 { id: 'eeeeeeeeee2', title: 'Unwatched row title', t: 5, dur: 60, done: false }], hist: [], later: [], playlists: [] };

  const read = () => p.evaluate(() => {
    const parse = (c) => { let m = (c || '').match(/rgba?\(([^)]+)\)/); if (m) { const n = m[1].split(',').map(Number); return { r: n[0], g: n[1], b: n[2], a: n.length > 3 ? n[3] : 1 }; } m = (c || '').match(/color\(srgb ([^)]+)\)/); if (m) { const q = m[1].replace('/', ' ').trim().split(/\s+/).map(Number); return { r: q[0] * 255, g: q[1] * 255, b: q[2] * 255, a: q.length > 3 ? q[3] : 1 }; } return null; };
    const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
    const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
    const ratio = (a, b) => { const L1 = lum(a), L2 = lum(b), hi = Math.max(L1, L2), lo = Math.min(L1, L2); return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100; };
    const pageBg = () => { for (const el of [document.documentElement, document.body]) { const c = parse(getComputedStyle(el).backgroundColor); if (c && c.a === 1) return c; } return { r: 255, g: 255, b: 255, a: 1 }; };
    const stack = (el) => { const l = []; let cur = el; while (cur) { const c = parse(getComputedStyle(cur).backgroundColor); if (c && c.a > 0) l.push(c); cur = cur.parentElement; } let out = pageBg(); for (let i = l.length - 1; i >= 0; i--) out = over(l[i], out); return out; };
    const opacityOf = (el) => { let o = 1, cur = el; while (cur && cur !== document.documentElement) { o *= parseFloat(getComputedStyle(cur).opacity || '1'); cur = cur.parentElement; } return o; };
    const worst = (rowSel) => {
      let w = { ratio: 99 };
      document.querySelectorAll(rowSel + ' *').forEach((el) => {
        const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        if (!own || el.closest('.sr-only')) return;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') return;
        const b = el.getBoundingClientRect(); if (b.width < 1 || b.height < 1) return;
        const bg = stack(el), raw = parse(cs.color); if (!raw) return;
        const a = opacityOf(el);
        const fg = over({ r: raw.r, g: raw.g, b: raw.b, a: raw.a * a }, bg);
        const r = ratio(fg, bg);
        if (r < w.ratio) w = { ratio: r, text: el.textContent.replace(/\s+/g, ' ').trim().slice(0, 22), opacity: Math.round(a * 100) / 100 };
      });
      return w;
    };
    const row = document.querySelector('#queueList li.vp-watched481');
    const plain = document.querySelector('#queueList li.lib-item:not(.vp-watched481)');
    // the picture itself, not the lowest opacity in the row: a row's meta line sits at .6 by design and is not a fade
    const imgOf = (li) => { const i = li ? li.querySelector('img') : null; return i ? Math.round(parseFloat(getComputedStyle(i).opacity) * 100) / 100 : null; };
    const badge = (() => { const b = document.querySelector('#queueList li.vp-watched481 .watched-badge'); if (!b) return null;
      const cs = getComputedStyle(b); const bg = stack(b); const raw = parse(cs.color); if (!raw) return null;
      const a = opacityOf(b); const fg = over({ r: raw.r, g: raw.g, b: raw.b, a: raw.a * a }, bg);
      return { ratio: ratio(fg, bg), text: (b.textContent || '').trim().slice(0, 14), opacity: Math.round(a * 100) / 100 }; })();
    return { badge, rows: document.querySelectorAll('#queueList li.lib-item').length,
             watched: worst('#queueList li.vp-watched481'), plain: worst('#queueList li.lib-item:not(.vp-watched481)'),
             rowOpacity: row ? Math.round(parseFloat(getComputedStyle(row).opacity) * 100) / 100 : null,
             watchedImg: imgOf(row), plainImg: imgOf(plain),
             pressed: (document.getElementById('dimWatchedBtn481') || {}).getAttribute ? document.getElementById('dimWatchedBtn481').getAttribute('aria-pressed') : null };
  });

  // the harness runs a second pass in a fresh context, so the seed rides on the URL and an init script plants it on
  // every navigation - a seed written once into localStorage is gone by the second pass, and a sweep over an empty list
  // passes without measuring anything.
  await p.addInitScript(() => {
    try {
      const m = (location.search || '').match(/[?&]seed=([^&]+)/);
      if (!m) return;
      const o = JSON.parse(decodeURIComponent(m[1]));
      localStorage.setItem('vp-prefs.v1', JSON.stringify(o.prefs));
      localStorage.setItem('vp-library.v1', JSON.stringify(o.lib));
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 1 }));
      localStorage.removeItem('vp-resume.v1');
    } catch (e) {}
  });
  const boot = async (cb, dim, theme) => {
    const seed = encodeURIComponent(JSON.stringify({ prefs: { lang: 'en', theme, dimWatched481: dim }, lib }));
    await p.goto(origin + '/?cb=' + cb + '&seed=' + seed, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1600);
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    // the list paints its rows a moment after the details open, and the watched mark lands with them - wait for the row
    // rather than for a fixed time, so a slow pass measures the row instead of an empty list
    await p.waitForSelector('#queueList li.vp-watched481', { timeout: 15000 });
    await p.waitForTimeout(250);
  };
  await p.setViewportSize({ width: 390, height: 900 });

  for (const theme of ['light', 'dark']) {
    for (const w of [390, 320]) {
      await p.setViewportSize({ width: w, height: 900 });
      await boot('dw-' + theme + w, true, theme);
      const on = await read();
      assert.ok(on.rows >= 2, 'the pass has the rows it measures (' + theme + '/' + w + '): ' + on.rows);
      assert.equal(on.pressed, 'true', 'the setting is on for this pass');
      assert.ok(on.watched.ratio >= 4.5, 'a watched row is readable with the dim on (' + theme + '/' + w + '): ' + JSON.stringify(on.watched));
      // and it is still visibly the dimmed row: the picture steps back, the plain row does not
      assert.ok(on.watchedImg !== null && on.watchedImg <= 0.6, 'the watched thumbnail is dimmed: ' + on.watchedImg);
      assert.ok(on.badge && on.badge.ratio >= 4.5, 'the watched badge stays readable, because it is the signal left: ' + JSON.stringify(on.badge));
      assert.ok(on.plainImg !== null && on.plainImg >= 0.95, 'an unwatched row is not dimmed: ' + on.plainImg);
    }
    await boot('dw-off-' + theme, false, theme);
    const off = await read();
    assert.equal(off.pressed, 'false', 'the setting is off for this pass');
    assert.ok(off.watchedImg !== null && off.watchedImg >= 0.95, 'with the setting off the watched thumbnail is full: ' + off.watchedImg);
    assert.ok(off.rows >= 2 && off.badge, 'the setting-off pass measures the same rows: ' + JSON.stringify({ rows: off.rows, badge: off.badge }));
  }
  console.log('ok - dim watched dims the picture, keeps the words at AA, and leaves the plain rows alone');
});
