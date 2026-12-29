// Run with: node tests/round12868-lane13-the-faq-quotes-a-line-the-app-shows.browser.cjs
//
// Round 12868 (lane 13): the FAQ answer about the downloader's waking line says
//   'The line you see reads "waking the free server - trying again automatically..."'
// Measured on the tip: the app has no such line. What it puts on screen when the free server
// wakes is "Waking up the free server. This can take up to a minute, please wait." (6 s), then
// "Still waking the free server - this is taking longer than a minute." (60 s), and on a retry
// "Still waking the free server - trying again automatically...". The quoted line is a fragment
// of the last one with its first two words cut off, so a person who opens the FAQ to find the
// line they are looking at is looking for text this app never shows.
//
// The guard reads the FAQ the way a person does, then asks the app's own scripts whether that
// exact line is one they can display - as a whole message, not as a piece of a longer one.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const thrown = [];
  p.on('pageerror', (e) => thrown.push(String(e.message).split('\n')[0].slice(0, 160)));
  await p.setViewportSize({ width: 1280, height: 900 });
  await boot();
  await p.waitForTimeout(1200);

  // The answer a person reads, opened the way a person opens it: the Help card first, then the
  // question inside it.
  const opened = await p.evaluate(() => {
    const help = document.getElementById('help');
    if (help && help.classList.contains('sec-collapsed') && window.vpExpandSection) window.vpExpandSection('help');
    const a = document.getElementById('faq3a');
    const d = a && a.closest('details');
    if (d) d.open = true;
    return !!(a && d);
  });
  await p.waitForTimeout(400);
  const read = await p.evaluate(() => {
    const a = document.getElementById('faq3a');
    if (!a) return { present: false };
    const d = a.closest('details');
    if (d) d.open = true;
    const vis = (e) => !!(e && !e.hidden && e.getBoundingClientRect().height > 0);
    const text = (a.textContent || '').replace(/\s+/g, ' ').trim();
    const m = /reads\s+"([^"]+)"/.exec(text);
    return { present: true, shown: vis(a), text: text, quote: m ? m[1] : '' };
  });
  assert.equal(opened, true, 'premise: the Help card holds the answer, and it has a question to open');
  assert.equal(read.present, true, 'premise: the FAQ answer about the waking line is on the page');
  assert.equal(read.shown, true, 'premise: and it is on screen with the FAQ opened');
  assert.ok(/The line you see reads/.test(read.text), 'premise: it is the sentence that says what the line reads: ' + read.text);
  assert.ok(read.quote.length > 10, 'premise: and it quotes a line: ' + JSON.stringify(read.quote));

  // What the app can put on screen: the page and every script it loaded.
  const src = await p.evaluate(async () => {
    const urls = [location.href].concat([...document.querySelectorAll('script[src]')].map((s) => s.src));
    const parts = [];
    for (const u of urls) { try { parts.push(await (await fetch(u)).text()); } catch (e) {} }
    return parts.join('\n');
  });
  const lines = src.split('\n');
  assert.ok(lines.length > 1000, 'premise: the app source was read, not a page that failed to load: ' + lines.length + ' lines');

  // A line the app shows is a whole message in the source, outside the FAQ rows that quote it.
  // Matching the fragment alone would pass on "Still waking the free server - trying again
  // automatically...", which contains it - so the quotes around it must be there too.
  const whole = (q) => {
    const plain = '"' + q + '"';
    const esc = '\\"' + q + '\\"';
    // Any line of the FAQ itself is the thing being checked, in the page (id="faq3a") or in a
    // translation table ("#faq3a"), so it cannot be evidence that the app shows the line.
    return lines.filter((l) => !l.includes('faq3a') && (l.includes(plain) || l.includes(esc))).length;
  };

  assert.match(read.quote, /waking/i, 'premise: the quoted line is about the server waking: ' + JSON.stringify(read.quote));
  assert.ok(whole(read.quote) >= 1,
    'the line the FAQ says you see is a line the app shows, word for word: the FAQ quotes ' + JSON.stringify(read.quote)
    + ', which is not a whole message anywhere in the app');

  // The same answer in Hindi and Gujarati, which carry their own copy of the quote.
  const rows = lines.filter((l) => l.includes('#faq3a'));
  assert.ok(rows.length >= 2, 'premise: the answer has its translated rows in the scripts: found ' + rows.length);
  const quoted = [];
  for (const l of rows) {
    const re = /\\"([^"\\]{15,})\\"/g;
    let m;
    while ((m = re.exec(l))) quoted.push(m[1]);
  }
  for (const q of quoted) {
    assert.ok(whole(q) >= 1,
      'the translated answer quotes the same line the app shows, word for word: it quotes ' + JSON.stringify(q)
      + ', which is not a whole message anywhere in the app');
  }

  assert.deepEqual(thrown, [], 'the page threw nothing: ' + thrown.join(' | '));
  console.log('PASS the FAQ quotes a line the app actually shows: ' + JSON.stringify(read.quote) + ' (' + quoted.length + ' translated quote(s) checked)');
}).catch((e) => { console.error(e); process.exitCode = 1; });
