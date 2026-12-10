const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3393: the name line above the link in both QR dialogs was pinned at 13px by an inline style,
// so the video or playlist name you are about to hand to another device stayed small with the Larger
// text setting on. It follows the setting now (16px), without clipping or leaving the dialog.
const measure=async(big)=>{
 await p.evaluate(b=>document.documentElement.classList.toggle('big-text',b),big);
 await p.waitForTimeout(450);
 return p.evaluate(()=>{
  const dlg=document.querySelector('dialog[open]');
  if(!dlg)return {missing:true};
  const name=[...dlg.querySelectorAll('div')].filter(d=>!d.children.length&&d.textContent.trim()&&+getComputedStyle(d).fontWeight<700)[0];
  if(!name)return {missing:true};
  const cs=getComputedStyle(name),r=name.getBoundingClientRect(),dr=dlg.getBoundingClientRect();
  return {fs:+parseFloat(cs.fontSize).toFixed(1),line:+r.height.toFixed(1),
   clip:name.scrollWidth>name.clientWidth+1,out:r.right>dr.right+1.5,
   docOver:document.documentElement.scrollWidth-window.innerWidth};
 });
};
const closeDialog=async()=>{await p.evaluate(()=>{const d=document.querySelector('dialog[open]');if(d){d.close();d.remove();}});await p.waitForTimeout(200);};
const seed=async()=>p.evaluate(()=>{
 localStorage.setItem('vp-library.v1',JSON.stringify({queue:[{id:'dQw4w9WgXcQ',title:'Night mix one'}],later:[],favs:[],hist:[]}));
 localStorage.setItem('vp-playlists.v1',JSON.stringify([{name:'Night mix',items:[{id:'dQw4w9WgXcQ',title:'Test one'}]}]));
});
const openHandoff=async(w)=>{
 await p.setViewportSize({width:w,height:844});await p.waitForTimeout(400);
 await seed();await p.reload({waitUntil:'load'});await p.waitForTimeout(1100);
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
 await seed();await p.reload({waitUntil:'load'});await p.waitForTimeout(1100);
 await p.evaluate(()=>{const li=document.querySelector('#plList li,.pl-item');const b=li&&li.querySelector('.pl-more,button');if(b)b.click();});
 await p.waitForTimeout(700);
 await p.evaluate(()=>{const q=document.querySelector('.pl-qr');if(q)q.click();});
 await p.waitForTimeout(700);
};
for(const w of [390,320]){
 for(const [label,open] of [['handoff',openHandoff],['playlist',openPlaylist]]){
  await open(w);
  const off=await measure(false),on=await measure(true);
  assert.ok(!off.missing,'the '+label+' QR dialog shows a name line at '+w+'px');
  assert.equal(off.fs,13,'the '+label+' name line starts at 13px at '+w+'px ('+off.fs+'px)');
  assert.ok(on.fs>=15.5,'the '+label+' name line follows Larger text at '+w+'px ('+off.fs+' -> '+on.fs+'px)');
  assert.ok(on.line>off.line,'the '+label+' name line box grows at '+w+'px ('+off.line+' -> '+on.line+'px)');
  assert.equal(on.clip,false,'the '+label+' name line is not clipped at '+w+'px');
  assert.equal(on.out,false,'the '+label+' name line stays inside its dialog at '+w+'px');
  assert.equal(on.docOver,0,'the page stays screen-wide with the '+label+' dialog open at '+w+'px');
  await closeDialog();
 }
}
await p.evaluate(()=>{document.documentElement.classList.remove('big-text');try{localStorage.removeItem('vp-playlists.v1');localStorage.removeItem('vp-library.v1');}catch(e){}});
assert.deepEqual(errors,[]);
console.log('PASS both QR dialog name lines follow Larger text (13 -> 16px) at 320 and 390');
});
