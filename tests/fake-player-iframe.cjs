// A fake YouTube player for the harness.
//
// What this is for: the app talks to the embedded player by postMessage, and the harness blocks the external
// request that would create a real one - so every behaviour on that side (the stored speed pushed on ready, the
// playback quality, the caption size, the volume command) has been unmeasurable. This serves a page from the
// player's own origin in place of the real embed, records the commands the app sends, and answers the one
// message the app waits for ("onReady").
//
// What this is not: a player. It does not decode, play, or report time. Every assertion built on it is about the
// app's outgoing message - what the app sent, with what arguments - because that is the app's behaviour and the
// only thing this lane owns. If a test needs to know how a real player would respond to a command, it is out of
// scope for this helper and has to be said so in the test.
//
// Usage:
//   const fake = require('./fake-player-iframe.cjs');
//   await fake.install(p);                     // once, before the app loads a link: routes survive reloads
//   await fake.clear(p);
//   const cmds = await fake.commands(p);       // [{ func, args }] in the order the app sent them
//
// The origin matters: the app posts with targetOrigin https://www.youtube-nocookie.com and its message listener
// accepts that origin or https://www.youtube.com, so the fake has to answer on one of those.

const HTML = `<!doctype html>
<html><head><meta charset="utf-8"><title>fake player</title></head>
<body style="margin:0;background:#000">
<script>
window.__cmds = [];
window.__ready = false;
// what the fake was told about itself, reported back in infoDelivery the way a real player does
var state = { muted: false, volume: 100, playerState: 1, time: 0, duration: 60 };
window.__fakeState = state;   // what the fake currently reports; tests read it instead of guessing
// Round 13051 (lane 13): a test that needs the player at a known time had to wait for the tick to reach it, so
// every seek it measured carried the time the app happened to have. This puts the fake at a time and reports it
// the way a real player does, so a gesture's arithmetic can be measured as a number instead of a direction.
window.__fakeAt = function (t) {
  state.time = t;
  reply({ event: 'infoDelivery', info: { currentTime: state.time, duration: state.duration, playerState: state.playerState, muted: state.muted, volume: state.volume } });
};
// One delivery is not enough to pin the app's clock: between deliveries it moves its own time forward, and a seek
// measured a moment later carries that drift instead of the time the test set. This keeps reporting the same time
// until the test lets go, so a gesture's arithmetic can be measured against a number that held still.
// Hold suppresses both advancing tick loops without pausing. Seek commands still move the shared state;
// the held deliveries then report the seek target, and release lets the existing tick continue from it.
window.__fakeHold = function (t) {
  window.__fakeRelease();
  state.time = t;
  var beat = function () {
    reply({ event: 'infoDelivery', info: { currentTime: state.time, duration: state.duration, playerState: state.playerState, muted: state.muted, volume: state.volume } });
  };
  beat();
  window.__fakeHoldTimer = setInterval(beat, 120);
};
window.__fakeRelease = function () {
  if (window.__fakeHoldTimer) { clearInterval(window.__fakeHoldTimer); window.__fakeHoldTimer = 0; }
};
// w16: a driver needs to finish a video deterministically. The app reads duration and currentTime from infoDelivery, so
// the fake keeps both in step with what it posts, and __fakeFinish() ends the video the way a real player does: time at
// the duration, playerState 0, then onStateChange 0, once, and only while it is playing.
// Round 12775 (lane 13): a driver for the error path - a real player answers a video that is gone with onError 100 or
// 150, and the app's panel is what a person reads then. This posts the same message, so a test can measure that panel.
window.__fakeError = function (code) { reply({ event: 'onError', info: code }); };
window.__fakeFinish = function () {
  stopTick();
  state.time = state.duration;
  state.playerState = 0;
  reply({ event: 'infoDelivery', info: { currentTime: state.time, duration: state.duration, playerState: 0, muted: state.muted, volume: state.volume } });
  reply({ event: 'onStateChange', info: 0 });
};
// Round 8563: the app reloads a stalled video by creating a NEW iframe, and a command the app posted while a frame was being
// replaced is gone without an error - postMessage does not report a target that never heard it. So every document the fake
// serves stamps its own id and writes down every message that reached it, origin included, into the origin's localStorage:
// after a reload a test can see which document received what, and can tell "the app never sent it" from "the frame dropped it".
var DOC = String(Date.now()) + '-' + Math.random().toString(36).slice(2, 6);
function logRec(extra) {
  try {
    var all = JSON.parse(localStorage.getItem('__vpFakeLog') || '[]');
    all.push(Object.assign({ doc: DOC, at: Date.now() }, extra || {}));
    localStorage.setItem('__vpFakeLog', JSON.stringify(all));
  } catch (e) {}
}
logRec({ kind: 'loaded', url: String(location.href) });
function reply(obj) { try { window.parent.postMessage(JSON.stringify(obj), '*'); } catch (e) {} }
window.addEventListener('message', function (e) {
  var d = e.data;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch (err) { return; } }
  if (!d || typeof d !== 'object') return;
  logRec({ kind: 'message', origin: String(e.origin), event: d.event || null, func: d.func || null });
  if (d.event === 'listening') { ready(); return; }
  if (d.event === 'command') {
    var rec = { func: d.func, args: d.args || [] };
    window.__cmds.push(rec);
    // Round 10744 (w12): the fake answered the handshake and reported one state, but it never honoured a command, so a
    // player the app had paused still reported playing and the app's own playing flag could not be driven honestly.
    // playVideo and pauseVideo now change the state it reports, the way a real player does. This is the shared stub the
    // stall watch and the player-side tests already use; it is extended here, not replaced.
    if (d.func === 'playVideo') reply({ event: 'onStateChange', info: 1 });
    if (d.func === 'pauseVideo') reply({ event: 'onStateChange', info: 2 });
    // w16: the app learns the player's mute state from an infoDelivery that carries a muted flag, so a fake that swallowed
    // the command left every mute surface frozen - the app sent "mute" and never heard back, so the button and the mini
    // player's own mute chip both kept saying "not muted". The fake now keeps the state it was told and reports it, the
    // way a real player does. Volume is reported the same way for the same reason.
    // w16: a real player reports a moving currentTime while it plays, and the app's own playing flag depends on it - with
    // playerState 1 and a currentTime frozen at 0, the app never considers itself playing, so every promise about what the
    // device does while a link plays (the wake lock, auto-rotate) was unmeasurable here. The tick is an interval, so it
    // runs on Playwright's fake clock when a test installs one and on real time otherwise.
    // Round 13070 (lane 13): the fake recorded a seek and never moved, so the app sat waiting for a player that
    // would report the new position - its own clock froze at whatever it was before the seek, and every pad gesture
    // measured after one was measured against that frozen clock. A real player moves when it is told to, so this one
    // does too: the time it holds becomes the target, and it reports it the way it reports everything else.
    if (d.func === 'seekTo') {
      var to = Number((d.args || [])[0]);
      if (isFinite(to)) {
        state.time = to;
        reply({ event: 'infoDelivery', info: { currentTime: state.time, duration: state.duration, playerState: state.playerState, muted: state.muted, volume: state.volume } });
      }
    }
    if (d.func === 'setPlaybackRate') {
      var rate = Number((d.args || [])[0]);
      if (isFinite(rate) && rate > 0) {
        state.rate = rate;
        reply({ event: 'onPlaybackRateChange', info: rate });
      }
    }
    if (d.func === 'playVideo') startTick();
    if (d.func === 'pauseVideo') stopTick();
    if (d.func === 'mute') state.muted = true;
    if (d.func === 'unMute') state.muted = false;
    if (d.func === 'setVolume') state.volume = Number((d.args || [])[0]);
    if (d.func === 'mute' || d.func === 'unMute' || d.func === 'setVolume') {
      reply({ event: 'infoDelivery', info: { currentTime: state.time, duration: state.duration, playerState: state.playerState, muted: state.muted, volume: state.volume } });
    }
    // Round 8560: the app reloads a stalled video by creating a NEW iframe, so a command sent just before a reload lives in a
    // frame that is gone by the time a test looks. The frame's own localStorage survives the reload - same origin - so every
    // command is mirrored there and a test reads the whole history, not the newest frame's empty list.
    try {
      var all = JSON.parse(localStorage.getItem('__vpFakeCmds') || '[]');
      // Round 13108 (lane 13): the mirror carried func and args and no time, so no test could ask what arrived after a
      // given moment - the boundary clear() records had nothing to compare against, and a per-boot slice had no field to
      // slice on. The document id is here for the same reason the richer log has one.
      all.push({ func: rec.func, args: rec.args, at: Date.now(), doc: DOC });
      localStorage.setItem('__vpFakeCmds', JSON.stringify(all));
    } catch (e) {}
    return;
  }
});
var tick = 0;
function startTick() {
  if (tick) return;
  state.playerState = 1;
  tick = setInterval(function () {
    if (window.__stalled || window.__fakeHoldTimer) return;
    state.time += 0.25;
    reply({ event: 'infoDelivery', info: { currentTime: state.time, duration: state.duration, playerState: 1, muted: state.muted, volume: state.volume } });
  }, 250);
}
// A test that needs the player forty seconds in cannot spend forty seconds getting there, and teleporting it there
// breaks the app's own clock: between deliveries the app moves its own time forward, and a seek measured right after a
// jump carries whatever the app thought the time was. This runs the same tick faster instead, so the app's clock
// arrives at the time the way it does for a person watching.
window.__fakeFast = function (on) {
  if (tick) { clearInterval(tick); tick = 0; }
  if (!on) { startTick(); return; }
  state.playerState = 1;
  tick = setInterval(function () {
    if (window.__fakeHoldTimer) return;
    state.time += 0.25;
    reply({ event: 'infoDelivery', info: { currentTime: state.time, duration: state.duration, playerState: 1, muted: state.muted, volume: state.volume } });
  }, 25);
};
function stopTick() {
  if (tick) { clearInterval(tick); tick = 0; }
  state.playerState = 2;
}
function ready() {
  if (window.__ready) return;
  window.__ready = true;
  reply({ event: 'onReady' });
  // The protocol, not the media: a player reports that it started and what it is playing. The app only sends
  // some commands (the playback quality among them) once it believes the player is playing, so without these
  // two events those code paths are unreachable. Nothing here decodes or plays anything.
  setTimeout(function () { reply({ event: 'onStateChange', info: 1 }); startTick(); }, 60);
  setTimeout(function () {
    reply({ event: 'infoDelivery', info: { currentTime: 0, duration: state.duration, playerState: 1, muted: state.muted, volume: state.volume, videoData: { video_id: 'fake-id', title: 'Fake video', author: 'Fake channel' } } });
  }, 120);
}
// The app may not send "listening" before it is ready to hear back; answer once on load as well.
setTimeout(ready, 50);
// Round 8558: the fake reported one infoDelivery and then said nothing, so a player that has stalled and a player that is
// playing looked the same from the app's side - the reported time never moved either way. It ticks now, a quarter second at a
// time, and it can be told to stop ticking and start again, which is what a stall is. Without that, any watch on a stalled
// player could only be read in the source; with it, one can be driven.
window.__t = 0;
// Round 13119: one clock, and one way to set it. A guard that wrote window.__t was overwritten by the tick below
// within 250 ms, so the app never saw the position the guard thought it had set.
window.__setTime = function (t) { state.time = t; window.__t = t; };
window.__stalled = false;
window.__stall = function () { window.__stalled = true; };
window.__resume = function () { window.__stalled = false; };
// Round 8559: the app's stall watch is keyed on the player's STATE NUMBER, not on the clock - state 3 is buffering - so a fake
// that can only freeze its time cannot arm it. This reports the state the app waits for.
window.__buffer = function (on) {
  reply({ event: 'onStateChange', info: on ? 3 : 1 });
  if (on) window.__stalled = true; else window.__stalled = false;
};
// Round 13074 (lane 13): this interval kept a clock of its own (window.__t) while startTick reports state.time, and both
// ran at once - so every delivery alternated between the real position and a clock that started at 0 on load and never
// heard a seek. The app followed both, and the position it handed the operating system for the lock screen alternated
// ten seconds apart after any skip. One clock now: this reports state.time and mirrors it into __t, which fake.time(page)
// reads and other tests rely on.
setInterval(function () {
  if (!window.__ready || window.__stalled) return;
  window.__t = state.time;
  reply({ event: 'infoDelivery', info: { currentTime: state.time, duration: state.duration, playerState: state.playerState, muted: state.muted, volume: state.volume } });
}, 250);
</script>
</body></html>`;

