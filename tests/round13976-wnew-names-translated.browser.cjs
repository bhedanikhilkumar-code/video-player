/* Round 14000 (w11): the What's new card's names are translated - and now a guard measures that on the card, not on the source text.
   The card renders each registered name through T() (name.textContent = T(w[0])), so a name with no row stays English in
   Hindi and Gujarati. The older guards that claimed "translated latest What is new" assert the rendered name equals T(key),
   and that is true even when no row exists, because both sides are then the English key - the claim held over an untranslated
   card and could not catch the next name registered without rows.
   Three source-text measurements of this same question were wrong before this guard: a fixed-size window cut long rows and
   reported 71 missing, a row-shape assumption (only "name": [...] rows, not TR_MSG["name"] = [...]) reported 10 missing,
   and one scan ran after an apply script had written rows into the working tree and reported 0 missing. Each was a parse
   disagreeing with the app. So this guard asks the app: for every name the source registers, T() under hi must return
   Devanagari and under gu Gujarati, never the English key. It reads the name list from the source (that is where names are
   registered) and the translation from the running page (that is what the card shows). */
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');

const DEVANAGARI = /[\u0900-\u097F]/;
const GUJARATI = /[\u0A80-\u0AFF]/;
const SCRIPT = { hi: DEVANAGARI, gu: GUJARATI };
const NOT_A_NAME = 'Some brand new feature that has no row';

process.chdir(path.join(__dirname, '..'));

function registeredNames() {
  const src = require('./page-source.cjs')();
  return [...new Set([...src.matchAll(/__vpWnew283\(\s*"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]))];
}

// The fixture runs inside the page, through the same T() the card uses, so a name that is not registered must be reported.
function check({ names, lang }) {
  const dev = /[\u0900-\u097F]/, guj = /[\u0A80-\u0AFF]/;
  const ok = lang === 'hi' ? dev : guj;
  const bad = [];
  for (const n of names) {
    const v = String(T(n) == null ? '' : T(n)).trim();
    if (!v) bad.push(n + ' (T returned nothing)');
    else if (v === n) bad.push(n + ' (no row - the card shows English)');
    else if (!ok.test(v)) bad.push(n + ' -> ' + v);
  }
  return bad;
}

(async () => {
  const names = registeredNames();
  assert.ok(names.length > 500, 'the source registers the What\'s new names: found ' + names.length);

  await harness(async ({ p, boot }) => {
    for (const lang of ['hi', 'gu']) {
      await boot();
      await p.waitForTimeout(800);
      await p.evaluate((l) => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l })); }, lang);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForTimeout(1800);

      // the fixture first: an unregistered name must come back as itself, so this guard can go red
      const fx = await p.evaluate((n) => String(T(n)).trim() === n, NOT_A_NAME);
      assert.equal(fx, true, 'the fixture: a name with no row reads as itself in ' + lang + ', which is what this guard reports');

      const bad = await p.evaluate(check, { names: names, lang: lang });
      assert.deepEqual(bad, [], 'under ' + lang + ' a What\'s new entry name reads English on the card - add its ' + (lang === 'hi' ? 'Hindi' : 'Gujarati') + ' row');
      console.log('round14000: ' + lang + ' - all ' + names.length + " What's new entry names render in " + (lang === 'hi' ? 'Devanagari' : 'Gujarati') + ' on the card');
    }
  });
  console.log("round14000: the What's new card renders every registered entry name in Hindi and in Gujarati");
})().catch((e) => { console.error('round14000 FAIL: ' + (e && e.message)); process.exit(1); });
