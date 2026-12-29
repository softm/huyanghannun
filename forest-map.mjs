import {createForestPicker} from './forest-picker.mjs';
import {clusterRows,nationwideView} from './forest-map-geometry.mjs';
let sdkTask;
export function sdkUrl(key){
  if(typeof key!=='string'||! /^[A-Za-z0-9_-]{1,128}$/.test(key.trim()))throw Error('지도 Client ID 설정 오류');
  const url=new URL('https://oapi.map.naver.com/openapi/v3/maps.js');
  url.searchParams.set('ncpKeyId',key.trim());url.searchParams.set('submodules','geocoder');url.searchParams.set('callback','huyangNaverSdkReady');
  return url.href;
}
export function loadSdk(key,{onAuthFailure=()=>{}}={}){
  if(!sdkTask){
    sdkTask=new Promise((resolve,reject)=>{
      const src=sdkUrl(key),script=document.createElement('script');
      let settled=false,failed=false,signaled=false;
      const finish=(error)=>{if(settled)return;settled=true;clearTimeout(timer);clearInterval(poll);
        if(error){script.remove();reject(error);}else resolve();};
      const check=()=>{if(signaled&&!failed&&typeof globalThis.naver?.maps?.Map==='function')finish();};
      const poll=setInterval(check,50);
      const timer=setTimeout(()=>finish(Error(signaled?'지도 SDK 오류':'지도 SDK 로딩 시간 초과')),20000);
      globalThis.navermap_authFailure=()=>{if(failed)return;failed=true;finish(Error('지도 인증 실패'));onAuthFailure();};
      globalThis.huyangNaverSdkReady=()=>{signaled=true;check();};
      script.src=src;script.async=true;script.onload=()=>{signaled=true;check();};script.onerror=()=>finish(Error('지도 SDK 다운로드 실패'));
      document.head.append(script);
    }).catch(e=>{sdkTask=null;throw e;});
  }
  return sdkTask;
}
export function createForestMap(host,onSelect,onBounds=()=>{},onGroup=()=>{},options={}){
  const picker=createForestPicker(host,onSelect);
  const maps=globalThis.naver.maps;host.replaceChildren();const initial=nationwideView(host.clientWidth,host.clientHeight);const map=new maps.Map(host,{center:new maps.LatLng(initial.center.latitude,initial.center.longitude),zoom:initial.zoom});
  let markers=[],rows=[],nearby=false,selected,userMarker=null,destroyed=false,settled=false,resolveReady,rejectReady;
  const ready=new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject;});
  const finish=(error)=>{if(settled)return;settled=true;clearTimeout(timer);if(error)rejectReady(error);else resolveReady();};
  const timer=setTimeout(()=>finish(Error('지도 타일 로딩 시간 초과')),options.tileTimeoutMs??15000);
  const clearMarkers=()=>{markers.forEach(m=>{maps.Event.clearInstanceListeners(m);m.setMap(null);});markers=[];};
  function draw(){
    if(destroyed)return;
    clearMarkers();
    const zoom=map.getZoom();
    const box=map.getBounds(),sw=box.getSW(),ne=box.getNE();
    const clusters=clusterRows(rows,zoom,54,nearby,{west:sw.lng(),south:sw.lat(),east:ne.lng(),north:ne.lat()});
    picker.update(clusters);
    for(const g of clusters){
      const one=g.rows.length===1,active=g.rows.some(r=>r.forestId===selected),position=new maps.LatLng(g.latitude,g.longitude);
      const id=one?encodeURIComponent(g.rows[0].forestId):'cluster';
      const chip=g.ranks.length?'<b class="hn-rank-chip">'+g.ranks.join('·')+'위</b>':'';
      const rankAttr=g.ranks.length?' data-hn-rank="'+g.ranks[0]+'"':'';
      const content='<span data-naver-marker="'+id+'" data-count="'+g.rows.length+'" class="naver-marker '+(one?'naver-single':'naver-cluster')+(active?' selected-marker':'')+'"'+rankAttr+'>'+chip+(one?'●':g.rows.length)+'</span>';
      const m=new maps.Marker({map,position,title:one?g.rows[0].name:g.rows.length+'개 휴양림',icon:{content,anchor:new maps.Point(18,18)}});
      maps.Event.addListener(m,'click',()=>{if(picker.open(g))return;if(one)onSelect(g.rows[0]);else if(zoom<15){map.setCenter(position);map.setZoom(Math.min(17,zoom+2));}else onGroup(g.rows);});markers.push(m);
    }
  }
  function notify(){if(destroyed)return;const b=map.getBounds(),sw=b.getSW(),ne=b.getNE();onBounds([sw.lng(),sw.lat(),ne.lng(),ne.lat()]);}
  maps.Event.addListener(map,'idle',()=>{draw();notify();});
  maps.Event.addListener(map,'tilesloaded',()=>{if(!destroyed){notify();finish();}});
  const resize=()=>{if(!destroyed&&host.clientWidth&&host.clientHeight)map.setSize(new maps.Size(host.clientWidth,host.clientHeight));};
  const observer=new ResizeObserver(resize);observer.observe(host);
  return {ready,render(next,id,flags={}){nearby=flags.nearby;rows=next;selected=id;draw();},select(r,{focus=true}={}){selected=r.forestId;if(focus){map.setCenter(new maps.LatLng(r.latitude,r.longitude));map.setZoom(Math.max(12,map.getZoom()));}draw();},
    setLocation(point){if(userMarker){userMarker.setMap(null);userMarker=null;}if(point){const position=new maps.LatLng(point.latitude,point.longitude);userMarker=new maps.Marker({map,position,title:'현재 위치',icon:{content:'<span data-user-location="true" class="naver-user-location"></span>',anchor:new maps.Point(9,9)}});if(point.latitude>=32&&point.latitude<=40&&point.longitude>=123&&point.longitude<=133){map.setCenter(position);map.setZoom(8);}}},
    resize,reset(){const v=nationwideView(host.clientWidth,host.clientHeight);map.setCenter(new maps.LatLng(v.center.latitude,v.center.longitude));map.setZoom(v.zoom);},
    destroy(){if(destroyed)return;picker.close();destroyed=true;finish(Error('지도 초기화 중단'));observer.disconnect();clearMarkers();if(userMarker)userMarker.setMap(null);maps.Event.clearInstanceListeners(map);map.destroy();}};
}
