const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3392: both QR dialogs pin their link line at 12px with an inline style, so the one piece of
// text you may need to read aloud or retype could never follow the Larger text setting - the dialog
// grew around it. The line follows the setting now (14px) in "Scan to continue on another device"
// and "Scan to open this playlist", without clipping, without leaving the dialog, and without
// pushing the page wider than the screen.
const measure=async(big)=>{
 await p.evaluate(b=>document.documentElement.classList.toggle('big-text',b),big);
 await p.waitForTimeout(450);
 return p.evaluate(()=>{
  const dlg=document.querySelector('dialog[open]');
  if(!dlg)return {missing:true};
  const line=[...dlg.querySelectorAll('p')].filter(x=>/^https?:\/\//.test(x.textContent.trim()))[0];
  if(!line)return {missing:true};
  const cs=getComputedStyle(line),r=line.getBoundingClientRect(),dr=dlg.getBoundingClientRect();
  return {fs:+parseFloat(cs.fontSize).toFixed(1),line:+r.height.toFixed(1),
   clip:line.scrollWidth>line.clientWidth+1,out:r.right>dr.right+1.5,
   dlgW:+dr.width.toFixed(0),docOver:document.documentElement.scrollWidth-window.innerWidth};
 });
};
const closeDialog=async()=>{await p.evaluate(()=>{const d=document.querySelector('dialog[open]');if(d){d.close();d.remove();}});await p.waitForTimeout(200);};
const openHandoff=async(w)=>{
 await p.setViewportSize({width:w,height:844});await p.waitForTimeout(500);
 await p.evaluate(()=>{
  const i=document.querySelector('#url,input[type=url],#linkUrl');
  if(i){i.value='https://www.youtube.com/watch?v=dQw4w9WgXcQ';i.dispatchEvent(new Event('input',{bubbles:true}));}
  const b=document.getElementById('loadBtn');if(b)b.click();
 });
 await p.waitForTimeout(1500);
 await p.evaluate(()=>document.getElementById('handoffQr410').click());
 await p.waitForTimeout(700);
};
const openPlaylist=async(w)=>{
 await p.setViewportSize({width:w,height:844});await p.waitForTimeout(300);
 await p.evaluate(()=>{localStorage.setItem('vp-playlists.v1',JSON.stringify([{name:'Night mix',items:[{id:'dQw4w9WgXcQ',title:'Test one'}]}]));});
 await p.reload({waitUntil:'load'});await p.waitForTimeout(1200);
 await p.evaluate(()=>{const li=document.querySelector('#plList li,.pl-item');const b=li&&li.querySelector('.pl-more,button');if(b)b.click();});
 await p.waitForTimeout(700);
 await p.evaluate(()=>{const q=document.querySelector('.pl-qr');if(q)q.click();});
 await p.waitForTimeout(700);
};
for(const w of [390,320]){
 await openHandoff(w);
 let off=await measure(false),on=await measure(true);
 assert.ok(!off.missing,'the handoff QR dialog opens with a link line at '+w+'px');
 assert.equal(off.fs,12,'the handoff link starts at 12px at '+w+'px ('+off.fs+'px)');
 assert.ok(on.fs>=14,'the handoff link follows Larger text at '+w+'px ('+off.fs+' -> '+on.fs+'px)');
 assert.ok(on.line>off.line,'the handoff link line box grows at '+w+'px ('+off.line+' -> '+on.line+'px)');
 assert.equal(on.clip,false,'the handoff link is not clipped at '+w+'px');
 assert.equal(on.out,false,'the handoff link stays inside its dialog at '+w+'px');
 assert.equal(on.docOver,0,'the page stays screen-wide with the handoff dialog open at '+w+'px');
 await closeDialog();

 await openPlaylist(w);
 off=await measure(false);on=await measure(true);
 assert.ok(!off.missing,'the playlist QR dialog opens with a link line at '+w+'px');
 assert.equal(off.fs,12,'the playlist link starts at 12px at '+w+'px ('+off.fs+'px)');
 assert.ok(on.fs>=14,'the playlist link follows Larger text at '+w+'px ('+off.fs+' -> '+on.fs+'px)');
 assert.ok(on.line>off.line,'the playlist link line box grows at '+w+'px ('+off.line+' -> '+on.line+'px)');
 assert.equal(on.clip,false,'the playlist link is not clipped at '+w+'px');
 assert.equal(on.out,false,'the playlist link stays inside its dialog at '+w+'px');
 assert.equal(on.docOver,0,'the page stays screen-wide with the playlist dialog open at '+w+'px');
 await closeDialog();
}
await p.evaluate(()=>{document.documentElement.classList.remove('big-text');try{localStorage.removeItem('vp-playlists.v1')}catch(e){}});
assert.deepEqual(errors,[]);
console.log('PASS both QR dialogs (handoff and playlist) follow Larger text on the link line (12 -> 14px) at 320 and 390');
});
