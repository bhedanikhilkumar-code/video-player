// Round __N__ (w12, Hindi and Gujarati coverage): five labels index.html writes in English and nothing ever translates.
// Three are painted once by a function that runs before the language pack lands, and three are static HTML with no T() call
// at all, so they stay English on a Hindi or Gujarati phone even after the pack is loaded. Measured on the tip by rendering
// the page three times and comparing every visible and hidden text node: these five were the only real sentences left.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round__N__-six-labels-never-translated.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const LABELS = [
  ['#cleanLinkBtn', 'Clean link', 'लिंक साफ़ करें', 'લિંક સાફ કરો'],
  ['#frameSkelText', 'Loading video...', 'वीडियो लोड हो रहा है...', 'વીડિયો લોડ થઈ રહ્યું છે...'],
  ['#greetH296', 'Welcome back', 'वापसी पर स्वागत है', 'પાછા આવ્યા'],
  ['#greetResumeBtn296', '▶ Pick up where you left off', '▶ जहाँ छोड़ा था वहाँ से चलाएं', '▶ જ્યાં છોડ્યું હતું ત્યાંથી ચલાવો'],
  ['#playerSkipBtn541', '⏭ Play next in queue', '⏭ कतार में अगला चलाएं', '⏭ કતારમાં આગળનું ચલાવો'],
];

(async () => {
  await harness(async ({ p }) => {
    const boot = async (lg) => {
      await p.evaluate((l) => {
        const k = 'vp-prefs.v1';
        const c = JSON.parse(localStorage.getItem(k) || '{}');
        c.lang = l;
        localStorage.setItem(k, JSON.stringify(c));
      }, lg);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
      if (lg !== 'en') await p.waitForFunction(() => { try { return T('Pause') !== 'Pause'; } catch (e) { return false; } }, null, { timeout: 30000 });
      await p.waitForTimeout(400);
      return p.evaluate((sels) => sels.map((s) => {
        const el = document.querySelector(s);
        return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : null;
      }), LABELS.map((l) => l[0]));
    };

    const en = await boot('en');
    const hi = await boot('hi');
    const gu = await boot('gu');
    LABELS.forEach(([sel, enText], i) => {
      assert.equal(en[i], enText, 'in English ' + sel + ' still reads its own words (' + en[i] + ')');
    });
    const holes = LABELS.filter(([, , , ], i) => hi[i] === en[i] || gu[i] === en[i]).map((l) => l[0]);
    assert.equal(holes.length, 0, 'no label is left in English in both languages (' + JSON.stringify(holes) + ')');
    LABELS.forEach(([sel, , hiText, guText], i) => {
      assert.equal(hi[i], hiText, sel + ' reads its Hindi row on a Hindi phone (' + hi[i] + ')');
      assert.equal(gu[i], guText, sel + ' reads its Gujarati row on a Gujarati phone (' + gu[i] + ')');
    });
    console.log('PASS all five labels render in English, Hindi and Gujarati, and the English rendering is unchanged');
  });
})().catch((e) => { console.error('FAIL ' + (e && e.message || e)); process.exit(1); });
