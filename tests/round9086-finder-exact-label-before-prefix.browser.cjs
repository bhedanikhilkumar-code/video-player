// Round 9086: an exact feature name beats a longer label starting with that name.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.locator('#palBtn').click();
  const input = p.locator('#vpPalIn');
  const highlighted = p.locator('#vpPalList .is-act');
  const answers = [];
  for (const phrase of ['Sleep timer', 'Sleep timer session recap', 'Equalizer', 'Equalizer flat key']) {
    await input.fill(phrase);
    answers.push(await highlighted.getAttribute('aria-label'));
  }
  assert.deepEqual(answers, ['Sleep timer', 'Sleep timer session recap', 'Equalizer', 'Equalizer flat key']);
  console.log('PASS exact finder labels beat longer prefixes without hiding them');
}).catch(e => { console.error(e); process.exitCode = 1; });
