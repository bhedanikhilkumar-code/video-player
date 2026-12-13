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
