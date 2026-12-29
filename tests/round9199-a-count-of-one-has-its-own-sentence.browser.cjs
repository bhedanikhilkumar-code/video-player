// Round 9199: a count of one reads as one, on both count lines.
//
// One sentence served every count, so on a Gujarati page a single matching help question read
// "12 માંથી 1 પ્રશ્નો" - a plural noun after one - and the shortcut sheet's line used the singular
// "શોર્ટકટ" for eight matches. Round 9151 fixed the same shape on the storage card by giving the one case
// its own sentence; these are that sentence for the help card and the shortcut sheet.
//
// The live half reads both lines at one match and at many, in Gujarati and Hindi, and fails naming the
// line and the text it showed.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const setLang = (lg) => p.evaluate((lg) => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = lg; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
  }, lg);
  const ask = (q) => p.evaluate((q) => {
    const b = document.getElementById('faqSearch');
    b.focus(); b.value = q; b.dispatchEvent(new Event('input', { bubbles: true }));
    return { msg: (document.getElementById('faqSearchMsg') || {}).textContent,
      shown: [...document.querySelectorAll('#help details.faq')].filter((d) => !d.hidden && !(d.closest && d.closest('#whatsNewCard'))).length };
  }, q);

  await setLang('gu');
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const one = await ask('theme');
  assert.equal(one.shown, 1, 'one question matches (' + one.msg + ')');
  assert.ok(/એક પ્રશ્ન/.test(one.msg), 'a single match is said in the singular (' + one.msg + ')');
  assert.ok(one.msg.indexOf('1 પ્રશ્નો') < 0, 'and not as a plural after one (' + one.msg + ')');

  const many = await ask('download');
  assert.ok(many.shown > 1, 'several questions match (' + many.msg + ')');
  assert.ok(/પ્રશ્નો/.test(many.msg), 'several matches keep the plural (' + many.msg + ')');

  // The shortcut sheet's line, at many and at one. The one case needs a word that appears in exactly one
  // row, so the sheet is asked for such a word instead of the test carrying one that a later round could
  // put in a second row.
  await p.keyboard.press('?');
  await p.waitForTimeout(500);
  const sheet = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('#scHelpOverlay .sc-help-list li')];
    const counts = new Map();
    rows.forEach((li) => {
      const seen = new Set((li.textContent.match(/[A-Za-z\u0900-\u097F\u0A80-\u0AFF]{4,}/g) || []).map((w) => w.toLowerCase()));
      seen.forEach((w) => counts.set(w, (counts.get(w) || 0) + 1));
    });
    const unique = [...counts.keys()].find((w) => counts.get(w) === 1) || '';
    const box = document.getElementById('scSheetFind');
    const read = () => (document.getElementById('scSheetFindCount') || {}).textContent;
    box.focus(); box.value = 'subtitle'; box.dispatchEvent(new Event('input', { bubbles: true }));
    const manyLine = read();
    box.value = unique; box.dispatchEvent(new Event('input', { bubbles: true }));
    const oneLine = read();
    return { unique, manyLine, oneLine };
  });
  assert.ok(/શોર્ટકટો/.test(sheet.manyLine), 'several shortcuts take the plural (' + sheet.manyLine + ')');
  assert.ok(/એક શોર્ટકટ/.test(sheet.oneLine), 'one shortcut is said in the singular (' + sheet.oneLine + ', word "' + sheet.unique + '")');

  await setLang('hi');
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  const hiOne = await ask('theme');
  assert.equal(hiOne.shown, 1, 'one question matches on the Hindi page (' + hiOne.msg + ')');
  assert.ok(/में से एक सवाल/.test(hiOne.msg), 'and Hindi says it as one (' + hiOne.msg + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a count of one has its own sentence on both count lines');
}).catch((e) => { console.error(e); process.exitCode = 1; });
