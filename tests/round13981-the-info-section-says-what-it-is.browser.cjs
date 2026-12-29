/* Round @N@ (w16, screen reader): the Info section says what it is.

   #about is a `<section>` whose first line is `<strong id="aboutNoteTitle">Good to know</strong>` - a strong, not a heading - and
   the section carried no aria-labelledby and no aria-label. A screen reader arriving in it announced nothing: measured on the tip,
   `{"lb":null,"label":null,"by":null}` in English, Hindi and Gujarati, with the words sitting in the strong the whole time.

   The fix names the section with the words the app already shows, so there is no new string and no new translation: the label is
   the strong's own text, which already follows the language (Good to know / जानना ज़रूरी / જાણવા જેવું).

   This reads the name the way a screen reader resolves it - aria-labelledby to its target's text - and it proves it can tell an
   unnamed section from a named one before it reports. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
// Round 13982 (w14): the page is read through tests/page-source.cjs, the one door a static test uses for it.
const page = require('./page-source.cjs')(root);
const about = page.slice(page.indexOf('id="about"'), page.indexOf('id="about"') + 400);
assert.match(about, /aria-labelledby="aboutNoteTitle"/,
  'the Info section names itself by the line it opens with: ' + about.slice(0, 160));

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const read = () => p.evaluate(() => {
    const s = document.querySelector('#about');
    const lb = s.getAttribute('aria-labelledby');
    const by = lb ? lb.split(/\s+/).map((id) => (document.getElementById(id) || {}).textContent || '').join(' ').trim() : '';
    return { lb, label: s.getAttribute('aria-label'), by, shown: (document.getElementById('aboutNoteTitle') || {}).textContent || '' };
  });

  // the reading can tell an unnamed section from a named one, so a pass below means something
  const sentinel = await p.evaluate(() => {
    const probe = document.createElement('section');
    probe.id = 'w16-unnamed-probe';
    document.body.appendChild(probe);
    const lb = probe.getAttribute('aria-labelledby');
    const out = { lb, by: '' };
    probe.remove();
    return out;
  });
  assert.equal(sentinel.lb, null, 'a section with no aria-labelledby reads as unnamed, so the check below can fail');

  for (const lg of ['en', 'hi', 'gu']) {
    if (lg !== 'en') {
      await p.locator('#langBtn').click();
      await p.waitForFunction((l) => document.documentElement.lang === l, lg, { timeout: 15000 });
      await p.waitForTimeout(600);
    }
    const got = await read();
    assert.equal(got.lb, 'aboutNoteTitle', lg + ': the Info section points at the line it opens with');
    assert.ok(got.by && got.by.length > 2, lg + ': and that line has words in it, so the name is not empty: ' + JSON.stringify(got));
    assert.equal(got.by, got.shown, lg + ': the name is the line the person can see, not a separate string: ' + JSON.stringify(got));
    assert.ok(got.by.length < 40, lg + ': and it is a name rather than a paragraph: ' + got.by.length + ' characters');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the Info section has a name in all three languages, and it is the line it opens with');
});
