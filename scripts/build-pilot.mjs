// Isolated preview with an immutable, content-verified library. No publish step.
import {readFile,writeFile,mkdir,rm,copyFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const lock=JSON.parse(await readFile('pilot/library.json','utf8'))
const lib=resolve(process.argv[2]||'.map-web')
const out=resolve('.pilot')
const bundle=new Map()
for(const [path,sha] of Object.entries(lock.files)){
  const bytes=await readFile(join(lib,path))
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
const html=await readFile('index.html','utf8')
await writeFile(join(out,'index.html'),html.replace('<html lang="ko">','<html lang="ko" data-pilot="'+lock.version+'">')
  .replace('width=device-width,initial-scale=1','width=device-width,initial-scale=1,viewport-fit=cover')
  .replace('</head>','<meta name="robots" content="noindex,nofollow"><link rel="stylesheet" href="./shared/ui.css"><link rel="stylesheet" href="./pilot.css"></head>'))
const files=[...assets,...bundle.keys(),'forest-pilot.mjs','forest-pilot-map.mjs','pilot.css']
await writeFile(join(out,'sw.js'),sw.replace(/const FILES=.*?;/,'const FILES='+JSON.stringify(files)+';'))
execFileSync(process.execPath,[resolve('scripts/build-shell.mjs')],{cwd:out,stdio:'inherit'})
console.log('Isolated pilot',lock.version,lock.commit,files.length,'assets')
