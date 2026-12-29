// Round 9493 (w2): the pair of buttons under the link box did not say where each one puts the video.
//
// Walking the app as someone who is not technical, the two buttons read "+ Add to queue" and "+ Queue as next".
// The second is queue jargon: nothing on screen says it means "play this one right after the video now playing",
// and a person pasting a second link has to guess which of the two puts it first. The app's own words for what
// that button does are already "play next" - that is what its toast says and what the queue row action is called.
//
// So the button says "+ Play next" now, in all three languages, and the pair reads as end-of-queue versus
// plays-next. This test pins both halves: the labels, and the place each button actually puts the link, so the
// label cannot drift from the behaviour.
const assert = require('node:assert/strict');

const A = 'https://youtu.be/dQw4w9WgXcQ';
const B = 'https://youtu.be/aaaaaaaaaaa';

const queueIds = () => {
  try {
    const l = JSON.parse(localStorage.getItem('vp-library.v1') || 'null') || {};
    return (l.queue || []).map((x) => x && x.id).filter(Boolean);
  } catch (e) { return []; }
};

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(400);
    const labels = await p.evaluate(() => ({
      add: (document.getElementById('queueBtn') || {}).textContent || '',
      next: (document.getElementById('queueNextBtn') || {}).textContent || '',
    }));
    const next = labels.next.replace(/\s+/g, ' ').trim();
    const add = labels.add.replace(/\s+/g, ' ').trim();
    assert.ok(next, lang + ': the second button has a label');
    // The disagreement this round is about: the label did not say the video plays next.
    assert.ok(!/queue as next/i.test(next), lang + ': the button does not use the words "queue as next" (' + next + ')');
    const words = { en: /play next/i, hi: /अगला/, gu: /આગળ/ }[lang];
    assert.ok(words.test(next), lang + ': the button says the video plays next (' + next + ')');
    assert.notEqual(next.replace(/^\+\s*/, ''), add.replace(/^\+\s*/, ''), lang + ': the two buttons say different things (' + add + ' / ' + next + ')');
  }

  // The behaviour half: "Add to queue" puts a link at the end, "Play next" puts it in front.
  // The behaviour half runs in English, with a clean queue, so the note it reads is the English one.
  await p.evaluate(() => { localStorage.removeItem('vp-library.v1'); const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'en'; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(400);
  // Add two links the ordinary way, so the queue is A then C, then put B in with Play next: B must land
  // between them - right after the video that is playing - not at the end.
  const C = 'https://youtu.be/ccccccccccc';
  for (const link of [A, C]) {
    await p.evaluate((x) => { document.getElementById('linkInput').value = x; document.getElementById('queueBtn').click(); }, link);
    await p.waitForTimeout(350);
  }
  const afterAdd = await p.evaluate(queueIds);
  assert.deepEqual(afterAdd, ['dQw4w9WgXcQ', 'ccccccccccc'], 'Add to queue lines the links up in the order they were added (' + afterAdd.join(',') + ')');
  await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t && t.classList.contains('show')) t.click(); });
  await p.waitForTimeout(150);
  await p.evaluate((b) => { document.getElementById('linkInput').value = b; document.getElementById('queueNextBtn').click(); }, B);
  await p.waitForTimeout(400);
  const afterNext = await p.evaluate(queueIds);
  assert.deepEqual(afterNext, ['dQw4w9WgXcQ', 'aaaaaaaaaaa', 'ccccccccccc'], 'Play next puts the link right after the playing video, ahead of the one already queued (' + afterNext.join(',') + ')');
  const toastText = await p.waitForFunction(() => {
    const e = document.getElementById('vpToast');
    const t = e && e.classList.contains('show') ? e.textContent.replace(/\s+/g, ' ').trim() : '';
    return /play next/i.test(t) ? t : false;
  }, null, { timeout: 4000 }).then((h) => h.jsonValue()).catch(() => '');
  assert.ok(toastText, 'the note after pressing it says the video plays next');
  assert.deepEqual(errors, []);
  console.log('PASS the two queue buttons say where the video goes, and put it there');
}).catch((e) => { console.error(e); process.exitCode = 1; });
