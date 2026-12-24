import {mkdir,writeFile,readFile} from 'node:fs/promises';
import path from 'node:path';
import {config} from '../forest-config.mjs';
import {loadSnapshot} from '../forest-data.mjs';
import assert from 'node:assert/strict';
import {categoryCounts,nationalCode,regionOptions,normalizedRegion} from '../forest-state.mjs';
const dest=process.argv[2]||'.snapshot';
const fixture=process.env.SNAPSHOT_FIXTURE;
const pin=config.dataset;
let captured={};
const fetcher=async url=>{
  let res;
  if(fixture){const name=url.endsWith('manifest.json')?'manifest.json':'forests.json.gz';res=new Response(await readFile(path.join(fixture,name)));}
  else res=await fetch(url,{signal:AbortSignal.timeout(30000)});
  if(res.ok){const key=url.endsWith('manifest.json')?'manifest.json':'forests.json.gz';captured[key]=Buffer.from(await res.clone().arrayBuffer());}
  return res;
};
const {rows,manifest}=await loadSnapshot(pin,{fetcher,cacheStorage:null});
const counts=categoryCounts(rows), regions=Object.fromEntries(regionOptions(rows));
assert.deepEqual(counts,{national:49,public:139,private:18,'other-national':11,unknown:0});
assert.equal(new Set(rows.map(nationalCode).filter(Boolean)).size,48);
assert.equal(Object.keys(regions).length,14);
assert.equal(regions['전남광주통합특별시'],21);
assert.ok(rows.every(r=>r.region===normalizedRegion(r.region)));
await mkdir(dest,{recursive:true});
for(const [file,bytes] of Object.entries(captured))await writeFile(path.join(dest,file),bytes);
console.log(JSON.stringify({count:rows.length,sha256:manifest.dataVersion,manifestUrl:pin.manifestUrl,fixture:!!fixture,counts,regions}));

// Check the gallery against the locked dataset, independent of the latest live snapshot.
const {forestPhotos}=await import('../forest-photos.mjs');
const {catalogFor}=await import('../forest-rooms.mjs');
const roomSites=new Set(),roomUrls=new Set(),supplemented=new Set(),original=new Set()
const mapped=rows.filter(r=>forestPhotos(r).length),urls=new Set(),codes=new Set();
const added=new Set(),linked=new Set()
const trustedPairs=new Set([
  "camping.junggu.ulsan.kr camping.junggu.ulsan.kr",
  "tong.visitkorea.or.kr english.visitkorea.or.kr",
  "tourjp.mokpo.go.kr tourjp.mokpo.go.kr",
  "image.foresttrip.go.kr www.foresttrip.go.kr",
  "www.chungbuk.go.kr www.chungbuk.go.kr",
  "www.guc.or.kr www.guc.or.kr",
  "seogwipo.go.kr seogwipo.go.kr",
  "forest.asanfmc.or.kr forest.asanfmc.or.kr",
  "gwangyang.go.kr gwangyang.go.kr",
  "www.hampyeong.go.kr www.hampyeong.go.kr",
  "gocamping.or.kr gocamping.or.kr",
  "www.fes-artvalley.com www.fes-artvalley.com",
  "tour.muju.go.kr tour.muju.go.kr",
  "www.imsil.go.kr www.imsil.go.kr",
  "www.welchon.com www.welchon.com",
  "www.gocamping.or.kr www.gocamping.or.kr",
  "access.visitkorea.or.kr access.visitkorea.or.kr"
])
for(const r of mapped){
  const photos=forestPhotos(r);
  assert.equal(new Set(photos.map(p=>p.url)).size,photos.length);
  for(const p of photos){
    const src=new URL(p.source),code=src.searchParams.get('hmpgId');
    if(p.linkedId){
      const base=rows.find(v=>v.forestId===p.linkedId)
      assert.ok(base.address && base.address===r.address)
      assert.ok(forestPhotos(base).some(v=>v.url===p.url && v.source===p.source))
      linked.add(r.forestId)
      continue
    }
    if(p.officialCover){
      const image=new URL(p.url)
      assert.equal(src.protocol,'https:')
      assert.equal(image.protocol,'https:')
      assert.ok(p.label.trim() && trustedPairs.has(image.host+' '+src.host))
      added.add(r.forestId)
      continue
    }
    assert.equal(src.origin,'https://www.foresttrip.go.kr');
    assert.equal(new URL(p.url).origin,'https://image.foresttrip.go.kr');
    assert.ok(p.label.trim());
    if(src.searchParams.has('goodsId')){
      const site=src.searchParams.get('insttId')
      assert.equal(src.pathname,'/pot/rm/fa/selectFcltsArmpDtlView.do')
      assert.equal(site,new URL(catalogFor(r).source).searchParams.get('hmpgId'))
      assert.ok(src.searchParams.get('goodsId').startsWith('G'+site))
      assert.match(new URL(p.url).pathname,/^\/ino\/(goods|null)\//)
      roomSites.add(site);roomUrls.add(p.url);supplemented.add(r.forestId)
      continue
    }
    original.add(r.forestId)
    if(nationalCode(r))assert.equal(code,String(nationalCode(r)).padStart(4,'0'));
    else assert.equal(code,new URL(r.officialUrl).searchParams.get('hmpgId'));
    urls.add(p.url);codes.add(code);
  }
}
assert.deepEqual([original.size,codes.size,urls.size],[122,111,546]);
assert.deepEqual([supplemented.size,roomSites.size,roomUrls.size],[28,25,75])
assert.deepEqual([added.size,linked.size,mapped.length],[59,4,211])
assert.ok(mapped.every(r=>forestPhotos(r).some(p=>!p.label.includes('배치도'))))
console.log('Official gallery verified',mapped.length,codes.size,urls.size);