// Round 12973 (w13). These two routes answered EVERY request to youtube.com with the player page, so the app's own
// oEmbed metadata lookup - https://www.youtube.com/oembed?... - came back as HTML where it asked for JSON. The app's
// catch swallowed the parse error, infoCache stayed empty and the lock screen stayed blank, which made every metadata
// reading taken with this fixture installed a false null: the request was made and the fixture answered it with the
// wrong document. The fixture now answers the player document - the embed page and a watch page, the two URLs the app
// puts in an iframe - and falls through for everything else, so a lookup reaches the test's own route or the network.
// A route that swallows every request on a host is not a fixture, it is a wall with a picture on it.
const PLAYER_DOCUMENT = /^https?:\/\/www\.youtube(-nocookie)?\.com\/(embed|watch)(\/|\?|$)/;
// Round 13223 (lane 13): a queued link only becomes a video the app can name once its title arrives, and the app asks for
// that title with an oEmbed lookup. This fixture answered the player document and let the lookup fall through - to a network
// the harness blocks - so no link ever had a title, the session was never painted for one, and nothing that hangs off a
// painted session (the lock screen's controls, a saved moment) could be driven at all. The lookup is answered here, the way
// the service answers it, so a queued link is a video the app can name.
const OEMBED = /\/oembed\b/;
const OEMBED_TITLE = 'Fake player video';
const OEMBED_AUTHOR = 'Fake channel';

