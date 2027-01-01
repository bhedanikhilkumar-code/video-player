// A saved video whose clock runs: currentTime advances with real time while the app thinks it is playing.
//
// fake-saved-video.cjs freezes currentTime at the last seekTo, which is right for a known duration and a seek and
// wrong for anything that counts watch time - the stats card counted nothing at all against it. This one advances
// CT by the time that has actually passed since play started, honours the embed's `start` parameter the way a real
// embed does, and answers the app's play/state handshake.
module.exports = async function playingVideo({ p, duration = 600, id = 'dQw4w9WgXcQ' }) {
  const body = '<!doctype html><meta charset="utf-8"><script>'
    + 'var DUR=' + Number(duration) + ',ST=0,CT=Number((location.search.match(/[?&]start=([0-9]+)/)||[])[1]||0),t0=0,c0=CT;'
    + 'function send(o){parent.postMessage(JSON.stringify(o),"*");}'
    + 'function info(){send({event:"infoDelivery",info:{currentTime:CT,duration:DUR,playerState:ST,videoData:{video_id:"' + id + '",title:"fixture video"}}});}'
    + 'function tick(){ if (ST===1) { CT=c0+((Date.now()-t0)/1000); if (CT>DUR) { CT=DUR; ST=0; } } info(); }'
    + 'send({event:"onReady"});info();'
    + 'window.addEventListener("message",function(e){var d=e.data;if(typeof d==="string"){try{d=JSON.parse(d);}catch(err){return;}}if(!d)return;'
    + 'var f=d.func||d.event||"";'
    + 'if(f==="playVideo"){ST=1;t0=Date.now();c0=CT;send({event:"onStateChange",info:1});}'
    + 'if(f==="addEventListener"&&(d.args||[])[0]==="onStateChange"){}'
    + 'if(f==="pauseVideo"){ST=2;c0=CT;send({event:"onStateChange",info:2});}'
    + 'if(f==="seekTo"){CT=Number((d.args&&d.args[0])||0);c0=CT;t0=Date.now();}'
    + 'info();});'
    + 'setInterval(tick,250);</' + 'script>';
  await p.route('**youtube-nocookie.com/embed/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body }));
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + id);
  await p.click('#loadBtn');
  await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 0, null, { timeout: 15000 });
  await p.waitForTimeout(800);
  await p.evaluate(() => { const b = document.getElementById('playBtn'); if (b) b.click(); });
  return true;
};
