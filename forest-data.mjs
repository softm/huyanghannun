const CACHE_PREFIX = 'huyang-verified-data-';
const SHA = /^[a-f0-9]{64}$/;
const gzipPath = /^versions\/([a-f0-9]{64})\/forests\.json\.gz$/;
export function validateManifest(m, pin) {
  const f=m?.files?.forests;
  if(m?.schemaVersion!==1 || !SHA.test(m.dataVersion) || !Number.isInteger(m.forestCount) ||
     m.forestCount<1 || !f || gzipPath.exec(f.path)?.[1]!==m.dataVersion || f.sha256!==m.dataVersion ||
     !Number.isInteger(f.compressedBytes) || f.compressedBytes<1 ||
     !Number.isInteger(f.uncompressedBytes) || f.uncompressedBytes<1 ||
     !Number.isFinite(Date.parse(m.generatedAt)) ||
     (pin?.latest===true ? (m.forestCount<150 || m.forestCount>10000) : ((pin?.version && m.dataVersion!==pin.version) || (pin?.count && m.forestCount!==pin.count))))
    throw Error('데이터 manifest 검증 실패');
  return m;
}
export function validateRows(rows, count) {
  if(!Array.isArray(rows)||rows.length!==count)throw Error('데이터 건수 불일치');
  const ids=new Set();
  for(const r of rows){
    if(!r || typeof r.forestId!=='string'||!r.forestId.trim()||ids.has(r.forestId) ||
       typeof r.name!=='string'||!r.name.trim()||typeof r.region!=='string'||!r.region.trim()||
       !Number.isFinite(r.latitude)||r.latitude<33||r.latitude>39||
       !Number.isFinite(r.longitude)||r.longitude<124||r.longitude>132)
      throw Error('휴양림 데이터 형식 오류');
    ids.add(r.forestId);
  }
  return rows;
}
export async function decodeGzip(bytes, sha256, sizes={}) {
  if(sizes.compressedBytes && bytes.byteLength!==sizes.compressedBytes)throw Error('압축 데이터 크기 불일치');
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==sha256)throw Error('데이터 무결성 오류');
  const decoded=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  if(sizes.uncompressedBytes && decoded.byteLength!==sizes.uncompressedBytes)throw Error('원본 데이터 크기 불일치');
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decoded));
}
async function get(url,fetcher) {
  let response;
  try {response=await fetcher(url,{cache:'no-cache',credentials:'omit',signal:AbortSignal.timeout(15000)});}
  catch(e){throw new NetworkError('데이터 연결 실패',{cause:e});}
  if(!response.ok)throw new NetworkError('데이터 다운로드 실패 ('+response.status+')');
  return response;
}
class NetworkError extends Error {}
async function readPair(manifestResponse,readGzip,pin) {
  const manifest=validateManifest(await manifestResponse.json(),pin);
  const url=new URL(manifest.files.forests.path,pin.manifestUrl).href;
  const response=await readGzip(url);
  const bytes=await response.arrayBuffer();
  const rows=validateRows(await decodeGzip(bytes,manifest.dataVersion,manifest.files.forests),manifest.forestCount);
  return {rows,manifest,bytes,url};
}
export async function loadSnapshot(pin,{fetcher=fetch,cacheStorage=globalThis.caches}={}) {
  if(!pin?.manifestUrl||!SHA.test(pin.version)||!Number.isInteger(pin.count))throw Error('데이터 설정 오류');
  const cacheName=CACHE_PREFIX+(pin.latest===true?'latest-main':pin.version);
  let result;
  try{
    result=await readPair(await get(pin.manifestUrl,fetcher),url=>get(url,fetcher),pin);
  }catch(e){
    // Corruption or schema mismatch is never silently replaced with stale data.
    if(!(e instanceof NetworkError)||!cacheStorage)throw e;
    const cache=await cacheStorage.open(cacheName);
    const response=await cache.match(pin.manifestUrl);
    if(!response)throw e;
    result=await readPair(response,async url=>{
      const saved=await cache.match(url);if(!saved)throw e;return saved;
    },pin);
    return {rows:result.rows,manifest:result.manifest,offline:true};
  }
  // Save only after both manifest and bytes have been fully verified. Reverify on offline reads.
  if(cacheStorage)try{
    const cache=await cacheStorage.open(cacheName);
    await cache.put(result.url,new Response(result.bytes));
    await cache.put(pin.manifestUrl,new Response(JSON.stringify(result.manifest),{headers:{'Content-Type':'application/json'}}));
    // Retain earlier verified snapshots for older tabs / rollback; shell version is separate.
  }catch(e){console.warn('검증 데이터 오프라인 저장 실패',e);}
  return {rows:result.rows,manifest:result.manifest,offline:false};
}
// Preserve explicit API consumer for future configured Worker, but the pinned snapshot is the default.
export async function loadForests(base){const root=new URL(base,location.href);const res=await get(new URL('api/forests',root),fetch);const data=await res.json();validateRows(data.rows,data.count);return data;}
export async function loadGzip(url,sha256){return decodeGzip(await (await get(url,fetch)).arrayBuffer(),sha256);}
