/* Round 8106 (w2): two chips in the subtitle area both save the subtitles with the timing applied,
   and one writes .vtt while the other writes .srt. Measured on the tree before the fix, with a
   subtitle file loaded: the own-subtitle row's chip is named "Downloads this video's subtitle file
   with your timing shifts applied." and the sync row's chip is named "Save synced subtitles" - the
   visible text of the second says nothing about the format either, and neither accessible name says
   which file a person gets. Someone using a screen reader hears two saves with no way to choose.
   The names say the format now, and the test requires the two names to differ AND each to name its
   own format, because "has a name" would pass on two identical ones. */
//
// Triaged in guard triage: the visible-text assertion pinned the emoji - it required exactly "\u{1F4BE} Save as .srt" - and the emoji
// has moved out of the chip's text (main's shape: the emoji goes into the aria-label and the text keeps the words). The
// assertion now requires the words to name .srt and not .vtt, which is what the round is about; the emoji is not the claim.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  const srt = '/tmp/round8106.srt';
  fs.writeFileSync(srt, '1\n00:00:00,000 --> 00:00:04,000\nFirst line\n');
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8106');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await pick(files.slice(0, 1));
  await p.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 2);
  await p.setInputFiles('#subFile314', srt);
  await p.waitForTimeout(1200);

  const names = () => p.evaluate(() => {
    const own = document.getElementById('subSaveBtn316');
    const sync = document.getElementById('lpSubSaveBtn');
    return {
      ownLabel: own ? own.getAttribute('aria-label') : null,
      ownText: own ? own.textContent.trim() : null,
      ownTitle: own ? own.getAttribute('title') : null,
      syncLabel: sync ? sync.getAttribute('aria-label') : null,
      syncText: sync ? sync.textContent.trim() : null,
    };
  });
  const en = await names();
  assert.ok(en.ownText && en.syncText, 'both save chips are there: ' + JSON.stringify(en));

  const name = (label, text) => (label || text || '').trim();
  const ownName = name(en.ownLabel, en.ownText), syncName = name(en.syncLabel, en.syncText);
  assert.notEqual(ownName, syncName, 'the two save chips have different names: ' + JSON.stringify({ ownName, syncName }));
  assert.match(ownName, /\.srt\b/i, 'the .srt chip says it writes .srt: ' + JSON.stringify(ownName));
  assert.match(syncName, /\.vtt\b/i, 'the .vtt chip says it writes .vtt: ' + JSON.stringify(syncName));
  assert.doesNotMatch(ownName, /\.vtt\b/i, 'and the .srt chip does not claim .vtt: ' + JSON.stringify(ownName));
  assert.match(en.ownText, /Save as \.srt/i, 'the own chip still says what it does on screen: ' + en.ownText);
  assert.doesNotMatch(en.ownText, /\.vtt\b/i, 'and the visible text does not claim .vtt: ' + en.ownText);
  assert.match(en.ownTitle || '', /\.srt\b/, 'its tooltip names the format too: ' + JSON.stringify(en.ownTitle));

  // a language switch repaints both names, not just the visible text
  await p.evaluate(() => window.__vpSetLangOnce && window.__vpSetLangOnce('hi'));
  // A fixed 700 ms after the switch was the second stale pin in this guard: the repaint is a relang pass, and a sleep is a
  // coin toss on a loaded box. Wait for the .srt chip's own name to change, which is what the assertion below is about.
  await p.waitForFunction((prev) => { const own = document.getElementById('subSaveBtn316'); const now = own ? ((own.getAttribute('aria-label') || own.textContent || '').trim()) : ''; return now && now !== prev; }, ownName, { timeout: 15000 });
  const hi = await names();
  assert.notEqual(name(hi.ownLabel, hi.ownText), ownName, 'the .srt chip name follows the language: ' + JSON.stringify(hi.ownLabel));
  assert.notEqual(name(hi.syncLabel, hi.syncText), syncName, 'and so does the .vtt chip name: ' + JSON.stringify(hi.syncLabel));
  assert.match(name(hi.ownLabel, hi.ownText), /\.srt\b/, 'the .srt chip still names its format in Hindi: ' + JSON.stringify(hi.ownLabel));
  assert.match(name(hi.syncLabel, hi.syncText), /\.vtt\b/, 'and so does the .vtt chip: ' + JSON.stringify(hi.syncLabel));

  console.log('Round 8106 save chip names: each save chip names the format it writes, in both languages');
});
