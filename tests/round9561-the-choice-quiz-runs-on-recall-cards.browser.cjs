// Round 9561 (w2): the choice quiz card, which nothing measured.
//
// It needs two Recall cards with different questions and different answers, and it says so when it does not have
// them. With them it asks question by question, offers the answers as options, counts the correct ones, and reveals
// the answer after a wrong pick. None of that had a test.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => { const c = document.getElementById('choiceQuiz263'); if (c) c.open = true; });
  await p.waitForTimeout(600);

  const state = () => p.evaluate(() => ({
    status: (document.getElementById('cqStatus263') || {}).textContent || '',
    q: (document.getElementById('cqQuestion263') || {}).textContent || '',
    opts: [].map.call(document.querySelectorAll('#cqOptions263 button'), (b) => b.textContent.trim()),
    fb: (document.getElementById('cqFeedback263') || {}).textContent || '',
    answerShown: !(document.getElementById('cqAnswer263') || {}).hidden
  }));

  // With no cards it names the one thing it needs.
  const empty = await state();
  assert.match(empty.status, /Add at least two different questions with different answers in Recall cards first\./, 'the refusal names what it needs: ' + empty.status);

  // Two cards, then start.
  await p.evaluate(() => {
    localStorage.setItem('vp-recall.v1', JSON.stringify([
      { key: 'k1', q: 'What is a cue?', a: 'A timed caption line', video: '', title: '', t: 0 },
      { key: 'k2', q: 'What is a VTT file?', a: 'A subtitle file format', video: '', title: '', t: 0 },
    ]));
    const c = document.getElementById('choiceQuiz263'); if (c) { c.open = false; c.open = true; }
  });
  await p.waitForTimeout(500);
  await p.evaluate(() => document.getElementById('cqStart263').click());
  await p.waitForTimeout(600);

  const started = await state();
  assert.match(started.status, /Question 1 of 2 · Correct: 0/, 'the quiz counts its questions: ' + started.status);
  assert.ok(started.q.length > 0, 'a question is up: ' + started.q);
  assert.equal(started.opts.length, 2, 'both answers are offered: ' + JSON.stringify(started.opts));

  // The right answer is one of the two, and picking it counts.
  const right = await p.evaluate(() => {
    const q = document.getElementById('cqQuestion263').textContent || '';
    const want = q.indexOf('cue') >= 0 ? 'A timed caption line' : 'A subtitle file format';
    const b = [].slice.call(document.querySelectorAll('#cqOptions263 button')).filter((x) => x.textContent.trim() === want)[0];
    if (b) b.click();
    return !!b;
  });
  assert.equal(right, true, 'the answer to the question shown is one of the options');
  await p.waitForTimeout(500);
  const afterRight = await state();
  assert.equal(afterRight.fb, 'Correct answer.', 'a right pick says so: ' + afterRight.fb);
  assert.match(afterRight.status, /Correct: 1/, 'and the count goes up: ' + afterRight.status);

  // A wrong pick on the next question names the answer and shows it.
  await p.evaluate(() => { const b = document.getElementById('cqNext263'); if (b) b.click(); });
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    const q = document.getElementById('cqQuestion263').textContent || '';
    const want = q.indexOf('cue') >= 0 ? 'A timed caption line' : 'A subtitle file format';
    const wrong = [].slice.call(document.querySelectorAll('#cqOptions263 button')).filter((x) => x.textContent.trim() !== want)[0];
    if (wrong) wrong.click();
  });
  await p.waitForTimeout(500);
  const afterWrong = await state();
  assert.notEqual(afterWrong.fb, 'Correct answer.', 'a wrong pick is not counted as right: ' + afterWrong.fb);
  assert.ok(afterWrong.fb.length > 0, 'and it says something: ' + afterWrong.fb);
  assert.equal(afterWrong.answerShown, true, 'the answer is shown after a wrong pick');
  assert.match(afterWrong.status, /Correct: 1/, 'the count stays at one: ' + afterWrong.status);

  assert.deepEqual(errors, []);
  console.log('PASS the choice quiz asks, counts and reveals, from two recall cards');
}).catch((e) => { console.error(e); process.exitCode = 1; });
