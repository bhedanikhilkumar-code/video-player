// Round 9814: a cut never leaves a letter without the marks that belong to it.
//
// Three places cut text with UTF-16 arithmetic: the saved-lyrics row shortens a song's first line with
// firstLine.slice(0, 40), and the two share cards (the moment card and the video card) drop the last two units of a
// title line with .replace(/.{0,2}$/, ""). In Hindi and Gujarati a letter carries its marks as separate code units, so
// both cuts can end a line on a base letter whose virama and the letter after it were thrown away - measured on the
// base: a first line of "क्ष" repeated 20 times shows a row ending in "…क" and a share card title line ending in "…क",
// each of them a different syllable from the one the person wrote. Round 9212's rule for the dock line - a combining
// mark never loses the letter it sits on - is the same rule, read from the other end.
//
// The property asserted here is the one that holds for every language: whatever the cut keeps, the character that
// follows it in the source is not a combining mark.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
    status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){'
      + 'parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
      + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");'
      + 'if(++n>=6)clearInterval(t);},300);</script>'
  }));
  // "क्ष" is three code units: the letter, its virama and the letter under it. Twenty of them is 60 units, so a cut at
  // 40 units lands inside one.
  const LINE = '\u0915\u094d\u0937'.repeat(20);
  // Three words, the middle one long enough to be its own wrapped line - so the card's cut lands inside a conjunct
  // instead of wherever the wrap happens to fall.
  const TITLE = 'alpha ' + '\u0915\u094d\u0937'.repeat(30) + ' omega';
  await p.evaluate(([line, title]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-lyrics.v1', JSON.stringify({ dQw4w9WgXcQ: line }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ dQw4w9WgXcQ: [{ t: 12, name: 'first moment' }] }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [{ id: 'dQw4w9WgXcQ', title: title, t: 0, dur: 100, ts: Date.now() }] }));
  }, [LINE, TITLE]);
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => { const b = document.getElementById('lyricsBox'); return b && !b.disabled; }, null, { timeout: 20000 });
  await p.waitForTimeout(1500);

  // The saved-lyrics row keeps a prefix of the song's first line. Whatever it keeps must end where a letter ends.
  const row = await p.evaluate(() => {
    const card = document.getElementById('lyricLibCard377');
    if (card && !card.open) card.open = true;
    const btn = document.querySelector('#lyricLibList377 button');
    return btn ? btn.textContent : '';
  });
  assert.ok(row, 'the saved-lyrics row is on the page');
  const keptRow = row.replace(/^\S+\s.*?\s-\s/, '').replace(/\u2026$/, '');
  const atRow = LINE.indexOf(keptRow);
  assert.ok(atRow >= 0, 'the row carries a prefix of the first line: ' + JSON.stringify(keptRow.slice(-8)));
  const afterRow = LINE.charAt(atRow + keptRow.length);
  assert.ok(!/\p{M}/u.test(afterRow), 'the row does not end on a letter whose marks were cut off: kept '
    + JSON.stringify(keptRow.slice(-6)) + ', next in the line ' + JSON.stringify(afterRow));

  // The moment card draws the title on the canvas. Whatever it keeps of the cut line must end where a letter ends too.
  await p.evaluate(() => {
    window.__drawn9814 = [];
    const proto = CanvasRenderingContext2D.prototype;
    if (!proto.__origFillText9814) proto.__origFillText9814 = proto.fillText;
    proto.fillText = function (t) { try { window.__drawn9814.push(String(t)); } catch (e) {} return proto.__origFillText9814.apply(this, arguments); };
  });
  await p.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('#markList button'));
    const cardBtn = rows.filter(b => (b.textContent || '').indexOf('\uD83D\uDDBC') >= 0)[0];
    if (cardBtn) cardBtn.click();
  });
  await p.waitForTimeout(2500);
  const drawn = await p.evaluate(() => (window.__drawn9814 || []).slice());
  const cutLine = drawn.filter(s => s.indexOf('\u0915') >= 0)[0];
  assert.ok(cutLine, 'the moment card drew a title line: ' + JSON.stringify(drawn));
  const keptCard = cutLine.replace(/\u2026$/, '');
  const atCard = TITLE.indexOf(keptCard);
  assert.ok(atCard >= 0, 'the drawn line is a prefix of the title: ' + JSON.stringify(keptCard.slice(-8)));
  const afterCard = TITLE.charAt(atCard + keptCard.length);
  assert.ok(!/\p{M}/u.test(afterCard), 'the drawn line does not end on a letter whose marks were cut off: kept '
    + JSON.stringify(keptCard.slice(-6)) + ', next in the title ' + JSON.stringify(afterCard));

  assert.deepEqual(errors, []);
  console.log('PASS every cut ends on a whole letter, in the saved-lyrics row and on the moment card');
}).catch(e => { console.error(e); process.exitCode = 1; });
