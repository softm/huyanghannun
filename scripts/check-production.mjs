// Prevent accidentally publishing the legacy or noindex preview shell.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {execFileSync} from 'node:child_process';
const out=resolve('.production');
const privacy=await readFile(join(out,'privacy.html'),'utf8');
assert.equal(privacy,await readFile('privacy.html','utf8'),'Published privacy policy must match source');
assert.match(privacy,/<h1>휴양림한눈 개인정보처리방침<\/h1>/);
assert.match(privacy,/<section id="delete">/,'Missing account/data deletion target');
assert.match(privacy,/href="mailto:softmnet@gmail.com\?subject=/,'Missing deletion request contact');
const lock=JSON.parse(await readFile('pilot/library.json','utf8'));
const html=await readFile(join(out,'index.html'),'utf8');
assert.ok(html.includes('data-pilot="'+lock.version+'"'));
assert.ok(html.includes('./shared/ui.css')&&html.includes('./pilot.css'));
assert.ok(!/noindex|nofollow/i.test(html),'Preview robots directive must not reach production');
const sw=await readFile(join(out,'sw.js'),'utf8');
const cached=JSON.parse(sw.match(/const FILES=(\[[^\]]+\]);/)[1].replaceAll("'",'"'));
for(const [path,hash] of Object.entries(lock.sha256)){
  if(path==='package.json')continue;
  const asset='shared/'+path.slice(4),bytes=await readFile(join(out,asset));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,asset);
  assert.equal(bytes.length,lock.bytes[path],asset);
  assert.ok(cached.includes(asset),'Missing offline asset '+asset);
}
for(const asset of ['forest-pilot.mjs','forest-pilot-map.mjs','pilot.css']){
  assert.deepEqual(await readFile(join(out,asset)),await readFile(join('pilot',asset)));
  assert.ok(cached.includes(asset));
}
const {config}=await import('../.production/forest-config.mjs');
assert.equal(config.dataset.latest,true);
assert.match(config.dataset.manifestUrl,/huyanghannun-worker\/main\/data\/manifest\.json$/);
assert.ok(config.naverMapKey);
execFileSync(process.execPath,[resolve('scripts/build-shell.mjs'),'--check'],{cwd:out,stdio:'inherit'});
console.log('Production contract OK: '+lock.tag+', '+cached.length+' offline assets, indexable shell, latest dataset.');
