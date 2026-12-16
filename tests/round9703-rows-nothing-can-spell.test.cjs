/* Round 9703 (w2): the Hindi and Gujarati table carried rows for labels no code can produce.

   A row is written "English": ["Hindi", "Gujarati"] and T() reads it by the exact English key. A row whose key no code
   can produce is a row that never reaches anyone: it costs bytes in both language packs and it tells the next reader
   that the app says something it does not say. Fourteen such rows were measured and removed. The measurement, so a
   later pass can repeat it or disagree with it:

   1. The key appears exactly once in the assembled page - only in the table. So no call site, no data table, no
      template literal and no single-quoted copy spells it. (This is round 9696's count, run over index.html plus every
      app-*.js with \uXXXX unescaped, and it counts the bare text so a template or a differently-quoted copy is seen.)
   2. No literal string of 4 or more characters that feeds a "+" or "+=" build, or sits in a template literal, is
      contained in the key or contains it. So no runtime build can assemble it either. The one build that does reach
      T() - T(from + " to " + to) - is what makes the nine "<A> to <B>" magnitude rows live, and those are kept.
   3. The screen never showed it. A page booted in Hindi was driven through every control it renders - 664 clicks,
      84 distinct cards including the storage card, the downloader card, the study workspace, the file player, help
      and FAQ, the queue, the sort menus, the stats cards and the circuit library - reading every text node and every
      aria-label, title, placeholder and value after each action. Then the same in Gujarati. Neither the Hindi string,
      the Gujarati string nor the English key appeared. Cards the walk did not open keep their rows; the 100 rows that
      failed any of these checks are untouched.
   4. No test and no note names it, so no other lane's contract depends on the row.

   What check 3 cannot claim, and this round does not claim it: a driven walk is a happy-path walk. It proves a label
   is never drawn while the app is working. It cannot prove an error sentence is never drawn, because the
   circumstances that draw one - a deleted video, a file the reader cannot parse, a control pressed in the wrong
   order - are exactly what a driven walk does not produce. So every sentence in the set below is a label or a
   description on a control the walk reached, and five sentences about something going wrong were held back and keep
   their rows: "Could not read that circuit file.", "Not found on YouTube - removed or made private?", "Set B after A -
   play a little more first.", "Queue reversed - last is next now." and "queued, already in or full skipped". "Never
   shown while I drove it" is a weaker claim than "never shown", and for an error sentence it is all this walk has.

   What this test can see: a row coming back, or a copy of one of these keys appearing anywhere in the page. What it
   cannot see: a build that assembles a key from pieces shorter than four characters, or a key that arrives as data
   from outside the page. Those are the limits of the count above, written down rather than implied. */
const page = require('./page-source.cjs')();

// Labels and card descriptions whose wording moved on. Every one is on a control or in a card the walk opened.
const gone = [
  'B (seconds)',
  'Channel volume memory',
  'Checks each saved video once through the same title lookup the app already uses.',
  'Current file',
  'Export a chosen range forward or reversed, with original channels, a selected channel, an averaged mono mix or a stereo-difference mono mix. Original speed, without player effects. Nothing is uploaded; playback and the source file are unchanged.',
  'Export a chosen range forward or reversed, with original channels, one selected channel or an averaged mono mix. Original speed, without player effects. Nothing is uploaded; playback and the source file are unchanged.',
  'Link drop',
  'Pick a list, then save it as a small backup file. Importing it on another device adds these videos - nothing there is removed.',
  'Row actions',
  'Sort a playlist by play count, most played first',
  'Sort queue by play count, most played first',
  'Undo last mark',
  'Watch something between 10 at night and 4 in the morning',
  'Watch something between 5 and 9 in the morning',
];

// The five the same measurement cleared and this round deliberately kept: an error or refusal sentence is drawn by a
// circumstance, not by a control, and a driven walk cannot produce the circumstance. They are named here so the next
// pass does not have to rediscover why they are still in the table.
const keptOnPurpose = [
  'Could not read that circuit file.',
  'Not found on YouTube - removed or made private?',
  'Set B after A - play a little more first.',
  'Queue reversed - last is next now.',
  'queued, already in or full skipped',
];

let bad = 0;
for (const k of gone) {
  if (page.indexOf(k) >= 0) { console.error('round 9703: "' + k.slice(0, 60) + '" is in the page again - either the row came back or something now spells it, and either way it is no longer a row nothing can reach'); bad++; }
}
// The held-back rows are still there: if one of them disappears, the removal was wider than the evidence.
for (const k of keptOnPurpose) {
  if (page.indexOf(k) < 0) { console.error('round 9703: "' + k.slice(0, 60) + '" is gone - that is an error or refusal sentence, and the walk that cleared the rest cannot clear it'); bad++; }
}
// A control, so a page that lost its whole table cannot make the loops above pass by having nothing to find: the row
// beside the ones removed, and the shape every row keeps.
if (page.indexOf('"Auto-dim": ["ऑटो-डिम", "ઓટો-ડિમ"]') < 0) { console.error('round 9703: the control row beside the removed ones is gone too - this scan is reading a page without its table'); bad++; }
const rows = page.match(/":\s*\["[^"]*",\s*"[^"]*"\]/g) || [];
if (rows.length < 11400) { console.error('round 9703: only ' + rows.length + ' two-language rows in the page - the table is not the one this round measured'); bad++; }
if (bad) process.exit(1);
console.log('round 9703: 14 rows nothing can spell are gone, 5 error sentences kept on purpose, ' + rows.length + ' two-language rows still in the page');
