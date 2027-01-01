// Round 10018: the sleep line's refusal was still silent on two of its three doors.
//
// 9918 found that #sleepLabel - silenced in 9887 because it ticks - also carries "Load a video first, then set this.",
// and marked that write per-write so it is announced. It fixed one door. The scan in scripts/check-silent-answer-lines.cjs
// found the other two: the "stop after N videos" chips and the "stop when the queue finishes" chip both write the same
// refusal into the same line with no per-write mark, so two paths still refused in silence.
//
// Driven door by door, and the assertion is the state of the line after each click - the text it now holds and whether it
// is a readout or a live answer - because a second identical sentence writes the same text again and a mutation count
// cannot tell the two doors apart (round 10014's lesson).
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await p.waitForTimeout(1200);
  const out = await p.evaluate(async () => {
    const ctl = document.getElementById('controls');
    if (ctl) { ctl.hidden = false; ctl.style.display = 'block'; }
    [...document.querySelectorAll('details')].forEach((d) => { d.open = true; });
    const el = document.getElementById('sleepLabel');
    const read = () => ({ text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60), live: el.getAttribute('aria-live') });
    const results = [];
    const chips = document.querySelectorAll('#sleepVidsChips .chip');
    if (chips[0]) { chips[0].click(); await new Promise((r) => setTimeout(r, 400)); results.push({ door: 'sleepVids chip', ...read() }); }
    const q = document.getElementById('sleepQueueBtn279');
    if (q) { q.click(); await new Promise((r) => setTimeout(r, 400)); results.push({ door: 'sleepQueueBtn279', ...read() }); }
    return { results, chips: chips.length };
  });

  assert.ok(out.chips >= 1, 'the sleep chips are on the page (' + JSON.stringify(out) + ')');
  for (const r of out.results) {
    assert.match(r.text, /Load a video first, then set this\./, r.door + ' says the refusal (' + JSON.stringify(r) + ')');
    assert.equal(r.live, 'polite', r.door + ' says it as an answer, not a readout (' + JSON.stringify(r) + ')');
  }
  assert.ok(out.results.length >= 2, 'both doors were driven (' + JSON.stringify(out) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS ' + out.results.map((r) => r.door + ' -> ' + JSON.stringify(r.text) + ' aria-live=' + r.live).join('; '));
}).catch((e) => { console.error(e); process.exitCode = 1; });
