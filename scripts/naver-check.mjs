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
const locationMarker=pilot?'.hn-user-location,[data-user-location]':'[data-user-location]';
const root=pilot?resolve('.pilot'):process.cwd(), snapshot=resolve('.snapshot');
const manifestBytes=await readFile(resolve(snapshot,'manifest.json')),gzipBytes=await readFile(resolve(snapshot,'forests.json.gz'));
const manifest=JSON.parse(manifestBytes),gzipUrl=new URL(manifest.files.forests.path,config.dataset.manifestUrl).href;
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
const server=createServer(async(req,res)=>{
  try{
    const name=new URL(req.url,'http://127.0.0.1').pathname.slice(1)||'index.html';
    if(name==='naver-probe.html'){
      const src=new URL(sdkUrl(key));src.searchParams.delete('callback');
      const html='<!doctype html><html><head><meta charset="utf-8"><script>window.navermap_authFailure=()=>{window.probeAuthFailed=true;};</script><script src="'+src.href+'"></script></head><body><div id="map" style="width:640px;height:480px"></div><script>try{const map=new naver.maps.Map("map",{center:new naver.maps.LatLng(36.5,127.8),zoom:7});naver.maps.Event.addListener(map,"tilesloaded",()=>{window.probeTiles=true;});}catch(e){window.probeMapError=true;}</script></body></html>';
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(html);return;
    }
    if(!(pilot && (/^(?:shared\/[a-z-]+\.(?:css|mjs)|pilot\.css)$/.test(name)||['required-filter-0.4.64.js','shared/pretendard-variable.woff2','shared/pretendard-license.txt'].includes(name))) && !/^(?:forest-[a-z-]+\.mjs|forest-theme\.css|index\.html|icon\.svg|manifest\.webmanifest|sw\.js|(?:discovery|result-tools|marker-picker|marker-ranks|ranked-markers)-[0-9a-f]{10}\.(?:mjs|css))$/.test(name)){res.writeHead(404).end();return;}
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
 const Event={addListener(o,n,cb){let m=listeners.get(o);if(!m)listeners.set(o,m=new globalThis.Map());if(!m.has(n))m.set(n,[]);m.get(n).push(cb);return {o,n,cb};},removeListener({o,n,cb}){const a=listeners.get(o)?.get(n);if(a){const i=a.indexOf(cb);if(i>=0)a.splice(i,1);}},clearInstanceListeners(o){listeners.delete(o);},trigger(o,n){for(const cb of listeners.get(o)?.get(n)||[])cb();}};
 class LatLng {constructor(lat,lng){this.a=lat;this.b=lng;}lat(){return this.a;}lng(){return this.b;}}
 class MapMock {constructor(host,opts){this.host=host;this.z=opts.zoom;this.center=opts.center;this.mapType=opts.mapTypeId||"normal";setTimeout(()=>{Event.trigger(this,'tilesloaded');Event.trigger(this,'idle');},30);}getMapTypeId(){return this.mapType;}setMapTypeId(t){this.mapType=t;Event.trigger(this,"tilesloaded");}getCenter(){return this.center;}getZoom(){return this.z;}setZoom(z){this.z=z;Event.trigger(this,'idle');}setCenter(p){this.center=p;Event.trigger(this,'idle');}getBounds(){return {getSW:()=>new LatLng(this.center.lat()-1,this.center.lng()-1),getNE:()=>new LatLng(this.center.lat()+1,this.center.lng()+1)};}setSize(size){this.host.style.width=size.x+'px';this.host.style.height=size.y+'px';}destroy(){this.host.replaceChildren();}}
 class Marker {constructor(opts){this.map=opts.map;this.el=document.createElement('div');this.el.innerHTML=opts.icon.content;this.el.style.cssText='display:inline-block;position:relative;left:60px;top:72px;';this.el.onclick=()=>Event.trigger(this,'click');this.map.host.append(this.el);}setOptions(opts){this.el.innerHTML=opts.icon.content;}setMap(m){if(!m)this.el.remove();}}
 class Pair {constructor(x,y){this.x=x;this.y=y;}}
 globalThis.huyangNaverSdkReady();
 setTimeout(()=>{globalThis.naver={maps:{Map:MapMock,Marker,LatLng,Point:Pair,Size:Pair,Event,MapTypeId:{NORMAL:"normal",HYBRID:"hybrid"}}};},80);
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
async function run({mobile=false,deny=false,pinchOnly=false}={}){
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:2048,height:1071},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block',geolocation:{latitude:37.593195,longitude:127.49145051,accuracy:20},permissions:['geolocation']});
 try{
  await context.route(config.dataset.manifestUrl,r=>r.fulfill({body:manifestBytes,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'}}));
  await context.route(gzipUrl,r=>r.fulfill({body:gzipBytes,contentType:'application/octet-stream',headers:{'Access-Control-Allow-Origin':'*'}}));
  await context.route('https://tile.openstreetmap.org/**',r=>r.abort('internetdisconnected'));
  if(mock)await context.route('https://oapi.map.naver.com/openapi/v3/maps.js?**',r=>r.fulfill({contentType:'text/javascript',body:deny?'globalThis.navermap_authFailure();':mockSdk}));
  const page=await context.newPage(),errors=[],diagnostics=[];let providerImages=0,lastTileActivity=0;const pendingTiles=new Set();
  const safe=value=>String(value||'').replaceAll(key,'[CLIENT_ID]').replace(/https?:\/\/[^\s"'<>]+/g,'[URL]').slice(0,240);
  const record=(kind,detail)=>{if(diagnostics.length<40)diagnostics.push({kind,...detail});};
  page.on('pageerror',e=>{errors.push('pageerror');record('pageerror',{message:safe(e.message)});});
  page.on('console',m=>{if(['error','warning'].includes(m.type())&&!mock)record('console',{message:safe(m.text())});});
  page.on('requestfailed',r=>{if(naverHost(r.url()))record('requestfailed',{host:new URL(r.url()).hostname,type:r.resourceType(),error:safe(r.failure()?.errorText)});});
  page.on('response',r=>{if(naverHost(r.url())&&(r.request().resourceType()==='script'||!r.ok()))record('response',{host:new URL(r.url()).hostname,status:r.status(),type:r.request().resourceType()});});
  page.on('request',r=>{if(tileHost(r.url())&&r.resourceType()==='image'){pendingTiles.add(r);lastTileActivity=Date.now();}});
  const finishTile=r=>{if(pendingTiles.delete(r))lastTileActivity=Date.now();};
  page.on('requestfinished',finishTile);page.on('requestfailed',finishTile);
  page.on('response',r=>{if(tileResponse(r))providerImages++;});
  if(mock){
    const wait=page.waitForFunction.bind(page);
    page.waitForFunction=async (fn,...args)=>{
      try{return await wait(fn,...args)}
      catch(error){
        console.error('mock condition',String(fn).slice(0,250),{mobile,pilot,deny},diagnostics,await page.evaluate(()=>({
          status:document.querySelector('#status')?.textContent,markers:document.querySelectorAll('[data-naver-marker]').length,
          provider:document.querySelector('#map-provider')?.dataset.state
        })));
        throw error;
      }
    }
  }
  await page.goto(origin);
  if(pilot&&mock){if(mobile)await page.locator('.hn-float button').first().click();await page.locator('#pilot-filters').click();}
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('217건 / 217건'));
  if(pilot){
    assert.ok(await page.evaluate(async()=>{const f=await document.fonts.load('700 16px "Hannun Pretendard"','휴양림한눈');return f.some(face=>face.status==='loaded')&&getComputedStyle(document.querySelector('[data-layout=workspace]')).fontFamily.includes('Hannun Pretendard')}));
    console.log('Pinned local Pretendard Korean font loaded');
  }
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
  if(pilot){
    await page.waitForFunction(()=>document.querySelector('[data-layout=workspace]')?.dataset.mapType==='hybrid');
    assert.equal(await page.locator('[data-action=layers]').getAttribute('aria-pressed'),'true');
  }
  // Real SDK may virtualize offscreen marker DOM; all 217 are checked in the mock adapter.
  if(mock)await page.waitForFunction(()=>[...document.querySelectorAll('[data-naver-marker]')].reduce((sum,m)=>sum+Number(m.dataset.count||0),0)===217);
  const shot=async name=>{
    await mkdir('.screenshots',{recursive:true});
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:'.screenshots/naver-live-'+(mobile?'mobile':'desktop')+'-'+name+'.png'});
  };
  async function liveView(name){
    // Allow responsive layout and the SDK observer to apply the new viewport.
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    // Let tile requests finish before recording visual evidence.
    // Restrict this wait to actual map image traffic.
    assert.ok(await waitForEvidence(()=>pendingTiles.size===0&&Date.now()-lastTileActivity>=700,20000),'Naver tile image requests did not settle');
    // A successful network response alone can also occur before it is drawn.
    // Require a decoded Naver tile image intersecting the visible map.
    await page.waitForFunction(()=>{
      const map=document.querySelector('#map'),r=map.getBoundingClientRect(),canvas=map.closest('.hn-canvas');
      if(canvas){
        const surface=map.querySelector('.hn-naver-surface');
        if(!surface)return false;
        const d=surface.getBoundingClientRect();
        if(Math.abs(d.width-r.width)>1||Math.abs(d.height-r.height)>1)return false;
        const b=canvas.getBoundingClientRect();
        if(Math.abs(b.width-r.width)>1||Math.abs(b.height-r.height)>1||r.bottom>innerHeight+1)return false;
      }
      // Sample forty-nine points across the map. A single old tile or a partial
      // grid after a pan/resize must not be counted as a rendered map.
      const tiles=[...map.querySelectorAll('img')].flatMap(img=>{
        let host;try{host=new URL(img.currentSrc||img.src).hostname;}catch{return [];}
        if(!/^(?:nrbe\.map\.naver\.net|nrbe\.pstatic\.net)$/.test(host)||!img.complete||!img.naturalWidth)return [];
        const b=img.getBoundingClientRect(),css=getComputedStyle(img);
        return b.width>0&&b.height>0&&css.visibility!=='hidden'&&css.display!=='none'?[b]:[];
      });
      const samples=[.06,.2,.35,.5,.65,.8,.94];
      return samples.every(x=>samples.every(y=>{
        const px=r.x+r.width*x,py=r.y+r.height*y;
        return tiles.some(b=>px>=b.left&&px<=b.right&&py>=b.top&&py<=b.bottom);
      }));
    },null,{timeout:20000});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal(await page.locator('#map-provider').getAttribute('data-state'),'naver-ready');
    assert.ok(await waitForEvidence(()=>providerImages>0),'No successful Naver tile-server image response');
    const view=await page.evaluate(()=>{
      const map=document.querySelector('#map').getBoundingClientRect();
      return {viewport:[innerWidth,innerHeight],document:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],map:{x:map.x,y:map.y,width:map.width,height:map.height,bottom:map.bottom}};
    });
    if(pilot){
      assert.ok(view.document[0]<=view.viewport[0]+1 && view.document[1]<=view.viewport[1]+1,JSON.stringify(view));
      assert.ok(view.map.height>=140&&view.map.bottom<=view.viewport[1],JSON.stringify(view));
    }
    await shot(name);
    if(pilot&&['detail','focus-detail','scroll-detail','full-map','nearby'].includes(name)){
      const geometry=await page.evaluate(()=>{const rect=s=>{const e=document.querySelector(s),r=e?.getBoundingClientRect();return r?{x:r.x,y:r.y,width:r.width,height:r.height,font:getComputedStyle(e).fontSize}:null};return {mapType:document.querySelector('[data-layout=workspace]')?.dataset.mapType,header:rect('.hn-header'),list:rect('.hn-list'),detail:rect('.hn-detail[open]'),row:rect('.hn-row'),control:rect('.hn-hud button'),dock:rect('.hn-detail[open] .hn-detail-actions')}});
      assert.equal(geometry.mapType,'hybrid');
      console.log('Forest visual comparison',mobile?'390x844':'2048x1071',name,JSON.stringify(geometry));
    }
    console.log(JSON.stringify({mode:'live-view',mobile,name,providerImages,...view}));
  }
  if(mock&&pilot){
    const sync=()=>page.waitForFunction(()=>{
      const map=document.querySelector('#map'),surface=map.querySelector('.hn-naver-surface');
      return surface&&surface.clientWidth===map.clientWidth&&surface.clientHeight===map.clientHeight;
    });
    await sync();
    await page.setViewportSize(mobile?{width:844,height:390}:{width:1024,height:600});
    await sync();
    await page.setViewportSize(mobile?{width:390,height:844}:{width:2048,height:1071});
    await sync();
  }
  if(!mock){
    if(pilot&&mobile){await liveView('full-map');
      assert.ok(await page.evaluate(()=>{const m=document.querySelector('#map').getBoundingClientRect(),h=document.querySelector('.hn-header').getBoundingClientRect(),f=document.querySelector('.hn-float').getBoundingClientRect();return h.top>=m.top&&h.bottom<m.bottom&&m.bottom-f.bottom>=28}));
      await page.locator('.hn-toggle').click();await liveView('full-map-menu');
      assert.equal(await page.evaluate(()=>hannunMapHost.handleBack()),true);
      if(pinchOnly){
      const cdp=await context.newCDPSession(page),b=await page.locator('#map').boundingBox();
      const x=b.x+b.width/2,y=b.y+b.height*.44,imagesBefore=providerImages;
      const signature=()=>page.evaluate(()=>[...document.querySelectorAll('[data-naver-marker]')].map(e=>{const r=e.getBoundingClientRect();return [e.dataset.count,Math.round(r.x),Math.round(r.y)]}).join('|'));
      const before=await signature();
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-28,y,id:1},{x:x+28,y,id:2}]});
      for(let i=1;i<=8;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-28-i*9,y,id:1},{x:x+28+i*9,y,id:2}]});await page.waitForTimeout(50);}
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      assert.ok(await waitForEvidence(()=>providerImages>imagesBefore,15000),'Pinch must request new Naver tiles');
      await liveView('webview-pinch');
      assert.notEqual(await signature(),before,'Pinch must change marker projection');
      assert.equal(await page.locator('.hn-detail').isVisible(),false);
      assert.equal(await page.locator('[data-hannun-map]').getAttribute('data-sheet'),'focus');
      await page.locator('[data-action=fit]').click();await liveView('webview-pinch-reset');
      return; // isolate SDK tile cache from the mandatory cluster zoom test
      }
      await page.locator('.hn-float button').first().click();}
    await liveView('initial');
    await page.waitForFunction(()=>!document.querySelector('#research').disabled);
    if(pilot){
      const before=await page.locator('[data-naver-marker="cluster"]').count();
      // Click a cluster whose center is visible and receives pointer events.
      const candidate=await page.waitForFunction(()=>{
        const m=document.querySelector('#map').getBoundingClientRect();
        return [...document.querySelectorAll('[data-naver-marker="cluster"]')].map(el=>{
          const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
          return {x,y,el,dist:Math.hypot(x-m.x-m.width/2,y-m.y-m.height/2)};
        }).filter(({x,y,el})=>x>m.left+20&&x<m.right-20&&y>m.top+20&&y<m.bottom-20&&el.contains(document.elementFromPoint(x,y))).sort((a,b)=>a.dist-b.dist).map(({x,y})=>({x,y}))[0];
      });
      const {x,y}=await candidate.jsonValue(),imagesBefore=providerImages;
      await page.mouse.click(x,y);
      await page.waitForFunction(n=>document.querySelectorAll('[data-naver-marker="cluster"]').length!==n,before,{timeout:15000});
      assert.ok(await waitForEvidence(()=>providerImages>imagesBefore),'Cluster zoom must load additional tiles');
      await liveView('cluster-zoom');
      await page.locator('#fit-nationwide').click();
      await liveView('nationwide');
      const target=mobile?{width:844,height:390}:{width:1024,height:600};
      await page.setViewportSize(target);
      await liveView('resized');
      await page.setViewportSize(mobile?{width:390,height:844}:{width:2048,height:1071});
      await liveView('restored');
      await page.locator('#pilot-filters').click();
    }
  }
  if(pilot&&mock){
    const result=await page.evaluate(()=>{
      const select=document.getElementById('stay');
      const original=select.value;
      select.value='yes';
      select.dispatchEvent(new Event('change',{bubbles:true}));
      document.querySelector('.hn-filter-close').click();
      document.getElementById('pilot-filters').click();
      return {original,restored:select.value};
    });
    assert.equal(result.restored,result.original,'same-frame close/reopen must discard draft');
    await page.waitForTimeout(100);
    assert.equal(await page.locator('#stay').inputValue(),result.original);
  }
  await page.locator('#locate').click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('18건 / 217건'));
  assert.ok(await page.locator(locationMarker).count());
  if(pilot)assert.equal(await page.locator('.hn-user-location').count(),1);
  if(pilot)await page.locator(".hn-filter-done").click();
  if(pilot&&!mock){
    await liveView('nearby');
    assert.ok(await page.locator(locationMarker).isVisible());
    assert.match(await page.locator(locationMarker).evaluate(el=>getComputedStyle(el).boxShadow),/13px/);
    if(!mobile){
      // Non-modal desktop detail must track user-driven list scrolling, not just clicks.
      await page.locator(listRow).first().click();
      const initial=await page.locator('.hn-row[aria-current=true]').getAttribute('data-id');
      await page.locator('.hn-list').hover();
      await page.mouse.wheel(0,360);
      await page.waitForFunction(id=>document.querySelector('.hn-row[aria-current=true]')?.dataset.id!==id,initial);
      const current=await page.locator('.hn-row[aria-current=true]').getAttribute('data-id');
      const title=await page.locator('.hn-detail .hn-bar strong').textContent();
      assert.equal(title,await page.locator('#detail-name').textContent());
      assert.ok((await page.locator('.hn-row[aria-current=true]').textContent()).includes(title));
      await page.waitForFunction(()=>!!document.querySelector('[data-naver-marker].selected-marker'));
      await liveView('scroll-detail');
      // Each selected marker must be on the visible, decoded map, not just a successful tile request.
      assert.ok(await page.evaluate(()=>{const pin=document.querySelector('.selected-marker');if(!pin)return false;const r=pin.getBoundingClientRect(),m=document.querySelector('#map').getBoundingClientRect(),d=document.querySelector('.hn-detail').getBoundingClientRect();const x=r.x+r.width/2,y=r.y+r.height/2;return x>=m.left&&x<=m.right&&y>=m.top&&y<=m.bottom&&!(x>=d.left&&x<=d.right&&y>=d.top&&y<=d.bottom)}),'Selected marker obscured after list scroll');
      console.log('Live desktop list scroll/detail/marker synchronized',initial,current);
      await page.locator('.hn-close').click();
    }
  }
  await page.locator('#query').fill('유명산');
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('1건 / 217건'));
  await page.locator(listRow+'[data-id="national:101"]').click();
  assert.equal(await page.locator('#detail-name').textContent(),'유명산 자연휴양림');
  if(!mock&&pilot){
    await liveView('detail');
    if(!mobile)await page.waitForFunction(()=>{
      const marker=document.querySelector('[data-naver-marker="national%3A101"]');if(!marker)return false;
      const r=marker.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
      return marker.contains(document.elementFromPoint(x,y));
    },null,{timeout:7000});
  }
  await page.locator(closeDetail).click();
  if(pilot)await page.waitForFunction(()=>!history.state?.['hn-huyanghannun']&&!document.querySelector('.hn-detail').open);
  await page.locator('[data-naver-marker="national%3A101"]').click();
  assert.equal(await page.locator('#detail-name').textContent(),'유명산 자연휴양림');
  await page.locator(closeDetail).click();
  if(pilot)await page.waitForFunction(()=>!history.state?.['hn-huyanghannun']&&!document.querySelector('.hn-detail').open);
  if(!mock&&pilot){
    await liveView('selected');
    await page.setViewportSize(mobile?{width:844,height:390}:{width:1024,height:600});
    await liveView('selected-resized');
    assert.equal(await page.locator('#query').inputValue(),'유명산');
    assert.equal(await page.locator(listRow).count(),1);
    assert.equal(await page.locator(locationMarker).count(),1);
    await page.locator('[data-naver-marker="national%3A101"]').click();
    assert.equal(await page.locator('#detail-name').textContent(),'유명산 자연휴양림');
    await liveView('resized-detail');
    if(mobile){
      const dockVisible=()=>page.evaluate(()=>{const r=document.querySelector('.hn-detail .hn-foot').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1&&r.height>=30});
      await page.setViewportSize({width:568,height:320});
      await liveView('small-landscape-detail');
      assert.ok(await dockVisible(),'small landscape footer clipped');
      await page.locator('.hn-expand').click();
      assert.ok(await dockVisible(),'expanded footer clipped');
      assert.ok(await page.evaluate(()=>{const r=document.querySelector('.hn-detail').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.width>=innerWidth-24}));
      await liveView('small-landscape-expanded');
      await page.locator('.hn-expand').click();
      assert.ok(await dockVisible());
    }
    if(mobile){
      await page.locator(closeDetail).click();
      await page.waitForFunction(()=>!history.state?.['hn-huyanghannun']&&!document.querySelector('.hn-detail').open);
      await page.setViewportSize({width:390,height:844});
      await page.locator('.hn-float button').first().click();
      await liveView('focus-selected');
      await page.locator('[data-naver-marker="national%3A101"]').click();
      await liveView('focus-detail');
      await page.waitForFunction(()=>{
        const marker=document.querySelector('[data-naver-marker="national%3A101"]');if(!marker)return false;
        const r=marker.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
        return marker.contains(document.elementFromPoint(x,y));
      },null,{timeout:7000});
    }
  }
  if(!mock&&pilot){
    // Same-tab host return, using an inert fixture; never signs in or contacts OAuth.
    // Preserve the detail already open from the preceding real-map checks.
    await page.waitForFunction(()=>document.querySelector('.hn-detail').open&&document.querySelector('.hn-row[aria-current=true]')?.dataset.id==='national:101');
    await liveView('account-before');
    const token=await page.evaluate(()=>hannunMapHost.saveReturn());
    assert.ok(token);
    const expected=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('hannun:return:huyanghannun:host')).snapshot.ui);
    assert.equal(expected.detailId,'national:101','return fixture must start with detail open');
    await context.route(origin+'/account-return-test.html',r=>r.fulfill({body:'<!doctype html><title>Account return fixture</title>',contentType:'text/html'}));
    await page.goto(origin+'/account-return-test.html');
    assert.equal(await page.evaluate(()=>typeof window.hannunMapHost),'undefined');
    await page.goto(origin);
    await page.waitForFunction(()=>document.querySelector('#map-provider').dataset.state==='naver-ready',null,{timeout:45000});
    assert.equal(await page.evaluate(t=>hannunMapHost.restoreReturn(t),token),true);
    assert.equal(await page.locator('#query').inputValue(),'유명산');
    await page.locator('.hn-detail[open]').waitFor();
    assert.equal(await page.locator('#detail-name').textContent(),'유명산 자연휴양림');
    assert.equal(await page.locator('.hn-row[aria-current=true]').getAttribute('data-id'),'national:101');
    assert.equal(await page.evaluate(t=>hannunMapHost.restoreReturn(t),token),false);
    await liveView('account-after');
    const actual=await page.evaluate(()=>{hannunMapHost.saveReturn();const k='hannun:return:huyanghannun:host',v=JSON.parse(sessionStorage.getItem(k)).snapshot.ui;sessionStorage.removeItem(k);return v});
    assert.equal(actual.controller.view.zoom,expected.controller.view.zoom);
    assert.ok(Math.abs(actual.controller.view.center.lat-expected.controller.view.center.lat)<.0001);
    assert.ok(Math.abs(actual.controller.view.center.lng-expected.controller.view.center.lng)<.0001);
    assert.equal(actual.sheet,expected.sheet);
    assert.equal(actual.controller.mode,expected.controller.mode);
    console.log(JSON.stringify({mode:'live-account-return',mobile,detail:true,centerZoom:true,oneShot:true,oauth:false}));
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(mock&&!mobile){
    // A late auth failure must cleanly replace the active Naver adapter without losing the filtered catalog.
    await page.evaluate(()=>globalThis.navermap_authFailure());
    await page.waitForFunction(()=>document.querySelector('#map-provider').dataset.state==='naver-auth-failed');
    assert.equal(await page.locator(listRow).count(),1);
    assert.equal(await page.locator(locationMarker).count(),1);
    await page.locator(listRow+'[data-id="national:101"]').click();
    assert.equal(await page.locator('#detail-name').textContent(),'유명산 자연휴양림');
  }
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({mode:mock?'mock-sdk':'live-sdk',mobile,authenticated:!mock,tiles:!mock,providerImages,nearby:18,cluster:true,clusterRecordCount:mock?217:undefined,markerDetail:true,lateFallback:mock&&!mobile}));
 }catch(e){if(!mock){await mkdir('.screenshots',{recursive:true});await context.pages()[0]?.screenshot({path:'.screenshots/naver-live-'+(mobile?'mobile':'desktop')+'-error.png'}).catch(()=>{});}throw e;}finally{await context.close();}
}
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox']});
 if(!mock){
  const candidates=[origin,'http://localhost:'+server.address().port];
  let verified=false;
  for(const candidate of candidates){if(await probe(candidate)){origin=candidate;verified=true;break;}}
  assert.ok(verified,'Independent Naver SDK probe failed on both loopback hosts; check the dedicated Maps application Client ID and allowed origins');
 }
 await run();await run({mobile:true});if(!mock&&pilot)await run({mobile:true,pinchOnly:true});if(mock)await run({deny:true});
 console.log(mock?'Naver mock success + early/late authentication-failure fallback verified; real authentication NOT tested.':'Naver live browser smoke passed; inspect actual screenshots for tile rendering.');
}catch(e){console.error(String(e.message).replaceAll(key,'[CLIENT_ID]'));process.exitCode=1;}
finally{await browser?.close();await new Promise(r=>server.close(r));}
