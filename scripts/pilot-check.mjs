import {createRequire} from 'node:module'
import {createServer} from 'node:http'
import {readFile,mkdir} from 'node:fs/promises'
import {resolve,extname} from 'node:path'
import assert from 'node:assert/strict'
import {config} from '../forest-config.mjs'
const {chromium}=createRequire(import.meta.url)('playwright')
const root=resolve('.pilot')
const manifest=await readFile('.snapshot/manifest.json')
const gzip=await readFile('.snapshot/forests.json.gz')
const gzipUrl=new URL(JSON.parse(manifest).files.forests.path,config.dataset.manifestUrl).href
const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'}
const server=createServer(async(req,res)=>{
  try{
    const path=new URL(req.url,'http://localhost').pathname
    const file=resolve(root,path==='/'?'index.html':'.'+path)
    if(!file.startsWith(root+'/'))throw Error()
    const bytes=await readFile(file)
    res.writeHead(200,{'Content-Type':mime[extname(file)]}).end(bytes)
  }catch{res.writeHead(404).end()}
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const url='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined})
await mkdir('.screenshots',{recursive:true})
async function check(mobile){
  const width=mobile?390:1360
  const context=await browser.newContext({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,
    geolocation:{latitude:37.593195,longitude:127.49145051},permissions:['geolocation']})
  for(const [uri,body] of [[config.dataset.manifestUrl,manifest],[gzipUrl,gzip]])await context.route(uri,r=>r.fulfill({body,headers:{'Access-Control-Allow-Origin':'*'}}))
  await context.route('**/data/rooms/0101.json',route=>route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{
    schema:1,code:'0101',listed:'2026-12-24',rooms:{
      G1:{kind:'숲속의집',name:'가',size:'5인실',detail:{capacity:[4,5],fees:[10000,20000,30000,40000],photos:[['goods/test.jpg','내부']]}},
      G2:{kind:'휴양관',name:'나',size:'2인실'}
    }
  }}))
  await context.route('https://tile.openstreetmap.org/**',r=>r.abort())
  // Offline gallery navigation fixture. The source URL and credit are checked independently.
  await context.route("https://image.foresttrip.go.kr/**",r=>r.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"/>'}))
  const page=await context.newPage()
  page.setDefaultTimeout(7000)
  const errors=[]
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  const $=s=>page.locator(s)
  const count=async n=>{
    await page.waitForFunction(n=>document.querySelectorAll('.hn-row').length===n && document.querySelector('#status').textContent.includes(n+'건 / 217건'),n)
  }
  const shot=name=>page.screenshot({path:'.screenshots/pilot-'+width+'-'+name+'.png',fullPage:true})
  try{
    await page.goto(url)
    await count(217)
    assert.equal(await $('body').getAttribute('data-data-version'),config.dataset.version)
    assert.equal(await $('.hn-grip').isVisible(),false)
    assert.ok(await $('[data-marker=cluster]').count()>0)
    await shot('map')
    if(mobile){
      assert.equal(await $('[data-hannun-map]').getAttribute('data-sheet'),'focus')
      assert.equal(await page.evaluate(()=>hannunMapHost.handleBack()),false)
      await $('.hn-toggle').tap();assert.equal(await page.evaluate(()=>hannunMapHost.handleBack()),true)
      assert.equal(await $('.hn-menu').isVisible(),false)
      // CDP two-finger pinch on real preview-map DOM, no selection or sheet change.
      const cdp=await context.newCDPSession(page),b=await $('.map-viewport').boundingBox()
      const x=b.x+b.width/2,y=b.y+b.height*.43
      const markers=()=>page.evaluate(()=>[...document.querySelectorAll('.forest-marker')].map(e=>[e.dataset.marker,e.dataset.count,e.style.left,e.style.top]).join('|'))
      const prev=await markers()
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-25,y,id:1},{x:x+25,y,id:2}]})
      for(let i=1;i<=6;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-25-i*9,y,id:1},{x:x+25+i*9,y,id:2}]})
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      assert.notEqual(await markers(),prev,'pinch should change preview projection')
      assert.equal(await $('.hn-detail').isVisible(),false)
      assert.equal(await $('[data-hannun-map]').getAttribute('data-sheet'),'focus')
      await shot('webview-pinch')
      await page.evaluate(()=>document.documentElement.style.cssText='--hn-inset-top:32px;--hn-inset-bottom:24px;--hn-inset-left:12px;--hn-inset-right:12px')
      const safe=await $('.hn-header').boundingBox(),dock=await $('.hn-bottomnav').boundingBox()
      assert.ok(safe.y>=32&&safe.x>=12&&dock.y+dock.height<=820,JSON.stringify({safe,dock}))
      await shot('webview-safe-area')
      await page.evaluate(()=>document.documentElement.removeAttribute('style'))
      await $('[data-action=fit]').click()
      await shot('full-map');await $('.hn-float button').first().click();assert.equal(await $('.hn-grip').isVisible(),true)
    }
    assert.equal(await $('.hn-brand').isVisible(),!mobile)
    assert.equal(await $('.hn-row .type-chip').first().textContent(),'국립')
    const bounds=await $('#map').boundingBox()
    assert.ok(bounds.y<=(mobile?235:205),JSON.stringify(bounds))
    assert.ok(bounds.height>=(mobile?300:640),JSON.stringify(bounds))
    assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1))
    if(mobile){
      const panel=await $('.hn-panel').boundingBox()
      assert.ok(Math.abs(bounds.y+bounds.height-panel.y)<2)
    }
    if(mobile){
      const b=await $('.hn-grip').boundingBox()
      await page.mouse.move(b.x+60,b.y+16)
      await page.mouse.down()
      await page.mouse.move(b.x+60,b.y-60,{steps:4})
      await page.mouse.up()
      assert.equal(await $('[data-hannun-map]').getAttribute('data-sheet'),'list')
      await $('.hn-grip').press('ArrowDown')
    }
    await $('#pilot-filters').click()
    await $('#type').selectOption('national');await count(49)
    await $('#type').selectOption('public');await count(139)
    await $('#type').selectOption('private');await count(18)
    await $('#type').selectOption('')
    await $('#region').selectOption('전남광주통합특별시');await count(21)
    await $('#region').selectOption('')
    await $('#advanced summary').click()
    await $('#stay').selectOption('yes');await count(169)
    await $('#facility').selectOption('camp');await count(72)
    await $('#facility-chips input[value=camp]').check();await count(72)
    await $('#stay').selectOption('unknown');await count(0)
    await $('#clear').click();await count(217)
    await $('#locate').click();await count(18)
    assert.equal(await $('.hn-row').first().getAttribute('data-id'),'national:101')
    await $('#clear-location').click();await count(217)
    await $('.hn-filter-done').click()
    for(const view of ['rows','compact','cards']){
      await $('.hn-views [data-view='+view+']').click()
      assert.equal(await $('[data-hannun-map]').getAttribute('data-view'),view)
    }
    await $('#query').fill('유명산');await count(1)
    await $('.hn-row').click()
    await $('.hn-detail[open]').waitFor()
    assert.equal(await $('#detail-name').textContent(),'유명산 자연휴양림')
    assert.equal(await $('.hn-photo-gallery a').getAttribute('href'),'https://www.foresttrip.go.kr/indvz/main.do?hmpgId=0101')
    assert.equal(new URL(await $('.hn-photo-gallery img').getAttribute('src')).origin,'https://image.foresttrip.go.kr')
    const opener=$('.hn-photo-gallery img')
    await opener.focus();await opener.press('Enter')
    const viewer=$('.hn-photo-viewer[open]')
    await viewer.waitFor()
    const first=await opener.getAttribute('src')
    await page.keyboard.press('ArrowRight')
    assert.notEqual(await opener.getAttribute('src'),first)
    if(mobile)assert.equal(await page.evaluate(()=>hannunMapHost.handleBack()),true)
    else await page.keyboard.press('Escape')
    await $('.hn-photo-viewer').waitFor({state:'detached'})
    assert.ok(await $('.hn-detail[open]').isVisible())
    await opener.press('ArrowLeft')
    assert.equal(await opener.getAttribute('src'),first)
    assert.ok(await page.evaluate(()=>{const dock=document.querySelector('.hn-foot').getBoundingClientRect();return dock.top>=0&&dock.bottom<=innerHeight}),'detail action dock must remain visible')
    assert.equal(await $('#detail-reservation a').getAttribute('href'),'https://www.foresttrip.go.kr/rep/or/fcfsRsrvtMain.do?hmpgId=0101&menuId=001001')
    assert.ok(await $('#detail-type').isVisible())
    assert.ok(await page.evaluate(()=>{
      const box=document.querySelector('.hn-content').getBoundingClientRect()
      const booking=document.querySelector('#detail-reservation a').getBoundingClientRect(), dock=document.querySelector('.hn-detail-actions').getBoundingClientRect()
      return booking.top>=box.top && booking.bottom<=box.bottom && ['#compare-toggle','#favorite-toggle'].every(selector=>{const rect=document.querySelector(selector).getBoundingClientRect();return rect.top>=dock.top && rect.bottom<=dock.bottom && rect.bottom<=innerHeight})
    }))
    await $('#compare-toggle').click()
    await $('#favorite-toggle').click()
    await shot('detail')
    const catalog=$('.hn-detail-catalog')
    await catalog.locator('summary').click()
    await catalog.locator('select').waitFor()
    assert.match(await catalog.innerText(),/40,000원/)
    assert.equal(await catalog.locator('img').getAttribute('src'),'https://image.foresttrip.go.kr/ino/goods/test.jpg')
    await catalog.locator('select').selectOption({index:1})
    assert.match(await catalog.innerText(),/숲나들e에서 확인/)
    assert.equal(await catalog.locator('img').count(),0)
    await catalog.locator('summary').click()
    await $('.hn-close').click()
    await $('[data-marker="national:101"]').click()
    await $('.hn-close').click()
    await $('#query').fill('용대');await count(1)
    await $('.hn-toggle').click()
    await $('button').filter({hasText:'즐겨찾기 / 검색 결과'}).click();await count(1)
    assert.equal(await $('.hn-row').getAttribute('data-id'),'national:101')
    await $('.hn-toggle').click()
    await $('button').filter({hasText:'즐겨찾기 / 검색 결과'}).click();await count(1)
    assert.equal(await $('#query').inputValue(),'용대')
    assert.equal(await $('.hn-row').getAttribute('data-id'),'national:102')
    if(!mobile){
      await page.evaluate(()=>Object.defineProperty(navigator,'share',{configurable:true,value:async data=>window.shareData=data}))
      await $('[data-action=share]').click()
      const shared=await page.evaluate(()=>JSON.parse(new URL(window.shareData.url).searchParams.get('hn')))
      assert.equal(shared.mode,'map');assert.ok(!Object.hasOwn(shared,'query'))
    }
    await $('#query').fill('');await count(217)
    await $('#research').click()
    await page.waitForFunction(()=>document.querySelectorAll('.hn-row').length<217)
    assert.ok(await $('.hn-row').count()>0)
    await $('#clear-area').click();await count(217)
    await $('.hn-row[data-id="national:102"]').click()
    await $('#compare-toggle').click();await $('.hn-close').click()
    await $('#compare-open').click()
    assert.equal(await $('#compare-table thead th').count(),3)
    assert.match(await $('#compare-table').textContent(),/용대/)
    await shot('compare')
    if(mobile){assert.equal(await page.evaluate(()=>hannunMapHost.handleBack()),true);assert.equal(await $('#compare-dialog').isVisible(),false)}else await $('#compare-close').click()
    if(mobile){
      await $('.hn-segment [data-mode=list]').click()
      await $('.hn-list').hover();await page.mouse.wheel(0,500)
      await page.waitForFunction(()=>document.querySelector('[data-hannun-map]').dataset.reading==='reading')
      await shot('reading')
      await $('.hn-list').hover();await page.mouse.wheel(0,-1000)
      await page.waitForFunction(()=>document.querySelector('[data-hannun-map]').dataset.reading==='expanded'&&document.querySelector('.hn-list').scrollTop<=1)
      const cdp=await context.newCDPSession(page),box=await $('.hn-list').boundingBox(),x=box.x+box.width/2,y=box.y+25
      const requested=page.waitForRequest(config.dataset.manifestUrl)
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
      for(let i=1;i<=5;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+i*22}]})
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await requested
      await page.waitForFunction(()=>document.querySelector('[data-hannun-map]').dataset.pull==='idle')
      await count(217)
      assert.equal(await $('#query').inputValue(),'')
      await $('.hn-segment [data-mode=map]').click()
    }
    await $('#query').fill('남해편백');await count(2)
    await $('.hn-row').first().click()
    await $('.hn-next').click()
    await $('.hn-close').click()
    // Cluster zoom is anchored at the cluster rather than a previously
    // offset detail center. It must still open both colocated records.
    for(let i=0;i<4;i++){
      if(await $('#group-detail').isVisible())break
      await $('[data-marker=cluster][data-count="2"]').click()
    }
    assert.equal(await $('#group-list .forest-row').count(),2)
    await $('#group-list .forest-row').last().click()
    await $('.hn-close').click()
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    // Simulate an account round trip without any real login or identity data.
    await $('#query').fill('');await count(217)
    await $('#pilot-filters').click()
    await $('#type').selectOption('national');await count(49)
    await $('.hn-filter-done').click()
    await $('.hn-segment [data-mode=list]').click()
    await $('.hn-views [data-view=compact]').click()
    await $('.hn-list').evaluate(e=>e.scrollTop=430)
    await $('.hn-row').nth(10).click()
    const selected=await $('.hn-row[aria-current=true]').getAttribute('data-id')
    const name=await $('#detail-name').textContent()
    const token=await page.evaluate(()=>hannunMapHost.saveReturn())
    assert.ok(token)
    const snapshot=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('hannun:return:huyanghannun:host')).snapshot.ui)
    await shot('account-before')
    await context.route(url+'/account-return-test.html',r=>r.fulfill({body:'<!doctype html><title>Test return fixture</title>',contentType:'text/html'}))
    await page.goto(url+'/account-return-test.html')
    assert.equal(await page.evaluate(()=>typeof window.hannunMapHost),'undefined')
    await page.goto(url);await count(217)
    assert.equal(await page.evaluate(()=>hannunMapHost.restoreReturn('wrong-token')),false)
    assert.equal(await page.evaluate(t=>hannunMapHost.restoreReturn(t),token),true)
    await count(49)
    assert.equal(await $('#type').inputValue(),'national')
    assert.equal(await $('[data-hannun-map]').getAttribute('data-mode'),'list')
    assert.equal(await $('[data-hannun-map]').getAttribute('data-view'),'compact')
    assert.equal(await $('.hn-row[aria-current=true]').getAttribute('data-id'),selected)
    assert.equal(await $('#detail-name').textContent(),name)
    assert.equal(await page.evaluate(t=>hannunMapHost.restoreReturn(t),token),false)
    const post=await page.evaluate(()=>{hannunMapHost.saveReturn();const k='hannun:return:huyanghannun:host',v=JSON.parse(sessionStorage.getItem(k)).snapshot.ui;sessionStorage.removeItem(k);return v})
    assert.equal(post.controller.view.zoom,snapshot.controller.view.zoom)
    assert.ok(Math.abs(post.controller.view.center.lat-snapshot.controller.view.center.lat)<.0001)
    assert.ok(Math.abs(post.controller.view.center.lng-snapshot.controller.view.center.lng)<.0001)
    assert.equal(post.anchor.id,snapshot.anchor.id)
    await shot('account-after')
    console.log('Same-tab account return verified',width,'filter, mode, view, detail, anchor, center, zoom, one-shot token')
    await $('.hn-close').click()
    await page.evaluate(()=>navigator.serviceWorker.ready)
    await page.reload();await count(217)
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
    await context.unroute(config.dataset.manifestUrl)
    await context.unroute(gzipUrl)
    await context.setOffline(true)
    await page.reload();await count(217)
    assert.match(await $('#data-status').textContent(),/오프라인/)
    assert.equal(await $('#compare-count').textContent(),'2')
    if(mobile)await $('.hn-float button').first().click()
    await $('#pilot-filters').click()
    await $('#favorites-only').check();await count(1)
    assert.equal(await $('.hn-row').getAttribute('data-id'),'national:101')
    assert.deepEqual(errors,[])
    console.log('Pilot passed',width,config.dataset.version)
  }catch(e){
    console.error('Pilot failed',width,await $('#status').textContent(),await $('.hn-row').count())
    await shot('failure')
    throw e
  }finally{await context.close()}
}
async function checkDiscovery(){
  const context=await browser.newContext({viewport:{width:1360,height:860}})
  for(const [uri,body] of [[config.dataset.manifestUrl,manifest],[gzipUrl,gzip]])await context.route(uri,r=>r.fulfill({body,headers:{'Access-Control-Allow-Origin':'*'}}))
  await context.route('https://tile.openstreetmap.org/**',r=>r.abort())
  await context.route('https://image.foresttrip.go.kr/**',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"/>'}))
  const page=await context.newPage(),errors=[]
  page.setDefaultTimeout(6500)
  page.on('pageerror',e=>errors.push(e.message))
  const $=s=>page.locator(s)
  async function menu(name){
    await $('.hn-toggle').click()
    await $('.hn-menu').getByText(name,{exact:true}).click()
  }
  await page.addInitScript(()=>{
    window.SpeechRecognition=class {
      start(){window.mockLang=this.lang;this.onresult({results:[[{transcript:'대야산'}]]})}
      abort(){}
    }
  })
  try{
    await page.goto(url)
    await page.waitForFunction(()=>document.querySelectorAll('.hn-row').length===217)
    await context.route('**/data/rooms/search.json',route=>route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{
      schema:1,dataset:config.dataset.version,sites:{'0101':[
        ['G1','숲속의집','가',4,5,[50000,90000,100000,120000],'2026-12-24'],
        ['G2','휴양관','나',3,4,[30000,50000,80000,90000],'2026-12-24']
      ]}
    }}))
    await menu('객실 찾기 · 가격 비교')
    const stay=$('.forest-stays')
    await stay.locator('article').first().waitFor()
    assert.equal(await stay.locator('article').count(),2)
    await stay.locator('[name=people]').fill('5')
    await stay.locator('[name=budget]').fill('50000')
    await stay.locator('[name=kind]').selectOption('숲속의집')
    await stay.locator('[type=submit]').click()
    assert.equal(await stay.locator('article').count(),1)
    await stay.getByText('비교 담기').click()
    await stay.getByText('조건 초기화').click()
    await stay.getByText('비교 담기').click()
    assert.equal(await stay.locator('thead th').count(),3)
    assert.match(await stay.locator('table').innerText(),/120,000원/)
    await stay.locator('header button').click()
    await $('#pilot-filters').click()
    await $('#region').selectOption('경기도')
    await $('#district').selectOption('가평군')
    await $('.hn-filter-done').click()
    await page.waitForFunction(()=>document.querySelectorAll('.hn-row').length<22)
    const list=await $('.hn-row').allTextContents()
    assert.ok(list.length>0&&list.every(t=>t.includes('가평군')))
    await $('#pilot-filters').click()
    await $('#region').selectOption('충청남도')
    assert.equal(await $('#district').inputValue(),'')
    await $('#clear').click();await $('.hn-filter-done').click()
    await menu('주소로 주변 찾기')
    await $('.hn-discovery[open] input').fill('유명산길')
    await $('.hn-discovery[open] input').press('Enter')
    await $('.hn-place-results button').first().click()
    await page.waitForFunction(()=>document.querySelector('.hn-row')?.dataset.id==='national:101')
    assert.match(await $('#area-status').textContent(),/검색 주소/)
    await $('#pilot-filters').click();await $('#clear').click();await $('.hn-filter-done').click()
    await menu('음성으로 검색')
    await page.waitForFunction(()=>document.querySelectorAll('.hn-row').length===1)
    assert.equal(await page.evaluate(()=>window.mockLang),'ko-KR')
    assert.equal(await $('#query').inputValue(),'대야산')
    await $('.hn-row').click();await $('.hn-photo-all').click()
    await $('.hn-photo-choices button').filter({hasText:'객실 내부'}).click()
    assert.equal(await $('.hn-photo-grid button').count(),2)
    await $('.hn-photo-grid button').filter({hasText:'601호'}).click()
    assert.match(await $('.hn-photo-viewer .hn-photo-gallery span').textContent(),/601호/)
    assert.ok(await page.evaluate(()=>hannunMapHost.handleBack()))
    await $('.hn-photo-viewer').waitFor({state:'detached'})
    assert.ok(await $('.hn-photo-album').isVisible())
    assert.ok(await page.evaluate(()=>hannunMapHost.handleBack()))
    await $('.hn-close').click()
    await page.evaluate(()=>{
      const e=new Event('beforeinstallprompt',{cancelable:true})
      e.prompt=async()=>{window.installRequested=true}
      e.userChoice=Promise.resolve({outcome:'dismissed'})
      dispatchEvent(e)
    })
    await menu('앱 설치 및 업데이트')
    await $('.hn-discovery[open]').getByText('앱 설치',{exact:true}).click()
    assert.ok(await page.evaluate(()=>window.installRequested))
    assert.match(await $('.hn-discovery[open]').textContent(),/설치를 취소/)
    await $('.hn-discovery[open]').getByText('웹 업데이트 확인').click()
    await page.waitForFunction(()=>document.querySelector('.hn-discovery[open]').textContent.includes('최신 버전'))
    assert.deepEqual(errors,[])
    console.log('District cascade, registered address, speech fixture, room album, install fixture and update check passed')
  }catch(e){await page.screenshot({path:'.screenshots/discovery-failure.png'});throw e}
  finally{await context.close()}
}
try{await checkDiscovery();for(const mobile of [false,true]){try{await check(mobile)}catch(error){console.error(error);process.exitCode=1}}}finally{await browser.close();server.close()}
