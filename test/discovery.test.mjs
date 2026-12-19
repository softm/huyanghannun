import test from 'node:test';import assert from 'node:assert/strict';
import {distanceKm,discover,facilityMatches,stayStatus,loadFavorites,saveFavorites,reservationLink,FAVORITES_KEY} from '../forest-discovery.mjs';
const a={forestId:'national:101',name:'a',region:'경기도',latitude:37,longitude:127,stayAvailable:'Y',facilities:'숲속의 집+야영장'};
const b={forestId:'b',name:'b',region:'강원특별자치도',latitude:37.5,longitude:127,stayAvailable:'N',facilities:'휴양관'};
const c={forestId:'c',name:'c',region:'경기도',latitude:37.1,longitude:127,facilities:null};
test('distance uses haversine, zero and invalid points',()=>{assert.equal(distanceKm(a,a),0);assert.ok(Math.abs(distanceKm(a,b)-55.6)<0.2);assert.equal(distanceKm(a,{latitude:99,longitude:127}),null);});
test('distance radius and sort do not mutate rows, location absent is safe',()=>{const rows=[b,c,a];assert.deepEqual(discover(rows,{location:a,radius:30,sort:'distance'}),[a,c]);assert.deepEqual(rows,[b,c,a]);assert.deepEqual(discover(rows,{radius:30,sort:'distance'}),rows);assert.deepEqual(discover(rows,{sort:'region'}),[b,a,c]);});
test('stay unknown stays separate, facility filter only matches published terms',()=>{assert.equal(stayStatus(c),'unknown');assert.equal(facilityMatches(a,'cabin'),true);assert.equal(facilityMatches(c,'cabin'),false);assert.deepEqual(discover([a,b,c],{stay:'yes',facility:'camp'}),[a]);assert.deepEqual(discover([a,b,c],{stay:'unknown'}),[c]);assert.deepEqual(discover([a,b,c],{favoritesOnly:true,favorites:new Set(['b'])}),[b]);});
test('favorite local storage persists IDs and tolerates corruption/blocked storage',()=>{const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};assert.equal(saveFavorites(storage,new Set(['b','c'])),true);assert.deepEqual([...loadFavorites(storage)],['b','c']);m.set(FAVORITES_KEY,'bad');assert.equal(loadFavorites(storage).size,0);assert.equal(saveFavorites(null,new Set()),false);});
test('official booking route uses verified roster or known host ID, otherwise explicit portal search',()=>{assert.equal(reservationLink(a).href,'https://www.foresttrip.go.kr/rep/or/fcfsRsrvtMain.do?hmpgId=0101&menuId=001001');assert.equal(reservationLink({...b,officialUrl:'https://www.foresttrip.go.kr/indvz/main.do?hmpgId=ID02030038'}).specific,true);for(const url of ['https://foresttrip.go.kr.evil.net/?hmpgId=0101','javascript:alert(1)','https://www.foresttrip.go.kr/','https://www.foresttrip.go.kr/?hmpgId=FRIP']){assert.equal(reservationLink({...b,officialUrl:url}).specific,false);assert.ok(reservationLink({...b,officialUrl:url}).href.includes('hmpgId=FRIP'));}});
import {loadComparison,saveComparison,toggleComparison,comparisonRows,facilityCondition,COMPARE_KEY} from '../forest-discovery.mjs';
test('comparison preserves order, prevents duplicates, limits to four, and ignores stale IDs',()=>{
 const ids=new Set();for(const r of ['b','a','c','d'])assert.ok(toggleComparison(ids,r));assert.equal(toggleComparison(ids,'e'),false);assert.ok(toggleComparison(ids,'a'));assert.ok(toggleComparison(ids,'e'));
 const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 assert.ok(saveComparison(storage,ids));assert.deepEqual([...loadComparison(storage)],['b','c','d','e']);assert.deepEqual(comparisonRows([a,b,c],ids),[b,c]);m.set(COMPARE_KEY,'bad');assert.equal(loadComparison(storage).size,0);
});
test('additional facility conditions combine with primary and stay, unknown does not match',()=>{
 assert.equal(facilityCondition(a,['cabin','camp']),true);assert.equal(facilityCondition(c,['camp']),false);
 assert.deepEqual(discover([a,b,c],{facility:'camp',extraFacilities:['cabin'],stay:'yes'}),[a]);
 assert.deepEqual(discover([a,b,c],{facility:'camp',extraFacilities:['hall']}),[]);
});