async function install(page) {
  const answer = (route) => {
    const url = route.request().url();
    if (PLAYER_DOCUMENT.test(url)) return route.fulfill({ status: 200, contentType: 'text/html', body: HTML });
    if (OEMBED.test(url)) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ title: OEMBED_TITLE, author_name: OEMBED_AUTHOR })
      });
    }
    return route.fallback();
  };
  await page.route('https://www.youtube-nocookie.com/**', answer);
  await page.route('https://www.youtube.com/**', answer);
}

// Round 8560: the app reloads a stalled video by creating a new iframe, so after the first stall there are two frames on the
// player's origin and the live one is the newest. Reading the first would have made the watch look like it sent nothing.
function playerFrame(page) {
  const frames = page.frames().filter((f) => /youtube(-nocookie)?\.com/.test(f.url()));
  return frames.length ? frames[frames.length - 1] : undefined;
}

// Round 8558: what the fake is reporting, and how to stop it reporting. A stall is the absence of movement, so a test drives it
// by freezing the clock rather than by asking the app what it thinks.
async function time(page) {
  const f = playerFrame(page);
  return f ? f.evaluate(() => window.__t) : null;
}

async function stall(page) {
  const f = playerFrame(page);
  if (!f) throw new Error('fake-player-iframe: no player frame to stall - the app has not loaded a link');
  await f.evaluate(() => window.__stall());
}

