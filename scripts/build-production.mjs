// Promote the verified shared UI to production; keep the service's live dataset and public Client ID.
import {readFile,writeFile,rm,cp} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {sdkUrl} from '../forest-map.mjs';
const out=resolve('.production'),key=(process.env.HUYANG_NAVER_CLIENT_ID||'').trim();
if(!key)throw Error('HUYANG_NAVER_CLIENT_ID repository variable is required');
sdkUrl(key);
// Reuse the exact, manifest-verified pilot build; never publish the preview/noindex output as-is.
execFileSync(process.execPath,[resolve('scripts/build-pilot.mjs'),process.argv[2]||'.map-web'],{stdio:'inherit'});
await rm(out,{recursive:true,force:true});
await cp(resolve('.pilot'),out,{recursive:true});
const htmlPath=join(out,'index.html');
const html=await readFile(htmlPath,'utf8');
assert.ok(html.includes('data-pilot="0.4.29"')&&html.includes('<meta name="robots" content="noindex,nofollow">'),'Expected verified pilot markup');
await writeFile(htmlPath,html.replace('<meta name="robots" content="noindex,nofollow">',''));
const path=join(out,'forest-config.mjs');let config=await readFile(path,'utf8');
if(!config.includes("naverMapKey: ''")||!config.includes('ec0718a19124d377a99c5f77874a9839313741d1'))throw Error('Unexpected source configuration');
config=config.replace("naverMapKey: ''",'naverMapKey: '+JSON.stringify(key)).replace('ec0718a19124d377a99c5f77874a9839313741d1','main').replace('dataset: {','dataset: {\n    latest: true,');
await writeFile(path,config);await writeFile(join(out,'.nojekyll'),'');
execFileSync(process.execPath,[resolve('scripts/build-shell.mjs')],{cwd:out,stdio:'inherit'});
execFileSync(process.execPath,[resolve('scripts/check-production.mjs')],{stdio:'inherit'});
console.log('Production shared UI built with verified v0.4.29 assets and latest main data source.');
