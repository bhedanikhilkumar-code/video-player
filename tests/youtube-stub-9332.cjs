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
async function recordCommands(p) {
  await p.evaluate(() => {
    const f = document.querySelector('iframe[src*="youtube"]');
    if (!f) return;
    const cmds = [];
    window.__vpStubCmds534 = cmds;
    // A MessagePort is a legal MessageEvent source, and a plain object is not - the app rejects a reply whose source
    // is not the frame's contentWindow, so the stand-in has to be something a MessageEvent will accept and the same
    // object the app compares against.
    const port = new MessageChannel().port1;
    port.postMessage = (m) => { try { cmds.push(JSON.parse(m)); } catch (e) { cmds.push({ raw: String(m) }); } };
    Object.defineProperty(f, 'contentWindow', { configurable: true, get: () => port });
    window.__vpStubReply534 = (data) => window.dispatchEvent(new MessageEvent('message', {
      origin: new URL(f.src).origin, source: port, data: JSON.stringify(data),
    }));
  });
  await p.waitForTimeout(200);
}
module.exports.recordCommands = recordCommands;
