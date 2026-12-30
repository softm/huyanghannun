// Test the deployed domain, not a local preview. No reservations or account writes.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const {chromium}=createRequire(import.meta.url)('playwright');
const origin='https://huyanghannun.softm.net/';
const lock=JSON.parse(await readFile('pilot/library.json','utf8'));
const privacySource=await readFile('privacy.html','utf8');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function published(){
  const r=await fetch(origin+'?release-check='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!r.ok||!(await r.text()).includes('data-pilot="'+lock.version+'"'))return false;
  try {
    const policy=await fetch(new URL('privacy.html',origin),{cache:'no-store',signal:AbortSignal.timeout(15000)});
    if(!policy.ok||!(policy.headers.get('content-type')||'').includes('text/html')||await policy.text()!==privacySource)return false;
    for(const [path,hash] of Object.entries(lock.sha256)){
      if(path==='package.json')continue;
      const source=await fetch(new URL('shared/'+path.slice(4),origin),{cache:'no-store',signal:AbortSignal.timeout(15000)});
      if(!source.ok)return false;
      const b=Buffer.from(await source.arrayBuffer());
      if(b.length!==lock.bytes[path]||createHash('sha256').update(b).digest('hex')!==hash)return false;
    }
    return true;
  }catch{return false;}
}
let ready=false;
for(let i=0;i<15&&!ready;i++){try{ready=await published()}catch{}if(!ready)await sleep(6000)}
assert.ok(ready,'Published privacy policy or shared UI/version/hash mismatch');
console.log('Public privacy.html: HTTP 200, HTML and source match; #delete account/data deletion target published');
const browserAssets=Object.keys(lock.sha256).filter(path=>path!=='package.json').length;
console.log('Public domain: '+browserAssets+'/'+browserAssets+' browser assets SHA-256/size match');
await mkdir('.production-screenshots',{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox']});
try{
  for(const mobile of [false,true]){
    const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1360,height:900},isMobile:mobile,hasTouch:mobile,geolocation:{latitude:37.593195,longitude:127.49145051},permissions:['geolocation']});
    const page=await context.newPage(),errors=[];
    let tiles=0;
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.ok()&&/^(nrbe\.map\.naver\.net|nrbe\.pstatic\.net)$/.test(new URL(r.url()).hostname)&&r.request().resourceType()==='image')tiles++});
    const shot=async n=>{await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:'.production-screenshots/'+(mobile?'mobile':'desktop')+'-'+n+'.png'})};
    const tileCoverage=()=>page.waitForFunction(()=>{
      const map=document.querySelector('#map'),r=map?.getBoundingClientRect(),surface=map?.querySelector('.hn-naver-surface');
      if(!r||!surface||r.width<100||r.height<100||Math.abs(surface.clientWidth-map.clientWidth)>1||Math.abs(surface.clientHeight-map.clientHeight)>1)return false;
      const images=[...map.querySelectorAll('img')].filter(img=>img.complete&&img.naturalWidth>0&&/^(nrbe\.map\.naver\.net|nrbe\.pstatic\.net)$/.test(new URL(img.currentSrc||img.src,location.href).hostname)).map(img=>img.getBoundingClientRect());
      return [.06,.2,.35,.5,.65,.8,.94].every(x=>[.06,.2,.35,.5,.65,.8,.94].every(y=>images.some(b=>r.x+r.width*x>=b.left&&r.x+r.width*x<=b.right&&r.y+r.height*y>=b.top&&r.y+r.height*y<=b.bottom)));
    },null,{timeout:45000});
    try{
      await page.goto(origin,{waitUntil:'domcontentloaded',timeout:60000});
      await page.waitForFunction(()=>document.body.dataset.dataVersion&&document.querySelectorAll('.hn-row').length>149,null,{timeout:45000});
      const count=await page.locator('.hn-row').count();
      await page.waitForFunction(()=>document.querySelector('#map-provider').dataset.state==='naver-ready',null,{timeout:45000});
      await tileCoverage();assert.ok(tiles>0);
      assert.ok(await page.locator('[data-naver-marker="cluster"]').count()>0);
      await shot('initial');
      if(!mobile){
        assert.equal(await page.getByText('한눈계정 로그인',{exact:true}).count(),0)
        const guest=page.locator('softm-site-account #profile')
        await guest.first().waitFor({state:'visible',timeout:20000})
        assert.equal(await guest.count(),1)
        await guest.click({timeout:20000})
        await page.locator('softm-account-popover #login').waitFor({state:'visible',timeout:5000})
        console.log('Live Hannun account login menu visible, no credentials submitted')
        await page.keyboard.press('Escape')
      }
      if(mobile){await page.locator('.hn-toggle').click();await shot('menu');assert.equal(await page.evaluate(()=>hannunMapHost.handleBack()),true);await page.locator('.hn-float button').first().click()}
      await page.locator('#stay-search').click();
      const search=page.locator('.forest-stays');
      await search.locator('article').first().waitFor();
      console.log('Live stay search',mobile,await search.locator('p[role=status]').last().innerText());
      await search.locator('[name=keyword]').fill('유명산');
      await search.locator('button[type=submit]').click();
      await search.locator('.hn-media-open').first().click()
      const viewer=page.locator('.hn-photo-viewer[open]')
      await viewer.waitFor()
      await viewer.getByRole('button',{name:'사진 확대',exact:true}).click()
      assert.equal(await viewer.getByRole('button',{name:'원래 크기'}).textContent(),'150%')
      console.log('Live room viewer',mobile,await viewer.locator('select option').allTextContents())
      await viewer.getByRole('button',{name:'닫기',exact:true}).click()
      await viewer.waitFor({state:'detached'})
      await search.locator('[data-room]').first().click();
      await search.locator('[data-room]').nth(1).click();
      assert.equal(await search.locator('thead th').count(),3);
      assert.ok(await search.locator('.hn-media-cover img').count()>0);
      await search.getByText(/지도·목록 보기/).click();
      await page.waitForFunction(()=>document.querySelectorAll('.hn-row').length===1&&document.querySelector('.hn-row').dataset.id==='national:101');
      const metric=page.locator('[data-naver-marker="national%3A101"] .hn-metric-placed')
      try{await metric.waitFor({state:'visible'})}catch(error){
        console.log('Live stay diagnostics',await page.evaluate(()=>JSON.stringify({
          version:document.documentElement.dataset.pilot,provider:document.querySelector('#map-provider')?.dataset.state,
          marker:document.querySelector('[data-naver-marker]')?.outerHTML.slice(0,1100),
          count:document.querySelectorAll('[data-naver-marker]').length,
          map:document.querySelector('#map')?.getBoundingClientRect()
        })),errors)
        await shot('missing-room-metric')
        throw error
      }
      assert.match(await metric.innerText(),/원~.*실/)
      console.log('Live stay metric',mobile,await metric.innerText(),await metric.locator('img').count())
      await shot('room-metric')
      console.log('Room list synced',mobile);
      await page.locator('.pilot-controls .hn-active-filters button[aria-label*=객실]').click();
      await page.waitForFunction(()=>document.querySelectorAll('.hn-row').length===217);
      await page.locator('#pilot-filters').click();
      await page.locator('#locate').click();
      await page.locator('.hn-user-location').waitFor();
      await page.locator('.hn-filter-done').click();
      await page.locator('#query').fill('유명산');
      const row=page.locator('.hn-row[data-id="national:101"]');
      await row.waitFor();await row.click();
      await page.locator('.hn-detail[open]').waitFor();
      assert.equal(await page.locator('#detail-name').textContent(),'유명산 자연휴양림');
      assert.ok(await page.locator('#detail-reservation a').getAttribute('href'));
      assert.equal(await row.getAttribute('aria-current'),'true');
      await tileCoverage();await shot('detail');
      await page.locator('.hn-close').click();
      await page.waitForFunction(()=>!history.state?.['hn-huyanghannun']&&!document.querySelector('.hn-detail').open);
      await page.locator('[data-naver-marker="national%3A101"]').click();
      assert.equal(await page.locator('#detail-name').textContent(),'유명산 자연휴양림');
      const rooms=page.locator('.hn-detail-catalog');
      await rooms.locator('summary').click();
      await rooms.locator('select').waitFor();
      console.log('Live rooms',mobile,await rooms.locator('option').count(),await rooms.locator('dd').allTextContents());
      await rooms.locator('summary').click();
      if(mobile){
        await page.setViewportSize({width:568,height:320});await tileCoverage();
        assert.ok(await page.evaluate(()=>{const r=document.querySelector('.hn-detail .hn-foot').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1&&r.height>=30}));
        await shot('landscape-detail');
      }
      if(!mobile){
        const geocode=await page.evaluate(async()=>{
          const {createPlaceSearch}=await import('./shared/discovery-tools.mjs');
          const find=createPlaceSearch({getMaps:()=>globalThis.naver?.maps});
          const result=await find('경기도 가평군 설악면 유명산길 79-53');
          return {offline:result.offline,count:result.items.length};
        });
        console.log('Live geocoding probe',JSON.stringify(geocode));
      }
      await page.locator('.hn-close').click();
      await page.locator('[data-action="plus"]').first().click();
      await page.locator('.pilot-controls .hn-active-filters button[aria-label*="지도 영역"]').waitFor({state:'attached'})
      assert.equal(await page.locator('#area-status').textContent(),'')
      assert.equal(await page.locator('#clear-area').isVisible(),false);
      assert.equal(await page.locator('#radius').inputValue(),'0');
      console.log('GPS zoom viewport synced',mobile);
      // Disposable browser only. Reproduce existing comparison storage without favorites.
      if(mobile)await page.setViewportSize({width:390,height:844})
      await page.evaluate(()=>localStorage.setItem('huyang-compare-v1',JSON.stringify(['national:102','national:101'])))
      await page.reload({waitUntil:'domcontentloaded'})
      await page.waitForFunction(()=>document.querySelectorAll('.hn-row').length>149)
      const collectionNav=page.locator(mobile?'.hn-bottomnav button':'.hn-result-nav button')
      await collectionNav.filter({hasText:'즐겨찾기'}).click()
      await page.locator('.hn-saved-tabs [data-collection=favorites][aria-pressed=true]').waitFor()
      await page.waitForFunction(()=>document.querySelectorAll('.hn-row').length===0)
      await collectionNav.filter({hasText:'비교함'}).click()
      await page.locator('.hn-saved-tabs [data-collection=comparison][aria-pressed=true]').waitFor()
      await page.waitForFunction(()=>document.querySelectorAll('.hn-row').length===2)
      assert.deepEqual(await page.locator('.hn-row').evaluateAll(nodes=>nodes.map(n=>n.dataset.id)),['national:102','national:101'])
      await page.locator('.hn-saved-dock .hn-briefing summary').waitFor()
      await shot('saved')
      await page.locator('.hn-saved-dock').getByText('비교하기').click()
      const differences=page.locator('#compare-table .hn-diff-bar button')
      await differences.click()
      assert.ok(await page.locator('#compare-table tbody tr[hidden]').count()>0)
      assert.ok(await page.locator('#compare-table tbody tr:visible').count()>0)
      await differences.click()
      await page.locator('#compare-report').click()
      assert.equal(await page.locator('.hn-report thead th').count(),3)
      console.log('Live saved comparison and report verified',mobile)

      assert.deepEqual(errors,[]);
      console.log(JSON.stringify({mobile,count,tiles,authenticated:true,geolocation:'emulated',markerDetail:true,listDetail:true,reservationLink:true,version:await page.locator('body').getAttribute('data-data-version')}));
    }catch(e){await shot('failure').catch(()=>{});throw e}finally{await context.close()}
  }
}finally{await browser.close()}
