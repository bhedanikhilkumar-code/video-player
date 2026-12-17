// Round 9886: the state most visitors are in, measured. Nothing in this lane had driven the app with a YouTube video
// loaded, because the harness aborts every request that leaves the page's own origin and the real player never arrives.
//
// The app talks to its iframe only by postMessage and listens for three events, so a stub page at the youtube origin is
// enough to reach the state. It is a stub and says so: a ten-minute video that reports itself playing from second one.
// With it the player mounts, the controls appear and the transport reports time, which is the state this checks.
//
// Two promises, both about what a screen reader gets in that state: every visible control has a name, and the seek bar
// says where it is in time rather than in bare numbers. The seek bar is a range input, whose value alone reads as "7";
// the app sets aria-valuetext on it, and this holds that it tracks the clock rather than sticking at the first second.
const assert = require('node:assert/strict');

const STUB = `<!doctype html><meta charset="utf-8"><script>
  var t = 0, dur = 600;
  function post(m) { parent.postMessage(JSON.stringify(m), '*'); }
  window.addEventListener('message', function (e) {
    var d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (x) { return; }
    if (d && d.event === 'listening') { post({ event: 'onReady' }); post({ event: 'initialDelivery', info: { currentTime: t, duration: dur, playerState: 1 } }); }
    if (d && d.event === 'command' && d.func === 'playVideo') post({ event: 'onStateChange', info: 1 });
  });
  setInterval(function () { t += 1; post({ event: 'infoDelivery', info: { currentTime: t, duration: dur, playerState: 1 } }); }, 1000);
  setTimeout(function () { post({ event: 'onReady' }); post({ event: 'initialDelivery', info: { currentTime: 0, duration: dur, playerState: 1 } }); post({ event: 'onStateChange', info: 1 }); }, 400);
</script>`;

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await c.route('https://www.youtube.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: STUB }));
  await c.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: STUB }));
  await p.evaluate(() => {
    const li = document.getElementById('linkInput'), lb = document.getElementById('loadBtn');
    if (li && lb) { li.value = 'https://youtu.be/dQw4w9WgXcQ'; lb.click(); }
  });
  await p.waitForTimeout(3000);
  await p.evaluate(() => { [...document.querySelectorAll('details')].forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(400);

  const state = await p.evaluate(() => ({
    frames: document.querySelectorAll('iframe').length,
    controlsHidden: (document.getElementById('controls') || {}).hidden,
    time: (document.getElementById('timeLabel') || {}).textContent,
  }));
  assert.equal(state.frames, 1, 'the player is mounted (' + state.frames + ' iframes)');
  assert.equal(state.controlsHidden, false, 'and the controls are up');
  assert.ok(/\/ 10:00$/.test(state.time || ''), 'the stub video is playing and its length is known (' + state.time + ')');

  // Every visible control has a name.
  const unnamed = await p.evaluate(() => {
    const sel = 'button, input, select, textarea, a[href], summary';
    const vis = [...document.querySelectorAll(sel)].filter((e) => {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      if (e.closest('[hidden]') || e.closest('[aria-hidden="true"]')) return false;
      const r = e.getBoundingClientRect();
      return r.width > 0 || r.height > 0;
    });
    const name = (e) => {
      const a = e.getAttribute('aria-label'); if (a && a.trim()) return a.trim();
      const lb = e.getAttribute('aria-labelledby');
      if (lb) { const t = lb.split(/\s+/).map((i) => (document.getElementById(i) || {}).textContent || '').join(' ').trim(); if (t) return t; }
      if (e.id) { const l = document.querySelector('label[for="' + e.id + '"]'); if (l && l.textContent.trim()) return l.textContent.trim(); }
      const wrap = e.closest('label'); if (wrap && wrap.textContent.trim()) return wrap.textContent.trim();
      const t = (e.textContent || '').replace(/\s+/g, ' ').trim(); if (t) return t;
      if (e.placeholder) return 'placeholder:' + e.placeholder;
      if (e.title) return e.title;
      return '';
    };
    return { visible: vis.length, ids: vis.filter((e) => !name(e)).map((e) => (e.id || e.tagName.toLowerCase())) };
  });
  assert.ok(unnamed.visible > 1500, 'the loaded state has the whole page to look at (' + unnamed.visible + ' controls)');
  assert.deepEqual(unnamed.ids, [], 'every visible control has a name with a video loaded (' + unnamed.ids.length + ' without: ' + JSON.stringify(unnamed.ids.slice(0, 8)) + ')');

  // The seek bar says where it is in time, and keeps saying it.
  const read = () => p.evaluate(() => {
    const el = document.getElementById('seek');
    const t = document.getElementById('timeLabel');
    return { value: el.getAttribute('aria-valuetext'), label: el.getAttribute('aria-label'), clock: t && t.textContent };
  });
  const a = await read();
  await p.waitForTimeout(4000);
  const b = await read();
  assert.ok(/^\d+:\d\d \/ \d+:\d\d$/.test(a.value || ''), 'the seek bar carries a time, not a bare number (' + JSON.stringify(a.value) + ')');
  assert.equal(a.value, a.clock, 'and it says the same thing as the clock beside it (' + JSON.stringify(a.value) + ' vs ' + JSON.stringify(a.clock) + ')');
  assert.notEqual(a.value, b.value, 'and it moves as the video plays (' + JSON.stringify(a.value) + ' then ' + JSON.stringify(b.value) + ')');
  assert.ok(/seek/i.test(b.label || ''), 'the bar is named for what it does (' + JSON.stringify(b.label) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS with a video loaded: ' + unnamed.visible + ' visible controls, none unnamed, and the seek bar reads ' + JSON.stringify(b.value));
}).catch((e) => { console.error(e); process.exitCode = 1; });
