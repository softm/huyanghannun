import test from 'node:test';import assert from 'node:assert/strict';
import {worldPoint,geoPoint,viewportBounds,clusterRows} from '../forest-map-geometry.mjs';
test('projection round trip and bounds',()=>{const p=worldPoint(37.593195,127.49145051,12),r=geoPoint(p.x,p.y,12);assert.ok(Math.abs(r.latitude-37.593195)<1e-9);assert.ok(Math.abs(r.longitude-127.49145051)<1e-9);const b=viewportBounds(r,12,800,600);assert.ok(b[0]<r.longitude&&b[2]>r.longitude&&b[1]<r.latitude&&b[3]>r.latitude);});
test('clusters split with zoom, co-located records remain reachable in a group',()=>{const a={forestId:'a',latitude:37.6,longitude:127.5},b={...a,forestId:'b'},c={forestId:'c',latitude:37.61,longitude:127.51};assert.equal(clusterRows([a,b,c],7).length,1);const groups=clusterRows([a,b,c],17);assert.equal(groups.length,2);assert.equal(groups.find(g=>g.rows.length===2).rows.length,2);assert.equal(groups.flatMap(g=>g.rows).length,3);});
import {nationwideView} from '../forest-map-geometry.mjs';
test('nationwide viewport fits Jeju and northern records on desktop and mobile',()=>{
 for(const [w,h] of [[830,580],[364,405],[320,360]]){const v=nationwideView(w,h),b=viewportBounds(v.center,v.zoom,w,h);assert.ok(b[0]<125.995&&b[1]<33.291&&b[2]>129.368&&b[3]>38.325,JSON.stringify({v,b}));}
});

test('nearby ranks follow results through cluster split and clear outside location mode',()=>{
 const rows=Array.from({length:7},(_,i)=>({forestId:String(i),latitude:37.6,longitude:127.5+i*.001}));
 const ranks=(points,zoom,nearby)=>clusterRows(points,zoom,54,nearby).flatMap(g=>g.ranks);
 assert.deepEqual(ranks(rows,6,true),[1,2,3,4,5]);
 assert.deepEqual(ranks(rows,17,true),[1,2,3,4,5]);
 assert.deepEqual(ranks(rows.slice(3,5),17,true),[1,2]);
 assert.deepEqual(ranks(rows,17,false),[]);
});
