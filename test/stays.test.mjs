import test from 'node:test'
import assert from 'node:assert/strict'
import {findRooms,roomMetricFor} from '../forest-rooms.mjs'
const rows=[['A',4,[50000,80000,90000,95000]],['B',5,[40000,60000,70000,75000]],['C',6,[null,null,null,null]]].map(([name,max,fees])=>({name,max,fees,kind:name==='A'?'연립동':'휴양관',forest:{name:'가 평',address:'경기'}}))
const search=o=>findRooms(rows,{season:0,...o}).map(r=>r.name)
test('inclusive maximum occupancy and per-night limit, ascending rates',()=>{
 assert.deepEqual(search({people:4,budget:50000}),['B','A'])
 assert.deepEqual(search({people:5,budget:50000}),['B'])
 assert.deepEqual(search({people:6,budget:50000}),[])
})
test('type, keyword and rate period, no assumed zero rate',()=>{
 assert.deepEqual(search({keyword:'가평',kind:'휴양관'}),['B','C'])
 assert.deepEqual(search({season:3,budget:74999}),[])
 assert.deepEqual(search({season:3,budget:75000}),['B'])
})

import {loadFavorites,saveFavorites} from '../forest-discovery.mjs'
test('room stars persist separately from facility stars',()=>{
 const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
 const key='huyang:favorite-rooms:v1'
 saveFavorites(store,new Set(['national:101']))
 saveFavorites(store,new Set(['0101-G1','0101-G2']),key)
 assert.deepEqual([...loadFavorites(store,key)],['0101-G1','0101-G2'])
 assert.deepEqual([...loadFavorites(store)],['national:101'])
 assert.equal(saveFavorites(null,new Set(),key),false)
})
test('grouped marker respects submitted season, unique matches, unknown rates and reset',()=>{
 const items=rows.map((r,i)=>({...r,id:r.name,forest:{forestId:'f'+i}}))
 const metric=roomMetricFor([...items,items[0]],3)
 assert.equal(metric(['f0','f1','f2','f0']).count,'3실')
 assert.equal(metric(['f0','f1','f2']).value,'75,000원~')
 assert.equal(metric(['f0']).value,'95,000원~')
 assert.equal(metric(['f2']).value,'요금 미확인')
 assert.equal(metric([]),null)
})
test('marker only shows an image from a cheapest matching room',()=>{
 const items=rows.map((r,i)=>({...r,id:r.name,image:i===0?'A.jpg':null,forest:{forestId:'f'}}))
 assert.equal(roomMetricFor(items,0)(['f']).image,null)
 assert.equal(roomMetricFor(items.slice(0,1),0)(['f']).image,'A.jpg')
})
test('same filtered room ids drive price, count and capacity, including unpriced rooms',()=>{
 const a={id:'A',forest:{forestId:'x'},max:4,fees:[50000,75000,null,null]}
 const b={...a,id:'B',max:8,fees:[null,null,null,null]}
 const c={...a,id:'C',forest:{forestId:'y'},max:15}
 for(const [season,value] of [[0,'50,000원~'],[1,'75,000원~'],[2,'요금 미확인']]){
   const metric=roomMetricFor([a,a,b,c],season)(['x','x'])
   assert.equal(metric.count,'2실')
   assert.equal(metric.value,value)
   assert.equal(metric.maxCapacity,8)
   assert.match(metric.label,/실시간 공실 미확인/)
 }
 assert.equal(roomMetricFor([{...a,max:null}],0)(['x']).maxCapacity,null)
})
