import {filterForests,regionOptions,categoryCounts,classify,typeLabel,types,safeWebUrl,nationalCode} from './forest-state.mjs';
import {discover,facilities,distanceKm,validPoint,loadFavorites,saveFavorites,reservationLink} from './forest-discovery.mjs';
import {loadSnapshot} from './forest-data.mjs';
import {loadSdk,createForestMap} from './forest-map.mjs';
import {createPreviewMap} from './forest-preview-map.mjs';
import {config} from './forest-config.mjs';

const $=id=>document.getElementById(id);
const map=$('map'),list=$('list'),query=$('query'),region=$('region'),type=$('type'),status=$('status'),dataStatus=$('data-status'),detail=$('detail'),groupDialog=$('group-detail');
let rows=[],filtered=[],adapter,selectedId=null,bounds=null,activeBounds=null,ready=false;
let locationPoint=null,locationRequest=0;
let storage;try{storage=globalThis.localStorage}catch{}
const favorites=loadFavorites(storage);
const radius=$('radius'),sort=$('sort'),stay=$('stay'),facility=$('facility'),favoritesOnly=$('favorites-only');
for(const [key,label] of facilities)facility.add(new Option(label,key));
function updateFavoriteCount(){$('favorite-count').textContent=String(favorites.size);}
updateFavoriteCount();
const distanceLabel=r=>locationPoint?distanceKm(locationPoint,r).toFixed(1)+' km (직선)':'';
const countText=n=>n.toLocaleString('ko-KR')+'건';
const text=(tag,value,cls)=>{const e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;return e;};
function value(v){return v==null||String(v).trim()===''?'공개 데이터 없음':String(v);}
function chip(r){const e=text('span',typeLabel(r),'type-chip');e.dataset.type=classify(r);return e;}
function rowButton(r,handler=()=>select(r,true)){
  const e=document.createElement('button');e.type='button';e.className='forest-row';e.dataset.id=r.forestId;
  e.setAttribute('aria-pressed',String(selectedId===r.forestId));e.append(chip(r));if(favorites.has(r.forestId))e.append(text('span','★ 즐겨찾기','favorite-chip'));e.append(text('strong',r.name),text('small',value(r.address)));if(locationPoint)e.append(text('small',distanceLabel(r),'distance-label'));
  e.addEventListener('click',handler);return e;
}
function populateFilters(){
  const counts=categoryCounts(rows);type.replaceChildren();
  for(const [key,label] of types){const opt=new Option(label+' ('+(key?counts[key]:rows.length)+')',key);if(key==='unknown'&&!counts[key])continue;type.add(opt);}
  region.replaceChildren(new Option('전체 지역 ('+rows.length+')',''));
  for(const [name,count] of regionOptions(rows))region.add(new Option(name+' ('+count+')',name));
}
function syncSelection(scroll=false){
  for(const e of list.querySelectorAll('.forest-row')){
    const active=e.dataset.id===selectedId;e.setAttribute('aria-pressed',String(active));
    if(active&&scroll){const a=e.getBoundingClientRect(),b=list.getBoundingClientRect();if(a.top<b.top||a.bottom>b.bottom)list.scrollTop+=a.top-b.top-list.clientHeight/3;}
  }
}
function render(){
  if(!ready)return;
  filtered=discover(filterForests(rows,{q:query.value,region:region.value,type:type.value,bounds:activeBounds}),{location:locationPoint,radius:Number(radius.value),sort:sort.value,stay:stay.value,facility:facility.value,favoritesOnly:favoritesOnly.checked,favorites});
  if(selectedId&&!filtered.some(r=>r.forestId===selectedId)){selectedId=null;if(detail.open)detail.close();}
  const frag=document.createDocumentFragment();
  for(const r of filtered)frag.append(rowButton(r));
  if(!filtered.length)frag.append(text('p','검색 조건에 맞는 휴양림이 없습니다.','empty'));
  list.replaceChildren(frag);
  status.textContent='휴양림 '+countText(filtered.length)+' / '+countText(rows.length);
  $('list-count').textContent=countText(filtered.length);
  $('area-status').textContent=activeBounds?'지도 영역 적용 중':'';
  $('clear-area').hidden=!activeBounds;
  adapter?.render(filtered,selectedId);
}
function addField(dl,label,v){dl.append(text('dt',label),text('dd',value(v)));}
function link(parent,href,label){const a=text('a',label);a.href=href;if(!href.startsWith('tel:')){a.target='_blank';a.rel='noopener noreferrer';}parent.append(a);}
function showDetail(r){
  $('detail-name').textContent=r.name;$('detail-address').textContent=value(r.address);
  $('detail-type').textContent=typeLabel(r);$('detail-type').dataset.type=classify(r);
  const dl=$('detail-fields');dl.replaceChildren();
  for(const [label,v] of [
    ['현재 위치 직선거리',locationPoint?distanceLabel(r):null],['원본 소유 구분',r.managementType],['관리기관',r.operator],['전화번호',r.phone],
    ['주요 시설',r.facilities],['입장료',r.admissionFee],['숙박 가능',r.stayAvailable==='Y'?'가능':r.stayAvailable==='N'?'불가':r.stayAvailable],
    ['수용 인원',r.capacity],['면적',r.area],['데이터 기준일',r.referenceDate],
    ['기관코드',nationalCode(r)],['데이터 출처',r.source]
  ]) if(label!=='현재 위치 직선거리'||locationPoint)addField(dl,label,v);
  const links=$('detail-links');links.replaceChildren();
  const phone=String(r.phone??'').replace(/[^\d+]/g,'');
  if(/^\+?\d{7,15}$/.test(phone))link(links,'tel:'+phone,'전화하기');
  const official=safeWebUrl(r.officialUrl);if(official)link(links,official,'공식 홈페이지');
  const coordinate=safeWebUrl(r.coordinateSource);if(coordinate&&coordinate!==official)link(links,coordinate,'공식 위치 정보');
  const reserve=reservationLink(r);link(links,reserve.href,reserve.label);
  const fave=$('favorite-toggle');const update=()=>{const on=favorites.has(r.forestId);fave.setAttribute('aria-pressed',String(on));fave.textContent=on?'★ 즐겨찾기 해제':'☆ 즐겨찾기 추가';};
  $('favorite-status').hidden=true;update();
  fave.onclick=()=>{if(favorites.has(r.forestId))favorites.delete(r.forestId);else favorites.add(r.forestId);
    const saved=saveFavorites(storage,favorites);update();updateFavoriteCount();
    $('favorite-status').hidden=saved;$('favorite-status').textContent=saved?'':'브라우저 저장 불가 · 현재 화면에서만 유지됩니다.';
    render();};
  if(!detail.open)detail.showModal();
}
function select(r,focus){
  selectedId=r.forestId;adapter?.select(r,{focus});adapter?.render(filtered,selectedId);syncSelection(true);showDetail(r);
}
function onBounds(b){bounds=b;$('research').disabled=!ready;}
function onGroup(group){
  const box=$('group-list');box.replaceChildren();
  $('group-title').textContent=group.length+'개 휴양림';
  for(const r of group)box.append(rowButton(r,()=>{groupDialog.close();select(r,false);}));
  if(!groupDialog.open)groupDialog.showModal();
}
function locationStatus(message){const el=$('location-status');el.textContent=message;el.hidden=!message;}
function clearLocation(){locationRequest++;locationPoint=null;radius.value='0';radius.disabled=true;if(sort.value==='distance')sort.value='';sort.options[1].disabled=true;$('locate').disabled=false;$('clear-location').hidden=true;locationStatus('');adapter?.setLocation?.(null);}
$('locate').onclick=()=>{
 const request=++locationRequest;
 if(!navigator.geolocation){locationStatus('이 브라우저에서 위치를 사용할 수 없습니다.');return;}
 $('locate').disabled=true;$('clear-location').hidden=false;locationStatus('현재 위치 확인 중…');
 const done=()=>{$('locate').disabled=false;};
 navigator.geolocation.getCurrentPosition(({coords})=>{
   if(request!==locationRequest)return;done();
   const point={latitude:coords.latitude,longitude:coords.longitude};
   if(!validPoint(point)){locationStatus('유효한 위치를 확인할 수 없습니다.');return;}
   locationPoint=point;activeBounds=null;radius.disabled=false;radius.value='50';sort.options[1].disabled=false;sort.value='distance';
   locationStatus('현재 위치 기준 50 km · 직선거리 (위치는 저장하지 않음)');adapter?.setLocation?.(point);render();
 },error=>{if(request!==locationRequest)return;done();locationStatus(error.code===1?'위치 권한이 거부되었습니다. 기존 검색을 이용하세요.':'현재 위치를 확인하지 못했습니다. 다시 시도하세요.');},{enableHighAccuracy:false,timeout:10000,maximumAge:60000});
};
$('clear-location').onclick=()=>{clearLocation();render();};
radius.onchange=()=>{if(locationPoint)locationStatus('현재 위치 기준 '+(Number(radius.value)?radius.value+' km':'전체 거리')+' · 직선거리 (위치는 저장하지 않음)');render();};
for(const el of [sort,stay,facility,favoritesOnly])el.addEventListener('change',render);
$('detail-close').onclick=()=>detail.close();$('group-close').onclick=()=>groupDialog.close();
$('research').onclick=()=>{if(bounds){activeBounds=[...bounds];render();}};
$('clear-area').onclick=()=>{activeBounds=null;render();};
query.addEventListener('input',render);region.addEventListener('change',render);type.addEventListener('change',render);
$('clear').onclick=()=>{query.value='';region.value='';type.value='';stay.value='';facility.value='';sort.value='';favoritesOnly.checked=false;clearLocation();activeBounds=null;selectedId=null;adapter?.reset();render();};
const modes=['both','list','map'];
$('toggle').onclick=()=>{const host=$('workspace'),next=modes[(modes.indexOf(host.dataset.mode)+1)%modes.length];host.dataset.mode=next;$('toggle').textContent={both:'목록만 보기',list:'지도만 보기',map:'함께 보기'}[next];if(next!=='list')requestAnimationFrame(()=>adapter?.resize());};
async function initializeMap(){
  const provider=$('map-provider');
  const setStatus=(state,label)=>{provider.dataset.state=state;provider.textContent=label;};
  let candidate=null,authFailed=false,activated=false;
  const preview=(state,label)=>{
    candidate?.destroy();candidate=null;activated=false;
    adapter=createPreviewMap(map,r=>select(r,false),onBounds,onGroup,config.previewTiles);
    setStatus(state,label);
    if(locationPoint)adapter.setLocation(locationPoint);
    if(ready)render();
  };
  if(config.naverMapKey){
    setStatus('naver-loading','네이버 지도 인증·지도 로딩 중');
    try{
      await loadSdk(config.naverMapKey,{onAuthFailure:()=>{
        authFailed=true;
        if(activated)preview('naver-auth-failed','네이버 인증 실패 · 지도 미리보기');
        else candidate?.destroy();
      }});
      if(authFailed)throw Error('지도 인증 실패');
      candidate=createForestMap(map,r=>select(r,false),onBounds,onGroup);
      await candidate.ready;
      if(authFailed)throw Error('지도 인증 실패');
      adapter=candidate;activated=true;setStatus('naver-ready','네이버 지도');return;
    }catch(error){
      const known=['지도 SDK 로딩 시간 초과','지도 SDK 다운로드 실패','지도 SDK 오류','지도 인증 실패','지도 타일 로딩 시간 초과','지도 초기화 중단','지도 Client ID 설정 오류'];
      provider.dataset.reason=known.includes(error?.message)?error.message:'지도 초기화 오류';
      // Never report SDK download alone as successful authentication or expose key in logs.
      preview(authFailed?'naver-auth-failed':'naver-unavailable',authFailed?'네이버 인증 실패 · 지도 미리보기':'네이버 연결 실패 · 지도 미리보기');return;
    }
  }
  preview('preview','지도 미리보기 (OSM)');
}
async function main(){
  // Controls become useful immediately after the verified snapshot loads, independently of the SDK.
  const mapTask=initializeMap().catch(e=>{map.textContent='지도 연결 실패 · 목록으로 검색할 수 있습니다';console.warn(e);});
  try{
    const data=await loadSnapshot(config.dataset);rows=data.rows;ready=true;
    dataStatus.textContent=(data.offline?'오프라인 · ':'')+'검증 데이터 '+countText(rows.length);
    dataStatus.title='Worker '+data.manifest.dataVersion+' · '+data.manifest.generatedAt;
    document.body.dataset.dataVersion=data.manifest.dataVersion;
    populateFilters();render();
  }catch(e){
    dataStatus.textContent='데이터 확인 실패';status.textContent='데이터 연결 실패';
    $('data-error').hidden=false;$('data-error').textContent=e.message;
  }
  await mapTask;if(locationPoint)adapter?.setLocation?.(locationPoint);if(ready){$('research').disabled=!bounds;render();}
}
main();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('PWA 등록 실패',e));
