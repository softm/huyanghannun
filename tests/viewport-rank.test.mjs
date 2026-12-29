import test from 'node:test';
import assert from 'node:assert/strict';
import {clusterRows} from '../forest-map-geometry.mjs';
test('rerank the forests in bounds, keeping co-located IDs and cluster ranks aligned',()=>{
 const rows=Array.from({length:8},(_,i)=>({forestId:'F'+i,latitude:37,longitude:127+Math.floor(i/2)/100}));
 const bounds={west:127.02,east:128,south:36,north:38};
 const groups=clusterRows(rows,9,54,true,bounds);
 assert.deepEqual(groups.flatMap(g=>g.rankedIds),['F4','F5','F6','F7']);
 assert.deepEqual(groups.flatMap(g=>g.ranks),[1,2,3,4]);
 assert.deepEqual(clusterRows(rows,9,54,false,bounds).flatMap(g=>g.ranks),[]);
});
