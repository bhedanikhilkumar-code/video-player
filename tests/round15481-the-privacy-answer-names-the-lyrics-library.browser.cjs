/* 15481 (w11): the FAQ's "What is sent anywhere?" answer must name the lyrics library the app actually calls.
   Measured before the fix: 570 characters listing YouTube, SponsorBlock, Return YouTube Dislike and the download
   server, with no mention of lyrics, while Auto lyrics fetches lrclib.net with the video's title and channel. */
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const readAnswer = async (lang) => {
    await p.evaluate((L) => {
      const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      prefs.lang = L; prefs.langPick360 = true; prefs.lowFxHinted = true;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
    }, lang);
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(1500);
    return p.evaluate(async () => {
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      const a = document.getElementById('faq9a');
      if (!a) return '';
      a.scrollIntoView({ block: 'center' });
      await new Promise((r) => setTimeout(r, 300));
      const r = a.getBoundingClientRect();
      const t = (a.textContent || '').replace(/\s+/g, ' ').trim();
      /* content-visibility hides an offscreen row's box, so the answer is read after opening every card and
         scrolling it into view; a box of zero width after that means it did not draw and the test says so. */
      return r.width > 0 ? t : 'NOBOX:' + t;
    });
  };
  for (const lang of ['en', 'hi', 'gu']) {
    const t = await readAnswer(lang);
    assert(t.length > 100, 'the answer renders in ' + lang + ', got ' + t.length + ' characters');
    assert(/lrclib/i.test(t), 'the ' + lang + ' answer names the lyrics library, got: ' + t.slice(-160));
    assert(/no trackers|ट्रैकर|ટ્રેકર/.test(t), 'and still says the app has no trackers, got: ' + t.slice(-160));
  }
});
