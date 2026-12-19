import {clusterRows} from './forest-map-geometry.mjs';
let sdkTask;
export function loadSdk(key){
  if(globalThis.naver?.maps?.Map)return Promise.resolve();
  if(!key)return Promise.reject(Error('지도 키 미설정'));
  if(!sdkTask)sdkTask=new Promise((resolve,reject)=>{
    const s=document.createElement('script');s.src='https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId='+encodeURIComponent(key);
    const timer=setTimeout(()=>{s.remove();reject(Error('지도 로딩 시간 초과'));},12000);
    s.onload=()=>{clearTimeout(timer);globalThis.naver?.maps?.Map?resolve():reject(Error('지도 SDK 오류'));};
    s.onerror=()=>{clearTimeout(timer);reject(Error('지도 로딩 실패'));};document.head.append(s);
  }).catch(e=>{sdkTask=null;throw e;});return sdkTask;
}
export function createForestMap(host,onSelect,onBounds=()=>{},onGroup=()=>{}){
  const maps=globalThis.naver.maps;host.replaceChildren();const map=new maps.Map(host,{center:new maps.LatLng(36.5,127.8),zoom:7});
  let markers=[],rows=[],selected,userMarker=null;
  function draw(){
    markers.forEach(m=>{maps.Event.clearInstanceListeners(m);m.setMap(null);});markers=[];
    const zoom=map.getZoom();
    for(const g of clusterRows(rows,zoom)){
      const one=g.rows.length===1,active=g.rows.some(r=>r.forestId===selected),position=new maps.LatLng(g.latitude,g.longitude);
      const content='<span class="naver-marker '+(one?'naver-single':'naver-cluster')+(active?' selected-marker':'')+'">'+(one?'●':g.rows.length)+'</span>';
      const m=new maps.Marker({map,position,title:one?g.rows[0].name:g.rows.length+'개 휴양림',icon:{content,anchor:new maps.Point(18,18)}});
      maps.Event.addListener(m,'click',()=>{if(one)onSelect(g.rows[0]);else if(zoom<15){map.setCenter(position);map.setZoom(Math.min(17,zoom+2));}else onGroup(g.rows);});markers.push(m);
    }
  }
  function notify(){const b=map.getBounds(),sw=b.getSW(),ne=b.getNE();onBounds([sw.lng(),sw.lat(),ne.lng(),ne.lat()]);}
  maps.Event.addListener(map,'idle',()=>{draw();notify();});
  return {render(next,id){rows=next;selected=id;draw();},select(r,{focus=true}={}){selected=r.forestId;if(focus){map.setCenter(new maps.LatLng(r.latitude,r.longitude));map.setZoom(Math.max(12,map.getZoom()));}draw();},setLocation(point){if(userMarker){userMarker.setMap(null);userMarker=null;}if(point){const position=new maps.LatLng(point.latitude,point.longitude);userMarker=new maps.Marker({map,position,title:'현재 위치',icon:{content:'<span class="naver-user-location"></span>',anchor:new maps.Point(9,9)}});if(point.latitude>=32&&point.latitude<=40&&point.longitude>=123&&point.longitude<=133){map.setCenter(position);map.setZoom(8);}}},resize(){maps.Event.trigger(map,'resize');},reset(){map.setCenter(new maps.LatLng(36.5,127.8));map.setZoom(7);}};
}
