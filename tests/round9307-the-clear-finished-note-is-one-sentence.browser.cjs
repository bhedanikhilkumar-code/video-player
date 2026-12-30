// Round 9307: the Clear finished note is one sentence, in every language.
//
// The note was assembled as a translated fragment plus a number - T("Cleared finished downloads: ") + n - so the
// number was glued to the end of a sentence that had already been translated without it, and Hindi and Gujarati
// read in English word order. It is one whole-sentence row with {n} now, the way the queue's added-count row reads,
// and the number lands where each language puts it.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let n = 0;
  await p.route(API + '/**', route => {
    const req = route.request(), u = new URL(req.url()).pathname;
    let body = null; try { body = req.postDataJSON(); } catch (e) {}
    // Every download fails, so two rows become finished and Clear finished has something to take.
    /* Round 9307's subject is the sentence, not the failure: both rows finish here (the download answers, the file answers),
       so the note under test is the finished one - "Cleared 2 finished downloads." - and the Hindi row beside it. */
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: (body && body.type === 'info' ? 'i' : 'd') + (++n) }) });
    if (u.startsWith('/tasks/')) { const id = u.split('/').pop(); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, result: { title: 'Track ' + id, formats: [{ kind: 'video', url: '/files/' + id, label: 'video' }], items: [] }, file: '/files/' + id, name: 'track-' + id + '.mp3' }) }); }
    if (u.startsWith('/files/')) return route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'fixture-bytes' });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await boot();
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  const toastText = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  const setLang = async (lang) => {
    for (let i = 0; i < 3; i++) {
      if (lang === await p.evaluate(() => document.documentElement.lang)) return;
      await p.locator('#langBtn').click();
      await p.waitForTimeout(2200);
    }
  };
  const fillAndFail = async () => {
    await p.locator('#dlUrl').fill('https://fixture.example/one.mp4 https://fixture.example/two.mp4');
    await p.locator('#dlQAllBtn').click();
    await p.locator('#dlQClearFin').waitFor({ state: 'visible', timeout: 20000 });
  };

  await fillAndFail();
  await p.locator('#dlQClearFin').click();
  await p.waitForFunction(() => /Cleared 2 finished downloads/.test((document.getElementById('vpToast') || {}).textContent || ''), null, { timeout: 8000 });
  // The toast element also carries the Undo chip's own label, so the note is the text it starts with.
  assert.equal((await toastText()).startsWith('Cleared 2 finished downloads'), true, 'the English note is one sentence with the number in it (' + await toastText() + ')');

  // The same note in Hindi: the number belongs at the front of that sentence, not glued to its end.
  await setLang('hi');
  await fillAndFail();
  await p.locator('#dlQClearFin').click();
  await p.waitForFunction(() => /पूरे हुए डाउनलोड/.test((document.getElementById('vpToast') || {}).textContent || ''), null, { timeout: 8000 });
  const hi = await toastText();
  assert.equal(hi.startsWith('2 पूरे हुए डाउनलोड हटाए'), true, 'the Hindi note is the whole sentence with the number where Hindi puts it (' + hi + ')');
  assert.doesNotMatch(hi, /हटाए:\s*2/, 'and the number is not glued to the end of the sentence (' + hi + ')');
  console.log('PASS the Clear finished note is one whole sentence, with the number where each language puts it');
}).catch(error => { console.error(error); process.exitCode = 1; });
