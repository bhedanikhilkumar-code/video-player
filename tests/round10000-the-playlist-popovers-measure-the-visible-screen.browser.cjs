// Run: node tests/round10000-the-playlist-popovers-measure-the-visible-screen.browser.cjs
// Round 10000 (playlists lane, from worker 5's viewport sweep via main): the playlist popovers are capped in vh, which
// on a phone resolves to the LARGE viewport - the height the screen has before the URL bar takes its share - so a
// popover capped at 70vh runs past what a person can actually see once the bar shows. 9859 converted the rest of the
// page's pockets to dvh and did not reach these two. The size is unchanged on purpose: this is a unit fix, not a
// resizing, so 70vh becomes 70dvh and min(70vh,480px) becomes min(70dvh,480px).
//
// What this test can and cannot prove: with no dynamic browser chrome in the harness, dvh and vh resolve to the same
// number, so the computed height is NOT the measurement here. The measurement is the rule the page names (guard rule 2),
// plus one behavioural witness that the rule still parses and still applies - a misspelled unit would leave the popover
// uncapped, which the computed style does show.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Study', items: [
      { id: 'aaaaaaaaaa1', title: 'Long one' },
      { id: 'bbbbbbbbb01', title: 'Short one' }
    ] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  // the rules, read from the script index.html names - never from a file the code used to live in
  const rules = await p.evaluate(async () => {
    const html = await (await fetch('/index.html', { cache: 'no-store' })).text();
    const src = (html.match(/app-1\.[0-9a-f]+\.js/) || [])[0] || '';
    const text = src ? await (await fetch('/' + src, { cache: 'no-store' })).text() : '';
    const grab = (sel) => {
      const i = text.indexOf(sel + '{');
      return i < 0 ? '' : text.slice(i, text.indexOf('}', i) + 1);
    };
    return { src, pop: grab('.pl-pop'), more: grab('.pl-more-menu') };
  });
  assert.ok(rules.src, 'the page names its own script');
  assert.ok(rules.pop, 'the .pl-pop rule is in the script the page names');
  assert.ok(rules.more, 'the .pl-more-menu rule is in the script the page names');

  // 1. the popover measures the visible screen, and keeps the height it had
  assert.match(rules.pop, /max-height:70dvh/, 'the playlist popover is capped in dvh, at the same 70: ' + JSON.stringify(rules.pop.slice(0, 200)));
  assert.ok(!/max-height:70vh/.test(rules.pop), 'and no longer in vh: ' + JSON.stringify(rules.pop.slice(0, 200)));
  // 2. the More menu measures the visible screen too, and keeps its 480px ceiling
  assert.match(rules.more, /max-height:min\(70dvh,480px\)/, 'the More menu is capped in dvh, at the same 70 and 480: ' + JSON.stringify(rules.more.slice(0, 200)));
  assert.ok(!/min\(70vh,480px\)/.test(rules.more), 'and no longer in vh: ' + JSON.stringify(rules.more.slice(0, 200)));

  // 3. the rule still parses and still applies: a misspelled unit would leave the menu uncapped
  const capped = await p.evaluate(async () => {
    const li = document.querySelector('#plList .pl-item');
    const chips = Array.prototype.slice.call(li.querySelectorAll('.pl-acts button'));
    const more = chips.filter((b) => /^More/.test((b.textContent || '').trim()))[0];
    if (!more) return { found: false, chips: chips.map((b) => (b.textContent || '').trim()) };
    more.click();
    await new Promise((r) => setTimeout(r, 350));
    const menu = document.querySelector('.pl-more-menu');
    if (!menu) return { found: true, menu: false };
    return { found: true, menu: true, maxHeight: getComputedStyle(menu).maxHeight };
  });
  assert.equal(capped.found, true, 'the More chip is on the card: ' + JSON.stringify(capped.chips));
  assert.equal(capped.menu, true, 'the More menu opened');
  assert.match(capped.maxHeight, /^\d+(\.\d+)?px$/, 'and its cap resolves to a real length, not to none: ' + JSON.stringify(capped.maxHeight));
  console.log('PASS the playlist popovers measure the visible screen');
}).catch((e) => { console.error(e); process.exitCode = 1; });
