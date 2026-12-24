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

test('reject off-domain data, accept verified updates for the current dataset only',async()=>{
 const {refreshPhotos}=await import('../forest-photos.mjs')
 const f={forestId:'national:101',name:'유명산 자연휴양림'}
 const data={schema:1,collectedAt:'2099-01-01T00:00:00Z',dataset:'test',items:{[f.forestId]:[f.name,'0101',[['https://example.org/a.jpg','확인',0]]]}}
 const fetcher=async()=>new Response(JSON.stringify(data))
 assert.equal(await refreshPhotos('test',fetcher),false)
 data.items[f.forestId][2][0][0]='https://image.foresttrip.go.kr/frip/sample.jpg'
 assert.equal(await refreshPhotos('other',fetcher),false)
 assert.equal(await refreshPhotos('test',fetcher),true)
 assert.equal(forestPhotos(f)[0].label,'확인')
})
test('room cover keeps facility, room source and name isolation',()=>{
 const row={forestId:'standard:041904ae94d8959245ff68c9',name:'옥전자연휴양림'}
 const [p]=forestPhotos(row)
 assert.match(p.source,/selectFcltsArmpDtlView.*goodsId=G/)
 assert.match(p.label,/객실 (외부|내부) · ./)
 assert.deepEqual(forestPhotos({...row,name:'다른 휴양림'}),[])
})
test('supplementary camping photo requires matching site ID and name',()=>{
 const row={forestId:'standard:2d331fea27a0bb1d037aae7e',name:'유치자연휴양림'}
 const [photo]=forestPhotos(row)
 assert.equal(new URL(photo.source).searchParams.get('c_no'),'2521')
 assert.deepEqual(forestPhotos({...row,name:'다른 휴양림'}),[])
})
