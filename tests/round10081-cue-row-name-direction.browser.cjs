// Round 10081 (worker 17): the YouTube cue list row, where a name, a time and an action share one line.
//
// The row reads "name · 0:05 · speed 1.5x", so round 9212's rule keeps the row LTR. That left a Hebrew cue name laid out
// left to right inside the row, with the separator and the time beside it. The name now has its own <bdi dir="auto"> and
// everything else is a text node after it - round 9923's split, sixth site - so the name lays out right to left and the
// row's own order is untouched.
//
// The unnamed fallback ("Cue name 3") shares that isolate on purpose: it is translated text, left to right in every
// language the app speaks, so auto resolves it to ltr and nothing moves - one code path instead of two that can drift.
//
// The test asks by measurement: the element inside the row whose text is exactly the name must compute rtl, the row must
// stay ltr, and the row must still carry the time and the action after the name.
const assert = require('node:assert/strict');

require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const NAME = 'שיר ארוך בעברית';
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>=6)clearInterval(t);},300);</script>' }));
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 15000 });

  await p.evaluate(() => { const card = document.getElementById('ytCues514'); if (card && !card.open) card.open = true; });
  await p.waitForFunction(() => { const b = document.getElementById('ycAdd514'); return b && !b.disabled; }, null, { timeout: 15000 });
  await p.fill('#ycName514', NAME);
  await p.fill('#ycTime514', '0:05');
  await p.evaluate(() => document.getElementById('ycAdd514').click());
  await p.waitForFunction(() => document.querySelectorAll('#ycList514 li').length > 0, null, { timeout: 10000 });

  const st = await p.evaluate((NAME) => {
    const el = document.querySelector('#ycList514 li');
    if (!el) return { missing: true };
    const r = el.getBoundingClientRect();
    let name = null;
    for (const child of el.querySelectorAll('*')) {
      if (child.children.length) continue;
      if (child.textContent.trim() === NAME) { name = child; break; }
    }
    const kids = Array.prototype.map.call(el.childNodes, (n) => n.nodeType === 3 ? 'text' : n.tagName.toLowerCase());
    return {
      visible: !!(r.width && r.height),
      rowDir: getComputedStyle(el).direction,
      text: el.textContent.trim(),
      nameFound: !!name,
      nameTag: name ? name.tagName.toLowerCase() : null,
      nameDirection: name ? getComputedStyle(name).direction : null,
      kids
    };
  }, NAME);

  assert.ok(!st.missing, 'the cue row is on the page');
  assert.ok(st.visible, 'the cue row is visible');
  assert.equal(st.rowDir, 'ltr', 'the row itself stays left to right, because it holds a name, a time and an action');
  assert.ok(st.text.includes(NAME), 'the row still shows the name; it reads ' + JSON.stringify(st.text));
  assert.ok(/0:05/.test(st.text), 'and still shows the time; it reads ' + JSON.stringify(st.text));
  assert.ok(st.nameFound, 'an element inside the row holds the name and nothing else; the row reads ' + JSON.stringify(st.text));
  assert.equal(st.nameDirection, 'rtl', 'that element lays the name out right to left');
  assert.equal(st.nameTag, 'bdi', 'and it is the isolate the split added');
  assert.equal(st.kids[0], 'bdi', 'the name comes first, so the time and the action follow it; the row is ' + JSON.stringify(st.kids));

  console.log('PASS the name in the cue row lays out right to left while the row stays left to right');
}).catch((e) => { console.error(e); process.exitCode = 1; });
