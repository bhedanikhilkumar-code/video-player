// Round 10078: every writer in this lane keeps its value across a reload - the card, the count and the file.
//
// The save-path seam asked whether the person hears a refusal and keeps their text. The other end of the same inventory is
// what a reader sees after the page comes back: a writer whose value is in memory and not in the store is a loss nobody was
// told about, and it looks exactly like a save until the reload. So each writer is driven through its own control, the page
// is reloaded, and the value is read back from the card, the count and the file.
const assert = require('node:assert/strict');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==', 'base64');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], later: [], favs: [], hist: [], playlists: [] }));
  });
  await boot();
  await p.waitForTimeout(1200);
  const openVideo = async () => { await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); }); await p.waitForTimeout(1400); };
  const grab = (id) => p.evaluate(async (btnId) => {
    window.__blob = null;
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (b) => { window.__blob = b; return 'blob:x'; };
    const b = document.getElementById(btnId);
    if (b) b.click();
    await new Promise(r => setTimeout(r, 700));
    URL.createObjectURL = orig;
    return window.__blob ? await window.__blob.text() : 'NO BLOB';
  }, id);
  await openVideo();

  // Every writer writes through its own control, one after another. Each writes its own store, so one page can carry all
  // eight and each read-back below names the writer it is asking about.
  const wrote = await p.evaluate(() => {
    const out = {};
    const nb = document.getElementById('noteBox');
    if (nb) { nb.value = 'reload note'; nb.dispatchEvent(new Event('input')); out.notes = 'written'; }
    const lb = document.getElementById('lyricsBox');
    if (lb) { lb.value = 'reload lyric line'; lb.dispatchEvent(new Event('input')); out.lyrics = 'written'; }
    const ti = document.getElementById('tgIn'), ta = document.getElementById('tgAdd');
    if (ti && ta) { ti.value = 'reloadtag'; ta.click(); out.tags = 'written'; }
    const mp = document.getElementById('markPasteText'), ma = document.getElementById('markPasteAdd');
    if (mp && ma) { mp.value = '1:23 Chorus'; ma.click(); out.moments = 'written'; }
    const fb = document.getElementById('favBtn');
    if (fb) { fb.click(); out.favourite = 'written'; }
    const pn = document.getElementById('plName'), ps = document.getElementById('plSaveBtn');
    if (pn && ps) { pn.value = 'Study'; ps.click(); out.playlists = 'written'; }
    const rq = document.getElementById('rcQ261'), ra = document.getElementById('rcA261'), rs = document.getElementById('rcSave261');
    if (rq && ra && rs) { rq.value = 'front question'; ra.value = 'back answer'; rs.click(); out.recall = 'written'; }
    const row = document.getElementById('vphotoRow298'), inp = row ? row.querySelector('input[type=file]') : null;
    if (inp) { inp.id = 'vpPhotoIn10078'; out.photo = 'ready'; }
    return out;
  });
  await p.waitForTimeout(600);
  if (wrote.photo === 'ready') { await p.setInputFiles('#vpPhotoIn10078', { name: 'px.png', mimeType: 'image/png', buffer: PNG }); }
  await p.waitForTimeout(1600);

  // The reload is the measurement: nothing below can be answered from the page that did the writing.
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1800);
  await openVideo();
  const back = await p.evaluate(() => ({
    note: (document.getElementById('noteBox') || {}).value,
    lyrics: (document.getElementById('lyricsBox') || {}).value,
    tags: (document.getElementById('tgMsg') || {}).parentElement ? document.getElementById('tgMsg').parentElement.textContent : '',
    moments: (document.getElementById('markList') || {}).textContent,
    favs: (document.getElementById('favList') || {}).textContent,
    playlists: (document.getElementById('plList') || {}).textContent,
    photo: (document.getElementById('vphotoRow298') || {}).textContent,
    recall: (document.getElementById('rcList261') || {}).textContent,
    recallCount: (document.getElementById('rcCount261') || {}).textContent
  }));
  assert.equal(back.note, 'reload note', 'the note is in its box after a reload: ' + JSON.stringify(back.note));
  assert.equal(back.lyrics, 'reload lyric line', 'the lyrics are in their box after a reload: ' + JSON.stringify(back.lyrics));
  assert.ok(String(back.tags).indexOf('reloadtag') >= 0, 'the tag is on the card after a reload: ' + JSON.stringify(String(back.tags).slice(0, 120)));
  assert.ok(String(back.moments).indexOf('1:23') >= 0 && String(back.moments).indexOf('Chorus') >= 0, 'the moment is on the card after a reload: ' + JSON.stringify(String(back.moments).slice(0, 120)));
  assert.ok(String(back.favs).indexOf('vid one') >= 0, 'the favourite is in its list after a reload: ' + JSON.stringify(String(back.favs).slice(0, 120)));
  assert.ok(String(back.playlists).indexOf('Study') >= 0, 'the playlist is in its list after a reload: ' + JSON.stringify(String(back.playlists).slice(0, 120)));
  assert.ok(String(back.photo).indexOf('Replace the photo note') >= 0, 'the photo note is saved after a reload: ' + JSON.stringify(String(back.photo).slice(0, 120)));
  assert.ok(String(back.recall).indexOf('front question') >= 0, 'the recall card is in its list after a reload: ' + JSON.stringify(String(back.recall).slice(0, 120)));
  assert.ok(String(back.recallCount).indexOf('1') >= 0, 'the recall count says one card after a reload: ' + JSON.stringify(back.recallCount));

  // The file half: what a reload leaves in the two exports.
  const notesFile = await grab('noteTxtBtn');
  assert.ok(String(notesFile).indexOf('reload note') >= 0, 'the notes file carries the note after a reload: ' + JSON.stringify(String(notesFile).slice(0, 120)));
  const marksFile = await grab('markTxtBtn');
  assert.ok(String(marksFile).indexOf('1:23 Chorus') >= 0, 'the moments file carries the moment after a reload: ' + JSON.stringify(String(marksFile).slice(0, 120)));

  assert.deepEqual(errors, []);
  console.log('PASS every writer in this lane survives a reload');
}).catch(e => { console.error(e); process.exitCode = 1; });
