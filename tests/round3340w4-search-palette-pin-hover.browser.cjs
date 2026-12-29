const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// hovering the pin on the highlighted result must not paint a block that swallows the glyph
const probe=async()=>p.evaluate(()=>{
 const pin=document.querySelector('#vpPalList .vp-pal-item.is-act .vp-pal-pin');
 const row=pin.closest('.vp-pal-item');
 const parse=c=>{
  let m=/^rgba?\(([^)]+)\)$/.exec(c);if(m){const a=m[1].split(/[,\s\/]+/).filter(Boolean).map(Number);return [a[0],a[1],a[2],a.length>3?a[3]:1];}
  m=/^color\(srgb\s+([^)]+)\)$/.exec(c);if(m){const a=m[1].split(/[\s\/]+/).filter(Boolean).map(Number);return [a[0]*255,a[1]*255,a[2]*255,a.length>3?a[3]:1];}
  throw new Error('unparsed colour '+c);};
 const over=(top,bot)=>[0,1,2].map(i=>top[i]*top[3]+bot[i]*(1-top[3])).concat([1]);
 const lum=c=>{const f=v=>{v/=255;return v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4);};return 0.2126*f(c[0])+0.7152*f(c[1])+0.0722*f(c[2]);};
 const ratio=(a,b)=>{const l1=lum(a),l2=lum(b);return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);};
 const rowBg=parse(getComputedStyle(row).backgroundColor);
 const pinBg=parse(getComputedStyle(pin).backgroundColor);
 const glyph=parse(getComputedStyle(pin).color);
 const backdrop=over(pinBg,rowBg);
 return {pinRaw:getComputedStyle(pin).backgroundColor,rowRaw:getComputedStyle(row).backgroundColor,
  glyphVsPin:Math.round(ratio(glyph,backdrop)*100)/100,
  pinVsRow:Math.round(ratio(backdrop,rowBg)*100)/100,
  hovered:pin.matches(':hover')};
});
const results={};
for(const theme of ['dark','light']){
 await p.evaluate(t=>{localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',theme:t,langPick360:true,lowFxHinted:true}));},theme);
 await p.reload({waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__vpMainOk325);
 await p.waitForTimeout(500);
 await p.keyboard.press('Control+k');
 await p.waitForSelector('#vpPal[open]');
 await p.waitForTimeout(600);
 const idle=await probe();
 const box=await (await p.$('#vpPalList .vp-pal-item.is-act .vp-pal-pin')).boundingBox();
 await p.mouse.move(box.x+box.width/2,box.y+box.height/2);
 await p.waitForTimeout(350);
 const hovered=await probe();
 assert.ok(hovered.hovered,'the pin reports hover in '+theme);
 assert.ok(hovered.glyphVsPin>=4.5,'the pin glyph stays readable while hovered in '+theme+' ('+hovered.glyphVsPin+':1 on '+hovered.pinRaw+')');
 assert.ok(hovered.pinVsRow>=1.15,'the hover still shows as feedback in '+theme+' ('+hovered.pinVsRow+':1 against the row)');
 results[theme]={idle:idle.pinRaw,hovered:hovered.pinRaw,glyph:hovered.glyphVsPin,feedback:hovered.pinVsRow};
 await p.screenshot({path:'/downloads/pin-hover-fixed-'+theme+'.png',clip:{x:Math.max(0,box.x-200),y:Math.max(0,box.y-26),width:420,height:62}});
 await p.keyboard.press('Escape');
 await p.waitForTimeout(250);
}
assert.deepEqual(errors,[]);
console.log('PASS pin hover keeps the glyph readable on the highlighted row ('+JSON.stringify(results)+')');
});
