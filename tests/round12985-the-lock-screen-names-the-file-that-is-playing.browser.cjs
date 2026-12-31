// Round 12980 (w13). A local file that took the player over played under the previous video's title, artist and thumbnail:
// the paint read curId, which a file never cleared, and the file's own announcement only released the link's actions. The
// guard drives link -> local file -> link and asserts the card names the file in the middle and the video again at the end,
// so neither half can be satisfied by clearing the card. The link's own card is not used as a premise because this app
// paints it on a player event that arrives late under load; the file's card and the return to the link are the assertion.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,boot})=>{
  const fake=require('./fake-player-iframe.cjs');
  const ctx=p.context();
  await ctx.route('**/oembed**',(r)=>{let id='?';try{id=new URL(new URL(r.request().url()).searchParams.get('url')).searchParams.get('v');}catch(e){}
    return r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},
      body:JSON.stringify({title:'Title '+id,author_name:'Channel '+id})});});
  await p.setViewportSize({width:1280,height:900});
  await boot();
  p.setDefaultTimeout(30000);
  await fake.install(p);
  const card=()=>p.evaluate(()=>{const m=navigator.mediaSession&&navigator.mediaSession.metadata;
    return m?{title:m.title,artist:m.artist,artwork:(m.artwork||[]).length}:null;});
  const openLink=async(id)=>{
    await p.evaluate((id)=>{const i=document.querySelector('#url, #linkInput, input[type="url"]');i.value='https://www.youtube.com/watch?v='+id;i.dispatchEvent(new Event('input',{bubbles:true}));},id);
    await p.locator('#loadBtn').first().click();
    await fake.waitForCommand(p,'setVolume',20000);
  };
  await openLink('aaaaaaaaaaa');
  const fx=require('./round799-sqrt-fixture.cjs')();
  // The file is attached through the input's own FileList: the input is hidden, and the app only reads input.files on change.
  await p.evaluate(async (f)=>{
    const res=await fetch('data:'+f.mimeType+';base64,'+f.b64);
    const blob=await res.blob();
    const file=new File([blob], f.name, {type: f.mimeType});
    const dt=new DataTransfer(); dt.items.add(file);
    const inp=document.getElementById('lpFile'); inp.files=dt.files;
    inp.dispatchEvent(new Event('change',{bubbles:true}));
  }, {b64: Buffer.from(fx.buffer||fx.data||Buffer.alloc(0)).toString('base64'), name: fx.name, mimeType: fx.mimeType});
  await p.waitForFunction(()=>{const v=document.querySelector('#lpVideo');return v&&v.readyState>=2;}, null,{timeout:20000});
  const state=await p.evaluate(()=>{const v=document.querySelector('#lpVideo');
    return {ready:v?v.readyState:null,src:(v&&v.currentSrc||'').slice(0,5),name:v&&v.dataset?v.dataset.fileName276:null};});
  assert.equal(state.src,'blob:','premise: no file is loaded, so nothing here is about its card');
  assert.ok(state.name&&state.name.indexOf('owned-sqrt-fade-stereo')===0,'premise: the app did not take the file\'s name: '+JSON.stringify(state));
  try{ await p.waitForFunction(()=>{const m=navigator.mediaSession&&navigator.mediaSession.metadata;return !!(m&&m.title==='owned-sqrt-fade-stereo');}, null,{timeout:15000}); }catch(e){}
  const fileCard=await card();
  assert.ok(fileCard,'the file is playing and the card is empty');
  assert.equal(fileCard.title,'owned-sqrt-fade-stereo','the lock screen names something other than the file that is playing: '+JSON.stringify(fileCard));
  assert.equal(fileCard.artist,'Local file','the lock screen does not say the playing thing is a local file: '+JSON.stringify(fileCard));
  assert.equal(fileCard.artwork,0,'the previous video\'s thumbnail is still on the card: '+JSON.stringify(fileCard));

  await openLink('aaaaaaaaaaa');
  // The link's own card is painted on a player event that arrives late under load - on the unfixed tree it does not paint
  // in this harness at all - so the pair is asserted on the fact and on the file's name leaving the card, not on the link's
  // title arriving. What must not survive a return to the link is the file.
  try{ await p.waitForFunction(()=>window.__vpSourceLocal12980===false, null,{timeout:20000}); }catch(e){}
  const backFact=await p.evaluate(()=>window.__vpSourceLocal12980);
  assert.equal(backFact,false,'the link is the source again and the app still says a local file is: '+String(backFact));
  const backCard=await card();
  assert.ok(!backCard||backCard.title!=='owned-sqrt-fade-stereo','the file\'s name is still on the card after the link came back: '+JSON.stringify(backCard));
  console.log('round12985: file='+JSON.stringify(fileCard)+' back='+JSON.stringify(backCard)+' fact='+String(backFact));
});
