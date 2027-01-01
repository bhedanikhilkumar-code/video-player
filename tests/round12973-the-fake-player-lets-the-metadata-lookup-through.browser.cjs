// Round 12973 (w13). The fixture that stands in for the YouTube player answered EVERY request to youtube.com with its own
// player page - including the app's oEmbed metadata lookup. The app got HTML where it asked for JSON, its catch swallowed
// the parse error, infoCache stayed empty, and the lock screen stayed blank. Every metadata reading taken with this fixture
// installed was a false null: the lookup was made, and the fixture answered it with the wrong document. This guard asks the
// question the fixture was hiding - does the title the app looked up reach the media session - and it fails on that tree.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  const fake=require('./fake-player-iframe.cjs');
  const ctx=p.context();
  const lookups=[];
  ctx.on('request',(r)=>{ if(/oembed/.test(r.url())) lookups.push(r.url()); });
  await ctx.route('**/oembed**',(r)=>r.fulfill({status:200,contentType:'application/json',
    headers:{'access-control-allow-origin':'*'},
    body:JSON.stringify({title:'Fixture title',author_name:'Fixture channel'})}));
  await p.setViewportSize({width:1280,height:900});
  await boot();
  await fake.install(p);
  await p.evaluate(()=>{const i=document.querySelector('#url, #linkInput, input[type="url"]');i.value='https://www.youtube.com/watch?v=dQw4w9WgXcQ';i.dispatchEvent(new Event('input',{bubbles:true}));});
  await p.locator('#loadBtn').first().click();
  await fake.waitForCommand(p,'setVolume',20000);
  await p.waitForTimeout(4000);
  const st=await p.evaluate(()=>({
    stored: typeof window.__vpTitleFor7680==='function'?String(window.__vpTitleFor7680('dQw4w9WgXcQ')):'no helper',
    meta: navigator.mediaSession&&navigator.mediaSession.metadata?{title:navigator.mediaSession.metadata.title,artist:navigator.mediaSession.metadata.artist,artwork:(navigator.mediaSession.metadata.artwork||[]).length}:null
  }));
  assert.ok(lookups.length>0,'the app never asked the service for the video\'s title, so nothing here is about the fixture');
  assert.equal(st.stored,'Fixture title','the app asked for the title and the fixture did not deliver it: the store still holds '+JSON.stringify(st.stored));
  assert.ok(st.meta&&st.meta.title==='Fixture title','the title was stored but never reached the media session: '+JSON.stringify(st.meta));
  assert.ok(st.meta.artwork>0,'the title and artist reached the lock screen but no artwork did: '+JSON.stringify(st.meta));
  console.log('round12973: lookups='+lookups.length+' stored='+JSON.stringify(st.stored)+' mediaSession='+JSON.stringify(st.meta));
});
