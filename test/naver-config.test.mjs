import test from 'node:test';import assert from 'node:assert/strict';
import {sdkUrl} from '../forest-map.mjs';
import {config} from '../forest-config.mjs';
test('use dedicated public Client ID in current Naver SDK parameter, no committed key',()=>{
 const u=new URL(sdkUrl('test-only-id'));assert.equal(u.hostname,'oapi.map.naver.com');assert.equal(u.pathname,'/openapi/v3/maps.js');
 assert.equal(u.searchParams.get("submodules"),"geocoder");
 assert.equal(u.searchParams.get('ncpKeyId'),'test-only-id');assert.equal(u.searchParams.get('callback'),'huyangNaverSdkReady');
 assert.equal(u.searchParams.has('ncpClientId'),false);assert.equal(config.naverMapKey,'');
 for(const bad of ['', 'abc&secret=123','<script>','a'.repeat(129),null])assert.throws(()=>sdkUrl(bad));
});
