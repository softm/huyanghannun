// Read-only reference capture: public care service, synthetic test position.
// Independent of the candidate's real SDK gates. No login, saved items or writes.
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
await mkdir('.screenshots',{recursive:true});
let failed=false;
try{
 for(const [width,height] of [[2048,1071],[390,844]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:width<=1000,hasTouch:width<=1000,geolocation:{latitude:37.48,longitude:126.79,accuracy:25},permissions:['geolocation'],serviceWorkers:'block'});
  const page=await context.newPage();page.setDefaultTimeout(20000);
  try{
   await page.goto('https://dolbomhannun.kr/?type=daycare&mode=map',{waitUntil:'domcontentloaded',timeout:60000});
   async function tiles(){await page.waitForFunction(()=>{
    const map=document.querySelector('#naverMap');if(!map)return false;const r=map.getBoundingClientRect();
    const images=[...map.querySelectorAll('img')].filter(i=>i.complete&&i.naturalWidth>0&&/nrbe\.(map\.naver\.net|pstatic\.net)/.test(i.src)).map(i=>i.getBoundingClientRect());
    return r.width>100&&r.height>100&&[.1,.3,.5,.7,.9].every(x=>[.1,.3,.5,.7,.9].every(y=>images.some(b=>r.x+r.width*x>=b.left&&r.x+r.width*x<=b.right&&r.y+r.height*y>=b.top&&r.y+r.height*y<=b.bottom)));
   },null,{timeout:60000})}
   await tiles();
   await page.waitForFunction(()=>document.querySelectorAll('#list .row').length>0,null,{timeout:60000});
   await page.locator('#mapLoading').waitFor({state:'hidden',timeout:60000}).catch(()=>{});await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:`.screenshots/reference-care-${width}x${height}-map.png`});
   const row=page.locator('#list .row').first();
   if(!await row.isVisible()){
     const list=page.locator('[data-mobile-focus=list]').first();await list.click();await row.waitFor({state:'visible',timeout:30000});
   }
   if(await row.isVisible())await row.click();
   else throw Error('Reference list is not visible; mobile entry needs manual verification');
   await page.locator('#detailSheet:not([hidden])').waitFor({timeout:30000});
   await tiles();await page.screenshot({path:`.screenshots/reference-care-${width}x${height}-detail.png`});
   const geometry=await page.evaluate(()=>{let rect=s=>{const r=document.querySelector(s)?.getBoundingClientRect();return r?{x:r.x,y:r.y,width:r.width,height:r.height}:null};return {map:rect('#naverMap'),list:rect('#list'),detail:rect('#detailSheet')}});
   assert.ok(geometry.map?.width>0&&geometry.detail?.height>0);console.log('Public reference',width,height,JSON.stringify(geometry));
  }catch(e){failed=true;console.error('Reference capture incomplete',width,height,e.message);await page.screenshot({path:`.screenshots/reference-care-${width}x${height}-incomplete.png`}).catch(()=>{});}
  finally{await context.close()}
 }
}finally{await browser.close()}
if(failed)process.exitCode=1;
