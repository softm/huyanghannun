import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const sw=await readFile('sw.js','utf8');
const files=JSON.parse(sw.match(/const FILES=(\[[^\]]+\]);/)[1].replace(/'/g,'"')).filter(f=>f!=='./');
const hash=createHash('sha256');
for(const f of files){hash.update(f);hash.update(await readFile(f));}
// Changes to the cache implementation also invalidate the revision.
hash.update(sw.replace(/const CACHE='huyang-shell-[^']+'/, "const CACHE='huyang-shell-VERSION'"));
const revision=hash.digest('hex').slice(0,16);
const next=sw.replace(/const CACHE='huyang-shell-[^']+'/, "const CACHE='huyang-shell-"+revision+"'");
if(process.argv.includes('--check')){if(next!==sw)throw Error('PWA shell revision must be regenerated');}
else if(next!==sw)await writeFile('sw.js',next);
console.log(revision);
