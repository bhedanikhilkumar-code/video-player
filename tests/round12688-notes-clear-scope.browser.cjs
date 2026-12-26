// The notes family says which notes it means.
//
// The app keeps four kinds of note for a video: the written note, the timed note, the photo note and the voice note. Three chips
// act on the written one only - Clear all notes, Copy all notes, Save all notes as text file - and all three said "No notes saved
// yet." over a card that was at that moment listing a voice note, and Clear all notes said "All notes cleared (1)" over three
// stores that still held the video. The words now name the store they act on.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-tnotes306.v1', JSON.stringify({ dQw4w9WgXcQ: [{ t: 5, x: 'timed note', w: 1 }] }));
    localStorage.setItem('vp-vphotos.v1', JSON.stringify({ dQw4w9WgXcQ: { d: 'data:image/png;base64,iVBORw0KGgo=', t: 1 } }));
    localStorage.setItem('vp-vnotes.v1', JSON.stringify({ dQw4w9WgXcQ: { d: 'data:audio/webm;base64,AAAA', t: 1, sec: 3 } }));
  });
  await boot();
  await p.waitForTimeout(1200);
  const card = await p.evaluate(() => (document.getElementById('ctl-notes') || {}).textContent || '');
  assert.match(card, /Voice notes library/i, 'premise: the notes card lists the voice notes library');
  assert.match(card, /dQw4w9WgXcQ/, 'premise: the voice note for this video is listed in that card');
  const label = await p.evaluate(() => (document.getElementById('notesClearAllBtn') || {}).textContent || '');
  assert.match(label, /written/i, 'the chip names the notes it clears: ' + JSON.stringify(label));
  const exportLabels = await p.evaluate(() => ({
    txt: (document.getElementById('noteTxtBtn') || {}).textContent || '',
    copy: (document.getElementById('notesCopyAllBtn') || {}).textContent || '',
  }));
  assert.match(exportLabels.txt, /written/i, 'the save chip names the notes it saves: ' + JSON.stringify(exportLabels.txt));
  assert.match(exportLabels.copy, /written/i, 'the copy chip names the notes it copies: ' + JSON.stringify(exportLabels.copy));
  const clicked = await p.evaluate(() => { const b = document.getElementById('notesClearAllBtn'); if (!b) return 'no chip'; if (b.hidden) return 'hidden'; b.click(); return 'clicked'; });
  assert.equal(clicked, 'clicked', 'the chip was there and enabled: ' + JSON.stringify(clicked));
  await p.waitForTimeout(900);
  const toastA = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.doesNotMatch(toastA, /No notes saved yet\./, 'it does not say no notes are saved while the card lists one: ' + JSON.stringify(toastA));
  assert.match(toastA, /No written notes saved yet\./, 'it says which notes it looked for: ' + JSON.stringify(toastA));
  const kept = await p.evaluate(() => ({
    t: localStorage.getItem('vp-tnotes306.v1'), p: localStorage.getItem('vp-vphotos.v1'), v: localStorage.getItem('vp-vnotes.v1'),
  }));
  assert.ok(kept.t.indexOf('dQw4w9WgXcQ') >= 0 && kept.p.indexOf('dQw4w9WgXcQ') >= 0 && kept.v.indexOf('dQw4w9WgXcQ') >= 0,
    'premise: the timed, photo and voice notes are untouched by this chip: ' + JSON.stringify(kept));

  // The other half: with a written note saved, the chip says what it cleared, and the voice note stays.
  await p.evaluate(() => localStorage.setItem('vp-notes.v1', JSON.stringify({ dQw4w9WgXcQ: 'a written note' })));
  await p.reload();
  await p.waitForTimeout(1500);
  const clicked2 = await p.evaluate(() => { const b = document.getElementById('notesClearAllBtn'); if (!b) return 'no chip'; b.click(); return 'clicked'; });
  assert.equal(clicked2, 'clicked', 'the chip was there on the second pass: ' + JSON.stringify(clicked2));
  await p.waitForTimeout(900);
  const after = await p.evaluate(() => ({
    toast: (document.getElementById('vpToast') || {}).textContent || '',
    notes: localStorage.getItem('vp-notes.v1'),
    vnotes: localStorage.getItem('vp-vnotes.v1'),
  }));
  assert.doesNotMatch(after.toast, /All notes cleared/, 'the clear does not claim every note when it clears one kind: ' + JSON.stringify(after.toast));
  assert.match(after.toast, /Written notes cleared \(1\)/, 'it names the kind and the count: ' + JSON.stringify(after.toast));
  assert.equal(after.notes, '{}', 'the written note really went: ' + JSON.stringify(after.notes));
  assert.ok(after.vnotes.indexOf('dQw4w9WgXcQ') >= 0, 'the voice note is still there: ' + JSON.stringify(after.vnotes));
  const undone = await p.evaluate(() => {
    const b = document.querySelector('#vpToast .vp-undo') || document.getElementById('vpToastUndo') || Array.from(document.querySelectorAll('#vpToast button')).find(x => /undo/i.test(x.textContent || ''));
    if (!b) return 'no undo';
    b.click(); return 'clicked';
  });
  assert.equal(undone, 'clicked', 'the Undo was offered: ' + JSON.stringify(undone));
  await p.waitForTimeout(900);
  const back = await p.evaluate(() => localStorage.getItem('vp-notes.v1'));
  assert.ok(back.indexOf('a written note') >= 0, 'the Undo put the written note back: ' + JSON.stringify(back));
  assert.deepEqual(errors, []);
  console.log('PASS the notes family names the notes it clears');
}).catch(e => { console.error(e); process.exitCode = 1; });
