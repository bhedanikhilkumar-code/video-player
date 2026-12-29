/* Round 8146 (w2): the line under the own subtitle row, "Both save chips write the same cues...", was built
   twice - a second <p> with the same id, a second hidden flag and a second translate line. Only the second
   element was ever shown, so nothing looked wrong, but the page carried two nodes with one id and
   getElementById("subSaveSame316") answered with the dead one: anything that read or wrote that id expecting
   the visible node would have changed nothing a person could see, which reads as a mystery the day someone
   adds a reference to it. One node, one id, one hidden flag, one translate line now.
   Driven in the app: a local file and a .srt through the app's own picker, then the hint is counted, read and
   checked against getElementById, then the language button is pressed and the same single node is read in
   Hindi.
   The Hindi row keeps the ".srt" and ".vtt" extensions in Latin letters, so the translation check reads for
   Devanagari and for the absence of the English sentence rather than for the absence of Latin letters.
   Not covered here: the row's other chips, and whether the sync row's save chip is on screen beside it. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  const EN = 'Both save chips write the same cues with the same timing - the own subtitle row as .srt, the sync row as .vtt.';

  const loadSub = async () => {
    await p.evaluate(() => {
      const input = document.getElementById('subFile314');
      const f = new File(['1\n00:00:06,000 --> 00:00:12,000\nCue one\n'], 'probe.srt', { type: 'text/plain' });
      Object.defineProperty(input, 'files', { value: [f], configurable: true });
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await p.waitForTimeout(700);
  };
  const shape = () => p.evaluate(() => {
    const all = Array.from(document.querySelectorAll('[id="subSaveSame316"]'));
    const byId = document.getElementById('subSaveSame316');
    return {
      count: all.length,
      visible: all.filter((e) => !e.hidden && getComputedStyle(e).display !== 'none').length,
      byIdHidden: byId ? byId.hidden : null,
      text: byId ? byId.textContent.trim() : null,
    };
  });

  await pick([files[0]]);
  await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && isFinite(v.duration); }, null, { timeout: 30000 });
  await loadSub();

  // One node, and it is the node getElementById answers with.
  let s = await shape();
  assert.equal(s.count, 1, 'the page holds one node with this id: ' + s.count);
  assert.equal(s.visible, 1, 'and it is the one on screen: ' + JSON.stringify(s));
  assert.equal(s.byIdHidden, false, 'getElementById answers with the shown node, not a dead twin: ' + JSON.stringify(s));
  assert.equal(s.text, EN, 'the line reads what it says: ' + JSON.stringify(s.text));

  // The one node still translates: English, then Hindi through the language button.
  await p.evaluate(() => document.getElementById('langBtn').click());
  await p.waitForFunction(() => document.documentElement.lang === 'hi', null, { timeout: 10000 });
  await p.waitForTimeout(600);
  s = await shape();
  assert.equal(s.count, 1, 'still one node after the language change: ' + s.count);
  assert.match(s.text, /[\u0900-\u097F]/, 'the one node is translated, so the surviving line is the wired one: ' + JSON.stringify(s.text));
  assert.doesNotMatch(s.text, /Both save chips/, 'and it is not the English sentence any more: ' + JSON.stringify(s.text));
});
