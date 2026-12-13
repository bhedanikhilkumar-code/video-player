// A fake YouTube embed, so the sheet's "with a link open" rows can be driven without the network.
//
// The app talks to the embed the way the real one does: it posts {event:"listening"} into the iframe and reads the
// player back from messages the embed sends. Offline the iframe never answers, so the app sits at 0:00 with no video.
// This answers for it - onReady, then infoDelivery with a current time and duration - from the iframe's own window and
// the embed origin, which is what the app checks before it believes a message.
async function stubYouTube(p, { duration = 200, currentTime = 12, videoId = 'dQw4w9WgXcQ', title = 'Fake video' } = {}) {
  await p.waitForFunction(() => !!document.querySelector('iframe[src*="youtube"]'), null, { timeout: 15000 });
  const origin = await p.evaluate(() => new URL(document.querySelector('iframe[src*="youtube"]').src).origin);
  await p.evaluate(async ({ origin, duration, currentTime, videoId, title }) => {
    const f = document.querySelector('iframe[src*="youtube"]');
    const send = (data) => window.dispatchEvent(new MessageEvent('message', {
      origin, source: f.contentWindow, data: JSON.stringify(data),
    }));
    send({ event: 'onReady' });
    send({ event: 'initialDelivery', info: { currentTime, duration, playerState: 1, videoData: { video_id: videoId, title } } });
    send({ event: 'infoDelivery', info: { currentTime, duration, playerState: 1 } });
    await new Promise((r) => setTimeout(r, 400));
    send({ event: 'infoDelivery', info: { currentTime: currentTime + 1, duration, playerState: 1 } });
  }, { origin, duration, currentTime, videoId, title });
  await p.waitForTimeout(600);
  return origin;
}
module.exports = { stubYouTube };

// Round 9548 (w2): the stub answers the app but never hears it, so a key whose whole job is to send a command - mute,
// next in queue - could not be measured: the mute chip only moves when the embed reports muted back, and the next
// video only appears when the embed answers for the id it was asked to load. The embed frame is cross-origin, so its
// postMessage cannot be patched from the page; the frame element's own contentWindow getter can be shadowed, and every
// command the app posts then lands here. Opt in per test, so the other tests that use this stub are untouched.
// Round 9567 (w2): the stub now hears the app and answers it, so a round that presses M or N does not have to
// hand-craft the embed's reply before it can read the result. Round 9548 left the reply to the test, which was right
// for one test and wrong for the next one: every round that touches mute or the queue would rewrite the same
// infoDelivery. echo:true keeps the embed's state here - muted, volume, playing - and sends it back the way the real
// embed does, so the mute chip and the volume chip follow a press by themselves.
async function recordCommands(p, { echo = false, duration = 200 } = {}) {
  await p.evaluate(({ echo, duration }) => {
    const f = document.querySelector('iframe[src*="youtube"]');
    if (!f) return;
    const cmds = [];
    window.__vpStubCmds534 = cmds;
    const state = window.__vpStubState567 = { muted: false, volume: 100, playerState: 1, currentTime: 0, duration };
    // A MessagePort is a legal MessageEvent source, and a plain object is not - the app rejects a reply whose source
    // is not the frame's contentWindow, so the stand-in has to be something a MessageEvent will accept and the same
    // object the app compares against.
    const port = new MessageChannel().port1;
    const reply = (data) => window.dispatchEvent(new MessageEvent('message', {
      origin: new URL(f.src).origin, source: port, data: JSON.stringify(data),
    }));
    port.postMessage = (m) => {
      let c;
      try { c = JSON.parse(m); } catch (e) { c = { raw: String(m) }; }
      cmds.push(c);
      if (!echo || !c || c.event !== 'command') return;
      const fn = c.func, args = c.args || [];
      if (fn === 'mute') state.muted = true;
      else if (fn === 'unMute') state.muted = false;
      else if (fn === 'setVolume') state.volume = Number(args[0]);
      else if (fn === 'playVideo') state.playerState = 1;
      else if (fn === 'pauseVideo') state.playerState = 2;
      // The real embed answers a command with the state that command produced, a moment later.
      setTimeout(() => reply({ event: 'infoDelivery', info: {
        currentTime: state.currentTime, duration: state.duration, playerState: state.playerState,
        muted: state.muted, volume: state.volume,
      } }), 0);
    };
    Object.defineProperty(f, 'contentWindow', { configurable: true, get: () => port });
    window.__vpStubPort567 = port;
    window.__vpStubReply534 = reply;
  }, { echo, duration });
  await p.waitForTimeout(200);
}
module.exports.recordCommands = recordCommands;

// Round 9567 (w2): the frame is now on whatever video the app loaded into it, so the stub answers for that id and that
// length instead of the one it was told about at the start. A round that presses N (next in queue) changes the frame's
// src; without this the app kept hearing the old video's id and length, which is what made "the next video only appears
// when the embed answers for the id it was asked to load" a note rather than a measurement.
async function answerFrame(p, { duration = 200, currentTime = 0, title = 'Stub' } = {}) {
  const id = await p.evaluate(({ duration, currentTime, title }) => {
    const f = document.querySelector('iframe[src*="youtube"]');
    if (!f) return null;
    // The app rebuilds the frame when it loads another video, and a rebuilt frame is a new element with a real
    // contentWindow again - the app's own guard (e.source !== iframe.contentWindow) then drops every reply. Re-shadow
    // the element that is on the page now with the same port, so both directions still meet.
    if (window.__vpStubPort567) Object.defineProperty(f, 'contentWindow', { configurable: true, get: () => window.__vpStubPort567 });
    const m = String(f.src).match(/[?&]v=([A-Za-z0-9_-]{11})/) || String(f.src).match(/\/embed\/([A-Za-z0-9_-]{11})/);
    const videoId = m ? m[1] : '';
    // The echo answers the app's own onReady handshake (it sends setVolume), and that answer carries this state - so
    // the state has to be the new video's too, or the echo overwrites the length just reported with the old one.
    if (window.__vpStubState567) { window.__vpStubState567.duration = duration; window.__vpStubState567.currentTime = currentTime; }
    const info = { currentTime, duration, playerState: 1, videoData: { video_id: videoId, title } };
    if (window.__vpStubReply534) {
      window.__vpStubReply534({ event: 'onReady' });
      window.__vpStubReply534({ event: 'initialDelivery', info });
      window.__vpStubReply534({ event: 'infoDelivery', info });
    } else {
      const send = (data) => window.dispatchEvent(new MessageEvent('message', {
        origin: new URL(f.src).origin, source: f.contentWindow, data: JSON.stringify(data),
      }));
      send({ event: 'onReady' });
      send({ event: 'initialDelivery', info });
      send({ event: 'infoDelivery', info });
    }
    return videoId;
  }, { duration, currentTime, title });
  await p.waitForTimeout(400);
  return id;
}
module.exports.answerFrame = answerFrame;
