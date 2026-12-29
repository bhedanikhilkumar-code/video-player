// A saved video with a duration the test controls.
//
// The moments card, the stall watch and the transport labels all need a *library* video - one with an id - because they read
// the duration from the player rather than from a file. Opening a real file through #lpFile gives a local player with no id,
// and the moments card refuses it outright ("This needs a saved video, not a file opened from this device"). This fixture
// answers the iframe embed route with a player that reports a chosen duration and honours seekTo, so a test can open a library
// video, seek anywhere in it including the last second, and read what the app does there.
//
// It does not fake a duration by hand on the app's side: the app asks the player for the duration and gets the one this
// player reports, through the same postMessage path a real embed uses.
//
// Limitation, by design: the interval always reports playerState 1 and currentTime frozen at the last seekTo, so the app never
// sees this video reach its end. That makes it the right instrument for a known duration and a seek, and the wrong one for
// anything that needs an ended state - exit at end, the ended card, the up-next countdown. Round 9878's stub still covers
// those. If a test needs an end, patch the interval in the fixture rather than faking the state inside the app.
module.exports = async function fakeSavedVideo({ p, duration = 100, start = 0, id = 'dQw4w9WgXcQ' }) {
  const body = [
    '<!doctype html><meta charset="utf-8"><script>',
    'var DUR=' + Number(duration) + ', CT=' + Number(start) + ';',
    'function send(o){ parent.postMessage(JSON.stringify(o), "*"); }',
    'function info(){ send({event:"infoDelivery", info:{currentTime:CT, duration:DUR, playerState:1, videoData:{video_id:"' + id + '", title:"fixture video"}}}); }',
    'send({event:"onReady"}); info();',
    'setInterval(info, 200);',
    'window.addEventListener("message", function(e){',
    '  var d = e.data; if (typeof d === "string") { try { d = JSON.parse(d); } catch (err) { return; } }',
    '  if (!d) return;',
    '  var f = d.func || d.event || "";',
    '  if (f === "seekTo") { CT = Number((d.args && d.args[0]) || 0); info(); }',
    '  if (f === "playVideo" || f === "pauseVideo" || f === "getDuration" || f === "getCurrentTime") info();',
    '});',
    '</' + 'script>'
  ].join('\n');
  await p.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body }));
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + id);
  await p.click('#loadBtn');
  await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 0, null, { timeout: 15000 });
  await p.waitForTimeout(1200);
  return p.evaluate(() => ({
    seekMax: Number(document.getElementById('seek').value),
    cur: Number(document.getElementById('seek').value) ? true : true,
  }));
};
