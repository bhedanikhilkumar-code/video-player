// Run with: node tests/round12863-lane13-the-check-card-names-the-button-it-shows.test.cjs
//
// Round 12863 (lane 13): the check card's hint said "Nothing is deleted until you press Remove." Measured on the tip, with a
// video loaded so the card is on screen: the hint is shown, and the only buttons in the card are Check now (shown) and
// "Remove these" (hidden until a check finds something). So the sentence named a control that is not on screen yet, by a
// word the control does not carry.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));
const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const thrown = [];
  p.on('pageerror', (e) => thrown.push(String(e.message).split('\n')[0].slice(0, 160)));
  await p.setViewportSize({ width: 1280, height: 900 });
  await boot();
  await p.waitForTimeout(1200);
  await fake.install(p);
  await p.evaluate(() => { const i = document.querySelector('#url, #linkInput, input[type="url"]'); i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
  await fake.waitForCommand(p, 'setVolume', 20000);
  await p.waitForTimeout(1500);
  const read = await p.evaluate(() => {
    const vis = (e) => !!(e && !e.hidden && e.getBoundingClientRect().height > 0);
    const card = document.getElementById('chkCard268');
    if (card && !card.open) card.open = true;
    const hint = [...document.querySelectorAll('#chkCard268 *')].filter((e) => /finds videos in your queue/i.test(e.textContent || ''))[0];
    const btn = document.getElementById('chkRm268');
    return { cardShown: !!(card && vis(card)), hint: hint ? (hint.textContent || '').replace(/\s+/g, ' ').trim() : '',
      hintShown: !!(hint && vis(hint)), buttonLabel: btn ? (btn.textContent || '').trim() : 'ABSENT', buttonShown: !!(btn && vis(btn)) };
  });
  assert.equal(read.cardShown, true, 'premise: the check card is on screen with a video loaded');
  assert.equal(read.hintShown, true, 'premise: and its hint is the line being read');
  assert.equal(read.buttonShown, false, 'premise: the remove button is not on screen until a check finds something');
  assert.equal(read.buttonLabel, 'Remove these', 'premise: and the button it will show is labelled Remove these');
  assert.ok(!/press Remove\./.test(read.hint), 'the hint does not tell a person to press a control that is not on screen, by a word the control does not carry: ' + read.hint);
  assert.match(read.hint, /Remove these/, 'it names the button by the label that button carries: ' + read.hint);
  assert.match(read.hint, /Check now/, 'and it names the control that is on screen, which is how the other one appears: ' + read.hint);
  assert.deepEqual(thrown, [], 'the page threw nothing: ' + thrown.join(' | '));
  console.log('PASS the check card names Check now and the Remove these button it actually shows.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
