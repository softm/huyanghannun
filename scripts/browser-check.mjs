import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {config} from '../forest-config.mjs';
const root=process.cwd(),snapshot=process.argv[2]||'.snapshot',screens=process.argv[3]||'.screenshots';
await mkdir(screens,{recursive:true});
const manifestBytes=await readFile(resolve(snapshot,'manifest.json')),gzipBytes=await readFile(resolve(snapshot,'forests.json.gz'));
const manifest=JSON.parse(manifestBytes), gzipUrl=new URL(manifest.files.forests.path,config.dataset.manifestUrl).href;
const content={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{
 try{
  const pathname=new URL(req.url,'http://localhost').pathname;
  const file=resolve(root,pathname==='/'?'index.html':'.'+pathname);
  if(!file.startsWith(root+'/')){res.writeHead(403).end();return;}
  const bytes=await readFile(file);res.writeHead(200,{'Content-Type':content[extname(file)]||'application/octet-stream'});res.end(bytes);
 }catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const executablePath=process.env.CHROME_PATH||undefined;
const browser=await chromium.launch({headless:true,executablePath,args:['--no-sandbox']});
const geo={latitude:37.593195,longitude:127.49145051,accuracy:20};
const context=await browser.newContext({viewport:{width:1360,height:900},geolocation:geo,permissions:['geolocation']});
const errors=[];
async function setup(c){
 // Real Worker bytes of the pinned source; no fabricated data. Avoid automated requests to public tile servers.
 await c.route(config.dataset.manifestUrl,r=>r.fulfill({body:manifestBytes,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'}}));
 await c.route(gzipUrl,r=>r.fulfill({body:gzipBytes,contentType:'application/octet-stream',headers:{'Access-Control-Allow-Origin':'*'}}));
 await c.route('https://tile.openstreetmap.org/**',r=>r.abort('internetdisconnected'));
}
const waitStatus=(page,needle)=>page.waitForFunction(n=>document.getElementById('status').textContent.includes(n),needle);
try{
 await setup(context);const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin);await waitStatus(page,'217건 / 217건');
 assert.equal(await page.locator('.forest-row').count(),217);
 assert.equal(await page.locator('body').getAttribute('data-data-version'),config.dataset.version);
 assert.equal(await page.locator('#region option').count(),15);
 assert.equal(await page.locator('#region option[value="전남광주통합특별시"]').textContent(),'전남광주통합특별시 (21)');
 assert.equal(await page.locator('#region option[value="전라남도"]').count(),0);
 await page.locator('#region').selectOption('전남광주통합특별시');await waitStatus(page,'21건 / 217건');
 for(const id of ['standard:2ce65c1e65b1fa14a1a284a7','standard:2d331fea27a0bb1d037aae7e','standard:b761cdb7b1e0778e43f610fd']){
   assert.equal(await page.locator('#list [data-id="'+id+'"]').count(),1);
 }
 await page.locator('#query').fill('전라남도');await waitStatus(page,'21건 / 217건');
 await page.locator('#query').fill('');await page.locator('#region').selectOption('');await waitStatus(page,'217건 / 217건');
 assert.ok(await page.locator('[data-marker="cluster"]').count()>0);
 await page.screenshot({path:resolve(screens,'desktop-map.png'),fullPage:true});
 await page.locator('#type').selectOption('national');await waitStatus(page,'49건 / 217건');assert.equal(await page.locator('.forest-row').count(),49);
 await page.locator('#type').selectOption('public');await waitStatus(page,'139건 / 217건');
 await page.locator('#type').selectOption('private');await waitStatus(page,'18건 / 217건');
 await page.locator('#type').selectOption('other-national');await waitStatus(page,'11건 / 217건');
 await page.locator('#type').selectOption('national');await page.locator('#region').selectOption('경기도');
 assert.ok(await page.locator('.forest-row').count()>0);
 await page.locator('#query').fill('유명산');await waitStatus(page,'1건 / 217건');
 const item=page.locator('#list [data-id="national:101"]');await item.click();
 assert.equal(await page.locator('#detail-name').textContent(),'유명산 자연휴양림');
 assert.ok((await page.locator('#detail-fields').textContent()).includes('3000'));
 assert.equal(await item.getAttribute('aria-pressed'),'true');
 await page.screenshot({path:resolve(screens,'desktop-detail.png'),fullPage:true});
 await page.locator('#detail-close').click();
 const marker=page.locator('[data-marker="national:101"]');await marker.waitFor({state:'visible'});await marker.click();
 assert.equal(await page.locator('#detail-name').textContent(),'유명산 자연휴양림');
 await page.locator('#detail-close').click();
 // Clearing region resets the nationwide view. Focus a known record before applying bounds.
 await page.locator('#query').fill('');await page.locator('#type').selectOption('');await page.locator('#region').selectOption('');
 await item.click();await page.locator("#detail-close").click();
 await page.locator('#research').click();
 const areaCount=await page.locator('.forest-row').count();assert.ok(areaCount>=1&&areaCount<217, String(areaCount));
 await page.locator('#clear-area').click();await waitStatus(page,'217건 / 217건');
 // Resetting filters retains the focused view. Only explicit nationwide navigation zooms out.
 const beforeReset=await marker.boundingBox();
 assert.ok(beforeReset,'focused marker before reset');
 await page.locator('#clear').click();
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 const afterReset=await marker.boundingBox();
 assert.ok(afterReset && Math.abs(afterReset.x-beforeReset.x)<=1 && Math.abs(afterReset.y-beforeReset.y)<=1,'reset preserves marker position');
 await page.locator('#fit-nationwide').click();
 await page.locator('[data-marker="cluster"]').first().click();assert.ok(await page.locator('[data-marker]').count()>0);
 await page.locator('#toggle').click();assert.equal(await page.locator('#map-panel').isVisible(),false);
 await page.locator('#toggle').click();assert.equal(await page.locator('#list-panel').isVisible(),false);
 await page.locator('#toggle').click();assert.equal(await page.locator('#map-panel').isVisible(),true);
 // Explicit co-located national records remain selectable at the highest zoom.
 await page.locator('#query').fill('남해편백');await waitStatus(page,'2건 / 217건');
 await page.locator('#list .forest-row').first().click();await page.locator('#detail-close').click();
 for(let i=0;i<4;i++)await page.getByRole('button',{name:'지도 확대'}).click();
 await page.locator('[data-marker="cluster"][data-count="2"]').click();
 await page.locator('#group-detail').waitFor({state:'visible'});assert.equal(await page.locator('#group-list .forest-row').count(),2);
 await page.locator('#group-list .forest-row').last().click();assert.ok(await page.locator('#detail').isVisible());await page.locator('#detail-close').click();
 // Use a deterministic test coordinate, not the user's actual location.
 await page.locator('#clear').click();
 await page.locator('#locate').click();await waitStatus(page,'18건 / 217건');
 assert.equal(await page.locator('#sort').inputValue(),'distance');
 assert.equal(await page.locator('#radius').inputValue(),'50');
 assert.equal(await page.locator('#list .forest-row').first().getAttribute('data-id'),'national:101');
 assert.equal(await page.locator('[data-user-location]').count(),1);
 assert.match(await page.locator('#list .forest-row').first().textContent(),/0.0 km/);
 await page.screenshot({path:resolve(screens,'desktop-nearby.png'),fullPage:true});
 await page.locator('#radius').selectOption('30');
 assert.ok(await page.locator('#list .forest-row').count()<18);
 await page.locator('#clear-location').click();await waitStatus(page,'217건 / 217건');
 assert.equal(await page.locator('[data-user-location]').count(),0);
 await page.locator('#sort').selectOption('region');
 assert.match(await page.locator('#list .forest-row').first().textContent(),/강원/);
 await page.locator('#advanced summary').click();
 await page.locator('#stay').selectOption('yes');await waitStatus(page,'169건 / 217건');
 await page.locator('#facility').selectOption('camp');await waitStatus(page,'72건 / 217건');
 await page.locator('#facility-chips input[value=camp]').check();await waitStatus(page,'72건 / 217건');
 await page.locator('#stay').selectOption('unknown');await waitStatus(page,'0건 / 217건');
 await page.locator('#clear').click();await waitStatus(page,'217건 / 217건');
 await page.locator('#query').fill('유명산');await waitStatus(page,'1건 / 217건');
 await page.locator('#list [data-id="national:101"]').click();
 assert.equal(await page.locator('#detail-links a', {hasText:'숲나들e 일반예약'}).getAttribute('href'),'https://www.foresttrip.go.kr/rep/or/fcfsRsrvtMain.do?hmpgId=0101&menuId=001001');
 assert.ok(await page.locator('#detail-reservation a').isVisible());
 await page.locator('#compare-toggle').click();assert.equal(await page.locator('#compare-count').textContent(),'1');
 await page.locator('#favorite-toggle').click();
 assert.equal(await page.locator('#favorite-toggle').getAttribute('aria-pressed'),'true');
 await page.locator('#detail-close').click();
 await page.locator('#clear').click();await page.locator('#favorites-only').check();await waitStatus(page,'1건 / 217건');
 assert.match(await page.locator('#list .forest-row').textContent(),/즐겨찾기/);
 await page.locator('#favorites-only').uncheck();
 await page.locator('#clear').click();await page.locator('#list [data-id="national:102"]').click();
 await page.locator('#compare-toggle').click();await page.locator('#detail-close').click();
 await page.locator('#compare-open').click();assert.equal(await page.locator('#compare-table thead th').count(),3);
 assert.match(await page.locator('#compare-table').textContent(),/유명산/);assert.match(await page.locator('#compare-table').textContent(),/용대/);
 await page.screenshot({path:resolve(screens,'desktop-comparison.png'),fullPage:true});
 await page.locator('#compare-close').click();
 // Activate SW, then prove recovery from verified CacheStorage with the network disabled.
 await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await waitStatus(page,'217건 / 217건');
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);assert.equal(await page.locator('#compare-count').textContent(),'2');
 const cacheKeys=await page.evaluate(()=>caches.keys());
 assert.ok(cacheKeys.includes('huyang-verified-data-'+config.dataset.version));
 assert.equal(cacheKeys.filter(k=>k.startsWith('huyang-shell-')).length,1);
 await context.unroute(config.dataset.manifestUrl);await context.unroute(gzipUrl);await context.setOffline(true);
 await page.reload();await waitStatus(page,'217건 / 217건');assert.ok((await page.locator('#data-status').textContent()).includes('오프라인'));
 await page.locator('#favorites-only').check();await waitStatus(page,'1건 / 217건');
 assert.equal(await page.locator('#list .forest-row').getAttribute('data-id'),'national:101');
 await page.locator('#query').fill('유명산');await waitStatus(page,'1건 / 217건');
 await page.screenshot({path:resolve(screens,'offline-search.png'),fullPage:true});
 assert.deepEqual(errors,[]);
 const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:1,hasTouch:true,geolocation:geo,permissions:['geolocation']});
 await setup(mobile);const mp=await mobile.newPage();await mp.goto(origin);await waitStatus(mp,'217건 / 217건');
 assert.ok(await mp.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await mp.screenshot({path:resolve(screens,'mobile-map.png'),fullPage:true});
 await mp.locator('#region').selectOption('전남광주통합특별시');await waitStatus(mp,'21건 / 217건');
 await mp.locator('#query').fill('기찬');await waitStatus(mp,'1건 / 217건');
 await mp.locator('#list [data-id="standard:2ce65c1e65b1fa14a1a284a7"]').click();
 assert.equal(await mp.locator('#detail-name').textContent(),'기찬자연휴양림');
 assert.ok((await mp.locator('#detail-address').textContent()).includes('전라남도'));
 await mp.screenshot({path:resolve(screens,'mobile-detail.png'),fullPage:true});
 await mp.locator('#compare-toggle').click();await mp.locator('#detail-close').click();
 await mp.locator('#compare-open').click();assert.equal(await mp.locator('#compare-table thead th').count(),2);
 await mp.screenshot({path:resolve(screens,'mobile-comparison.png'),fullPage:true});await mp.locator('#compare-close').click();
 assert.ok(await mp.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await mp.locator('#clear').click();await mp.locator('#locate').click();await waitStatus(mp,'18건 / 217건');
 await mp.screenshot({path:resolve(screens,'mobile-nearby.png'),fullPage:true});
 await mp.locator('#clear-location').click();await mp.locator('#advanced summary').click();
 await mp.locator('#stay').selectOption('no');await waitStatus(mp,'13건 / 217건');
 assert.ok(await mp.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await mobile.close();
 const denied=await browser.newContext();
 await denied.addInitScript(()=>Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition(_ok,error){error({code:1});}}}));
 await setup(denied);const dp=await denied.newPage();await dp.goto(origin);await waitStatus(dp,'217건 / 217건');
 await dp.locator('#locate').click();assert.match(await dp.locator('#location-status').textContent(),/거부/);
 assert.equal(await dp.locator('#radius').isDisabled(),true);await waitStatus(dp,'217건 / 217건');await denied.close();
 console.log(JSON.stringify({verifiedCount:217,nationalRecords:49,publicRecords:139,privateRecords:18,otherNationalRecords:11,areaCount,cluster:true,colocatedGroup:true,detail:true,listSync:true,offline:true,mobile:true,nearby:18,stayYes:169,stayNo:13,stayCamp:72,favoritesOffline:true,comparison:true,multiFacility:true,reservation:true,locationDenied:true,canonicalRegions:14,unifiedJeonnamGwangju:21,cacheVersion:config.dataset.version,tiles:'intentionally blocked in automated tests (no external tile traffic)',errors}));
}finally{await browser.close();server.close();}
