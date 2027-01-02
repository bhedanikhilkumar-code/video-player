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
   description on a control the walk reached, and five sentences about something going wrong were held back: "Could
   not read that circuit file.", "Not found on YouTube - removed or made private?", "Set B after A - play a little more
   first.", "Queue reversed - last is next now." and "queued, already in or full skipped". "Never shown while I drove
   it" is a weaker claim than "never shown", and for an error sentence it is all this walk has.

   Round 9999 (w2): those five are no longer in the table. Round 9711 answered the question this round left open - the
   situation each one describes still happens and the app says something else now - and retired them against a named
   replacement sentence the code calls today. This test still said they must be present, so it went red on a page that
   was right, and it could not have gone green again except by putting dead rows back. The list below is now the pair:
   each old sentence absent, and the sentence that replaced it present. A later round that drops a replacement without
   putting the behaviour back breaks the second half, which is what this list is for. The instrument itself was never
   the problem: page-source still reads the whole page, and the fourteen rows this round removed are still absent.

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

// The five this round held back, with the sentence each was retired against in Round 9711. Both halves are checked:
// an old key that comes back is a dead row returning, and a replacement that disappears is the behaviour going
// unaccounted for. The table of replacements is Round 9711's lane note, and Round 9711's own guard pins the same pairs.
const retiredIn9711 = [
  ['Could not read that circuit file.', 'This is not a valid circuit file. Nothing was added.'],
  ['Not found on YouTube - removed or made private?', 'This video is private, deleted, or the link is incomplete. It cannot be played.'],
  ['Set B after A - play a little more first.', 'Set A and B first.'],
  ['Queue reversed - last is next now.', 'Queue order reversed'],
  ['queued, already in or full skipped', 'Already in the queue, or the queue is full at 50.'],
];

let bad = 0;
for (const k of gone) {
  if (page.indexOf(k) >= 0) { console.error('round 9703: "' + k.slice(0, 60) + '" is in the page again - either the row came back or something now spells it, and either way it is no longer a row nothing can reach'); bad++; }
}
// The five held-back rows, as the pair each one is now: retired, with the sentence that replaced it still called.
for (const [was, now] of retiredIn9711) {
  if (page.indexOf(was) >= 0) { console.error('round 9703: "' + was.slice(0, 60) + '" is back in the table - Round 9711 retired it against a sentence the code calls, so this row is dead again'); bad++; }
  if (page.indexOf(now) < 0) { console.error('round 9703: the sentence that replaced "' + was.slice(0, 60) + '" is gone too - the behaviour is unaccounted for, not retired'); bad++; }
}
// A control, so a page that lost its whole table cannot make the loops above pass by having nothing to find: the row
// beside the ones removed, and the shape every row keeps.
if (page.indexOf('"Auto-dim": ["ऑटो-डिम", "ઓટો-ડિમ"]') < 0) { console.error('round 9703: the control row beside the removed ones is gone too - this scan is reading a page without its table'); bad++; }
const rows = page.match(/":\s*\["[^"]*",\s*"[^"]*"\]/g) || [];
if (rows.length < 11400) { console.error('round 9703: only ' + rows.length + ' two-language rows in the page - the table is not the one this round measured'); bad++; }
if (bad) process.exit(1);
console.log('round 9703: 14 rows nothing can spell are gone, the 5 held-back rows are retired with their replacements in place, ' + rows.length + ' two-language rows still in the page');
