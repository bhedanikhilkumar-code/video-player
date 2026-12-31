/* Round @N@ (w16, help text): the Settings card answers the privacy question first.

   The card opened with 232 characters: a dash clause and nine enumerated items before it said the one thing a person opens
   that card to find out - whether what the app remembers leaves the device. The sentence is now 109 characters, the claim is
   in its first six words, and it keeps every claim the old one made. Nothing is added: no "nothing is sent anywhere", because
   the app loads YouTube embeds and calls the dislike API.

   This measures the card as a person reads it, in the three languages the app ships, and it proves it can tell an
   untranslated sentence from a translated one before it reports. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const OLD = 'Everything the app remembers is stored on this device only - the volume, speed, theme, language, queue modes, the sleep timer and saver choices, and also your lists, what you watched recently, your watch stats and where you stopped.';
const EN = 'Everything the app remembers stays on this device: your settings, lists, watch history and where you stopped.';
const HI = 'ऐप जो कुछ याद रखता है वह इसी डिवाइस पर रहता है: आपकी सेटिंग, सूचियाँ, हाल में देखा और जहाँ आपने छोड़ा था.';
const GU = 'એપ જે કંઈ યાદ રાખે છે તે આ ડિવાઇસ પર જ રહે છે: તમારી સેટિંગ, યાદીઓ, તાજેતરમાં જોયેલા વીડિયો અને તમે જ્યાં છોડ્યું હતું.';

const root = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const bundles = fs.readdirSync(root).filter((f) => /^app-\d\.[0-9a-f]+\.js$/.test(f));

// the source: the page carries the new sentence and the old one is gone from the page and from every bundle
assert.equal(page.split(EN).length - 1, 1, 'the page carries the new Settings hint once');
assert.equal(page.includes(OLD), false, 'the old 232-character sentence is gone from the page');
for (const b of bundles) {
  const src = fs.readFileSync(path.join(root, b), 'utf8');
  assert.equal(src.includes(OLD), false, b + ' carries no copy of the old sentence');
}
assert.ok(EN.length < 130, 'the new sentence is under 130 characters, it is ' + EN.length);
assert.ok(OLD.length - EN.length > 100, 'and it is more than 100 characters shorter than the sentence it replaced: ' + OLD.length + ' -> ' + EN.length);

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const read = () => p.evaluate(() => (document.querySelector('#settingsHint') || {}).textContent || '(no card)');
  const shown = await read();
  assert.equal(shown, EN, 'the card says the new sentence');

  // the reading can tell an untranslated sentence from a translated one, before it is used to report
  const sentinel = 'w16 sentinel - no row carries this sentence';
  assert.equal(await p.evaluate((k) => window.T(k), sentinel), sentinel,
    'a sentence no row carries comes back in English, so a pass below means something');

  const want = { hi: HI, gu: GU };
  for (const lg of ['hi', 'gu']) {
    await p.locator('#langBtn').click();
    await p.waitForFunction((l) => document.documentElement.lang === l && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', lg, { timeout: 15000 });
    await p.waitForTimeout(700);
    assert.equal(await read(), want[lg], 'the card says the ' + lg + ' sentence a person reading that language gets');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the Settings card answers first: ' + OLD.length + ' -> ' + EN.length + ' characters, and it reads in English, Hindi and Gujarati');
});
