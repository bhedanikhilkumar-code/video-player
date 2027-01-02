/* Round 17699 (w3-storage): a row's note outlives the row. Removing a favourite, undoing that removal, and clearing the
   history all leave the note in the store, and the row that comes back still carries it. Measured at 390x844 on the tip:
   with a note on a favourite and a note on a history row, removing the favourite kept both notes and the undo brought the
   row back with its note ("Favourites restored"), and clearing the history ("History cleared · 1 video - press Alt+Z to
   undo.") kept the note of the cleared row. Nothing pinned it, so a later change to a remove or a clear could drop a note
   in silence and the person would only find out when the row came back empty. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=process.cwd();
(async()=>{
  const srv=http.createServer((q,r)=>{try{const f=path.join(root,new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',f.endsWith('.html')?'text/html':'application/octet-stream');r.end(fs.readFileSync(f));}catch(e){r.writeHead(404);r.end();}});
  const origin=await new Promise((res,rej)=>{srv.once('error',rej);srv.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+srv.address().port));});
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu']});
  const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  await ctx.route('**/*',(r)=>(r.request().url().startsWith(origin)?r.continue():r.abort()));
  await ctx.addInitScript(()=>{if(location.hostname!=='127.0.0.1')return;
    localStorage.setItem('vp-tour.v1','1');
    if(!localStorage.getItem('vp-prefs.v1'))localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true}));
    if(!localStorage.getItem('vp-library.v1')){const now=Date.now();
      localStorage.setItem('vp-library.v1',JSON.stringify({queue:[],favs:[{id:'fffffffffff',title:'Fav One',t:now-1000}],later:[],hist:[{id:'hhhhhhhhhhh',title:'Hist One',ts:now-3600000}],pls:[]}));}
    if(!localStorage.getItem('vp-notes.v1'))localStorage.setItem('vp-notes.v1',JSON.stringify({fffffffffff:'note on fav',hhhhhhhhhhh:'note on hist'}));});
  const p=await ctx.newPage();p.setDefaultTimeout(25000);
  await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
  await p.waitForTimeout(1100);
  const tryEval=async(fn)=>{for(let i=0;i<8;i++){try{return await p.evaluate(fn);}catch(e){await p.waitForTimeout(900);}}return null;};
  const notes=()=>tryEval(()=>{const n=JSON.parse(localStorage.getItem('vp-notes.v1')||'{}');return {keys:Object.keys(n),fav:String(n.fffffffffff||''),hist:String(n.hhhhhhhhhhh||'')};});
  const store=()=>tryEval(()=>{const l=JSON.parse(localStorage.getItem('vp-library.v1')||'{}');return {favs:(l.favs||[]).map((r)=>r.title),hist:(l.hist||[]).map((r)=>r.title)};});
  const toast=()=>tryEval(()=>{const s=document.querySelector('.vp-toast-text3391');const h=document.getElementById('vpToast');return s&&h&&(h.offsetWidth||h.offsetHeight)?String(s.textContent||'').trim():'';});
  const pollToast=async(re,ms)=>{const end=Date.now()+ms;let last='';while(Date.now()<end){const t=await toast();if(t)last=t;if(t&&re.test(t))return t;await p.waitForTimeout(200);}return last;};
  let fail=0;
  const check=(n,c,d)=>{if(c)console.log('PASS '+n);else{console.log('FAIL '+n+' :: '+d);fail++;}};
  try{
    const n0=await notes();
    check('both notes are there to begin with',n0.fav==='note on fav'&&n0.hist==='note on hist',JSON.stringify(n0));
    await tryEval(()=>{const b=document.getElementById('lhFavs');if(b)b.click();return 1;});await p.waitForTimeout(800);
    await tryEval(()=>{const b=Array.from(document.querySelectorAll('button')).find((x)=>/^Remove: Fav One/i.test(x.getAttribute('aria-label')||''));if(b)b.click();return 1;});
    const t1=await pollToast(/Removed from favourites/i,3500);
    const s1=await store(), n1=await notes();
    check('removing the row says what it did',/Removed from favourites/i.test(String(t1)),String(t1));
    check('the row is gone from the store',s1.favs.length===0,JSON.stringify(s1));
    check('the note of the removed row is still in the store',n1.fav==='note on fav',JSON.stringify(n1));
    await p.keyboard.press('Alt+z');
    const t2=await pollToast(/Favourites restored/i,4000);
    const s2=await store(), n2=await notes();
    check('the undo brings the row back',s2.favs.length===1,JSON.stringify(s2));
    check('the undo says the favourites are back',/Favourites restored/i.test(String(t2)),String(t2));
    check('the note is still attached after the undo',n2.fav==='note on fav',JSON.stringify(n2));
    const pill=await tryEval(()=>{const li=document.querySelector('#favList > li');return li?/note|📝/i.test(String(li.getAttribute('aria-label')||'')+String(li.className||'')+String(li.textContent||'')):false;});
    check('the row shows it still has a note',pill===true,String(pill));
    await tryEval(()=>{const b=document.getElementById('lhHist');if(b)b.click();return 1;});await p.waitForTimeout(900);
    await tryEval(()=>{const b=document.getElementById('clearHistBtn');if(b)b.click();return 1;});await p.waitForTimeout(900);
    await tryEval(()=>{const c=document.querySelector('.vp-ask-card');if(!c)return 0;const b=Array.from(c.querySelectorAll('button')).find((x)=>/clear/i.test(String(x.textContent)));if(b)b.click();return 1;});
    const t3=await pollToast(/History cleared/i,4000);
    const s3=await store(), n3=await notes();
    check('clearing the history says what it cleared',/History cleared/i.test(String(t3)),String(t3));
    check('the history row is gone',s3.hist.length===0,JSON.stringify(s3));
    check('the note of the cleared row is still in the store',n3.hist==='note on hist',JSON.stringify(n3));
    check('the favourite note was never touched',n3.fav==='note on fav',JSON.stringify(n3));
  } finally { await br.close(); srv.close(); }
  if(fail){console.log('FAILED '+fail);process.exit(1);}
  console.log('all cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});
