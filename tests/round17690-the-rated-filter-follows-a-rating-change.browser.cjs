/* Round 17690 (w3-storage): the "Only rated" filter hides the rows without a rating, and a rating change moves a row in or
   out of the filtered list at once. Measured at 390x844 on the tip: with two favourites (one rated 5) the filter off drew
   both and read "Only rated: off"; on, it drew the rated row only and read "Only rated: on"; clearing that row's rating
   under the filter took the row out at once and the list said "No favourite has a star rating yet. Turn the filter off to
   see the full list."; rating the other video while the filter was on put its row in at once; and the filter was still on
   after a reload. Nothing pinned it. */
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
    if(!localStorage.getItem('vp-library.v1'))localStorage.setItem('vp-library.v1',JSON.stringify({queue:[],favs:[{id:'aaaaaaaaaaa',title:'Rated One',t:1},{id:'bbbbbbbbbbb',title:'Unrated Two',t:2}],later:[],hist:[],pls:[]}));
    if(!localStorage.getItem('vp-rate.v1'))localStorage.setItem('vp-rate.v1',JSON.stringify({aaaaaaaaaaa:5}));});
  const p=await ctx.newPage();p.setDefaultTimeout(25000);
  await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
  await p.waitForTimeout(1000);
  const tryEval=async(fn)=>{for(let i=0;i<8;i++){try{return await p.evaluate(fn);}catch(e){await p.waitForTimeout(900);}}return null;};
  const openFavs=async()=>{await tryEval(()=>{const b=document.getElementById('lhFavs');if(b)b.click();return 1;});await p.waitForTimeout(800);};
  const snap=()=>tryEval(()=>{const l=document.getElementById('favList');
    const rows=l?Array.from(l.querySelectorAll('li')).map((li)=>String(li.textContent||'').replace(/\s+/g,' ').trim()):[];
    const chip=document.getElementById('favRatedBtn');
    return {rows:rows,empty:rows.filter((r)=>/No favourite has a star rating yet/.test(r)).length,
      chip:chip?String(chip.textContent||'').trim():'none',store:JSON.parse(localStorage.getItem('vp-rate.v1')||'{}')};});
  const toggle=async()=>{await tryEval(()=>{const b=document.getElementById('favRatedBtn');if(b)b.click();return 1;});await p.waitForTimeout(900);};
  const clearBadge=async()=>{await tryEval(()=>{const b=document.querySelector('#favList > li .rate-badge');if(b)b.click();return 1;});await p.waitForTimeout(1200);};
  let fail=0;
  const check=(n,c,d)=>{if(c)console.log('PASS '+n);else{console.log('FAIL '+n+' :: '+d);fail++;}};
  try{
    await openFavs();
    const off=await snap();
    check('with the filter off both favourites are drawn',off.rows.filter((r)=>/Rated One/.test(r)).length===1&&off.rows.filter((r)=>/Unrated Two/.test(r)).length===1,JSON.stringify(off.rows));
    check('with the filter off the chip says off',/Only rated: off/i.test(String(off.chip)),String(off.chip));
    await toggle();
    const on=await snap();
    check('with the filter on the unrated row is gone',on.rows.filter((r)=>/Unrated Two/.test(r)).length===0,JSON.stringify(on.rows));
    check('with the filter on the rated row stays',on.rows.filter((r)=>/Rated One/.test(r)).length===1,JSON.stringify(on.rows));
    check('with the filter on the chip says on',/Only rated: on/i.test(String(on.chip)),String(on.chip));
    await clearBadge();
    const cleared=await snap();
    check('clearing the rating under the filter takes the row out',cleared.rows.filter((r)=>/Rated One/.test(r)).length===0,JSON.stringify(cleared.rows));
    check('the store really lost the rating',Object.keys(cleared.store).length===0,JSON.stringify(cleared.store));
    check('the empty list says why it is empty',cleared.empty>0,JSON.stringify(cleared.rows));
    await tryEval(()=>{const i=document.getElementById('linkInput');if(i){i.value='https://www.youtube.com/watch?v=bbbbbbbbbbb';i.dispatchEvent(new Event('input',{bubbles:true}));}const b=document.getElementById('loadBtn');if(b)b.click();return 1;});
    await p.waitForTimeout(2600);
    await tryEval(()=>{const b=Array.from(document.querySelectorAll('.rate-star')).find((x)=>(x.getAttribute('aria-label')||'')==='3 stars'&&(x.offsetWidth||x.offsetHeight));if(b)b.click();return 1;});
    await p.waitForTimeout(1500);
    const joined=await snap();
    check('rating a video under the filter puts its row in at once',joined.rows.filter((r)=>/Unrated Two/.test(r)).length===1,JSON.stringify(joined.rows));
    check('the joined row carries its number',/Unrated Two\s*3/.test(joined.rows.join(' | ')),JSON.stringify(joined.rows));
    await p.reload({waitUntil:'load'});
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
    await p.waitForTimeout(900);
    await openFavs();
    const after=await snap();
    check('the filter is still on after a reload',/Only rated: on/i.test(String(after.chip)),String(after.chip));
    check('the reloaded filtered list holds the rated rows',after.rows.filter((r)=>/Unrated Two/.test(r)).length===1&&after.rows.filter((r)=>/Rated One/.test(r)).length===0,JSON.stringify(after.rows));
  } finally { await br.close(); srv.close(); }
  if(fail){console.log('FAILED '+fail);process.exit(1);}
  console.log('all cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});
