/* Round 3528: the listening-practice card must not silently discard a typed answer
   when the reader moves to another line. Text typed for a line is kept per line. */
const fx = require('./vp-fixtures.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto('http://localhost:8538/?cb=listen3528', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(700);
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.waitForTimeout(1600);
  // Round 8517: the cue file came from another lane's /tmp, so this could not run anywhere else.
await p.setInputFiles('#trFile261', fx.srt('cues.srt'));
  await p.waitForTimeout(1800);
  await p.evaluate(() => {
    const c = document.getElementById('listeningCard261');
    const d = c.closest('details');
    if (d && !d.open) d.querySelector('summary').click();
  });
  await p.waitForTimeout(400);
  const val = () => p.evaluate(() => document.getElementById('lsInput261').value);
  const type = (t) => p.evaluate((t) => {
    const i = document.getElementById('lsInput261');
    i.focus(); i.value = t; i.dispatchEvent(new Event('input', { bubbles: true }));
  }, t);
  const press = (id) => p.evaluate((id) => document.getElementById(id).click(), id);
  const line = () => p.evaluate(() => document.getElementById('lsLine261').textContent);

  // line 1: type an answer
  await type('first line answer');
  await p.waitForTimeout(120);
  const typed = await val();
  // move to line 2
  await press('lsNext261');
  await p.waitForTimeout(250);
  const onLine2 = await val();
  const line2Label = await line();
  // type a different answer on line 2
  await type('second line answer');
  await p.waitForTimeout(120);
  // back to line 1: the first answer must still be there
  await press('lsPrev261');
  await p.waitForTimeout(250);
  const backOnLine1 = await val();
  // forward again: line 2 keeps its own answer
  await press('lsNext261');
  await p.waitForTimeout(250);
  const backOnLine2 = await val();
  // restart clears the exercise
  await press('lsReset261');
  await p.waitForTimeout(250);
  const afterReset = await val();

  const out = { typed, onLine2, line2Label, backOnLine1, backOnLine2, afterReset };
  const problems = [];
  if (typed !== 'first line answer') problems.push('could not type into the answer box');
  if (onLine2 !== '') problems.push('line 2 started with text: ' + JSON.stringify(onLine2));
  if (backOnLine1 !== 'first line answer') problems.push('typed answer for line 1 was lost on Next/Previous (got ' + JSON.stringify(backOnLine1) + ')');
  if (backOnLine2 !== 'second line answer') problems.push('line 2 answer not restored (got ' + JSON.stringify(backOnLine2) + ')');
  if (afterReset !== '') problems.push('Restart kept the typed answers (got ' + JSON.stringify(afterReset) + ')');
  console.log('MEASURED ' + JSON.stringify(out));
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3528: typed answers are kept per line and cleared only by Restart');
});
