// Round 9363: the listening card tells a person what to do, and whose rule the screen is.
//
// "Keep listening here with the video visible on your phone" read as the app promising that listening carries on. What
// happens when the screen locks or another app opens is the phone and browser's decision; the app can only ask. The card
// now gives the steps and names that limit, so a person who locks the screen is not left thinking the app broke.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const card = await p.evaluate(() => {
    const t = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
    return {
      intro: t(document.getElementById('listenIntro')),
      step: t(document.querySelector('#backgroundHelp .listen-steps li:nth-child(2) span')),
    };
  });
  assert.match(card.intro, /leave this app open and your screen on/i, 'the card gives the step as an instruction: ' + card.intro);
  assert.match(card.intro, /your phone and browser decide whether it does/i, 'and says the staying-awake part is the phone\'s decision: ' + card.intro);
  assert.match(card.step, /leave this app open and your screen on/i, 'the second step is an instruction too: ' + card.step);
  assert.match(card.step, /that is the phone's rule, and this app cannot change it/i, 'and says who decides when the screen locks: ' + card.step);

  console.log('Round 9363: the listening card gives steps and names the phone\'s rule - "' + card.intro + '"');
  process.exit(0);
});
