// Isolated static preview only. No deployment, production files or Worker changes.
import {readFile,writeFile,mkdir,rm,copyFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {sdkUrl} from '../forest-map.mjs';
const out=resolve('.preview');
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
const sw=await readFile('sw.js','utf8');
const files=JSON.parse(sw.match(/const FILES=(\[[^\]]+\]);/)[1].replace(/'/g,'"')).filter(f=>f!=='./');
for(const file of [...files,'sw.js'])await copyFile(file,join(out,file));
let html=await readFile(join(out,'index.html'),'utf8');
html=html.replace('<head>','<head>\n<meta name="robots" content="noindex,nofollow">').replace('<body>','<body>\n<div class="preview-banner" role="status">개발용 Preview · 운영 서비스 아님</div>');
await writeFile(join(out,'index.html'),html);
const key=(process.env.HUYANG_NAVER_CLIENT_ID||'').trim();
if(key){sdkUrl(key);const file=join(out,'forest-config.mjs');const config=await readFile(file,'utf8');if(!config.includes("naverMapKey: ''"))throw Error('Unexpected stored key');await writeFile(file,config.replace("naverMapKey: ''",'naverMapKey: '+JSON.stringify(key)));}
await writeFile(join(out,'robots.txt'),'User-agent: *\nDisallow: /\n');
const result=spawnSync(process.execPath,[resolve('scripts/build-shell.mjs')],{cwd:out,stdio:'inherit'});
if(result.status!==0)throw Error('Preview PWA revision failed');
console.log('Preview build complete: '+files.length+' shell files; '+(key?'Naver configured for allowlisted origin':'OSM fallback (no preview ID supplied)'));
