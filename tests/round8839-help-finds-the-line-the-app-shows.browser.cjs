// Round 8839 (w6): the app's download status says "waking the free server - trying again automatically..." and "Still
// waking the free server - trying again automatically...". The help asked "Why does the downloader say "waking up the free
// server"?" - a phrase the app never shows - and searching the help for the line actually on screen answered "No question
// matches that." Measured on main: "waking the free server" found nothing; "waking up the free server" found the question.
// The answer now quotes the line the person is looking at.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, openSource }) => {
  await openSource();
  const answer = await p.evaluate(() => document.getElementById('faq3a').textContent);
  assert.match(answer, /waking the free server - trying again automatically/, 'the answer quotes the line the app shows: ' + answer.slice(0, 220));

  const search = async (q) => {
    await p.evaluate((qq) => { const el = document.getElementById('faqSearch'); el.value = qq; el.dispatchEvent(new Event('input', { bubbles: true })); }, q);
    await p.waitForTimeout(400);
    return p.evaluate(() => {
      const msg = document.getElementById('faqSearchMsg');
      const details = [...document.querySelectorAll('#help details.faq')];
      const found = details.some((d) => ((d.querySelector('summary') || {}).textContent || '').indexOf('waking') >= 0 && !d.hidden);
      return { msg: msg && !msg.hidden ? msg.textContent : '', found };
    });
  };
  const shown = await search('waking the free server');
  assert.equal(shown.msg, 'One of 12 questions', 'searching the line on screen finds the question: ' + JSON.stringify(shown));
  console.log('Round 8839: searching the help for the line the downloader shows finds the question about it');
});
