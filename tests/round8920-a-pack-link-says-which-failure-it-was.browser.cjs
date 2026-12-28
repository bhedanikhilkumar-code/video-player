// Round 8920 (w6): the pack-link import had two different refusals behind one sentence. A link that would not decode at
// all, and a link that decoded fine and carried nothing this app could add (an empty pack, or one whose moments this
// version drops), both said "That pack link could not be read." - so a person whose pack was simply empty was told to
// suspect the link, and neither sentence said what to do next. Measured on main: both read "That pack link could not be read."
// The toast is gone from the page long before a probe can look at it, so this records every toast as it is written.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, origin }) => {
  await p.addInitScript(() => {
    window.__toasts = [];
    const obs = new MutationObserver(() => {
      const t = document.getElementById('vpToast');
      if (t && t.textContent.trim()) window.__toasts.push(t.textContent.trim());
    });
    document.addEventListener('DOMContentLoaded', () => obs.observe(document.body, { subtree: true, childList: true, characterData: true }));
  });
  const id = 'dQw4w9WgXcQ';
  async function toastFor(pack) {
    await p.evaluate(() => { window.__toasts = []; });
    await p.goto(origin + '/index.html?v=' + id + '&pack=' + pack, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__toasts.length > 0, null, { timeout: 40000 });
    return (await p.evaluate(() => window.__toasts[window.__toasts.length - 1])).trim();
  }
  const broken = await toastFor('%7Bnot-a-pack');
  assert.equal(broken, 'That pack link is incomplete - copy the whole link again, from the start to the end.',
    'a link that will not decode names the link as the problem: ' + broken);
  const emptyPack = Buffer.from(JSON.stringify({ m: [], n: '', l: [] })).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const empty = await toastFor(emptyPack);
  assert.equal(empty, 'That pack link carries nothing this app can add - no moment, note or loop. Ask for a new link.',
    'a pack that decoded but carries nothing says so, and asks for a new link: ' + empty);
  console.log('Round 8920: the two pack-link refusals say which one happened and what to do next');
});
