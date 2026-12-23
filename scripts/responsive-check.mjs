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
const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'}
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

const captureOnly=process.argv.includes('--capture-only')
const sizes=[[320,568],[360,640],[844,390],[667,375],[768,1024],[1024,600],[1360,550]]
async function check(width,height){
  const context=await browser.newContext({viewport:{width,height},isMobile:width<=1000,hasTouch:width<=1000,
    geolocation:{latitude:37.593195,longitude:127.49145051},permissions:['geolocation']})
  for(const [uri,body] of [[config.dataset.manifestUrl,manifest],[gzipUrl,gzip]])await context.route(uri,r=>r.fulfill({body,headers:{'Access-Control-Allow-Origin':'*'}}))
  await context.route('https://tile.openstreetmap.org/**',r=>r.abort())
  const page=await context.newPage()
  page.setDefaultTimeout(7000)
  const $=s=>page.locator(s)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const count=async n=>page.waitForFunction(n=>document.querySelectorAll('.hn-row').length===n && document.querySelector('#status').textContent.includes(n+'건 / 217건'),n)
  const shot=async name=>{await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:'.screenshots/responsive-'+width+'x'+height+'-'+name+'.png'})}
  const geometry=()=>page.evaluate(()=>{
    const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom}}
    return {viewport:[innerWidth,innerHeight],document:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],map:rect('#map'),list:rect('.hn-list'),panel:rect('.hn-panel'),search:rect('#query'),mode:rect('.hn-mode')}
  })
  try{
    await page.goto(url);await count(217)
    await shot('map')
    console.log('Responsive map',width,height,JSON.stringify(await geometry()))
    await $('.hn-mode').click()
    await shot('list')
    await $('#query').fill('유명산');await count(1)
    await $('.hn-row').click()
    await $('.hn-detail[open]').waitFor()
    await shot('detail')
    assert.equal(await $('#detail-name').textContent(),'유명산 자연휴양림')
    await $('#compare-toggle').click()
    await $('#favorite-toggle').click()
    await $('.hn-close').click()
    await $('#query').fill('용대');await count(1)
    await $('.hn-row').click();await $('#compare-toggle').click();await $('.hn-close').click()
    await $('#compare-open').click();await shot('compare')
    await $('#compare-close').click()
    await $('#query').fill('');await count(217)
    await $('#pilot-filters > summary').click();await shot('filters')
    await $('#type').selectOption('national');await count(49)
    await $('#clear').click();await count(217)
    await $('#pilot-filters > summary').click()
    await $('.hn-mode').click()
    assert.deepEqual(errors,[])
  }catch(e){
    await shot('failure')
    if(!captureOnly)throw e
    console.log('Baseline issue',width,height,e.message)
  }finally{await context.close()}
}
try{for(const [w,h] of sizes){try{await check(w,h)}catch(e){console.error(e);process.exitCode=1}}}finally{await browser.close();server.close()}
