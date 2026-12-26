// Round 9065 (w7): a refusal is a failure too. "Nothing to copy yet." tells the person why the thing they
// just pressed did not happen, and that reason is only useful at the moment they pressed it - but a refusal
// went through the ordinary toast, so it queued behind whatever hint was showing and the press read as
// nothing happening. Round 9064 gave failures the line; this routes the refusals through the same helper.
//
// The criterion, so the judgement is checkable: a message is a refusal if it tells the person why the thing
// they just pressed did not happen. Phrasing does not decide it and neither does where it is raised.
// "Load a video first." and "Nothing to copy yet." are refusals; "Files sorted by date, newest first." is a
// confirmation and stays in the queue; a state the person did not ask for is not a refusal either.
// Round 9065.
const assert = require('node:assert/strict');

const lineText = () => {
  const t = document.getElementById('vpToast');
  const s = t && t.querySelector('.vp-toast-text3391');
  return s ? s.textContent : '';
};

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })));
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);

  await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    const s = t && t.querySelector('.vp-toast-text3391');
    return !!(s && /Low-end mode/.test(s.textContent));
  }, null, { timeout: 20000 });
  const holding = await p.evaluate(lineText);
  assert.match(holding, /Low-end mode/, 'the hint holds the line when the press is made (' + holding + ')');

  const clicked = await p.evaluate(() => {
    const b = document.getElementById('dlHistCopy');
    if (!b) return false;
    b.click();
    return true;
  });
  assert.ok(clicked, 'the copy-downloads control is on the page');

  await p.waitForTimeout(900);
  const said = await p.evaluate(lineText);
  assert.match(said, /Nothing to copy yet/, 'the refusal is on the line at once, not queued behind the hint (' + said + ')');
  assert.doesNotMatch(said, /Low-end mode/, 'and it replaced the hint rather than waiting behind it (' + said + ')');

  await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    const s = t && t.querySelector('.vp-toast-text3391');
    return !!(s && /Low-end mode/.test(s.textContent));
  }, null, { timeout: 15000 });
  const back = await p.evaluate(lineText);
  assert.match(back, /Low-end mode/, 'the hint the refusal cut still gets its turn (' + back + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a refusal takes the line from a showing hint, and the hint still gets its turn');
}).catch((e) => { console.error(e); process.exitCode = 1; });
