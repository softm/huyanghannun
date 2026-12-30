// Isolated preview with an immutable, content-verified library. No publish step.
import {readFile,writeFile,mkdir,rm,copyFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve,join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const lock=JSON.parse(await readFile('pilot/library.json','utf8'))
const lib=resolve(process.argv[2]||'.map-web')
const out=resolve('.pilot')
const release=JSON.parse(await readFile(join(lib,'release',lock.version+'.json'),'utf8'))
assert.equal(release.version,lock.version,'Release version mismatch')
assert.equal(lock.tag,'v'+lock.version,'Release tag mismatch')
const paths=Object.keys(release.files).sort()
assert.deepEqual(Object.keys(lock.files).sort(),paths,'Release file inventory mismatch')
assert.deepEqual(Object.keys(lock.sha256).sort(),paths,'Release SHA-256 inventory mismatch')
assert.deepEqual(Object.keys(lock.bytes).sort(),paths,'Release byte inventory mismatch')
const bundle=new Map()
for(const [path,sha] of Object.entries(lock.files)){
  const expected=release.files[path]
  assert.equal(sha,expected.gitBlob,'Release Git blob mismatch: '+path)
  assert.equal(lock.sha256[path],expected.sha256,'Release SHA-256 lock mismatch: '+path)
  assert.equal(lock.bytes[path],expected.bytes,'Release byte lock mismatch: '+path)
  const bytes=await readFile(join(lib,path))
  assert.equal(bytes.length,expected.bytes,'Library byte length mismatch: '+path)
  const actual=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')
  assert.equal(actual,sha,'Library mismatch: '+path)
  assert.equal(createHash('sha256').update(bytes).digest('hex'),lock.sha256[path],'Library SHA-256 mismatch: '+path)
  if(path==='package.json')assert.equal(JSON.parse(bytes).version,lock.version)
  else bundle.set('shared/'+path.slice(4),bytes)
}
await rm(out,{recursive:true,force:true})
await mkdir(join(out,'shared'),{recursive:true})
const sw=await readFile('sw.js','utf8')
const assets=JSON.parse(sw.match(/const FILES=(\[[^\]]+\]);/)[1].replaceAll("'",'"'))
for(const path of assets)if(path!=='./')await copyFile(path,join(out,path))
for(const [path,bytes] of bundle)await writeFile(join(out,path),bytes)
for(const path of ['forest-pilot.mjs','forest-pilot-map.mjs','pilot.css'])await copyFile('pilot/'+path,join(out,path))
const {mapStartupHTML}=await import(pathToFileURL(join(out,'shared/startup.mjs')))
const startup=mapStartupHTML({title:'휴양림한눈',icon:'./icon.svg',message:'전국 휴양림과 객실 정보를 불러오고 있어요'})
const html=(await readFile('index.html','utf8')).replace('<body>','<body>'+startup)
  .replace('</head>', '<script type="module">import {watchShellUpdates} from "./shared/shell-update.mjs";watchShellUpdates(window)</script></head>')
assert.ok(html.includes(startup),'Missing startup markup')
await writeFile(join(out,'index.html'),html.replace('<html lang="ko">','<html lang="ko" data-pilot="'+lock.version+'">')
  .replace('width=device-width,initial-scale=1','width=device-width,initial-scale=1,viewport-fit=cover')
  .replace('</head>','<meta name="robots" content="noindex,nofollow"><link rel="stylesheet" href="./shared/ui.css"><link rel="stylesheet" href="./pilot.css"></head>'))
const files=[...assets,...bundle.keys(),'forest-pilot.mjs','forest-pilot-map.mjs','pilot.css']
await writeFile(join(out,'sw.js'),sw.replace(/const FILES=.*?;/,'const FILES='+JSON.stringify(files)+';'))
execFileSync(process.execPath,[resolve('scripts/build-shell.mjs')],{cwd:out,stdio:'inherit'})
console.log('Isolated pilot',lock.tag,lock.commit,Object.keys(lock.files).length+'/'+paths.length,'runtime files verified (bytes, SHA-256, Git blob);',files.length,'assets')

// Only the alternate entry loads the pinned entity views.
import {buildEntityRoute} from './entity/route.mjs'
await copyFile('pilot/entity-profile.mjs',join(out,'entity-profile.mjs'))
await buildEntityRoute(out,'#287342','https://huyanghannun.softm.net/')
