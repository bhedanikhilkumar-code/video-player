// Round 7621: a YouTube playlist, channel, search page or the YouTube home page was treated as a playable
// link. The app pointed the video element at the page, which can never play, and then reported the failure as
// "This link would not play here - the site may not allow playing on other pages" - a policy that has nothing
// to do with a URL that carries no video. Those links now load nothing and say what the thing is. The cross-site
// sentence is kept for pages where it is true (another site that will not play here), and a real YouTube video
// still opens in the main player.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7621-a-youtube-page-is-not-a-video.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
const PAGE='That is a YouTube page, not a video. Open the video itself and copy its link.';
const CROSS='This link would not play here - the site may not allow playing on other pages. Try the Downloader below instead.';
run(async({p,boot,errors})=>{
  await boot();
  const state=()=>p.evaluate(()=>{
    const v=document.querySelector('#lpVideo');
    return {msg:((document.querySelector('#lpLinkMsg303')||{}).textContent||'').trim(),
      src:(v.currentSrc||v.src||''), err:v.error?v.error.code:null,
      frames:[...document.querySelectorAll('iframe')].map(f=>f.src||'')};
  });
  const go=async(txt)=>{
    await p.evaluate((t)=>{const i=document.querySelector('#lpLinkIn303'); i.value=t; i.dispatchEvent(new Event('input',{bubbles:true}));},txt);
    await p.waitForTimeout(150);
    await p.evaluate(()=>document.querySelector('#lpLinkGo303').click());
    await p.waitForTimeout(1500);
    return state();
  };

  // A YouTube page with no video in it: the line names it, and nothing is loaded into the player.
  const pages=[
    ['playlist','https://www.youtube.com/playlist?list=PLabcdefghij'],
    ['channel','https://www.youtube.com/channel/UCabcdefghij'],
    ['search results','https://www.youtube.com/results?search_query=cats'],
    ['the home page','https://www.youtube.com/']
  ];
  for(const [name,url] of pages){
    const s=await go(url);
    assert.equal(s.msg,PAGE,name+': the line names it as a page, not a policy problem - got "'+s.msg+'"');
    assert.equal(s.src,'',name+': the player was left alone instead of being pointed at a page it cannot play');
    assert.equal(s.err,null,name+': and no media error was raised for it');
  }

  // Another site that will not play here keeps the sentence that is true for it.
  for(const [name,url] of [['a plain page','https://example.com/article'],['a vimeo page','https://vimeo.com/123456789']]){
    const s=await go(url);
    assert.equal(s.msg,CROSS,name+': keeps the cross-site sentence - got "'+s.msg+'"');
  }

  // A real video still goes to the main player, so the new branch does not swallow it.
  const vid=await go('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.match(vid.msg,/That is a YouTube link/, 'a watch link still opens in the main player');
  assert.ok(vid.frames.some(f=>/youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/.test(f)),'and the embed is that video: '+JSON.stringify(vid.frames));

  assert.deepEqual(errors,[]);
  console.log('PASS a YouTube page with no video in it is named as a page, loads nothing, and a real video still opens');
});
