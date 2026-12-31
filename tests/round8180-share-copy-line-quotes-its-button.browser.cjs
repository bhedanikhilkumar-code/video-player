/* Round 8180 (w2): the line shown when the share link cannot be copied said, in Gujarati, "કૉપી ન થયું - આ સમયથી
   શેર કરો વાપરો" - the Share button's own words ("આ સમયથી શેર કરો", which is itself a verb phrase, "share from this
   time") glued onto "વાપરો" (use), so it reads "share from this time use". Hindi named the button without
   marking it as a name. English reads cleanly because "use" comes before the name. Both rows quote the
   button's own words now, read off #shareBtn with its icon stripped, so the line cannot name the button
   differently from the button.
   Scope: the sentence is read through the app's own T(), and the button's label off the button. The toast it
   appears in is not driven, because forcing a clipboard failure is not reliable in this harness - so this
   proves the words, not the rendered toast.
   Not covered: the share sheet itself, and the same button's other uses. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p }) => {
  const read = async (lg) => p.evaluate(async (want) => {
    for (let i = 0; i < 4 && document.documentElement.lang !== want; i++) {
      document.getElementById('langBtn').click();
      await new Promise((r) => setTimeout(r, 500));
    }
    await new Promise((r) => setTimeout(r, 300));
    const label = document.getElementById('shareBtn').textContent.replace(/^[^\p{L}]+/u, '').trim();
    return { lang: document.documentElement.lang, label, msg: window.T('Could not copy - use Share at this time') };
  }, lg);

  for (const [lg, script, name, quoted] of [
    ['en', /[A-Za-z]/, 'English', false],
    ['hi', /[\u0900-\u097F]/, 'Hindi', true],
    ['gu', /[\u0A80-\u0AFF]/, 'Gujarati', true],
  ]) {
    const s = await read(lg);
    assert.equal(s.lang, lg, 'the page is in ' + name + ': ' + s.lang);
    assert.match(s.msg, script, name + ' line is in its own script: ' + JSON.stringify(s.msg));
    assert.ok(s.msg.includes(s.label), name + ' line names the button its own words ' + JSON.stringify(s.label) + ': ' + JSON.stringify(s.msg));
    if (quoted) {
      assert.ok(s.msg.includes('"' + s.label + '"'), name + ' line quotes the button name, so it does not read as a second verb: ' + JSON.stringify(s.msg));
    }
  }
  console.log('Round 8180: the share-copy line names its own button, quoted in Hindi and Gujarati');
});
