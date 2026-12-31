// Round 16177 (w19): a tagged local song lost its lock-screen card on every pause and resume. The player repaints the
// card from the file name on each play event, and the card the tag reader builds for a tagged file was not known to that
// paint, so "Kesariya / Arijit Singh / cover" became "owned-sqrt-fade-stereo / Local file / no picture" - the file's name
// over the song's own tags. Measured on a quiet box before the fix: after the tag read the card named the song, and one
// pause plus one resume put the file's name back. The guard plays a tagged local file, asserts the card names the song,
// then pauses and resumes and asserts the card still does.
const assert=require('node:assert/strict');
function ss(n){return [(n>>21)&127,(n>>14)&127,(n>>7)&127,n&127];}
function frame(id,body){const n=body.length;return [...Buffer.from(id),(n>>24)&255,(n>>16)&255,(n>>8)&255,n&255,0,0,...body];}
const fr=[...frame('TIT2',[3,...Buffer.from('Kesariya')]),...frame('TPE1',[3,...Buffer.from('Arijit Singh')]),...frame('TALB',[3,...Buffer.from('Brahmastra')]),...frame('APIC',[3,...Buffer.from('image/png'),0,3,0,137,80,78,71,13,10,26,10,1])];
const tagBytes=[...Buffer.from('ID3'),3,0,0,...ss(fr.length),...fr];
require('./round538-harness.cjs')(async({p})=>{
  const card=()=>p.evaluate(()=>{const m=navigator.mediaSession&&navigator.mediaSession.metadata;
    return m?{title:m.title,artist:m.artist,album:m.album,art:(m.artwork||[]).length}:null;});
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(()=>lpVideo.readyState>=2);
  // The tagged bytes come through the same playing event the player fires, the way round3178 feeds them.
  await p.evaluate(async(tb)=>{const orig=window.fetch;window.fetch=function(u){if(String(u)===(lpVideo.currentSrc||lpVideo.getAttribute('src')))return Promise.resolve(new Response(new Blob([new Uint8Array(tb)],{type:'audio/mpeg'})));return orig.apply(this,arguments);};document.dispatchEvent(new Event('vp-local-playing'));},tagBytes);
  await p.waitForFunction(()=>{const m=navigator.mediaSession&&navigator.mediaSession.metadata;return !!(m&&m.title==='Kesariya');},null,{timeout:20000});
  const named=await card();
  assert.equal(named.artist,'Arijit Singh','premise: the card for a tagged file does not name its artist: '+JSON.stringify(named));
  assert.equal(named.art,1,'premise: the card for a tagged file carries no cover: '+JSON.stringify(named));
  // One pause and one resume. The player fires its own play event on the resume, and that is where the card is repainted.
  await p.evaluate(()=>{document.getElementById('lpVideo').pause();});
  await p.waitForFunction(()=>document.getElementById('lpVideo').paused===true,null,{timeout:10000});
  await p.evaluate(()=>{const r=document.getElementById('lpVideo').play();if(r&&r.catch)r.catch(()=>{});});
  await p.waitForFunction(()=>document.getElementById('lpVideo').paused===false,null,{timeout:10000});
  await p.waitForTimeout(800);
  const after=await card();
  assert.ok(after,'the song is playing and the lock screen card is empty');
  assert.equal(after.title,'Kesariya','after a pause and a resume the lock screen names the file instead of the song: '+JSON.stringify(after));
  assert.equal(after.artist,'Arijit Singh','after a pause and a resume the card calls the song a local file: '+JSON.stringify(after));
  assert.equal(after.art,1,'after a pause and a resume the cover is gone: '+JSON.stringify(after));
  assert.equal(after.album,'Brahmastra','after a pause and a resume the album the tags name is replaced by the app\'s own name: '+JSON.stringify(after));
  console.log('round16177: before='+JSON.stringify(named)+' after='+JSON.stringify(after));
}).catch(e=>{console.error(e);process.exitCode=1;});
