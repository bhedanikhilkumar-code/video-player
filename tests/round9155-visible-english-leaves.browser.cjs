// Round 9155: nothing on screen stays in English on a Hindi or Gujarati page, unless the allow list
// says why.
//
// The check that found round 9154 was a one-off script that flagged every element holding Latin words,
// which returned 22 hits and 21 of them invisible - a list of suspicions, not defects. Requiring a
// rendered rect cut it to three, two of them legitimate. This is that check as a standing guard, with
// the legitimate words in tests/visible-english-allow.cjs, each with its reason.
//
// A negative control runs first: the sweep is handed an element with English text it has never seen and
// must report it, so a broken detector cannot pass by finding nothing.
// Scope: text that is rendered when the page loads in that language. Text that only appears after an
// interaction is covered by the pin for that interaction (round 9154 is the storage card's).
const assert = require('node:assert/strict');
const ALLOW = require('./visible-english-allow.cjs');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();

  const sweep = () => p.evaluate((allow) => {
    const ok = new RegExp('^(' + Object.keys(allow).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + '|[A-Z]|F\\d{1,2}|p|px|s|min|h)$');
    const bad = [];
    document.querySelectorAll('button, summary, label, h2, h3, h4, p, li, span, div').forEach((el) => {
      if (!el.getClientRects().length) return;           // not on screen
      if (el.querySelector('button, summary, p, li, div')) return;  // leaves only, so one sentence is reported once
      const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!txt || txt.length > 140) return;
      const words = txt.match(/[A-Za-z][A-Za-z0-9'’.-]{2,}/g) || [];
      const real = words.filter((w) => !ok.test(w));
      if (real.length >= 2) bad.push({ id: el.id || el.tagName, words: real.slice(0, 5), txt: txt.slice(0, 70) });
    });
    return { lang: document.documentElement.lang, bad };
  }, ALLOW);

  const setLang = async (target) => {
    for (let i = 0; i < 3; i++) {
      if (await p.evaluate(() => document.documentElement.lang) === target) return;
      await p.evaluate(() => document.getElementById('langBtn').click());
      await p.waitForTimeout(2200);
    }
    throw new Error('could not switch the page to ' + target);
  };

  // negative control: the detector must see English it has never been told about
  await p.evaluate(() => {
    const d = document.createElement('p'); d.id = 'probe9155'; d.textContent = 'The quick brown fox jumps';
    document.body.appendChild(d);
  });
  let control = await sweep();
  assert.ok(control.bad.some((b) => b.id === 'probe9155'), 'the sweep reports a sentence it was not told about: ' + JSON.stringify(control.bad.slice(0, 3)));
  await p.evaluate(() => { const d = document.getElementById('probe9155'); if (d) d.remove(); });

  for (const lang of ['hi', 'gu']) {
    await setLang(lang);
    const st = await sweep();
    assert.equal(st.lang, lang, 'the page is in ' + lang);
    assert.deepEqual(st.bad, [], 'on screen in ' + lang + ', these still read English: ' + JSON.stringify(st.bad));
  }

  // Round 9156 (w2): the shortcut sheet is the one surface a person opens with a key, and the panel's
  // copy of its rows sits inside a closed details at load, so the sweep above never saw them. The sheet
  // is opened the way a person opens it - "?" - and swept the same way. Its own find box is driven too,
  // because the rows there are clones and the English words they remember for the finder (round 5975)
  // have to survive the cloning.
  const sweepIn = (root) => p.evaluate(({ allow, root }) => {
    const ok = new RegExp('^(' + Object.keys(allow).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + '|[A-Z]|F\\d{1,2}|p|px|s|min|h)$');
    const bad = [];
    document.querySelectorAll(root + ' *').forEach((el) => {
      if (!el.getClientRects().length) return;
      if (el.querySelector('button, summary, p, li, div')) return;
      const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!txt || txt.length > 140) return;
      const words = txt.match(/[A-Za-z][A-Za-z0-9'’.-]{2,}/g) || [];
      const real = words.filter((w) => !ok.test(w));
      if (real.length >= 2) bad.push({ id: el.id || el.tagName, words: real.slice(0, 5), txt: txt.slice(0, 70) });
    });
    return bad;
  }, { allow: ALLOW, root });

  await setLang('hi');
  await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await p.keyboard.type('?');
  await p.waitForTimeout(900);
  assert.ok(await p.evaluate(() => !!document.getElementById('scHelpOverlay')), 'the shortcut sheet opened on ?');
  assert.deepEqual(await sweepIn('#scHelpOverlay'), [], 'the shortcut sheet reads English on a Hindi page: ' + JSON.stringify(await sweepIn('#scHelpOverlay')));

  // an English word typed into the sheet's own finder still finds its rows, though the rows are clones
  await p.evaluate(() => { const f = document.querySelector('#scHelpOverlay #scSheetFind'); f.value = 'subtitle'; f.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(500);
  const found = await p.evaluate(() => Array.from(document.querySelectorAll('#scHelpOverlay .sc-help-list li')).filter((li) => !li.hidden).length);
  assert.ok(found > 0, 'an English word finds its rows in the sheet on a Hindi page: ' + found);

  assert.deepEqual(errors, []);
  console.log('PASS no element on screen keeps English words on a Hindi or Gujarati page, in the page or in the shortcut sheet, outside the allow list\'s reasons');
}).catch((e) => { console.error(e); process.exitCode = 1; });
