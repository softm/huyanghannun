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
const mapped=rows.filter(r=>forestPhotos(r).length),urls=new Set(),codes=new Set();
for(const r of mapped){
  const photos=forestPhotos(r);
  assert.equal(new Set(photos.map(p=>p.url)).size,photos.length);
  for(const p of photos){
    const src=new URL(p.source),code=src.searchParams.get('hmpgId');
    assert.equal(src.origin,'https://www.foresttrip.go.kr');
    assert.equal(new URL(p.url).origin,'https://image.foresttrip.go.kr');
    assert.ok(p.label.trim());
    if(nationalCode(r))assert.equal(code,String(nationalCode(r)).padStart(4,'0'));
    else assert.equal(code,new URL(r.officialUrl).searchParams.get('hmpgId'));
    urls.add(p.url);codes.add(code);
  }
}
assert.deepEqual([mapped.length,codes.size,urls.size],[118,107,209]);
console.log('Official gallery verified',mapped.length,codes.size,urls.size);
