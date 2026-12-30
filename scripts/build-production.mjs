import {schema} from './seo-library.mjs';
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
// Play policy URLs must be published even though they are not offline app-shell assets.
await cp(resolve('privacy.html'),join(out,'privacy.html'));
const htmlPath=join(out,'index.html');
const html=await readFile(htmlPath,'utf8');
assert.ok(html.includes('data-pilot="0.4.63"')&&html.includes('<meta name="robots" content="noindex,nofollow">'),'Expected verified pilot markup');
const base='https://huyanghannun.softm.net/';
const head='<link rel="canonical" href="'+base+'"><meta property="og:url" content="'+base+'">'+
  '<meta property="og:type" content="website"><meta property="og:title" content="휴양림한눈 | 전국 자연휴양림 지도">'+
  '<meta property="og:description" content="전국 자연휴양림 위치, 주소, 숙박 시설을 지역별로 비교하세요.">'+
  schema({'@type':'WebApplication',name:'휴양림한눈',url:base,inLanguage:'ko',applicationCategory:'TravelApplication'});
await writeFile(htmlPath,html.replace('<meta name="robots" content="noindex,nofollow">',head)
  .replace('</body>','<noscript><a href="./region/">지역별 자연휴양림</a> · <a href="./guide/">이용 FAQ</a></noscript></body>'));
const path=join(out,'forest-config.mjs');let config=await readFile(path,'utf8');
if(!config.includes("naverMapKey: ''")||!config.includes('ec0718a19124d377a99c5f77874a9839313741d1'))throw Error('Unexpected source configuration');
config=config.replace("naverMapKey: ''",'naverMapKey: '+JSON.stringify(key)).replace('ec0718a19124d377a99c5f77874a9839313741d1','main').replace('dataset: {','dataset: {\n    latest: true,');
await writeFile(path,config);await writeFile(join(out,'.nojekyll'),'');
execFileSync(process.execPath,[resolve('scripts/build-shell.mjs')],{cwd:out,stdio:'inherit'});
execFileSync(process.execPath,[resolve('scripts/check-production.mjs')],{stdio:'inherit'});
console.log('Production shared UI built with verified v0.4.63 assets and latest main data source.');