// Round 8559: tell the app the player is buffering (state 3) or playing again (state 1), which is what its stall watch reads.
async function buffering(page, on = true) {
  const f = playerFrame(page);
  if (!f) throw new Error('fake-player-iframe: no player frame to buffer - the app has not loaded a link');
  await f.evaluate((v) => window.__buffer(v), on);
}

async function resume(page) {
  const f = playerFrame(page);
  if (!f) throw new Error('fake-player-iframe: no player frame to resume - the app has not loaded a link');
  await f.evaluate(() => window.__resume());
}

// Round 8563: every message that reached any document of the fake, in order, with the document that received it.
async function log(page) {
  const f = playerFrame(page);
  if (!f) return [];
  try { return JSON.parse(await f.evaluate(() => localStorage.getItem('__vpFakeLog') || '[]')); } catch (e) { return []; }
}

async function commands(page) {
  const f = playerFrame(page);
  if (!f) return [];
  try {
    const got = await f.evaluate(() => ({ stored: localStorage.getItem('__vpFakeCmds'), since: localStorage.getItem('__vpFakeCmdsSince') }));
    if (got.stored) {
      const all = JSON.parse(got.stored);
      const since = Number(got.since || 0);
      return since > 0 ? all.filter((c) => !(typeof c.at === 'number') || c.at >= since) : all;
    }
  } catch (e) {}
  try {
    return await f.evaluate(() => window.__cmds || []);
  } catch (e) {
    return [];
  }
}

async function clear(page) {
  const f = playerFrame(page);
  if (!f) return;
  // Round 13091 (lane 13): this emptied the current document's array and left the localStorage mirror alone, while
  // commands() prefers that mirror - and the mirror is cumulative across reloads. So a cleared log still answered with
  // every command the whole test had sent: absence assertions went falsely red, and presence assertions went falsely
  // green, which is worse. Clearing the mirror is the side to fix rather than making commands() read only the current
  // document: the mirror exists because a command sent to a frame that was being replaced is gone without an error
  // (round 8563), and that history is worth keeping for anyone who asks for it - a test that says "from here on" is
  // asking for the log to start again, and now it does.
  try {
    await f.evaluate(() => {
      window.__cmds = [];
      try {
        localStorage.removeItem('__vpFakeCmds');
        // Round 13095 (lane 13): removing the mirror was not enough - a command the document being replaced had
        // already sent can land in the mirror after the removal, so the next run's list still began with a previous
        // run's command (round9724's "data saver wins" was red for exactly that, and three measurements were needed
        // to tell it from an app that ignores its own guard). A boundary is a time, not a deletion: everything logged
        // before this instant belongs to the run that has ended.
        localStorage.setItem('__vpFakeCmdsSince', String(Date.now()));
      } catch (e) {}
    });
  } catch (e) {}
}

async function waitForCommand(page, func, timeoutMs = 8000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const cmds = await commands(page);
    const hit = cmds.find((c) => c.func === func);
    if (hit) return hit;
    await page.waitForTimeout(150);
  }
  return null;
}

// Round 13119: the playhead is the fake's own clock, so a guard sets it here rather than writing the mirror.
async function setTime(page, t) {
  const f = playerFrame(page);
  if (!f) throw new Error('fake-player-iframe: no player frame to set the time on - the app has not loaded a link');
  await f.evaluate((x) => { window.__setTime(x); }, t);
}

module.exports = { HTML, install, commands, log, clear, waitForCommand, playerFrame, time, setTime, stall, resume, buffering, OEMBED_TITLE, OEMBED_AUTHOR };
