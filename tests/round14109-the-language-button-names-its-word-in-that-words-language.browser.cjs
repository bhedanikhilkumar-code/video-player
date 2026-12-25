// Round 14109 (w17): the language button's word is in the language it names, and the page says so.
//
// The button's visible label is the endonym of the language a tap switches to - "हिंदी" on the English page,
// "ગુજરાતી" on the Hindi page, "EN" on the Gujarati page - but the button carried no lang of its own, so it
// inherited the page's: a screen reader read a Hindi word with the English voice, a Gujarati word with the Hindi
// voice, and "EN" with the Gujarati voice (WCAG 3.1.2 Language of Parts). Measured before the fix: three modes,
// three mismatches, and the only visible text on the page whose script disagrees with its language.
//
// One element can only carry one lang, and the button's accessible name was the endonym plus an English (or Hindi,
// or Gujarati) sentence - a mixed name no single lang can serve. So the fix keeps the name to the endonym, puts the
// sentence in a description in the page's own language, and sets the button's lang to the word's language. The guard
// reads all three per mode, proves the word is painted with a pixel anchor, locks the two live regions that already
// say the language in the page's language, and mutates the lang back to the page's to prove it can go red.
const assert = require('node:assert');

const PROBE = () => {
  const SCRIPT = (t) => /[\u0900-\u097F]/.test(t) ? 'hi' : /[\u0A80-\u0AFF]/.test(t) ? 'gu' : /[A-Za-z]/.test(t) ? 'en' : '?';
  const eff = (el) => { for (let n = el; n && n.nodeType === 1; n = n.parentElement) { const l = (n.getAttribute('lang') || '').toLowerCase(); if (l) return l.slice(0, 2); } return 'en'; };
  const b = document.getElementById('langBtn');
  if (!b) return { missing: true };
  const page = (document.documentElement.getAttribute('lang') || '').toLowerCase().slice(0, 2);
  const text = (b.textContent || '').trim();
  const al = b.getAttribute('aria-label');
  const name = al || text;
  const ids = (b.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
  const desc = ids.map((id) => document.getElementById(id)).filter(Boolean);
  const descText = desc.map((d) => (d.textContent || '').trim()).join(' ').trim();
  const said = document.getElementById('langSaid');
  const r = b.getBoundingClientRect();
  const dr = desc.length ? desc[0].getBoundingClientRect() : null;
  return {
    page, text, al, name, btnLang: eff(b), ownLang: b.getAttribute('lang'), want: SCRIPT(text),
    nameHasText: !!text && name.indexOf(text) >= 0, descIds: ids, descText: descText.slice(0, 70),
    descLang: desc.length ? eff(desc[0]) : null, descScript: SCRIPT(descText), descBox: dr ? [Math.round(dr.width), Math.round(dr.height)] : null,
    saidText: said ? (said.textContent || '').trim().slice(0, 40) : null, saidScript: said ? SCRIPT(said.textContent || '') : null,
    box: [Math.round(r.width), Math.round(r.height)]
  };
};

// One verdict per mode: what is wrong with this mode's button, in words, so a red run says it.
const JUDGE = (r) => {
  const bad = [];
  if (r.missing) { bad.push('no #langBtn'); return bad; }
  if (!r.nameHasText) bad.push('the name "' + r.name + '" does not contain the visible word "' + r.text + '" (2.5.3)');
  if (r.btnLang !== r.want) bad.push('the word "' + r.text + '" is ' + r.want + ' but the button says ' + r.btnLang);
  if (!r.descIds.length) bad.push('no aria-describedby: the name has to carry the whole sentence');
  else if (!r.descText) bad.push('the description element is empty');
  else {
    if (r.descLang !== r.descScript) bad.push('the description "' + r.descText + '" is ' + r.descScript + ' but says ' + r.descLang);
    if (r.descLang !== r.page) bad.push('the description is ' + r.descLang + ' on a ' + r.page + ' page');
    if (r.descBox && (r.descBox[0] > 2 || r.descBox[1] > 2)) bad.push('the description is painted on the page (' + r.descBox.join('x') + '), so it is not a description but a second visible label');
  }
  if (r.box[0] < 20 || r.box[1] < 16) bad.push('the button has no box (' + r.box.join('x') + ')');
  if (r.saidScript && r.saidScript !== '?' && r.saidScript !== r.page) bad.push('the live region says "' + r.saidText + '" (' + r.saidScript + ') on a ' + r.page + ' page');
  return bad;
};

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot(); await p.waitForTimeout(2500); await p.setViewportSize({ width: 1000, height: 900 });
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(300);

  const waitFor = async (lg) => {
    for (let i = 0; i < 40; i++) {
      const st = await p.evaluate(() => ({ lg: (document.documentElement.getAttribute('lang') || '').toLowerCase(), busy: document.getElementById('langBtn') && document.getElementById('langBtn').getAttribute('aria-busy') }));
      if (st.lg === lg && st.busy !== 'true') return true;
      await p.waitForTimeout(150);
    }
    return false;
  };
  const goTo = async (lg) => {
    for (let i = 0; i < 4; i++) {
      const cur = await p.evaluate(() => (document.documentElement.getAttribute('lang') || '').toLowerCase());
      if (cur === lg) return await waitFor(lg);
      await p.evaluate(() => document.getElementById('langBtn').click());
      await p.waitForTimeout(900);
    }
    return await waitFor(lg);
  };

  const rows = [];
  // Each mode is reached by a tap, so the live region that names the language is filled in all three (at a cold load
  // the English page has never announced anything, and an empty region would pass this check by saying nothing).
  for (const lg of ['hi', 'gu', 'en']) {
    assert.ok(await goTo(lg), 'could not reach the ' + lg + ' page');
    await p.waitForTimeout(700); // the live region is filled 80ms after the repaint
    const r = await p.evaluate(PROBE);
    r.bad = JUDGE(r);
    rows.push(r);
  }
  for (const r of rows.slice().sort((a, b) => ['en', 'hi', 'gu'].indexOf(a.page) - ['en', 'hi', 'gu'].indexOf(b.page))) {
    console.log('  ' + r.page + ': word "' + r.text + '" name "' + r.name + '" own lang ' + JSON.stringify(r.ownLang) + ' -> effective ' + r.btnLang + ' (want ' + r.want + ')');
    console.log('     description ids [' + r.descIds.join(',') + '] lang ' + r.descLang + ' script ' + r.descScript + ' box ' + (r.descBox || []).join('x') + ' text "' + r.descText + '"');
    console.log('     live region says "' + r.saidText + '" (' + r.saidScript + ') box ' + r.box.join('x'));
    for (const b of r.bad) console.log('     FLAG ' + b);
  }
  const flagged = rows.filter((r) => r.bad.length);
  console.log('  ' + rows.length + ' mode(s), ' + flagged.length + ' flagged');

  // Pixel anchor: the word has to be painted, not just in the DOM. Hide it and the button's own pixels must change.
  const inkRows = [];
  for (const lg of ['en', 'hi', 'gu']) {
    await goTo(lg); await p.waitForTimeout(400);
    const b = p.locator('#langBtn');
    const before = await b.screenshot();
    await p.evaluate(() => { const el = document.getElementById('langBtn'); el.dataset.r14109 = el.textContent; el.textContent = ''; });
    await p.waitForTimeout(150);
    const blank = await b.screenshot();
    await p.evaluate(() => { const el = document.getElementById('langBtn'); el.textContent = el.dataset.r14109; delete el.dataset.r14109; });
    await p.waitForTimeout(150);
    const ink = !before.equals(blank);
    inkRows.push({ lg, ink, bytes: before.length });
    console.log('  pixel anchor ' + lg + ': the word changes ' + before.length + ' bytes of the button (' + (ink ? 'painted' : 'NOT painted') + ')');
  }

  // Mutation: put the page's language back on the button and the guard has to see it.
  const mutMode = await p.evaluate(() => (document.documentElement.getAttribute('lang') || '').toLowerCase());
  const mut = await p.evaluate(() => {
    const b = document.getElementById('langBtn');
    const keep = b.getAttribute('lang');
    b.setAttribute('lang', (document.documentElement.getAttribute('lang') || 'en').toLowerCase());
    return { keep };
  });
  const afterMut = await p.evaluate(PROBE);
  const mutFlags = JUDGE(afterMut);
  await p.evaluate((keep) => { const b = document.getElementById('langBtn'); if (keep === null) b.removeAttribute('lang'); else b.setAttribute('lang', keep); }, mut.keep);
  console.log('  mutation self-check: lang back to the page\'s on the ' + mutMode + ' page -> ' + (mutFlags.length ? 'flagged (' + mutFlags[0] + ')' : 'NOT flagged'));

  assert.ok(rows.length === 3, 'expected three language modes, measured ' + rows.length);
  assert.deepStrictEqual(flagged.map((r) => r.page), [], 'modes still wrong: ' + flagged.map((r) => r.page + ' [' + r.bad.join('; ') + ']').join(' | '));
  assert.ok(inkRows.every((r) => r.ink), 'the word is not painted in: ' + inkRows.filter((r) => !r.ink).map((r) => r.lg).join(','));
  assert.ok(mutFlags.length > 0, 'the mutation was not flagged - the guard cannot go red');
  assert.strictEqual(errors.length, 0, 'page errors: ' + errors.slice(0, 3).join(' | '));
  console.log('PASS the language button names its word in that word\'s own language - 3 modes (en, hi, gu), word painted in each, description in the page language, mutation flagged');
});
