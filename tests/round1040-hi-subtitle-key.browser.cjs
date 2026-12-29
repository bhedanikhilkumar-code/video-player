// Round 1040 (repaired in round 9158): the Hindi shortcut row for the subtitle key.
//
// The row used to read "सबटाइटल फ़ाइल लोड करें"; round 8163 named every format the picker accepts, so
// the words between "सबटाइटल" and "फ़ाइल" changed and this pin's literal phrase stopped matching a row
// that had only got better. It asserts the property now - the row is in Devanagari, names every format
// the picker itself accepts (read from the picker's accept list, not copied into the test), and no
// longer carries the old English phrasing.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  for (let i = 0; i < 1; i++) { await p.locator('#langBtn').click(); await p.waitForFunction(() => langBtn.getAttribute('aria-busy') === 'false', null,{timeout:30000}); await p.waitForTimeout(300); }
  assert.equal(await p.evaluate(() => document.documentElement.lang), 'hi');
  const st = await p.evaluate(() => ({
    row: (document.getElementById('sc41') || {}).textContent || '',
    accept: (document.getElementById('subFile314') || {}).accept || '',
  }));
  assert.ok(/[\u0900-\u097F]/.test(st.row), 'the row is in Hindi: ' + JSON.stringify(st.row));
  assert.doesNotMatch(st.row, /with a file open/, 'and carries no English phrasing: ' + JSON.stringify(st.row));
  const formats = (st.accept.match(/\.[a-z0-9]{2,5}/gi) || []).map((s) => s.toLowerCase());
  assert.ok(formats.length >= 4, 'the picker accepts a list of formats: ' + JSON.stringify(st.accept));
  formats.forEach((f) => assert.ok(st.row.toLowerCase().indexOf(f) >= 0, 'the row names ' + f + ', which the picker accepts: ' + JSON.stringify(st.row)));
  assert.deepEqual(errors, []);
  console.log('PASS Hindi shortcut row sc41 names every format its picker accepts, in Hindi');
});
