// Read-only live reference. Explicit shared viewport bypasses GPS permission,
// independent of candidate SDK credentials. Real site, no network stubs.
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
await mkdir('.screenshots',{recursive:true});
const evidence=[];
try{
 for(const [width,height] of [[2048,1071],[390,844]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:width<=1000,hasTouch:width<=1000,serviceWorkers:'block'});
  const page=await context.newPage();page.setDefaultTimeout(20000);
  let stage='navigation';
  try{
   // Public shared camera, not the user's physical location.
   await page.goto('https://dolbomhannun.kr/?type=daycare&mode=map&share=map&lat=37.4829&lng=126.7892&z=13',{waitUntil:'domcontentloaded',timeout:45000});
   stage='hybrid SDK and result list';
   await page.waitForFunction(()=>typeof map!=='undefined'&&map?.getMapTypeId?.()===window.naver?.maps?.MapTypeId?.HYBRID,null,{timeout:45000});
   await page.waitForFunction(()=>document.querySelectorAll('#list .row').length>0,null,{timeout:60000});
   async function tiles(){
    await page.waitForFunction(()=>{
     const el=document.querySelector('#naverMap');if(!el)return false;
     const r=el.getBoundingClientRect();
     const images=[...el.querySelectorAll('img')].filter(i=>{try{return i.complete&&i.naturalWidth>0&&/^(nrbe\.map\.naver\.net|nrbe\.pstatic\.net)$/.test(new URL(i.currentSrc||i.src).hostname)&&getComputedStyle(i).visibility!=='hidden'}catch{return false}}).map(i=>i.getBoundingClientRect());
     return r.width>100&&r.height>100&&[.06,.2,.35,.5,.65,.8,.94].every(x=>[.06,.2,.35,.5,.65,.8,.94].every(y=>images.some(b=>b.width>0&&b.height>0&&r.x+r.width*x>=b.left&&r.x+r.width*x<=b.right&&r.y+r.height*y>=b.top&&r.y+r.height*y<=b.bottom)));
    },null,{timeout:35000});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   }
   async function capture(state){
    await tiles();await page.evaluate(()=>document.fonts.ready);
    const geometry=await page.evaluate(()=>{
     const rect=s=>{const e=document.querySelector(s),r=e?.getBoundingClientRect();return r?{x:r.x,y:r.y,width:r.width,height:r.height,font:getComputedStyle(e).fontSize,fontFamily:getComputedStyle(e).fontFamily}:null};
     return {mapType:map.getMapTypeId()===naver.maps.MapTypeId.HYBRID?'hybrid':'other',zoom:map.getZoom(),map:rect('#naverMap'),header:rect('header'),list:rect('#list'),detail:rect('#detailSheet:not([hidden])'),row:rect('#list .row'),dock:rect('#detailActionDock'),control:rect('#zoomInBtn')};
    });
    assert.equal(geometry.mapType,'hybrid');
    assert.ok(geometry.map?.width>0);
    if(state==='detail')assert.ok(geometry.detail?.height>0);
    const file=`reference-care-${width}x${height}-${state}.png`;
    await page.screenshot({path:'.screenshots/'+file});
    evidence.push({width,height,state,file,geometry,complete:true});
    console.log('Public reference',width,height,state,JSON.stringify(geometry));
   }
   stage='map';
   await capture('map');
   stage='open detail';
   const row=page.locator('#list .row').first();
   if(!await row.isVisible()){
     const list=page.locator('[data-mobile-focus=list]').first();
     await list.click();await row.waitFor({state:'visible',timeout:20000});
   }
   await row.click();
   await page.locator('#detailSheet:not([hidden])').waitFor({timeout:25000});
   await page.waitForFunction(()=>document.querySelector('#detailName')?.textContent.trim().length>0);
   stage='detail tiles';
   await capture('detail');
  }catch(e){
   evidence.push({width,height,stage,complete:false,error:e.message.split('\n')[0]});
   console.error('Reference capture incomplete',width,height,stage,e.message);
   await page.screenshot({path:`.screenshots/reference-care-${width}x${height}-incomplete.png`}).catch(()=>{});
  }finally{await context.close()}
 }
}finally{await browser.close();await writeFile('.screenshots/reference-care-evidence.json',JSON.stringify(evidence,null,2)+'\n')}
if(evidence.filter(e=>e.complete).length!==4)process.exitCode=1;
