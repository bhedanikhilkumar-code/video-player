// Three fields were named by something other than what is on screen: #selSrc by its own option list ("Favourites / Watch
// later"), #circuitPick421 by its placeholder option ("Choose a saved loop"), and #xkAct280 by a sentence that shares no
// words with the label beside it ("Pick an action for your own key" while the page reads "Your own keys"). Each now has a
// visible label wired with for/id, and that label is the name. This guard reads the name the field gets - its associated
// label, which is what a screen reader announces - in English, Hindi and Gujarati, and refuses a name that is the option
// list, the placeholder, or that does not contain the words on screen.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const FIELDS = [['selSrc', 'selSrcL', 'selBtn'], ['circuitPick421', 'circuitPickL421', ''], ['xkAct280', 'xkLab280', '']];

  const reveal = async (id, btn) => {
    if (btn) await p.evaluate((b) => { const el = document.getElementById(b); if (el && el.getAttribute('aria-expanded') !== 'true') el.click(); }, btn);
    await p.evaluate((i) => {
      let el = document.getElementById(i);
      if (!el) return;
      let n = el;
      // The circuit card lives inside the player's control strip, which the app hides until a video is loaded. Revealing
      // the ancestors is what loading a video does, and it is the only way to see whether the label really renders.
      while (n && n !== document.body) {
        if (n.tagName === 'DETAILS') n.open = true;
        if (n.hidden) n.hidden = false;
        n = n.parentElement;
      }
    }, id);
    await p.waitForTimeout(200);
  };
  const readOne = (id, lid) => p.evaluate(([i, l]) => {
    const el = document.getElementById(i), lab = document.getElementById(l);
    return {
      exists: !!el,
      label: lab ? (lab.textContent || '').trim() : '',
      labelTag: lab ? lab.tagName.toLowerCase() : '',
      labelFor: lab ? lab.getAttribute('for') : null,
      labelShown: !!(lab && lab.getClientRects().length),
      aria: el ? el.getAttribute('aria-label') : null,
      name: el && el.labels && el.labels[0] ? (el.labels[0].textContent || '').trim() : '',
      opts: el ? [...el.options].map((o) => (o.textContent || '').trim()) : [],
      shown: !!(el && el.getClientRects().length),
    };
  }, [id, lid]);

  const seen = {};
  for (const lang of ['en', 'hi', 'gu']) {
    if (lang !== 'en') {
      await p.evaluate((l) => { const k = 'vp-prefs.v1'; const prefs = JSON.parse(localStorage.getItem(k) || '{}'); prefs.lang = l; localStorage.setItem(k, JSON.stringify(prefs)); }, lang);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    }
    for (const [id, lid, btn] of FIELDS) {
      await reveal(id, btn);
      const r = await readOne(id, lid);
      assert.ok(r.exists, id + ' is on the page (' + lang + ')');
      // An aria-label may stand in front of the label (the own-keys sweep keeps one so the text follows the app
      // language), but it must say exactly what the visible label says - anything else is a second name on screen.
      if (r.aria !== null) assert.equal(r.aria, r.label, id + ': the aria-label says what the visible label says (' + lang + ')');
      assert.ok(r.label, id + ' has a visible label (' + lang + ')');
      assert.ok(r.labelShown, id + "'s label is rendered, so its text is the name (" + lang + ')');
      assert.equal(r.labelFor, id, "the label points at the field it names (" + lang + ')');
      assert.equal(r.name, r.label, id + ': the name a screen reader gets is its label text (' + lang + ')');
      const joined = r.opts.join(' / ');
      assert.ok(r.name !== joined, id + ': the name is not its option list (' + lang + ')');
      for (const o of r.opts) {
        if (o.length > 3) assert.notEqual(r.name, o, id + ': the name is not one of its own options, "' + o + '" (' + lang + ')');
      }
      seen[lang] = (seen[lang] || []).concat(id + '=' + JSON.stringify(r.name));
    }
  }
  assert.notEqual(seen.hi[0], seen.en[0], 'the label follows the app language into Hindi: ' + JSON.stringify(seen.en) + ' vs ' + JSON.stringify(seen.hi));
  assert.notEqual(seen.gu[0], seen.en[0], 'the label follows the app language into Gujarati: ' + JSON.stringify(seen.en) + ' vs ' + JSON.stringify(seen.gu));
  console.log('names ' + JSON.stringify(seen));
  console.log('PASS the three fields are named by their visible labels, in English, Hindi and Gujarati');
});
