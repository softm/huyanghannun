// Local-only verification: real SDK when a dedicated public Client ID is supplied;
// --mock is a deterministic CI test and never contacts Naver or public tile services.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {config} from '../forest-config.mjs';
import {sdkUrl} from '../forest-map.mjs';
const mock=process.argv.includes('--mock');
const key=mock?'huyang-mock-only':(process.env.HUYANG_NAVER_CLIENT_ID||'').trim();
if(!key)throw Error('HUYANG_NAVER_CLIENT_ID에 휴양림한눈 전용 공개 Client ID를 설정하세요.');
sdkUrl(key); // validate before interpolating into the local response
const {chromium}=createRequire(import.meta.url)('playwright');
const pilot=process.argv.includes('--pilot');
const listRow=pilot?'.hn-row':'#list .forest-row';
const closeDetail=pilot?'.hn-close':'#detail-close';
const root=pilot?resolve('.pilot'):process.cwd(), snapshot=resolve('.snapshot');
const manifestBytes=await readFile(resolve(snapshot,'manifest.json')),gzipBytes=await readFile(resolve(snapshot,'forests.json.gz'));
const manifest=JSON.parse(manifestBytes),gzipUrl=new URL(manifest.files.forests.path,config.dataset.manifestUrl).href;
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{
  try{
    const name=new URL(req.url,'http://127.0.0.1').pathname.slice(1)||'index.html';
    if(name==='naver-probe.html'){
      const src=new URL(sdkUrl(key));src.searchParams.delete('callback');
      const html='<!doctype html><html><head><meta charset="utf-8"><script>window.navermap_authFailure=()=>{window.probeAuthFailed=true;};</script><script src="'+src.href+'"></script></head><body><div id="map" style="width:640px;height:480px"></div><script>try{const map=new naver.maps.Map("map",{center:new naver.maps.LatLng(36.5,127.8),zoom:7});naver.maps.Event.addListener(map,"tilesloaded",()=>{window.probeTiles=true;});}catch(e){window.probeMapError=true;}</script></body></html>';
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(html);return;
    }
    if(!(pilot && /^(?:shared\/[a-z-]+\.(?:css|mjs)|pilot\.css)$/.test(name)) && !/^(?:forest-[a-z-]+\.mjs|forest-theme\.css|index\.html|icon\.svg|manifest\.webmanifest|sw\.js)$/.test(name)){res.writeHead(404).end();return;}
    let bytes=await readFile(resolve(root,name));
    if(name==='forest-config.mjs'){
      const source=bytes.toString('utf8');
      assert.ok(source.includes("naverMapKey: ''"));
      bytes=Buffer.from(source.replace("naverMapKey: ''",'naverMapKey: '+JSON.stringify(key)));
    }
    res.writeHead(200,{'Content-Type':types[extname(name)],'Cache-Control':'no-store'});res.end(bytes);
  }catch{res.writeHead(500).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let origin='http://127.0.0.1:'+server.address().port;
let browser;
// Official Maps tile hosts include naver.net (not only naver.com/pstatic.net).
const naverHost=url=>/(?:^|\.)(?:naver\.com|naver\.net|pstatic\.net|ncloud\.com|ntruss\.com)$/.test(new URL(url).hostname);
const tileHost=url=>/^(?:nrbe\.map\.naver\.net|nrbe\.pstatic\.net)$/.test(new URL(url).hostname);
const tileResponse=r=>r.ok()&&tileHost(r.url())&&(r.request().resourceType()==='image'||/^image\//.test(r.headers()['content-type']||''));
async function waitForEvidence(ready,ms=12000){const end=Date.now()+ms;while(!ready()&&Date.now()<end)await new Promise(r=>setTimeout(r,100));return ready();}
const mockSdk=`
(()=>{
 const listeners=new WeakMap();
 const Event={addListener(o,n,cb){let m=listeners.get(o);if(!m)listeners.set(o,m=new globalThis.Map());if(!m.has(n))m.set(n,[]);m.get(n).push(cb);},clearInstanceListeners(o){listeners.delete(o);},trigger(o,n){for(const cb of listeners.get(o)?.get(n)||[])cb();}};
 class LatLng {constructor(lat,lng){this.a=lat;this.b=lng;}lat(){return this.a;}lng(){return this.b;}}
 class MapMock {constructor(host,opts){this.host=host;this.z=opts.zoom;this.center=opts.center;setTimeout(()=>{Event.trigger(this,'tilesloaded');Event.trigger(this,'idle');},30);}getZoom(){return this.z;}setZoom(z){this.z=z;Event.trigger(this,'idle');}setCenter(p){this.center=p;Event.trigger(this,'idle');}getBounds(){return {getSW:()=>new LatLng(this.center.lat()-1,this.center.lng()-1),getNE:()=>new LatLng(this.center.lat()+1,this.center.lng()+1)};}setSize(){}destroy(){this.host.replaceChildren();}}
 class Marker {constructor(opts){this.map=opts.map;this.el=document.createElement('div');this.el.innerHTML=opts.icon.content;this.el.style.cssText='display:inline-block;position:relative;';this.el.onclick=()=>Event.trigger(this,'click');this.map.host.append(this.el);}setMap(m){if(!m)this.el.remove();}}
 class Pair {constructor(x,y){this.x=x;this.y=y;}}
 globalThis.huyangNaverSdkReady();
 setTimeout(()=>{globalThis.naver={maps:{Map:MapMock,Marker,LatLng,Point:Pair,Size:Pair,Event}};},80);
})()
`;
// Independent official-style SDK load: no app adapter, no callback parameter.
// Try both registered loopback hosts only if needed. Do not log query strings or keys.
async function probe(candidate){
 const context=await browser.newContext({serviceWorkers:'block'});
 try{
  const page=await context.newPage(),responses=[],hosts=new Map();let images=0;
  page.on('response',r=>{
   const u=new URL(r.url());
   if(!naverHost(r.url()))return;
   const type=r.request().resourceType(),id=u.hostname+' '+type+' '+r.status()+' '+(r.headers()['content-type']||'').split(';')[0];hosts.set(id,(hosts.get(id)||0)+1);
   if(tileResponse(r))images++;
   if(r.request().resourceType()==='script'||!r.ok()){
    const ref=r.request().headers().referer;
    let referrer='absent';try{if(ref)referrer=new URL(ref).origin===candidate?'same-loopback-origin':'other-origin';}catch{}
    if(responses.length<20)responses.push({host:u.hostname,status:r.status(),type:r.request().resourceType(),referrer});
   }
  });
  await page.goto(candidate+'/naver-probe.html',{timeout:25000});
  await page.waitForFunction(()=>window.probeAuthFailed||window.probeTiles,null,{timeout:20000}).catch(()=>{});
  const state=await page.evaluate(()=>({authFailed:!!window.probeAuthFailed,tiles:!!window.probeTiles,mapError:!!window.probeMapError,Map:typeof window.naver?.maps?.Map}));
  if(state.tiles&&!state.authFailed)await waitForEvidence(()=>images>0);
  const ok=state.tiles&&!state.authFailed&&images>0;
  console.log(JSON.stringify({mode:'minimal-live-sdk',host:new URL(candidate).hostname,...state,images,responses,hosts:Object.fromEntries(hosts),ok}));
  if(!ok){await mkdir('.screenshots',{recursive:true});await page.screenshot({path:'.screenshots/naver-probe-'+new URL(candidate).hostname+'.png'});}
  return ok;
 }catch(e){console.log(JSON.stringify({mode:'minimal-live-sdk',host:new URL(candidate).hostname,error:String(e.message).replaceAll(key,'[CLIENT_ID]').replace(/https?:\/\/[^\s"'<>]+/g,'[URL]').slice(0,200)}));return false;}
 finally{await context.close();}
}
async function run({mobile=false,deny=false}={}){
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1360,height:900},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block',geolocation:{latitude:37.593195,longitude:127.49145051,accuracy:20},permissions:['geolocation']});
 try{
  await context.route(config.dataset.manifestUrl,r=>r.fulfill({body:manifestBytes,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'}}));
  await context.route(gzipUrl,r=>r.fulfill({body:gzipBytes,contentType:'application/octet-stream',headers:{'Access-Control-Allow-Origin':'*'}}));
  await context.route('https://tile.openstreetmap.org/**',r=>r.abort('internetdisconnected'));
  if(mock)await context.route('https://oapi.map.naver.com/openapi/v3/maps.js?**',r=>r.fulfill({contentType:'text/javascript',body:deny?'globalThis.navermap_authFailure();':mockSdk}));
  const page=await context.newPage(),errors=[],diagnostics=[];let providerImages=0;
  const safe=value=>String(value||'').replaceAll(key,'[CLIENT_ID]').replace(/https?:\/\/[^\s"'<>]+/g,'[URL]').slice(0,240);
  const record=(kind,detail)=>{if(diagnostics.length<40)diagnostics.push({kind,...detail});};
  page.on('pageerror',e=>{errors.push('pageerror');record('pageerror',{message:safe(e.message)});});
  page.on('console',m=>{if(['error','warning'].includes(m.type())&&!mock)record('console',{message:safe(m.text())});});
  page.on('requestfailed',r=>{if(naverHost(r.url()))record('requestfailed',{host:new URL(r.url()).hostname,type:r.resourceType(),error:safe(r.failure()?.errorText)});});
  page.on('response',r=>{if(naverHost(r.url())&&(r.request().resourceType()==='script'||!r.ok()))record('response',{host:new URL(r.url()).hostname,status:r.status(),type:r.request().resourceType()});});
  page.on('response',r=>{if(tileResponse(r))providerImages++;});
  await page.goto(origin);
  if(pilot)await page.locator('#pilot-filters > summary').click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('217건 / 217건'));
  if(deny){
    await page.waitForFunction(()=>document.querySelector('#map-provider').dataset.state==='naver-auth-failed');
    assert.ok(await page.locator('[data-marker="cluster"]').count());assert.deepEqual(errors,[]);return;
  }
  await page.waitForFunction(()=>['naver-ready','naver-auth-failed','naver-unavailable'].includes(document.querySelector('#map-provider').dataset.state),null,{timeout:45000});
  const state=await page.locator('#map-provider').getAttribute('data-state');
  if(!mock&&state!=='naver-ready'){
   console.log(JSON.stringify({mode:'live-sdk',state,reason:await page.locator('#map-provider').getAttribute('data-reason'),providerImages,sdk:await page.evaluate(()=>({naver:typeof globalThis.naver,maps:typeof globalThis.naver?.maps,Map:typeof globalThis.naver?.maps?.Map})),diagnostics}));
   await mkdir('.screenshots',{recursive:true});await page.screenshot({path:'.screenshots/naver-live-failure-'+(mobile?'mobile':'desktop')+'.png',fullPage:true});
  }
  assert.equal(state,'naver-ready','Naver authentication and first tile load must succeed');
  assert.ok(await page.locator('[data-naver-marker="cluster"]').count());
  // Real SDK may virtualize offscreen marker DOM; all 217 are checked in the mock adapter.
  if(mock)await page.waitForFunction(()=>[...document.querySelectorAll('[data-naver-marker]')].reduce((sum,m)=>sum+Number(m.dataset.count||0),0)===217);
  if(!mock){await waitForEvidence(()=>providerImages>0);await mkdir('.screenshots',{recursive:true});await page.screenshot({path:'.screenshots/naver-live-'+(mobile?'mobile':'desktop')+'.png',fullPage:true});assert.ok(providerImages>0,'No successful Naver tile-server image response observed; verify actual tiles');}
  await page.locator('#locate').click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('18건 / 217건'));
  assert.ok(await page.locator('[data-user-location]').count());
  await page.locator('#query').fill('유명산');
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('1건 / 217건'));
  await page.locator(listRow+'[data-id="national:101"]').click();
  assert.equal(await page.locator('#detail-name').textContent(),'유명산 자연휴양림');
  await page.locator(closeDetail).click();
  await page.locator('[data-naver-marker="national%3A101"]').click();
  assert.equal(await page.locator('#detail-name').textContent(),'유명산 자연휴양림');
  await page.locator(closeDetail).click();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(mock&&!mobile){
    // A late auth failure must cleanly replace the active Naver adapter without losing the filtered catalog.
    await page.evaluate(()=>globalThis.navermap_authFailure());
    await page.waitForFunction(()=>document.querySelector('#map-provider').dataset.state==='naver-auth-failed');
    assert.equal(await page.locator(listRow).count(),1);
    assert.equal(await page.locator('[data-user-location]').count(),1);
    await page.locator(listRow+'[data-id="national:101"]').click();
    assert.equal(await page.locator('#detail-name').textContent(),'유명산 자연휴양림');
  }
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({mode:mock?'mock-sdk':'live-sdk',mobile,authenticated:!mock,tiles:!mock,providerImages,nearby:18,cluster:true,clusterRecordCount:mock?217:undefined,markerDetail:true,lateFallback:mock&&!mobile}));
 }finally{await context.close();}
}
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox']});
 if(!mock){
  const candidates=[origin,'http://localhost:'+server.address().port];
  let verified=false;
  for(const candidate of candidates){if(await probe(candidate)){origin=candidate;verified=true;break;}}
  assert.ok(verified,'Independent Naver SDK probe failed on both loopback hosts; check the dedicated Maps application Client ID and allowed origins');
 }
 await run();await run({mobile:true});if(mock)await run({deny:true});
 console.log(mock?'Naver mock success + early/late authentication-failure fallback verified; real authentication NOT tested.':'Naver live browser smoke passed; inspect actual screenshots for tile rendering.');
}catch(e){console.error(String(e.message).replaceAll(key,'[CLIENT_ID]'));process.exitCode=1;}
finally{await browser?.close();await new Promise(r=>server.close(r));}
