/* Round 17676 (w3-storage): rating one video 5, then 2, then 5 again keeps the store, the row's star badge, the "Your
   rating" line and the favourites counter on the same number, and the last one survives a reload. Measured at 390x844 on
   the tip: the store went {dQw4w9WgXcQ:5} -> {dQw4w9WgXcQ:2} -> {dQw4w9WgXcQ:5}, the badge read 5 -> 2 -> 5, the line
   read "Your rating: 5/5" -> "2/5" -> "5/5", the counter read "1/1 of your favourite is rated" throughout, and after a
   reload the same 5 was still there. Nothing pinned it. */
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
    if(!localStorage.getItem('vp-library.v1'))localStorage.setItem('vp-library.v1',JSON.stringify({queue:[],favs:[{id:'dQw4w9WgXcQ',title:'Rated One',t:1}],later:[],hist:[],pls:[]}));
    if(!localStorage.getItem('vp-rate.v1'))localStorage.setItem('vp-rate.v1',JSON.stringify({}));});
  const p=await ctx.newPage();p.setDefaultTimeout(25000);
  await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
  await p.waitForTimeout(1000);
  const tryEval=async(fn)=>{for(let i=0;i<8;i++){try{return await p.evaluate(fn);}catch(e){await p.waitForTimeout(900);}}return null;};
  const load=async()=>{await tryEval(()=>{const i=document.getElementById('linkInput');if(i){i.value='https://www.youtube.com/watch?v=dQw4w9WgXcQ';i.dispatchEvent(new Event('input',{bubbles:true}));}const b=document.getElementById('loadBtn');if(b)b.click();return 1;});await p.waitForTimeout(2400);};
  const reload=async()=>{await p.reload({waitUntil:'load'});await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});await p.waitForTimeout(800);await load();};
  const snap=()=>tryEval(()=>{const r=JSON.parse(localStorage.getItem('vp-rate.v1')||'{}');
    const badges=Array.from(document.querySelectorAll('.rate-badge')).map((b)=>String(b.textContent||'').replace(/[^0-9]/g,''));
    const yours=Array.from(document.querySelectorAll('*')).map((e)=>String(e.childNodes.length&&e.childNodes[0]&&e.childNodes[0].nodeType===3?e.textContent:'').trim()).filter((s)=>/^Your rating: \d\/5$/.test(s)).slice(0,2);
    const counter=Array.from(document.querySelectorAll('p,span,h3')).map((e)=>String(e.textContent||'').trim()).filter((s)=>/no rating yet|are rated|is rated/i.test(s)).slice(0,2);
    const s=document.querySelector('.vp-toast-text3391');const h=document.getElementById('vpToast');
    return {store:r,badges,yours,counter,toast:s&&h&&(h.offsetWidth||h.offsetHeight)?String(s.textContent||'').trim():''};});
  const tapBadge=async()=>{for(let i=0;i<8;i++){try{await p.evaluate(()=>{const b=document.querySelector('.rate-badge');if(b)b.click();});break;}catch(e){await p.waitForTimeout(900);}}await p.waitForTimeout(1000);};
  const tapStar=async(n)=>{for(let i=0;i<8;i++){try{await p.evaluate((n)=>{const b=Array.from(document.querySelectorAll('.rate-star')).find((x)=>(x.getAttribute('aria-label')||'')===n+' stars');if(b)b.click();},n);break;}catch(e){await p.waitForTimeout(900);}}await p.waitForTimeout(1200);};
  let fail=0;
  const check=(n,c,d)=>{if(c)console.log('PASS '+n);else{console.log('FAIL '+n+' :: '+d);fail++;}};
  const agree=(s,n)=>String(s.store['dQw4w9WgXcQ'])===String(n)&&s.badges.every((b)=>b===String(n))&&s.badges.length>0
    &&s.yours.some((y)=>y===('Your rating: '+n+'/5'))&&s.toast===('Rating saved: '+n+'/5');
  try{
    await reload();
    const s0=await snap();
    check('nothing is rated at the start',Object.keys(s0.store).length===0,JSON.stringify(s0.store));
    await tapStar(5); const s5=await snap();
    check('rating 5 stores 5',String(s5.store['dQw4w9WgXcQ'])==='5',JSON.stringify(s5.store));
    check('rating 5 shows one badge reading 5',s5.badges.length>0&&s5.badges.every((b)=>b==='5'),JSON.stringify(s5.badges));
    check('rating 5 says 5/5 on the line',s5.yours.some((y)=>y==='Your rating: 5/5'),JSON.stringify(s5.yours));
    check('rating 5 counts the favourite as rated',s5.counter.some((c)=>/1\/1 of your favourite is rated/.test(c)),JSON.stringify(s5.counter));
    await tapStar(2); const s2=await snap();
    check('changing to 2 stores 2',String(s2.store['dQw4w9WgXcQ'])==='2',JSON.stringify(s2.store));
    check('changing to 2 moves the badge',s2.badges.length>0&&s2.badges.every((b)=>b==='2'),JSON.stringify(s2.badges));
    check('changing to 2 says 2/5 on the line',s2.yours.some((y)=>y==='Your rating: 2/5'),JSON.stringify(s2.yours));
    check('changing to 2 keeps the counter at rated',s2.counter.some((c)=>/1\/1 of your favourite is rated/.test(c)),JSON.stringify(s2.counter));
    await tapStar(5); const s55=await snap();
    check('back at 5 the store, badge, line and toast agree',agree(s55,5),JSON.stringify(s55).slice(0,300));
    await tapBadge(); const sc=await snap();
    check('one tap on the badge clears the rating',Object.keys(sc.store).length===0,JSON.stringify(sc.store));
    check('the badge disappears once the rating is cleared',sc.badges.length===0,JSON.stringify(sc.badges));
    check('the clear says what it did',/rating cleared/i.test(String(sc.toast)),String(sc.toast));
    await tapStar(5); const sb=await snap();
    check('a cleared video can be rated again',String(sb.store['dQw4w9WgXcQ'])==='5',JSON.stringify(sb.store));
    await reload(); const sr=await snap();
    check('the last rating survives a reload',String(sr.store['dQw4w9WgXcQ'])==='5',JSON.stringify(sr.store));
    check('the badge after the reload reads 5',sr.badges.length>0&&sr.badges.every((b)=>b==='5'),JSON.stringify(sr.badges));
    check('the line after the reload says 5/5',sr.yours.some((y)=>y==='Your rating: 5/5'),JSON.stringify(sr.yours));
  } finally { await br.close(); srv.close(); }
  if(fail){console.log('FAILED '+fail);process.exit(1);}
  console.log('all cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});
