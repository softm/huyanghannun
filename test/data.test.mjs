import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';import {gzipSync} from 'node:zlib';
import {validateManifest,validateRows,loadSnapshot} from '../forest-data.mjs';
const rows=[{forestId:'national:101',name:'유명산',region:'경기도',latitude:37,longitude:127}];
const gz=gzipSync(JSON.stringify(rows)),sha=createHash('sha256').update(gz).digest('hex');
const pin={manifestUrl:'https://example.test/data/manifest.json',version:sha,count:1};
const m={schemaVersion:1,dataVersion:sha,forestCount:1,generatedAt:'2026-12-19T00:00:00Z',files:{forests:{path:'versions/'+sha+'/forests.json.gz',sha256:sha,compressedBytes:gz.length,uncompressedBytes:Buffer.byteLength(JSON.stringify(rows))}}};
function fetcher(manifest=m,bytes=gz){return async url=>url===pin.manifestUrl?Response.json(manifest):new Response(bytes);}
function memoryCache(){const entries=new Map();return {entries,async open(){return {async put(k,v){entries.set(String(k),v.clone());},async match(k){return entries.get(String(k))?.clone();}}}};}
test('pinned manifest and GZIP validate and return accurate count',async()=>{const result=await loadSnapshot(pin,{fetcher:fetcher(),cacheStorage:null});assert.deepEqual(result.rows,rows);assert.equal(result.offline,false);});
test('manifest invalid version, traversal, count, size rejected',()=>{
 for(const altered of [{...m,dataVersion:'bad'},{...m,forestCount:2},{...m,files:{forests:{...m.files.forests,path:'../bad.gz'}}},{...m,files:{forests:{...m.files.forests,compressedBytes:0}}}])assert.throws(()=>validateManifest(altered,pin));
});
test('row duplicate, invalid coordinate or wrong count fail',()=>{
 assert.throws(()=>validateRows([rows[0],rows[0]],2));assert.throws(()=>validateRows([{...rows[0],latitude:127}],1));assert.throws(()=>validateRows(rows,2));
});
test('corrupted compressed bytes reject without caching',async()=>{const b=Buffer.from(gz);b[5]^=1;const cache=memoryCache();await assert.rejects(()=>loadSnapshot(pin,{fetcher:fetcher(m,b),cacheStorage:cache}),/무결성/);assert.equal(cache.entries.size,0);});
test('verified snapshot cache on offline; integrity error never masked',async()=>{
 const cache=memoryCache();await loadSnapshot(pin,{fetcher:fetcher(),cacheStorage:cache});assert.equal(cache.entries.size,2);
 const cached=await loadSnapshot(pin,{fetcher:async()=>{throw Error('offline')},cacheStorage:cache});assert.equal(cached.offline,true);assert.deepEqual(cached.rows,rows);
 const b=Buffer.from(gz);b[5]^=1;await assert.rejects(()=>loadSnapshot(pin,{fetcher:fetcher(m,b),cacheStorage:cache}),/무결성/);
});
test('tampered offline cached bytes are rejected',async()=>{
 const cache=memoryCache();await loadSnapshot(pin,{fetcher:fetcher(),cacheStorage:cache});const key=new URL(m.files.forests.path,pin.manifestUrl).href;
 cache.entries.set(key,new Response(Buffer.alloc(gz.length)));await assert.rejects(()=>loadSnapshot(pin,{fetcher:async()=>{throw Error('offline')},cacheStorage:cache}),/무결성/);
});
test('new snapshot never falls back to a different verified version',async()=>{
 const caches=new Map();
 const storage={async open(name){if(!caches.has(name))caches.set(name,memoryCache());return caches.get(name).open();}};
 await loadSnapshot(pin,{fetcher:fetcher(),cacheStorage:storage});
 const changedRows=[{...rows[0],region:'전남광주통합특별시'}];
 const changedBytes=gzipSync(JSON.stringify(changedRows)),version=createHash('sha256').update(changedBytes).digest('hex');
 const changedPin={...pin,version}, changedManifest={...m,dataVersion:version,files:{forests:{path:'versions/'+version+'/forests.json.gz',sha256:version,compressedBytes:changedBytes.length,uncompressedBytes:Buffer.byteLength(JSON.stringify(changedRows))}}};
 const offline=async()=>{throw Error('offline')};
 await assert.rejects(()=>loadSnapshot(changedPin,{fetcher:offline,cacheStorage:storage}),/연결 실패/);
 await loadSnapshot(changedPin,{fetcher:fetcher(changedManifest,changedBytes),cacheStorage:storage});
 assert.deepEqual((await loadSnapshot(changedPin,{fetcher:offline,cacheStorage:storage})).rows,changedRows);
 assert.deepEqual((await loadSnapshot(pin,{fetcher:offline,cacheStorage:storage})).rows,rows);
 assert.equal(caches.size,2);
});

test('production latest source accepts a new validated version and keeps verified offline snapshot',async()=>{
 const live={...pin,latest:true}, cache=memoryCache();
 const make=(count)=>{const items=Array.from({length:count},(_,i)=>({...rows[0],forestId:'standard:'+i}));const bytes=gzipSync(JSON.stringify(items)),version=createHash('sha256').update(bytes).digest('hex');return {items,bytes,manifest:{...m,forestCount:count,dataVersion:version,files:{forests:{path:'versions/'+version+'/forests.json.gz',sha256:version,compressedBytes:bytes.length,uncompressedBytes:Buffer.byteLength(JSON.stringify(items))}}}}};
 const a=make(217),b=make(218);
 await loadSnapshot(live,{fetcher:fetcher(a.manifest,a.bytes),cacheStorage:cache});
 const latest=await loadSnapshot(live,{fetcher:fetcher(b.manifest,b.bytes),cacheStorage:cache});assert.equal(latest.rows.length,218);
 const saved=await loadSnapshot(live,{fetcher:async()=>{throw Error('offline')},cacheStorage:cache});assert.equal(saved.offline,true);assert.equal(saved.rows.length,218);
 await assert.rejects(()=>loadSnapshot(live,{fetcher:fetcher(m,gz),cacheStorage:cache}),/manifest/);
});
