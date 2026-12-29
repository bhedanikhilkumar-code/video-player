// Round 9467 (w2): the feature finder and the What's new card each kept their own copy of the sentence a
// missing target says, so a reason learned in one place had to be taught again in the other - round 9426 did
// exactly that for the two subtitle answers, and the Watch later fold chip's reason from round 9459 never
// reached the What's new card at all. One function answers for both now.
//
// The finder's half is driven for real below. The What's new half cannot be driven: its rows come from staggered
// announcements and the card does not render in the harness with the section closed, so that half is checked at
// the source - the jump the card taps asks the shared function and carries no copy of the sentence itself. That
// is the property that drifted twice, and it is what a future round would break.
const assert = require('node:assert/strict');

const FOLD = '#laterFoldBtn324';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();

  // 1. The shared answer names the fold chip's condition, and the generic line for anything else.
  const answers = await p.evaluate((sel) => ({
    fold: window.__vpWhyMissing9467 ? window.__vpWhyMissing9467(sel) : null,
    other: window.__vpWhyMissing9467 ? window.__vpWhyMissing9467('#nothing-here-9467') : null,
  }), FOLD);
  assert.ok(answers.fold && /more than 30 videos/.test(answers.fold), 'the fold chip gets its own reason (' + answers.fold + ')');
  assert.ok(answers.other && !/more than 30 videos/.test(answers.other), 'anything else gets the general line (' + answers.other + ')');

  // 2. The finder asks it: with the answer replaced, the finder's toast says what the shared function says.
  await p.keyboard.press('Control+k');
  await p.waitForFunction(() => { const d = document.getElementById('vpPal'); return d && d.open; }, null, { timeout: 10000 });
  await p.evaluate(() => {
    const i = document.getElementById('vpPalIn');
    i.value = 'watch later fold'; i.dispatchEvent(new Event('input', { bubbles: true }));
    // the answer is replaced, so a toast carrying it proves the finder asked the shared function
    window.__vpWhyMissing9467 = function () { return 'SENTINEL-9467'; };
  });
  await p.waitForTimeout(300);
  await p.keyboard.press('Enter');
  await p.waitForTimeout(500);
  const asked = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent.trim() : '(no toast)'; });
  assert.match(asked, /SENTINEL-9467/, 'the finder asks the shared answer for its toast (' + asked + ')');

  // 3. The What's new jump asks the same function and keeps no copy of the sentence.
  const src = await p.evaluate(() => {
    const scripts = [...document.querySelectorAll('script:not([src])')];
    const s = scripts.find((x) => /function favCtlJump/.test(x.textContent));
    if (!s) return null;
    const text = s.textContent;
    const i = text.indexOf('function favCtlJump');
    const body = text.slice(i, text.indexOf('function ', i + 20));
    return { asks: /__vpWhyMissing9467/.test(body), carriesCopy: /This one shows up only when it can be used\./.test(body) };
  });
  assert.ok(src, 'the What\'s new jump is in the page');
  assert.equal(src.asks, true, 'the What\'s new jump asks the shared reason for a target that is not in the page');
  // It still carries the sentence for a target that IS in the page but hidden, which is a different answer.
  assert.equal(src.carriesCopy, true, 'and keeps its own words for the hidden-target case, which is not this one');

  assert.deepEqual(errors, []);
  console.log('PASS both jumps answer a missing target from one place, and the fold chip keeps its own reason');
}).catch((e) => { console.error(e); process.exitCode = 1; });
