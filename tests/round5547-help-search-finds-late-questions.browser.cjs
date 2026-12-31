// The Help search (faqSearch) collected the FAQ questions once when the script ran, so
// every question added later (Theme fitting room, Automatic app lock) was invisible to
// it: typing a word from one of those titles said "No question matches that." while the
// question sat right there on screen, and the "N of M questions" line kept the old total.
// The search now reads the live list on every keystroke.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await boot();
  const items = () => p.evaluate(() => [...document.querySelectorAll('#help details.faq')]
    .map(d => ({ title: (d.querySelector('summary') || d).textContent.trim().replace(/\s+/g, ' ') })));
  const all = await items();
  assert.ok(all.length > 2, 'the Help section has questions to search (' + all.length + ')');

  const type = async (v) => {
    await p.evaluate((val) => {
      const box = document.getElementById('faqSearch');
      box.value = val;
      box.dispatchEvent(new Event('input', { bubbles: true }));
    }, v);
    await p.waitForTimeout(120);
    return p.evaluate(() => ({
      msg: document.getElementById('faqSearchMsg').textContent.trim(),
      hidden: [...document.querySelectorAll('#help details.faq')].map(d => d.hidden)
    }));
  };

  // Every question on screen must be findable by its own title.
  const missed = [];
  for (let i = 0; i < all.length; i++) {
    const r = await type(all[i].title.toLowerCase());
    if (r.hidden[i] || r.msg === 'No question matches that.') missed.push(all[i].title);
  }
  assert.deepEqual(missed, [], 'the Help search finds every question, including the ones added after it first ran');

  // The "N of M questions" line counts the live list, not the list from page load.
  const last = all[all.length - 1].title.toLowerCase();
  const hit = await type(last);
  const m = hit.msg.match(/^(\d+) of (\d+) questions$/);
  assert.ok(m, 'the count line reads "N of M questions" (' + hit.msg + ')');
  assert.equal(Number(m[2]), all.length, 'the total in the count line is every question on the page (' + hit.msg + ' vs ' + all.length + ')');
  assert.equal(Number(m[1]), 1, 'a query taken from one question matches exactly one (' + hit.msg + ')');

  // And clearing the box brings every question back.
  const cleared = await type('');
  assert.deepEqual(cleared.hidden, all.map(() => false), 'clearing the box shows every question again');
  assert.equal(cleared.msg, '', 'and the count line goes away');

  assert.deepEqual(errors, []);
  console.log('PASS the Help search finds every question, including the late ones');
});
