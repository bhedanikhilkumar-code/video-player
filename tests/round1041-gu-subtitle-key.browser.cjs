// Round 1041 (repaired in round 9158): the Gujarati shortcut row for the subtitle key.
//
// Same repair as its Hindi sibling: round 8163 named every accepted format inside this row, so the
// literal phrase this pin held stopped matching a row that had only got better. It asserts the
// property now, and compares the row against the picker's own accept list rather than against words
// copied into the test.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  for (let i = 0; i < 2; i++) { await p.locator('#langBtn').click(); await p.waitForFunction(() => langBtn.getAttribute('aria-busy') === 'false', null,{timeout:30000}); await p.waitForTimeout(300); }
  assert.equal(await p.evaluate(() => document.documentElement.lang), 'gu');
  const st = await p.evaluate(() => ({
    row: (document.getElementById('sc41') || {}).textContent || '',
    accept: (document.getElementById('subFile314') || {}).accept || '',
  }));
  assert.ok(/[\u0A80-\u0AFF]/.test(st.row), 'the row is in Gujarati: ' + JSON.stringify(st.row));
  assert.doesNotMatch(st.row, /with a file open/, 'and carries no English phrasing: ' + JSON.stringify(st.row));
  const formats = (st.accept.match(/\.[a-z0-9]{2,5}/gi) || []).map((s) => s.toLowerCase());
  assert.ok(formats.length >= 4, 'the picker accepts a list of formats: ' + JSON.stringify(st.accept));
  formats.forEach((f) => assert.ok(st.row.toLowerCase().indexOf(f) >= 0, 'the row names ' + f + ', which the picker accepts: ' + JSON.stringify(st.row)));
  assert.deepEqual(errors, []);
  console.log('PASS Gujarati shortcut row sc41 names every format its picker accepts, in Gujarati');
});
