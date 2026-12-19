import {mkdir,writeFile,readFile} from 'node:fs/promises';
import path from 'node:path';
import {config} from '../forest-config.mjs';
import {loadSnapshot} from '../forest-data.mjs';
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
await mkdir(dest,{recursive:true});
for(const [file,bytes] of Object.entries(captured))await writeFile(path.join(dest,file),bytes);
console.log(JSON.stringify({count:rows.length,sha256:manifest.dataVersion,manifestUrl:pin.manifestUrl,fixture:!!fixture}));
