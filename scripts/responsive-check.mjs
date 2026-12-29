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

const sizes=[[320,568],[568,320],[360,640],[844,390],[667,375],[768,1024],[1024,600],[1360,550],[2048,1071]]
async function check(width,height){
  const context=await browser.newContext({viewport:{width,height},isMobile:width<=1000,hasTouch:width<=1000,
    geolocation:{latitude:37.593195,longitude:127.49145051},permissions:['geolocation']})
  for(const [uri,body] of [[config.dataset.manifestUrl,manifest],[gzipUrl,gzip]])await context.route(uri,r=>r.fulfill({body,headers:{'Access-Control-Allow-Origin':'*'}}))
  await context.route('https://tile.openstreetmap.org/**',r=>r.abort())
  await context.route("https://image.foresttrip.go.kr/**",r=>r.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"><rect width="400" height="200" fill="#d6e6e0"/></svg>'}))
  const page=await context.newPage()
  page.setDefaultTimeout(7000)
  const $=s=>page.locator(s)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const count=async n=>page.waitForFunction(n=>document.querySelectorAll('.hn-row').length===n && document.querySelector('#status').textContent.includes(n+'건 / 217건'),n)
  const shot=async name=>{await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:'.screenshots/responsive-'+width+'x'+height+'-'+name+'.png'})}
  const geometry=()=>page.evaluate(()=>{
    const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom}}
    return {viewport:[innerWidth,innerHeight],document:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],map:rect('#map'),list:rect('.hn-list'),panel:rect('.hn-panel'),search:rect('#query'),mode:rect('.hn-segment')}
  })
  try{
    await page.goto(url);await count(217)
    assert.ok(await page.evaluate(async()=>{const f=await document.fonts.load('700 16px "Hannun Pretendard"','휴양림한눈');return f.some(face=>face.status==='loaded')}))
    if(width<=1000){assert.equal(await $('[data-hannun-map]').getAttribute('data-sheet'),'focus');await shot('full-map')
      assert.equal(await $('.hn-filterrow [data-action=filter]:visible').count(),1)
      assert.equal(await $('.hn-filterrow [data-action=search]:visible').count(),1)
      await $('.hn-float button').first().click()}
    await shot('map')
    async function checkMap(){
      const g=await geometry()
      console.log('Responsive map',...g.viewport,JSON.stringify(g))
      const [w,h]=g.viewport
      if(w<=1000)assert.equal(await $('#pilot-filters:visible,.hn-bottomnav button[aria-label="필터"]:visible').count(),1)
      assert.ok(g.document[0]<=w+1 && g.document[1]<=h+1,JSON.stringify(g))
      assert.ok(g.map.h>=140 && g.map.bottom<=h,JSON.stringify(g))
      assert.ok(g.list.h>=65 && g.list.bottom<=h,JSON.stringify(g))
      assert.ok(g.search.w>=100 && g.mode.x+g.mode.w<=w,JSON.stringify(g))
      if(w<=1000 && w>h && h<=600)assert.ok(Math.abs(g.panel.x+g.panel.w-g.map.x)<2,JSON.stringify(g))
    }
    await checkMap()
    if(width>1000)assert.ok(await page.evaluate(()=>{const root=document.querySelector('[data-layout=workspace]').getBoundingClientRect(), map=document.querySelector('#map').getBoundingClientRect(), panel=document.querySelector('.hn-panel').getBoundingClientRect(), header=document.querySelector('.hn-header').getBoundingClientRect();return root.width===innerWidth&&root.height===innerHeight&&map.right===innerWidth&&map.bottom===innerHeight&&panel.left===0&&map.top===header.bottom&&document.querySelector('.hn-panel').contains(document.querySelector('#query'))}))
    if(width<=1000 && width>height){
      await page.setViewportSize({width:height,height:width})
      await checkMap()
      await page.setViewportSize({width,height})
      await checkMap()
    }
    await $('.hn-segment [data-mode=list]').click()
    await shot('list')
    assert.equal(await $('.hn-bottomnav button').count(),4)
    if(width<=1000){
      assert.equal(await $('.hn-bottomnav button[aria-label="필터"]:visible').count(),0)
      await $('#pilot-filters:visible').click()
      assert.ok(await $('.hn-filter-dialog').isVisible())
      await $('.hn-filter-done').click()
      assert.equal(await $('.forest-quick:visible').count(),2)
    }
    if(width>1000){assert.equal(await $('.hn-result-nav button').allTextContents().then(labels=>labels.map(s=>s.trim()).join(',')),'휴양림찾기,즐겨찾기,비교함,맞춤찾기');assert.equal(await $('.hn-regions select').count(),2);assert.equal(await $('.hn-stats b').count(),4)}
    assert.equal(await $('[data-hannun-map]').getAttribute('data-mode'),'list')
    if(width>1000){
      assert.ok(await $('#query').evaluate(n=>n.clientWidth>=140),'desktop list keyword width')
      assert.ok(await $('#pilot-filters').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'filter count fits')
      assert.equal(await $('.hn-regions select:visible').count(),2)
    }
    assert.ok(await page.evaluate(()=>document.querySelector('.hn-list').getBoundingClientRect().bottom<=innerHeight))
    for(const view of ['rows','compact','cards']){
      await $('.hn-views [data-view='+view+']').click()
      assert.equal(await $('[data-hannun-map]').getAttribute('data-view'),view)
      if(width>1000){await shot(view);assert.equal(await $('.hn-result-columns').isVisible(),view!=='cards');assert.equal(await $('.hn-card-photo').first().isVisible(),view!=='compact')}
    }
    await $('#query').fill('유명산');await count(1)
    const heart=$('.hn-row-favorite'),plus=$('[data-hn-action=compare]')
    const state=async(f,c)=>{
      assert.equal(await heart.getAttribute('aria-pressed'),String(f))
      assert.equal(await plus.getAttribute('aria-pressed'),String(c))
    }
    await state(false,false)
    await heart.click();await state(true,false);await shot('favorite')
    await plus.click();await state(true,true)
    if(await $('.hn-compare-close').isVisible())await $('.hn-compare-close').click()
    await heart.click();await state(false,true)
    await heart.click();await plus.click();await state(true,false)
    await heart.click();await state(false,false)
    await $('.hn-row').click()
    await $('.hn-detail[open]').waitFor()
    await shot('detail')
    assert.ok(await page.evaluate(()=>{
      const r=document.querySelector('.hn-close').getBoundingClientRect()
      const c=document.querySelector('.hn-content')
      return r.top>=0 && r.bottom<=innerHeight && c.clientHeight>=100
    }))
    assert.equal(await $('#detail-name').textContent(),'유명산 자연휴양림')
    const dockVisible=()=>page.evaluate(()=>{const r=document.querySelector('.hn-detail .hn-foot').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1&&r.height>=30})
    assert.ok(await dockVisible(),'detail footer is outside viewport')
    await $('.hn-expand').click();assert.ok(await dockVisible(),'expanded detail footer is outside viewport')
    if(width<=1000)assert.ok(await page.evaluate(()=>{const r=document.querySelector('.hn-detail').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.width>=innerWidth-24}))
    await shot('detail-expanded')
    await $('.hn-expand').click();assert.ok(await dockVisible())
    await $('#compare-toggle').click()
    await $('#favorite-toggle').click()
    await $('.hn-close').click()
    await $('#query').fill('용대');await count(1)
    await $('.hn-row').click();await $('#compare-toggle').click();await $('.hn-close').click()
    if(await $('.hn-compare-restore').isVisible())await $('.hn-compare-restore').click()
    await $('.hn-compare-open').click();await shot('compare')
    assert.equal(await $('#compare-table thead th').count(),3)
    assert.ok(await page.evaluate(()=>{
      const table=document.querySelector('#compare-table').getBoundingClientRect()
      const close=document.querySelector('#compare-close').getBoundingClientRect()
      const clear=document.querySelector('#compare-clear').getBoundingClientRect()
      return table.height>=90 && close.top>=0 && clear.bottom<=innerHeight
    }))
    await $('#compare-close').click()
    await $('#query').fill('');await count(217)
    await $('#pilot-filters').click();await shot('filters')
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    await $('#type').selectOption('national');await count(217)
    await $('.hn-filter-done').click();await count(49)
    await $('#pilot-filters').click();await $('.forest-clear-filters').click();await count(49)
    await $('.hn-filter-done').click();await count(217)
    await $('.hn-segment [data-mode=map]').click()
    await page.evaluate(()=>scrollTo(0,0))
    await checkMap()
    if(width>1000)assert.ok(await page.evaluate(()=>{const root=document.querySelector('[data-layout=workspace]').getBoundingClientRect(), map=document.querySelector('#map').getBoundingClientRect(), panel=document.querySelector('.hn-panel').getBoundingClientRect(), header=document.querySelector('.hn-header').getBoundingClientRect();return root.width===innerWidth&&root.height===innerHeight&&map.right===innerWidth&&map.bottom===innerHeight&&panel.left===0&&map.top===header.bottom&&document.querySelector('.hn-panel').contains(document.querySelector('#query'))}))
    if(width<=1000){
      await $('.hn-grip').press('ArrowUp')
      assert.equal(await $('[data-hannun-map]').getAttribute('data-sheet'),'list')
      await $('.hn-grip').press('ArrowDown')
      assert.equal(await $('[data-hannun-map]').getAttribute('data-sheet'),'split')
    }
    assert.deepEqual(errors,[])
    console.log('Responsive passed',width,height)
  }catch(e){
    await shot('failure')
    throw e
  }finally{await context.close()}
}
try{for(const [w,h] of sizes){try{await check(w,h)}catch(e){console.error(e);process.exitCode=1}}}finally{await browser.close();server.close()}
