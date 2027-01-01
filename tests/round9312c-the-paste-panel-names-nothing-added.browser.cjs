// Round 9312c: the paste-a-list panel names nothing added instead of printing a zero, and both of its counts sit
// inside the sentence they belong to.
//
// Pasting links that are all already queued, or all unreadable, answered "Added 0 to the queue. 2 skipped (not a
// YouTube link, already queued, or queue full)." The zero is the same shape as the download box's, in the panel beside
// it. Nothing added is a state and is named as one now; the skipped count stays, because that is the news.
// The two counts on that line also used to be bare numbers between translated fragments ("2" + " skipped (...)",
// "2" + " links kept (...)"), which is English word order - round 9604 fixed the same shape at the download box. Each
// is one row with {n} where its own language puts it now, and the kept-links sentence has a singular, because it read
// "1 links kept in the box" for the one-link case. The .txt import runs this same handler.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const msg = () => p.evaluate(() => (document.getElementById('plPasteMsg') || {}).textContent || '');
  // The panel is driven through its own handler, so a collapsed section cannot hide the assertion.
  const paste = async text => {
    await p.evaluate(t => { document.getElementById('plPasteBox').value = t; document.getElementById('plPasteAdd').click(); }, text);
    await p.waitForTimeout(300);
    return msg();
  };
  const lang = async l => {
    for (let i = 0; i < 4 && (await p.evaluate(() => document.documentElement.lang)) !== l; i++) {
      await p.locator('#langBtn').click();
      await p.waitForTimeout(2200);
    }
    assert.equal(await p.evaluate(() => document.documentElement.lang), l, 'the app is in ' + l);
  };

  const two = await paste('https://www.youtube.com/@someone https://www.youtube.com/@someone-else');
  assert.match(two, /^Nothing was added\./, 'the panel names the state, not a zero: ' + two);
  assert.match(two, /2 skipped/, 'and keeps the count of links it skipped: ' + two);
  assert.doesNotMatch(two, /Added 0/, 'the panel never says a zero was added');

  const one = await paste('https://www.youtube.com/@someone-else');
  assert.match(one, /^Nothing was added\./, 'one unusable link reads the same way: ' + one);
  assert.match(one, /1 skipped/, 'with its own count: ' + one);
  assert.doesNotMatch(one, /Added 0/, 'and still no zero');

  // The count is inside the sentence, not glued in front of it: in Hindi the whole line is one translated sentence.
  await lang('hi');
  const hi = await paste('https://www.youtube.com/@someone https://www.youtube.com/@someone-else');
  assert.match(hi, /^कुछ नहीं जोड़ा गया\./, 'the Hindi line names the state: ' + hi);
  assert.match(hi, /2 छोड़े गए/, 'and the count sits inside the Hindi sentence, where Hindi puts it: ' + hi);
  assert.doesNotMatch(hi, /skipped \(|links kept in the box/, 'no English fragment is spliced onto it: ' + hi);

  console.log('PASS the paste panel names nothing added, keeps its counts, and the count lands inside the sentence');
}).catch(error => { console.error(error); process.exitCode = 1; });
