/* Round 8170 (w2): the empty-state message beside the Music playlist said, in Hindi, "कतार को Music में सेव करें
   दबाएं." and in Gujarati "કતારને Music માં સેવ કરો દબાવો." - the button's own name glued straight onto the
   instruction to press it, so the two verbs read as one broken sentence ("save press"). The English reads
   cleanly because "tap" comes before the name. The name is the button's, not the message's: #saveMusicBtn is
   labelled "Save queue as Music" in English, "कतार को Music में सेव करें" in Hindi and "કતારને Music માં સેવ કરો" in
   Gujarati, so the fix is to quote the button's own words in both languages rather than re-translate them.
   Driven in the app: the Play Music button is pressed with no saved Music playlist, the message is read out of
   #plMsg after switching language, and the label is read off #saveMusicBtn itself - so a message that names
   the button differently from the button fails too.
   Not covered: the English sentence, which needs no quotes, and the other empty-state messages in the same
   panel. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p }) => {
  const shown = async (lg) => p.evaluate(async (want) => {
    for (let i = 0; i < 4 && document.documentElement.lang !== want; i++) {
      document.getElementById('langBtn').click();
      await new Promise((r) => setTimeout(r, 500));
    }
    const label = document.getElementById('saveMusicBtn').textContent.trim();
    document.getElementById('playMusicBtn').click();
    await new Promise((r) => setTimeout(r, 200));
    return { lang: document.documentElement.lang, label, msg: document.getElementById('plMsg').textContent };
  }, lg);

  for (const [lg, script, name, quoted] of [
    ['en', /[A-Za-z]/, 'English', false],
    ['hi', /[\u0900-\u097F]/, 'Hindi', true],
    ['gu', /[\u0A80-\u0AFF]/, 'Gujarati', true],
  ]) {
    const s = await shown(lg);
    assert.equal(s.lang, lg, 'the page is in ' + name + ': ' + s.lang);
    assert.ok(s.msg.length > 10, name + ' message was shown: ' + JSON.stringify(s.msg));
    assert.match(s.msg, script, name + ' message is in its own script: ' + JSON.stringify(s.msg));
    assert.ok(s.msg.includes(s.label), name + ' message names the button its own label ' + JSON.stringify(s.label) + ': ' + JSON.stringify(s.msg));
    if (quoted) {
      assert.ok(s.msg.includes('"' + s.label + '"'), name + ' message quotes the button name, so the name does not read as a second verb: ' + JSON.stringify(s.msg));
    }
  }
  console.log('Round 8170: the Music empty-state message names its own button, quoted in Hindi and Gujarati');
});
