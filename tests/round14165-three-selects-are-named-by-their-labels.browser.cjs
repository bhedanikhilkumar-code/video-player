// Three selects on the page were named by their own option lists - #hxRange as "Last 30 days / Last 6 months / Everything",
// #hxDest as "Add to Watch later / Add to favourites", #calSrc as "Queue / Watch later" - and none of them had a visible
// label, so a screen-reader user heard the options where the field's name belongs and a sighted user had nothing to read.
// Each now carries a visible label wired with for/id, and the label is the name. This guard reads the name the field gets
// (its associated label, which is what a screen reader announces), in English, Hindi and Gujarati, and refuses a name that
// is the option list or that does not follow the app language.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const FIELDS = [['hxRange', 'hxRangeL', 'hxBtn'], ['hxDest', 'hxDestL', 'hxBtn'], ['calSrc', 'calSrcL', 'calBtn']];

  const openPanel = async (btn) => {
    await p.evaluate((b) => { const el = document.getElementById(b); if (el && el.getAttribute('aria-expanded') !== 'true') el.click(); }, btn);
    await p.waitForTimeout(200);
  };
  const readOne = (id, lid) => p.evaluate(([i, l]) => {
    const el = document.getElementById(i), lab = document.getElementById(l);
    return {
      exists: !!el,
      label: lab ? (lab.textContent || '').trim() : '',
      labelShown: !!(lab && lab.getClientRects().length),
      labelFor: lab ? lab.getAttribute('for') : null,
      aria: el ? el.getAttribute('aria-label') : null,
      // what a screen reader announces for a labelled control: its label's text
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
      await openPanel(btn);
      const r = await readOne(id, lid);
      assert.ok(r.exists, id + ' is on the page (' + lang + ')');
      assert.equal(r.aria, null, id + ' is named by its label, not by an aria-label built from its options (' + lang + ')');
      assert.ok(r.label, id + ' has a visible label (' + lang + ')');
      assert.ok(r.labelShown, id + "'s label is rendered, so its text is the name (" + lang + ')');
      assert.equal(r.labelFor, id, "the label points at the field it names (" + lang + ')');
      assert.equal(r.name, r.label, id + ': the name a screen reader gets is its label text (' + lang + ')');
      const joined = r.opts.join(' / ');
      assert.ok(r.name !== joined, id + ': the name is not its option list (' + lang + ')');
      for (const o of r.opts) {
        if (o.length > 3) assert.ok(r.name.indexOf(o) < 0, id + ': the name does not read as one of its own options, "' + o + '" (' + lang + ')');
      }
      seen[lang] = (seen[lang] || []).concat(id + '=' + JSON.stringify(r.name));
    }
  }
  // the label follows the app language: a Hindi label that stayed English would pass every check above
  assert.notEqual(seen.hi[0], seen.en[0], 'the label follows the app language into Hindi: ' + JSON.stringify(seen.en) + ' vs ' + JSON.stringify(seen.hi));
  assert.notEqual(seen.gu[0], seen.en[0], 'the label follows the app language into Gujarati: ' + JSON.stringify(seen.en) + ' vs ' + JSON.stringify(seen.gu));
  console.log('names ' + JSON.stringify(seen));
  console.log('PASS the three selects are named by their visible labels, in English, Hindi and Gujarati');
});
