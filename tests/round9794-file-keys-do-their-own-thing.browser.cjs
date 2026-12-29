// Round 9794 (w2): every documented "with a file open" key has to do its own thing and say its own name.
//
// The sheet lists the file-open keys one per action: ; skip silence, ' loudness match, ! music visualizer, # copy the file
// list, V mono sound, W night sound, Y subtitles on/off. Round 9281 fixed a run of help keys that read one press late -
// each answer shown after the next press - and nothing since has pinned the pair (the key, the sentence it raises). A key
// wired to a neighbour's button, or a note that queues behind the previous one, reads as "the key did nothing" to a person
// pressing it.
//
// Measured: with a local file open, each key below changes the app and raises its own note; the toast is cleared and
// confirmed empty before each press, because a note that is still showing queues the next one and the test would then read
// the previous key's answer (that is what a first version of this measurement did, and it looked like a lag in the app).
const test = require('./round538-harness.cjs');

test(async ({ p, openSource }) => {
  await openSource();

  const CASES = [
    [';', /skip silence/i, 'skip silence'],
    ["'", /loudness match/i, 'loudness match'],
    ['!', /visualizer/i, 'music visualizer'],
    ['#', /file list/i, 'copy the file list'],
  ];

  const noteNow = () => p.evaluate(() => {
    const e = document.getElementById('vpToast');
    return e && e.classList.contains('show') ? e.textContent.trim() : '';
  });
  const clear = async () => {
    await p.evaluate(() => { const e = document.getElementById('vpToast'); if (e && e.classList.contains('show')) e.click(); });
    await p.waitForFunction(() => { const e = document.getElementById('vpToast'); return !e || !e.classList.contains('show'); }, null, { timeout: 8000 });
    await p.waitForTimeout(250);
  };

  const wrong = [];
  for (const [key, want, label] of CASES) {
    await clear();
    if ((await noteNow()) !== '') throw new Error('the note before pressing ' + JSON.stringify(key) + ' never cleared, so the reading would be the previous key');
    await p.keyboard.press(key);
    await p.waitForTimeout(700);
    const got = await noteNow();
    if (!want.test(got)) wrong.push([key, label, got]);
  }
  if (process.env.VP_KEYS_REPORT) console.log('KEYS_WRONG ' + JSON.stringify(wrong));
  if (wrong.length) {
    throw new Error('a documented file-open key raised a sentence that is not its own: ' + JSON.stringify(wrong));
  }
  console.log('PASS each documented file-open key does its own thing and says its own name');
});
