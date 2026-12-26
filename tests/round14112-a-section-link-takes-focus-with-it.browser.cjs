// The page's section nav is a set of in-page links. Clicking one scrolls to the section; before this round it left focus on
// the link, so a keyboard or screen-reader user who picked "Sound" stayed in the tab order up by the header and the next Tab
// went to the control after the nav instead of into the section they asked for. This guard clicks each nav link the way the
// page handles it and reads document.activeElement: the section, or something inside it, has to have focus.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  // The section nav is what this round is about: links whose target is a page section. The anchors inside the music bar
  // that point at its own controls (#ctl-*) are not in this guard - that bar moves focus itself when a row is opened, and
  // it is named in the lane note as its own question rather than quietly folded in here.
  const links = await p.evaluate(() => [...new Set([...document.querySelectorAll('a[href^="#"]')]
    .map((a) => a.getAttribute('href'))
    .filter((h) => {
      if (!h || h.length < 2) return false;
      const el = document.getElementById(h.slice(1));
      return !!el && el.tagName === 'SECTION';
    }))]);
  assert.ok(links.length >= 3, 'the page carries its section nav, found ' + JSON.stringify(links));

  const misses = [];
  for (const href of links.slice(0, 10)) {
    const clicked = await p.evaluate((h) => {
      const a = document.querySelector('a[href="' + h + '"]');
      if (!a) return false;
      a.click();
      return true;
    }, href);
    if (!clicked) continue;
    // Read on a later tick: the page's own handlers run inside the click, and the music bar moves focus for the row it
    // opens, so a read inside the dispatch measures that handler instead of the one this round changes.
    await p.waitForTimeout(60);
    const got = await p.evaluate((h) => {
      const target = document.getElementById(h.slice(1));
      const a = document.activeElement;
      const where = !a ? 'none' : a === target ? 'target' : (target && target.contains(a) ? 'inside' : (a.id || a.tagName.toLowerCase()) + ' :: ' + (a.getAttribute('aria-label') || (a.textContent || '').trim().slice(0, 24)));
      return { target: !!target, where: where, tabindex: target ? target.getAttribute('tabindex') : null };
    }, href);
    if (!got.target) continue;
    if (got.where !== 'target' && got.where !== 'inside') misses.push(href + ' -> ' + got.where);
  }
  assert.deepEqual(misses, [],
    'every section link takes focus to the section it names; these did not: ' + JSON.stringify(misses));
  const after = await p.evaluate(() => {
    const a = document.activeElement;
    return a ? { id: a.id || a.tagName.toLowerCase(), inside: !!a.closest('section, main, div') } : null;
  });
  assert.ok(after && after.inside, 'focus ends inside the page, got ' + JSON.stringify(after));
  console.log('links=' + links.length + ' last=' + JSON.stringify(after));
  console.log('PASS a section link takes focus to the section it names');
});
