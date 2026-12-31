/* Round 8171 (w2): the line shown after the report panel opens your email app said, in Gujarati,
   "કંઈ ન ખુલે તો રિપોર્ટ કોપી કરો વાપરો." - the Copy report button's own name ("રિપોર્ટ કોપી કરો", which is itself a
   verb phrase, "copy the report") glued straight onto "વાપરો" (use), so it reads "copy the report use". The
   English reads cleanly because "use" comes before the name; Hindi was readable but named the button without
   marking it as a name.
   Driven in the app: Send by email is pressed, the message is read out of #reportMsg, and the label is read
   off #reportCopy itself, so a message that names the button in words of its own fails too. The message is
   read in the same evaluate as the click, because the click starts a mailto navigation.
   Not covered: the mailto handoff itself, and the report body that goes with it. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p }) => {
  const shown = async (lg) => p.evaluate(async (want) => {
    for (let i = 0; i < 4 && document.documentElement.lang !== want; i++) {
      document.getElementById('langBtn').click();
      await new Promise((r) => setTimeout(r, 500));
    }
    const label = document.getElementById('reportCopy').textContent.trim();
    const btn = document.getElementById('reportMail');
    let msg = '';
    try { btn.click(); msg = document.getElementById('reportMsg').textContent; } catch (e) { msg = 'click threw: ' + e.message; }
    return { lang: document.documentElement.lang, label, msg };
  }, lg);

  for (const [lg, script, name, quoted] of [
    ['en', /[A-Za-z]/, 'English', false],
    ['hi', /[\u0900-\u097F]/, 'Hindi', true],
    ['gu', /[\u0A80-\u0AFF]/, 'Gujarati', true],
  ]) {
    const s = await shown(lg);
    assert.equal(s.lang, lg, 'the page is in ' + name + ': ' + s.lang);
    assert.match(s.msg, script, name + ' message is in its own script: ' + JSON.stringify(s.msg));
    assert.ok(s.msg.includes(s.label), name + ' message names the button its own label ' + JSON.stringify(s.label) + ': ' + JSON.stringify(s.msg));
    if (quoted) {
      assert.ok(s.msg.includes('"' + s.label + '"'), name + ' message quotes the button name, so it does not read as a second verb: ' + JSON.stringify(s.msg));
    }
  }
  console.log('Round 8171: the report-email line names its own button, quoted in Hindi and Gujarati');
});
