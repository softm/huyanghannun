import {test} from 'node:test'
import assert from 'node:assert/strict'
import {forestPhotos} from '../forest-photos.mjs'
test('gallery matches stable ID and exact source name',()=>{
 const forest={forestId:'national:101',name:'유명산 자연휴양림'}
 assert.ok(forestPhotos(forest).length)
 for(const row of [{...forest,name:'다른 시설'}, {forestId:'__proto__'},null])assert.deepEqual(forestPhotos(row),[])
})
test('room captions point to the correct official gallery',()=>{
 const photos=forestPhotos({forestId:'standard:ea70780a26cc34c06e1075e5',name:'대야산자연휴양림'})
 assert.ok(photos.some(p=>p.label.includes('601호')))
 for(const p of photos){
   assert.equal(new URL(p.url).origin,'https://image.foresttrip.go.kr')
   assert.equal(new URL(p.source).searchParams.get('hmpgId'),'0245')
 }
})
