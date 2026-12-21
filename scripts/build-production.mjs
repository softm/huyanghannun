// Build only the production shell; public map client ID supplied at build time, never committed.
import {readFile,writeFile,mkdir,rm,copyFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {sdkUrl} from '../forest-map.mjs';
const out=resolve('.production'),key=(process.env.HUYANG_NAVER_CLIENT_ID||'').trim();
if(!key)throw Error('HUYANG_NAVER_CLIENT_ID repository variable is required');
sdkUrl(key);
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
const sw=await readFile('sw.js','utf8');
const files=JSON.parse(sw.match(/const FILES=(\[[^\]]+\]);/)[1].replace(/'/g,'"')).filter(f=>f!=='./');
for(const file of [...files,'sw.js'])await copyFile(file,join(out,file));
const path=join(out,'forest-config.mjs');let config=await readFile(path,'utf8');
if(!config.includes("naverMapKey: ''")||!config.includes('ec0718a19124d377a99c5f77874a9839313741d1'))throw Error('Unexpected source configuration');
config=config.replace("naverMapKey: ''",'naverMapKey: '+JSON.stringify(key)).replace('ec0718a19124d377a99c5f77874a9839313741d1','main').replace('dataset: {','dataset: {\n    latest: true,');
await writeFile(path,config);await writeFile(join(out,'.nojekyll'),'');
const result=spawnSync(process.execPath,[resolve('scripts/build-shell.mjs')],{cwd:out,stdio:'inherit'});
if(result.status!==0)throw Error('Production PWA revision failed');
console.log('Production shell built with public Naver map ID and validated latest main data source.');
