import test from 'node:test';import assert from 'node:assert/strict';
import {filterForests,categoryCounts,classify,nationalCode,regionOptions,safeWebUrl} from '../forest-state.mjs';
const rows=[
 {forestId:'national:101',name:'유명산 자연휴양림',address:'경기 가평군',region:'경기도',latitude:37.6,longitude:127.4,managementType:'국유림'},
 {forestId:'standard:06d85268e7d4465606b61286',name:'남해편백',region:'경상남도',managementType:'국유림',latitude:34.7,longitude:128},
 {forestId:'c',name:'다른 국유림',region:'강원특별자치도',managementType:'국유림',latitude:38,longitude:128},
 {forestId:'d',name:'서산',address:'충남',region:'충청남도',managementType:'공유림',latitude:36.7,longitude:126.6},
 {forestId:'e',name:'사유 휴양림',region:'전북특별자치도',managementType:'사유림',latitude:35.7,longitude:127.6}
];
test('search name and address, old region aliases and multiword query',()=>{assert.equal(filterForests(rows,'충남').length,1);assert.equal(filterForests(rows,'').length,5);assert.equal(filterForests(rows,'강원도').length,1);assert.equal(filterForests(rows,'유명산 가평').length,1);});
test('official roster membership not conflated with ownership',()=>{assert.equal(nationalCode(rows[1]),'192');assert.equal(classify(rows[2]),'other-national');assert.deepEqual(categoryCounts(rows),{national:2,public:1,private:1,'other-national':1,unknown:0});});
test('region type and map area combine without mutation',()=>{assert.deepEqual(filterForests(rows,{region:'경기도',type:'national',bounds:[127,37,128,38]}),[rows[0]]);assert.equal(filterForests(rows,{type:'public',region:'경기도'}).length,0);assert.equal(regionOptions(rows).length,5);});
test('unsafe official links are not clickable',()=>{assert.equal(safeWebUrl('javascript:alert(1)'),null);assert.equal(safeWebUrl('https://example.org/'),'https://example.org/');});
