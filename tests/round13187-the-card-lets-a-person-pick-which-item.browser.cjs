// Round 13187 (downloader lane): a link that holds several items lets the person pick which one plays or downloads.
//
// The server reports every item of a multi-item link (round 13163). Measured on the base with a three-item answer: the
// card drew the first item's title and formats and offered nothing for the other two, and a download carried no item at
// all, so the file was whatever the site listed first.
//
// This guard stubs the free server and drives the card: three items show as three chips with the first pressed, picking
// the third asks the server for item 2 and shows that item's title, a download then carries item 2, and a link with one
// item keeps the row hidden.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const API = 'https://vp-downloader.onrender.com';
const items = [
  { index: 0, id: 'one', title: 'First', duration: 11, thumbnail: null },
  { index: 1, id: 'two', title: 'Second', duration: 22, thumbnail: null },
  { index: 2, id: 'three', title: 'Third', duration: 33, thumbnail: null },
];
const FMT = [{ id: 'a', ext: 'mp4', kind: 'video+audio', height: 720, protocol: 'https' }];

test(async ({ p }) => {
  const posts = [];
  const pending = {};
  let n = 0;
  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.route(API + '/tasks', async (r) => {
    let body = {};
    try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    posts.push(body);
    const id = 't' + (++n);
    pending[id] = body;
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: id }) });
  });
  await p.route(API + '/tasks/*', async (r) => {
    const id = r.request().url().split('/').pop();
    const b = pending[id] || {};
    let result = null;
    if (b.type === 'info') {
      const single = /\/v\/one$/.test(String(b.url || ''));
      const pick = typeof b.item === 'number' ? b.item : 0;
      result = {
        title: single ? 'Just one' : items[pick].title, duration: single ? 40 : items[pick].duration,
        site: 'Instagram', thumbnail: null, formats: FMT, subtitles: {},
        items: single ? [] : items, item: single ? 0 : pick, webpage_url: b.url,
      };
    }
    // A download stays running: this guard measures the request the card sends, not the file.
    const state = b.type === 'download' ? { id: id, status: 'running', progress: 10 } : { id: id, status: 'done', progress: 100, result: result };
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(state) });
  });
  const state = () => p.evaluate(() => {
    const box = document.getElementById('dlItems');
    const chips = Array.from(document.querySelectorAll('#dlItemsChips button'));
    return {
      shown: !!(box && !box.hidden),
      lead: (document.getElementById('dlItemsLead') || {}).textContent || '',
      chips: chips.map((c) => ({ n: c.textContent, pressed: c.getAttribute('aria-pressed'), label: c.getAttribute('aria-label') })),
      title: (document.getElementById('dlTitle') || {}).textContent || '',
    };
  });
  const lookUp = async (url) => {
    await p.locator('#dlUrl').fill(url);
    await p.locator('#dlInfoBtn').click();
    await p.waitForTimeout(1200);
  };

  // A link with one item first: the row stays hidden and no item is sent.
  await lookUp('https://site.invalid/v/one');
  const single = await state();
  assert.equal(single.shown, false, 'a link with one item keeps the row hidden: ' + JSON.stringify(single));
  assert.equal(posts.filter((b) => b.type === 'info').pop().item, undefined, 'and a single video sends no item at all');

  await lookUp('https://site.invalid/p/post1');
  const first = await state();
  assert.equal(first.shown, true, 'the card says the link holds several items: ' + JSON.stringify(first));
  assert.match(first.lead, /holds 3 items/, 'and it says how many (' + first.lead + ')');
  assert.equal(first.chips.length, 3, 'one chip per item: ' + JSON.stringify(first.chips));
  assert.equal(first.chips[0].pressed, 'true', 'the first item is the one shown: ' + JSON.stringify(first.chips[0]));
  assert.match(first.chips[2].label, /3 of 3/, 'each chip names its place (' + first.chips[2].label + ')');
  assert.equal(first.title, 'First', 'and the card shows that item (' + first.title + ')');

  await p.locator('#dlItemsChips button[data-item="2"]').click();
  await p.waitForTimeout(1500);
  const third = await state();
  assert.equal(posts.filter((b) => b.type === 'info' && b.item === 2).length, 1,
    'picking the third item asks the server for it: ' + JSON.stringify(posts));
  assert.equal(third.title, 'Third', 'and the card shows the item that was picked (' + third.title + ')');
  assert.equal(third.chips[2].pressed, 'true', 'the pressed chip moved (' + JSON.stringify(third.chips.map((c) => c.pressed)) + ')');
  assert.equal(third.chips.length, 3, 'and the whole list stays on screen');

  // The download is the last thing driven: the stub leaves it running, so the card keeps its buttons disabled.
  await p.locator('#dlVideoBtn').click();
  await p.waitForTimeout(1500);
  const dl = posts.filter((b) => b.type === 'download');
  assert.equal(dl.length, 1, 'the download was asked for: ' + JSON.stringify(posts));
  assert.equal(dl[0].item, 2, 'and it carries the item that is on screen, so the file is the one picked: ' + JSON.stringify(dl[0]));

  console.log('round13187: the card lists the items a link holds, and the download carries the one that was picked');
});
