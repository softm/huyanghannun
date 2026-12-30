import {mountResultTools} from './result-tools-8c7e70aade.mjs';
import {shouldFitResults,mountDiscoveryControls} from './discovery-84b3e380a9.mjs';
import {refreshRooms,roomMetricFor} from './forest-rooms.mjs'
import {filterForests,regionOptions,categoryCounts,classify,typeLabel,types,safeWebUrl,nationalCode} from './forest-state.mjs';
import {discover,facilities,distanceKm,validPoint,loadFavorites,saveFavorites,reservationLink,loadComparison,saveComparison,toggleComparison,comparisonRows,COMPARE_LIMIT,facilityLabels,FAVORITES_KEY,COMPARE_KEY} from './forest-discovery.mjs';
import {loadSnapshot} from './forest-data.mjs';
import {loadSdk,createForestMap} from './forest-map.mjs';
import {createPreviewMap} from './forest-preview-map.mjs';
import {config} from './forest-config.mjs';
import {refreshPhotos,forestPhotos} from "./forest-photos.mjs";

const $=id=>document.getElementById(id);
const map=$('map'),list=$('list'),query=$('query'),region=$('region'),type=$('type'),status=$('status'),dataStatus=$('data-status'),detail=$('detail'),groupDialog=$('group-detail');
let rows=[],filtered=[],adapter,selectedId=null,bounds=null,activeBounds=null,ready=false;
let comparisonView, pilot, searchWorkspace, commonExplore, savedSync, collectionShare, visitPlanner, sharedCompare, pendingRegionFit=false;
let roomMetric,roomMatches=null,locationViewport,autoArea=false;
let savedKind='comparison'
let workspaceMode="search",sharedCollection=null,visitPlan=null,routeKind="comparison";
let locationPoint=null,locationRequest=0,addressLabel=''
const district=document.createElement('select')
district.id='district'
const registration='serviceWorker' in navigator?navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('PWA 등록 실패',e)):null

let storage;try{storage=globalThis.localStorage}catch{}
const favorites=loadFavorites(storage),comparison=loadComparison(storage);
const compareDialog=$('compare-dialog');
const radius=$('radius'),sort=$('sort'),stay=$('stay'),facility=$('facility'),favoritesOnly=$('favorites-only');
for(const [key,label] of facilities){
 facility.add(new Option(label,key));
 const box=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.value=key;input.addEventListener('change',renderResults);box.append(input,document.createTextNode(label));$('facility-chips').append(box);
}
const facilitySelections=()=>[...$('facility-chips').querySelectorAll('input:checked')].map(e=>e.value);
function updateComparison(){resultTools?.sync(comparison.size);
 const tableAction=document.querySelector('.hn-result-tools > button');
 if(tableAction)tableAction.textContent='비교표 보기 '+comparison.size+'곳'; $('compare-count').textContent=String(comparison.size);$('compare-open').disabled=!comparison.size;pilot?.refreshCompareTray(); }
function compareButton(r){
 const b=$('compare-toggle'),on=comparison.has(r.forestId);b.setAttribute('aria-pressed',String(on));b.textContent=on?'비교함에서 빼기':'비교함에 담기';
}
function changeComparison(r){
 const ok=commonExplore?.toggleCollectionId(comparison,r.forestId,COMPARE_LIMIT)??toggleComparison(comparison,r.forestId);
 if(!ok)return {ok:false,message:'최대 '+COMPARE_LIMIT+'개까지 비교할 수 있습니다.'};
 const saved=saveComparison(storage,comparison);updateComparison();
 const current=rows.find(row=>row.forestId===selectedId);
 if(current)compareButton(current);
 render();return {ok:true,message:saved?'비교함 '+comparison.size+'개':'브라우저 저장 불가 · 현재 화면에서만 유지'};
}
function reportFields(){return [
 ['구분',r=>typeLabel(r)],['지역',r=>r.region],['주소',r=>r.address],['숙박',r=>stayLabel(r)],
 ['주요 시설',r=>r.facilities],['입장료',r=>r.admissionFee],['수용 인원',r=>r.capacity==null?'정보 없음':r.capacity+'명'],
 ...(locationPoint?[['직선거리',r=>distanceLabel(r)]]:[]),['관리기관',r=>r.operator],['전화번호',r=>r.phone],['면적',r=>r.area],['공식 예약',r=>reservationLink(r).href],
 ['데이터 기준일',r=>r.referenceDate],['데이터 출처',r=>r.source]
 ].map(([label,value])=>({label,value}));}
function forestBriefing(items){
 if(!items.length)return null
 const stays=items.filter(r=>r.stayAvailable==='Y').length
 const unknown=items.filter(r=>!['Y','N'].includes(r.stayAvailable)).length
 const summary=[items.length+'곳 · '+new Set(items.map(r=>r.region).filter(Boolean)).size+'개 지역 · 숙박 가능 표기 '+stays+'곳 · 숙박 정보 미확인 '+unknown+'곳']
 const varying=reportFields().filter(f=>['구분','지역','숙박','입장료','수용 인원','직선거리','주요 시설'].includes(f.label)&&new Set(items.map(r=>value(f.value(r)))).size>1)
 if(varying.length)summary.push('서로 다른 항목 · '+varying.map(f=>f.label).join(', '))
 const facts=items.map(r=>r.name+' · '+'숙박 '+stayLabel(r)+' · 입장료 '+(r.admissionFee||'미확인')+' · '+(r.phone||'전화 미확인'))
 const questions=['방문일에 운영하나요? 휴장 구간과 주차 요금은 어떻게 되나요?']
 if(stays||unknown)questions.push('해당 날짜에 예약할 수 있는 객실과 기준·최대 인원, 추가 요금은 어떻게 되나요?')
 if(items.some(r=>!r.admissionFee))questions.push('입장료와 별도 시설 이용료가 있나요?')
 return {title:'휴양림 비교 브리핑',subtitle:'공개정보 요약 · 방문 전 질문',sections:[
   {title:'공개정보 요약',lines:summary},{title:'휴양림별 확인 정보',lines:facts},
   {title:'방문 전 질문',lines:questions},{title:'자료 해석',lines:['시설 수용 인원은 객실 정원과 다릅니다. 숙박 가능 표시는 실시간 잔여 객실을 뜻하지 않습니다.']}]}
}
function reportFor(items,comparisonReport=false){
 return commonExplore?.openMapReport(document,{briefing:comparisonReport?forestBriefing(items):null,title:comparisonReport?'휴양림 비교 보고서':items[0]?.name+' 상세 보고서',items,fields:reportFields(),comparison:comparisonReport,note:'휴양림한눈 공개 데이터 기준. 실시간 예약 가능 여부 및 미확인 시설 정보는 공식 사이트에서 확인하세요.'});
}
function showComparison(){
 const items=comparisonRows(rows,comparison),host=$('compare-table');if(!commonExplore?.renderComparisonTable)host.replaceChildren();if($('compare-report'))$('compare-report').disabled=!items.length;if($('compare-share'))$('compare-share').disabled=!items.length;if($('compare-route'))$('compare-route').disabled=items.length<2;
 $('compare-note').textContent=items.length+'개 / 최대 '+COMPARE_LIMIT+'개 · 공개 정보 기준이며 예약 가능 여부는 제공하지 않습니다.'+(comparison.size>items.length?' · 현재 자료에서 확인되지 않는 '+(comparison.size-items.length)+'곳의 저장 ID는 유지합니다.':'');
 if(commonExplore?.renderComparisonTable){
   const fields=reportFields().map(f=>f.label!=='공식 예약'?f:{...f,render(href,r,doc){
     const a=doc.createElement('a');a.href=href;a.textContent=reservationLink(r).label;a.target='_blank';a.rel='noopener noreferrer';return a
   }})
   commonExplore.renderComparisonTable(host,{briefing:forestBriefing(items),showDifferences:true,items,fields,id:r=>r.forestId,name:r=>r.name,badge:typeLabel,image:r=>forestPhotos(r)[0]?.url,valueText:value,empty:'비교할 휴양림을 목록에서 담아 주세요.',onMove:(a,b)=>reorderSaved('comparison',a,b),onRestore(id){
     if(comparison.has(id))return
     if(comparison.size>=COMPARE_LIMIT){window.alert('최대 '+COMPARE_LIMIT+'개까지 비교할 수 있습니다.');return}
     comparison.add(id);saveComparison(storage,comparison);updateComparison();showComparison();render()
   },onRemove(id){comparison.delete(id);saveComparison(storage,comparison);updateComparison();showComparison();render()}});
   return;
 }
 if(!items.length){host.append(text('p','비교할 휴양림을 상세 화면에서 담아 주세요.','empty'));return;}
 const table=document.createElement('table'),head=document.createElement('thead'),tr=document.createElement('tr');
 const first=text('th','항목');first.scope='col';tr.append(first);
 for(const r of items){const th=text('th',r.name);th.scope='col';const remove=text('button','빼기');remove.type='button';remove.setAttribute('aria-label',r.name+' 비교함에서 빼기');remove.onclick=()=>{comparison.delete(r.forestId);saveComparison(storage,comparison);updateComparison();showComparison();render();};th.append(remove);tr.append(th);}
 head.append(tr);table.append(head);
 const body=document.createElement('tbody');
 const fields=[['구분',r=>typeLabel(r)],['지역',r=>r.region],['주소',r=>r.address],['숙박',r=>stayLabel(r)],['시설',r=>r.facilities],['입장료',r=>r.admissionFee],['수용 인원',r=>r.capacity],['관리기관',r=>r.operator],['전화',r=>r.phone],...(locationPoint?[['직선거리',r=>distanceLabel(r)]]:[]),['공식 예약',r=>reservationLink(r)]];
 for(const [name,get] of fields){const row=document.createElement('tr'),h=text('th',name);h.scope='row';row.append(h);for(const r of items){const td=document.createElement('td'),v=get(r);if(name==='공식 예약')link(td,v.href,v.label);else td.textContent=value(v);row.append(td);}body.append(row);}
 table.append(body);host.append(table);
}
const stayLabel=r=>r.stayAvailable==='Y'?'가능':r.stayAvailable==='N'?'불가':'공개 데이터 없음';
$('compare-open').onclick=()=>{showComparison();if(!compareDialog.open)compareDialog.showModal();};
$('compare-close').onclick=()=>compareDialog.close();
$('compare-clear').onclick=()=>{comparisonView?.reset();comparison.clear();saveComparison(storage,comparison);updateComparison();showComparison();render();};
updateComparison();
function updateFavoriteCount(){$('favorite-count').textContent=String(favorites.size);pilot?.refreshSavedWorkspace();}
function reorderSaved(kind,from,to){
 const ids=kind==='comparison'?comparison:favorites,next=commonExplore.moveSavedItem(ids,from,to);ids.clear();next.forEach(id=>ids.add(id));const saved=kind==='comparison'?saveComparison(storage,ids):saveFavorites(storage,ids);if(kind==='comparison'){if(workspaceMode==='saved')sort.value='';updateComparison();showComparison()}else{sort.value='';updateFavoriteCount()}render();return saved;
}
function changeFavorite(r){if(commonExplore)commonExplore.toggleCollectionId(favorites,r.forestId);else if(favorites.has(r.forestId))favorites.delete(r.forestId);else favorites.add(r.forestId);const saved=saveFavorites(storage,favorites);updateFavoriteCount();render();return {saved,message:saved?(favorites.has(r.forestId)?'즐겨찾기에 담았습니다.':'즐겨찾기에서 뺐습니다.'):'브라우저 저장 불가 · 현재 화면에서만 유지'};}
updateFavoriteCount();
const distanceLabel=r=>locationPoint?distanceKm(locationPoint,r).toFixed(1)+(addressLabel?' km (검색 주소 직선)':' km (직선)'):'';
const countText=n=>n.toLocaleString('ko-KR')+'건';
const text=(tag,value,cls)=>{const e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;return e;};
function value(v){return v==null||String(v).trim()===''?'공개 데이터 없음':String(v);}
function chip(r){const e=text('span',typeLabel(r),'type-chip');e.dataset.type=classify(r);return e;}
function rowButton(r,handler=()=>select(r,true)){
  const e=document.createElement('button');e.type='button';e.className='forest-row';e.dataset.id=r.forestId;
  e.setAttribute('aria-pressed',String(selectedId===r.forestId));e.append(chip(r));if(favorites.has(r.forestId))e.append(text('span','★ 즐겨찾기','favorite-chip'));if(comparison.has(r.forestId))e.append(text('span','비교함','compare-chip'));e.append(text('strong',r.name),text('small',value(r.address)));if(locationPoint)e.append(text('small',distanceLabel(r),'distance-label'));
  e.addEventListener('click',handler);return e;
}
function byDistrict(source){
  return district.value?source.filter(r=>(commonExplore.districtName(r.address)||'미분류')===district.value):source
}
function populateTypes(preferred=type.value,preferredDistrict=district.value){
  const regional=filterForests(rows,{region:region.value})
  if(commonExplore){
    const choices=commonExplore.districtOptions(regional)
    district.replaceChildren(...choices.map(o=>new Option(o.label+' ('+o.count+')',o.value)))
    district.value=choices.some(o=>o.value===preferredDistrict)?preferredDistrict:''
  }
  const parentRows=byDistrict(regional);
  const counts=categoryCounts(parentRows);
  const options=commonExplore?.dependentOptions(parentRows,types,classify)??types.filter(([key])=>!key||counts[key]>0).map(([value,label])=>({value,label,count:value?counts[value]:parentRows.length}));
  type.replaceChildren(...options.map(o=>new Option(o.label+' ('+o.count+')',o.value)));
  type.value=options.some(o=>o.value===preferred)?preferred:'';
}
function populateFilters(){
  const saved=region.value;
  region.replaceChildren(new Option('전체 지역 ('+rows.length+')',''));
  for(const [name,count] of regionOptions(rows))region.add(new Option(name+' ('+count+')',name));
  if([...region.options].some(o=>o.value===saved))region.value=saved;
  populateTypes();
}
function fitSaved(){
 if(workspaceMode!=='saved'||!adapter||!filtered.length)return
 const view=commonExplore.fitPointView(filtered.map(r=>({lat:r.latitude,lng:r.longitude})),{width:map.clientWidth||390,height:map.clientHeight||600,maxZoom:14})
 if(view)adapter.setView?.(view)
}
let resultFit, pendingResults=false;
function fitResults(){
  if(!ready||!adapter){pendingResults=true;return}
  pendingResults=false;
  if(!commonExplore)return;
  resultFit??=commonExplore.createResultFit(map,view=>adapter.setView?.(view),{maxZoom:14});
  resultFit.request(filtered.map(r=>({lat:r.latitude,lng:r.longitude})));
}
function renderResults(intent){
  pendingResults=false;
  resultFit?.cancel();
  const navigate=shouldFitResults(intent);
  if(navigate)cancelArea();
  render();
  if(navigate)fitResults();
}
function fitRegion(){
  if(!adapter){pendingRegionFit=true;return}
  pendingRegionFit=false;
  if(!region.value&&!district.value){adapter.reset();return;}
  const v=adapter.view?.();
  const next=commonExplore?.fitPointView(byDistrict(filterForests(rows,{region:region.value})).map(r=>({lat:r.latitude,lng:r.longitude})),{width:v?.width||map.clientWidth||390,height:v?.height||map.clientHeight||600,maxZoom:11});
  if(next)adapter.setView?.(next);
}
function syncSelection(scroll=false){
  for(const e of list.querySelectorAll('.forest-row')){
    const active=e.dataset.id===selectedId;e.setAttribute('aria-pressed',String(active));
    if(active&&scroll){const a=e.getBoundingClientRect(),b=list.getBoundingClientRect();if(a.top<b.top||a.bottom>b.bottom)list.scrollTop+=a.top-b.top-list.clientHeight/3;}
  }
}
function publicFilters(){
 return {region:region.value,district:district.value,type:type.value,stay:stay.value,facility:facility.value,
   q:query.value.trim().slice(0,100),order:sort.value==='region'?'region':'',
   extra:facilitySelections().join(','),area:activeBounds?.join(',')||''};
}
const returnControls=()=>[query,region,type,stay,facility,sort,radius];
function captureFilters(){
 return {district:district.value,values:returnControls().map(e=>e.value),extra:facilitySelections(),bounds:activeBounds,favoritesOnly:favoritesOnly.checked};
}
function applyFilters(state){
 if(!state)return;
 returnControls().forEach((el,i)=>{
  if(el===query){el.value=String(state.values?.[i]??'').slice(0,300);return;}
  const v=state.values?.[i];
  if(!locationPoint&&el===radius){el.value='0';return;}
  if(!locationPoint&&el===sort&&v==='distance'){el.value='';return;}
  if([...el.options].some(o=>o.value===v))el.value=v;
  if(el===region)populateTypes(state.values?.[2],state.district||'');
 });
 for(const el of $('facility-chips').querySelectorAll('input'))el.checked=state.extra?.includes(el.value)??false;
 activeBounds=Array.isArray(state.bounds)&&state.bounds.length===4&&state.bounds.every(Number.isFinite)?state.bounds:null;
 favoritesOnly.checked=state.favoritesOnly===true;
}
function workspaceChange(next){
 resultFit?.cancel()
 locationViewport?.cancel()
 const controls=returnControls()
 if(next==='saved'||next==='shared'){
  if(workspaceMode==='search')searchWorkspace=captureFilters()
  for(const el of controls)el.value=el===radius?'0':''
  populateTypes('','');
  for(const el of $('facility-chips').querySelectorAll('input'))el.checked=false
  activeBounds=null;favoritesOnly.checked=next==='saved'
 }else if(searchWorkspace){
  controls.forEach((el,i)=>{el.value=searchWorkspace.values[i];if(el===region)populateTypes(searchWorkspace.values[2],searchWorkspace.district||'')})
  for(const el of $('facility-chips').querySelectorAll('input'))el.checked=searchWorkspace.extra.includes(el.value)
  activeBounds=searchWorkspace.bounds;favoritesOnly.checked=searchWorkspace.favoritesOnly;searchWorkspace=null
 }
 if(next!=='shared'){sharedCollection=null;visitPlan=null;adapter?.setVisitRoute?.(null)}
 workspaceMode=next;selectedId=null;render();fitSaved()
}
function filterChips(){
 if(workspaceMode!=='search')return []
 const chips=[]
 const add=(label,remove)=>chips.push({label,remove:()=>{remove();renderResults()}})
 if(query.value.trim())add(query.value.trim(),()=>{query.value=''});
 if(region.value)add(region.value,()=>{region.value='';populateTypes(type.value,'')})
 if(district.value)add(district.value,()=>{district.value='';populateTypes(type.value,'')})
 for(const el of [type,stay])if(el.value)add(el.selectedOptions[0].textContent.replace(/ \(\d+\)$/,''),()=>{el.value=''})
 for(const box of $('facility-chips').querySelectorAll('input')){
   if(box.checked||facility.value===box.value)add(box.parentNode.textContent,()=>{
     box.checked=false;if(facility.value===box.value)facility.value=''
   })
 }
 if(favoritesOnly.checked)add('즐겨찾기',()=>{favoritesOnly.checked=false})
 if(locationPoint&&Number(radius.value))add((addressLabel||'현재 위치')+' '+radius.value+' km',clearLocation)
 if(activeBounds)add('지도 영역',()=>{cancelArea();activeBounds=null})
 return chips
}
function render(){
  if(!ready)return;
  const visibleIds=comparisonView?.update(comparison,workspaceMode==='saved'&&savedKind==='comparison')
  const savedIds=savedKind==='comparison'?new Set(visibleIds??comparison):favorites
  filtered=workspaceMode==='shared'&&sharedCollection?comparisonRows(rows,new Set(sharedCollection.ids)):discover(byDistrict(filterForests(rows,{q:query.value,region:region.value,type:type.value,bounds:activeBounds})),{location:locationPoint,radius:Number(radius.value),sort:sort.value,stay:stay.value,facility:facility.value,extraFacilities:facilitySelections(),favoritesOnly:workspaceMode==='saved'||favoritesOnly.checked,favorites:workspaceMode==='saved'?savedIds:favorites});
  const matched=workspaceMode==='search'?roomMatches:null
  if(matched)filtered=filtered.filter(r=>matched.has(r.forestId))
  if(workspaceMode==='saved'&&!sort.value)filtered=comparisonRows(filtered,savedIds);
  if(selectedId&&!filtered.some(r=>r.forestId===selectedId)){selectedId=null;if(detail.open)detail.close();}
  if(!pilot){
  const frag=document.createDocumentFragment();
  for(const r of filtered)frag.append(rowButton(r));
  if(!filtered.length)frag.append(text('p','검색 조건에 맞는 휴양림이 없습니다.','empty'));
  list.replaceChildren(frag);
  }else pilot.sync(filtered,matched,filterChips(),matched?roomMetric:null);
  status.textContent=(workspaceMode==='shared'?'선택 휴양림 ':'휴양림 ')+countText(filtered.length)+' / '+countText(rows.length);
  $('list-count').textContent=countText(filtered.length);
  // The shared UI already exposes a removable viewport filter.
  $('area-status').textContent=activeBounds?(pilot?'':'지도 영역 적용 중'):addressLabel?'검색 주소 기준':'';
  $('clear-area').hidden=Boolean(pilot)||!activeBounds;
  adapter?.render(filtered,selectedId,{favorites,comparison,nearby:workspaceMode==='search'&&!!locationPoint&&!addressLabel,roomMetric:workspaceMode==='search'&&roomMatches?roomMetric:null});
}
function addField(dl,label,v){dl.append(text('dt',label),text('dd',value(v)));}
function link(parent,href,label){const a=text('a',label);a.href=href;if(!href.startsWith('tel:')){a.target='_blank';a.rel='noopener noreferrer';}parent.append(a);}
function showDetail(r){
  const booking=$('detail-reservation');
  const pane=booking.closest('.hn-content') || detail;
  const same=booking.dataset.forestId===r.forestId && (detail.open || pane!==detail);
  const top=same?pane.scrollTop:0;
  const focus=same && (booking.contains(document.activeElement)||$('detail-links').contains(document.activeElement)) ? document.activeElement : null;
  const host=focus?.parentElement;
  booking.dataset.forestId=r.forestId;
  $('detail-name').textContent=r.name;$('detail-address').textContent=value(r.address);
  $('detail-type').textContent=typeLabel(r);$('detail-type').dataset.type=classify(r);
  const dl=$('detail-fields');dl.replaceChildren();
  for(const [label,v] of [
    [addressLabel?'검색 주소 직선거리':'현재 위치 직선거리',locationPoint?distanceLabel(r):null],['원본 소유 구분',r.managementType],['관리기관',r.operator],['전화번호',r.phone],
    ['주요 시설',r.facilities],['입장료',r.admissionFee],['숙박 가능',r.stayAvailable==='Y'?'가능':r.stayAvailable==='N'?'불가':r.stayAvailable],
    ['수용 인원',r.capacity],['면적',r.area],['데이터 기준일',r.referenceDate],
    ['기관코드',nationalCode(r)],['데이터 출처',r.source]
  ]) if(label!=='현재 위치 직선거리'||locationPoint)addField(dl,label,v);
  const links=$('detail-links');links.replaceChildren();
  const phone=String(r.phone??'').replace(/[^\d+]/g,'');
  if(/^\+?\d{7,15}$/.test(phone))link(links,'tel:'+phone,'전화하기');
  const official=safeWebUrl(r.officialUrl);if(official)link(links,official,'공식 홈페이지');
  const coordinate=safeWebUrl(r.coordinateSource);if(coordinate&&coordinate!==official)link(links,coordinate,'공식 위치 정보');
  const reserve=reservationLink(r);
  const summary=$('detail-summary');summary.replaceChildren();
  for(const label of [stayLabel(r)==='가능'?'숙박 가능':stayLabel(r)==='불가'?'숙박 불가':'숙박 정보 없음',...facilityLabels(r)])summary.append(text('span',label,'summary-chip'));
  booking.replaceChildren();link(booking,reserve.href,reserve.label);booking.append(text('small',reserve.specific?'잔여 객실은 숲나들e에서 확인':'숲나들e 통합 검색 · 입점·잔여 객실 확인 필요'));
  // Keep existing detail-links contract for clients/tests; present only the primary CTA visually.
  link(links,reserve.href,reserve.label);links.lastElementChild.className='booking-secondary';
  compareButton(r);$('compare-status').hidden=true;
  $('compare-toggle').onclick=()=>{const result=changeComparison(r);const msg=$('compare-status');msg.hidden=false;msg.textContent=result.message;compareButton(r);};

  const fave=$('favorite-toggle');const update=()=>{const on=favorites.has(r.forestId);fave.setAttribute('aria-pressed',String(on));fave.textContent=on?'★ 즐겨찾기 해제':'☆ 즐겨찾기 추가';};
  $('favorite-status').hidden=true;update();
  fave.onclick=()=>{const result=changeFavorite(r);update();$('favorite-status').hidden=result.saved;$('favorite-status').textContent=result.saved?'':result.message;};
  if(!pilot&&!detail.open)detail.showModal();
  if(focus)[...host.querySelectorAll('a')].find(a=>a.href===focus.href)?.focus({preventScroll:true});
  pane.scrollTop=top;
}
function select(r,focus){
  locationViewport?.cancel();resultFit?.cancel()
  if(pilot){pilot.select(r.forestId);return;}
  selectedId=r.forestId;adapter?.select(r,{focus});adapter?.render(filtered,selectedId,{favorites,comparison,nearby:workspaceMode==='search'&&!!locationPoint&&!addressLabel,roomMetric:workspaceMode==='search'&&roomMatches?roomMetric:null});syncSelection(true);showDetail(r);
}
function cancelArea(){locationViewport?.cancel();if(autoArea)activeBounds=null;autoArea=false}
function onBounds(b,userMove=false){
 bounds=b;$('research').disabled=!ready;
 if(userMove)locationViewport?.moved({west:b[0],south:b[1],east:b[2],north:b[3]})
}
function onGroup(group){
  const box=$('group-list');box.replaceChildren();
  $('group-title').textContent=group.length+'개 휴양림';
  for(const r of group)box.append(rowButton(r,()=>{groupDialog.close();select(r,false);}));
  if(!groupDialog.open)groupDialog.showModal();
}
function locationStatus(message){const el=$('location-status');el.textContent=message;el.hidden=!message;}
function clearLocation(){cancelArea();locationRequest++;locationPoint=null;addressLabel='';radius.value='0';radius.disabled=true;if(sort.value==='distance')sort.value='';sort.options[1].disabled=true;$('locate').disabled=false;$('clear-location').hidden=true;locationStatus('');adapter?.setLocation?.(null);}
let forestLocator
let regionRecovery, lastError;
$('locate').onclick=async()=>{
 if(commonExplore&&!regionRecovery)regionRecovery=commonExplore.createRegionFallback({
   site:'huyanghannun',host:map,enabled:()=>workspaceMode==='search',
   read:()=>{const v=adapter?.view?.();return v&&{...v.center,zoom:v.zoom}},
   choices:()=>rows.map(r=>({name:r.name,lat:r.latitude,lng:r.longitude,zoom:13})),
   retry:()=>$('locate').click(),help:()=>commonExplore.showLocationHelp(lastError,{retry:()=>$('locate').click()}),
   move:({lat,lng,zoom,label})=>{
    cancelArea();resultFit?.cancel();locationStatus(label);
    adapter?.setView?.({center:{lat,lng},zoom});
   }
 });
 const token=regionRecovery?.begin();

 const request=++locationRequest
 const isCurrent=()=>request===locationRequest
 const previous=$('location-status').textContent
 $('locate').disabled=true
 $('clear-location').hidden=false
 locationStatus('현재 위치 확인 중…')
 let point
 try {
   if(commonExplore){
     forestLocator??=commonExplore.createLocation()
     const {lat,lng}=await forestLocator.request({isCurrent})
     point={latitude:lat,longitude:lng}
   }else{
     // Standalone preview runs without the shared modules.
     const {coords}=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:false,timeout:10000,maximumAge:60000}))
     point={latitude:coords.latitude,longitude:coords.longitude}
   }
   if(!validPoint(point))throw new Error('Invalid coordinates')
 }catch(error){
   if(!isCurrent())return
   $('clear-location').hidden=!locationPoint
   if(commonExplore&&pilot){
     locationStatus(previous)
     const action=commonExplore.locationFeedback(error,{manual:true})
     if(action!=='silent'){
      lastError=error
      $('locate').closest('dialog[open]')?.querySelector('.hn-filter-done')?.click()
      regionRecovery.restore(token)
      return
     }
     if(action==='settings')pilot.openLocationSettings()
     if(action==='toast')pilot.locationToast(commonExplore.locationInfo(error).title)
   }else locationStatus(error.code===1?'위치 권한이 거부되었습니다. 기존 검색을 이용하세요.':'현재 위치를 확인하지 못했습니다. 다시 시도하세요.')
   return
 }finally{
   if(isCurrent())$('locate').disabled=false
 }
 if(!isCurrent())return
   cancelArea();pilot?.focusCurrentLocation();selectedId=null;query.value='';region.value='';populateTypes('','');
   addressLabel='';locationPoint=point;activeBounds=null;radius.disabled=false;radius.value='50';sort.options[1].disabled=false;sort.value='distance';
   locationStatus('현재 위치 기준 50 km · 직선거리 (위치는 저장하지 않음)');adapter?.setLocation?.(point);render();
};
$('clear-location').onclick=()=>{clearLocation();renderResults();};
radius.onchange=()=>{if(locationPoint)locationStatus((addressLabel||'현재 위치')+' 기준 '+(Number(radius.value)?radius.value+' km':'전체 거리')+' · 직선거리 (위치는 저장하지 않음)');renderResults();};
sort.addEventListener('change',render);
for(const el of [stay,facility,favoritesOnly])el.addEventListener('change',renderResults);
$('detail-close').onclick=()=>detail.close();$('group-close').onclick=()=>groupDialog.close();
function searchVisibleArea({west,south,east,north}){
  if(!ready||workspaceMode!=='search')return
  locationViewport?.cancel();resultFit?.cancel()
  activeBounds=[west,south,east,north];autoArea=true;radius.value='0'
  if(locationPoint)locationStatus(addressLabel?'지도 영역 검색 · 검색 주소 기준':'지도 영역 검색 · 현재 위치에서의 직선거리 표시')
  render()
}
$('research').onclick=()=>{
  const view=adapter?.view?.()?.bounds
  if(view)searchVisibleArea(view)
  else if(bounds){const [west,south,east,north]=bounds;searchVisibleArea({west,south,east,north})}
};
$('clear-area').onclick=()=>{cancelArea();activeBounds=null;renderResults();};
const explicitSearch=(event)=>{regionRecovery?.cancel();if(pilot&&$('locate').disabled){locationRequest++;$('locate').disabled=false;locationStatus('검색 조건으로 위치 요청이 취소되었습니다.')}renderResults(event?.target===query?'keyword':'region')};
district.onchange=()=>{activeBounds=null;radius.value='0';populateTypes();explicitSearch();if(!commonExplore)fitRegion()}
query.addEventListener('input',explicitSearch);region.addEventListener('change',()=>{activeBounds=null;radius.value='0';populateTypes(type.value,'');explicitSearch();if(!commonExplore)fitRegion()});type.addEventListener('change',renderResults);
function resetSearch(){resultFit?.cancel();roomMatches=null;query.value='';region.value='';populateTypes('','');stay.value='';facility.value='';for(const el of $('facility-chips').querySelectorAll('input'))el.checked=false;sort.value='';favoritesOnly.checked=false;clearLocation();activeBounds=null;selectedId=null;}
$('clear').onclick=()=>{const area=activeBounds;resetSearch();activeBounds=area;renderResults();};
$('fit-nationwide').onclick=()=>{resultFit?.cancel();if(workspaceMode==='saved')return fitSaved();cancelArea();activeBounds=null;adapter?.reset();render();};
const modes=['both','list','map'];
$('toggle').onclick=()=>{const host=$('workspace'),next=modes[(modes.indexOf(host.dataset.mode)+1)%modes.length];host.dataset.mode=next;$('toggle').textContent={both:'목록만 보기',list:'지도만 보기',map:'함께 보기'}[next];if(next!=='list')requestAnimationFrame(()=>adapter?.resize());};
async function initializeMap(){
  const provider=$('map-provider');
  const setStatus=(state,label)=>{provider.dataset.state=state;provider.textContent=label;};
  let candidate=null,authFailed=false,activated=false;
  const preview=(state,label)=>{
    candidate?.destroy();candidate=null;activated=false;
    adapter=createPreviewMap(map,r=>select(r,false),onBounds,onGroup,config.previewTiles,commonExplore);
    setStatus(state,label);
    if(locationPoint&&!addressLabel)adapter.setLocation(locationPoint);
    if(ready)render();if(visitPlan)adapter?.setVisitRoute?.(visitPlan);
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
      const createMap=pilot?(await import('./forest-pilot-map.mjs')).createForestPilotMap:createForestMap;
      if(authFailed)throw Error('지도 인증 실패');
      candidate=createMap(map,r=>select(r,false),onBounds,onGroup,pilot?locationViewport:undefined);
      await candidate.ready;
      if(authFailed)throw Error('지도 인증 실패');
      adapter=candidate;activated=true;setStatus('naver-ready','네이버 지도');return;
    }catch(error){
      const known=['지도 SDK 로딩 시간 초과','지도 SDK 다운로드 실패','지도 SDK 오류','지도 인증 실패','지도 타일 로딩 시간 초과','지도 초기화 중단','지도 Client ID 설정 오류','NAVER_TILE_TIMEOUT','NAVER_MAP_DESTROYED'];
      provider.dataset.reason=known.includes(error?.message)?error.message:'지도 초기화 오류';
      // Never report SDK download alone as successful authentication or expose key in logs.
      preview(authFailed?'naver-auth-failed':'naver-unavailable',authFailed?'네이버 인증 실패 · 지도 미리보기':'네이버 연결 실패 · 지도 미리보기');return;
    }
  }
  preview('preview','지도 미리보기 (OSM)');
}
function readDeviceSaved(){
 if(!storage)throw Error('이 브라우저에서 기기 저장소를 사용할 수 없습니다.');
 const parse=key=>JSON.parse(storage.getItem(key)??'[]');
 return commonExplore.normalizeSavedData({schema:1,favorites:parse(FAVORITES_KEY),comparison:parse(COMPARE_KEY)},{compareLimit:COMPARE_LIMIT});
}
function writeDeviceSaved(next,expected){
 const current=readDeviceSaved();
 if(JSON.stringify(current)!==JSON.stringify(expected))throw Error('기기 자료가 변경되었습니다. 다시 확인해 주세요.');
 const oldFavorites=storage.getItem(FAVORITES_KEY),oldComparison=storage.getItem(COMPARE_KEY);
 // The user explicitly confirmed the replacement. Back up both exact original values first.
 const backupKey='huyang-saved-backup-v1:'+Date.now()+':'+crypto.randomUUID();
 storage.setItem(backupKey,JSON.stringify({favorites:oldFavorites,comparison:oldComparison}));
 try{
   storage.setItem(FAVORITES_KEY,JSON.stringify(next.favorites));
   storage.setItem(COMPARE_KEY,JSON.stringify(next.comparison));
 }catch(error){
   try{for(const [key,raw] of [[FAVORITES_KEY,oldFavorites],[COMPARE_KEY,oldComparison]])raw===null?storage.removeItem(key):storage.setItem(key,raw)}catch{}
   throw Error('기기 저장에 실패했습니다. 기존 자료 백업을 보존했습니다.');
 }
 favorites.clear();next.favorites.forEach(id=>favorites.add(id));
 comparison.clear();next.comparison.forEach(id=>comparison.add(id));
 updateFavoriteCount();updateComparison();render();
}
function createForestSavedSync(itemId='map-saved-v1',options={}){
 const account=()=>window.SoftmAccounts?.get('huyanghannun');
 const getSession=()=>{const client=account();return {uid:client?.currentUser?.uid,client};};
 async function verifiedClient(session){const client=await session.client.ready();if(account()!==session.client||client.currentUser?.uid!==session.uid)throw Error('로그인 상태가 변경되었습니다. 다시 확인해 주세요.');return client;}

 return commonExplore.mountSavedSync(document,{getSession,readLocal:readDeviceSaved,writeLocal:writeDeviceSaved,compareLimit:COMPARE_LIMIT,...options,
   async readRemote(session,password){const client=await verifiedClient(session);return client.get(itemId,{password})},
   async writeRemote(session,data,password,revision){const client=await verifiedClient(session);return client.put(itemId,data,{password,expectedRevision:revision})}
 });
}

const publicRow=r=>({image:forestPhotos(r)[0]?.url,id:r.forestId,name:r.name,address:r.address,point:{lat:r.latitude,lng:r.longitude}});
function publicRows(ids){return comparisonRows(rows,new Set(ids)).map(publicRow)}
function selectedIds(kind){return kind==='comparison'?[...comparison]:[...favorites]}
function shareSaved(kind){collectionShare.open(kind,selectedIds(kind))}
function planSaved(kind,ids=selectedIds(kind)){routeKind=kind;visitPlanner.open(publicRows(ids))}
function showSharedView(incoming,plan=null){
 sharedCollection={kind:incoming.kind,ids:[...incoming.ids]};visitPlan=plan;adapter?.setVisitRoute?.(null)
 pilot.openSharedWorkspace();render();pilot.refreshSavedWorkspace();
 if(plan)adapter?.setVisitRoute?.(plan);
 requestAnimationFrame(()=>{const v=adapter?.view?.(),points=plan?.path??publicRows(incoming.ids).map(r=>r.point),fit=commonExplore.fitPointView(points,{width:v?.width||map.clientWidth||390,height:v?.height||map.clientHeight||600,maxZoom:13});if(workspaceMode==='shared'&&fit)adapter?.setView?.(fit)});
}
function importShared(incoming){
 const before=readDeviceSaved(),next={schema:1,favorites:[...before.favorites],comparison:[...before.comparison]};
 next[incoming.kind]=[...new Set([...next[incoming.kind],...incoming.ids])];
 if(next.comparison.length>COMPARE_LIMIT)throw Error('비교함은 최대 '+COMPARE_LIMIT+'곳입니다. 기존 목록을 정리한 뒤 추가해 주세요.');
 writeDeviceSaved(commonExplore.normalizeSavedData(next,{compareLimit:COMPARE_LIMIT}),before)
}
function showSharedComparison(incoming){
 sharedCompare?.close();const d=document.createElement('dialog');sharedCompare=d;d.className='hn-comparison-dialog';d.setAttribute('aria-label','공유 비교표');
 const head=document.createElement('div');head.className='dialog-heading';const h=text('h2','공유받은 휴양림 비교표');const actions=document.createElement('div');actions.className='hn-comparison-actions';
 const items=comparisonRows(rows,new Set(incoming.ids));const report=text('button','비교 보고서'),close=text('button','닫기');report.type=close.type='button';report.onclick=()=>reportFor(items,true);close.onclick=()=>d.close();actions.append(report,close);head.append(h,actions);
 const note=text('p','공유받은 읽기 전용 비교표입니다. 내 기기 비교함은 변경되지 않습니다.','detail-note'),host=document.createElement('div');
 d.append(head,note,host);document.body.append(d);commonExplore.renderComparisonTable(host,{briefing:forestBriefing(items),showDifferences:true,items,fields:reportFields(),id:r=>r.forestId,name:r=>r.name,badge:typeLabel,image:r=>forestPhotos(r)[0]?.url,valueText:value});
 d.addEventListener('close',()=>{if(sharedCompare===d)sharedCompare=null;d.remove()},{once:true});d.showModal();
}
function closeSupplement(){if(collectionShare?.isOpen){collectionShare.close();return true}if(visitPlanner?.isOpen){visitPlanner.close();return true}if(sharedCompare?.open){sharedCompare.close();return true}return false}
function clearSharedView(){pilot?.returnToSearch()}

async function main(){
  if(document.documentElement.dataset.pilot==='0.4.63'){
    const box=document.createElement('label')
    box.append('시군구',district);region.closest('label').after(box)

    commonExplore=await import('./shared/index.mjs');
    comparisonView=commonExplore.createComparisonView();
    locationViewport=commonExplore.createLocationViewport({
      delay:400,enabled:()=>ready&&workspaceMode==='search',
      apply:searchVisibleArea
    })
    const compareReport=document.createElement('button');compareReport.type='button';compareReport.id='compare-report';compareReport.append(commonExplore.mapIcon(document,'report'),document.createTextNode(' 비교함 보고서'));compareReport.onclick=()=>reportFor(comparisonRows(rows,comparison),true);
    compareDialog.classList.add('hn-comparison-dialog');const compareActions=document.createElement('div');compareActions.className='hn-comparison-actions';compareActions.append(compareReport,$('compare-close'));compareDialog.querySelector('.dialog-heading').append(compareActions);const footer=document.createElement('div');footer.className='hn-comparison-footer';footer.append($('compare-clear'));compareDialog.append(footer);
    savedSync=createForestSavedSync();
    collectionShare=commonExplore.mountCollectionShare(document,{site:'huyanghannun',href:()=>location.origin+location.pathname,rows:()=>rows.map(publicRow),onView:incoming=>showSharedView(incoming),onImport:importShared,onRoute:incoming=>planSaved(incoming.kind,incoming.ids),onCompare:showSharedComparison});
    visitPlanner=commonExplore.mountVisitPlanner(document,{provider:commonExplore.createDirectionsProvider({endpoint:config.directionsUrl}),getOrigin:()=>locationPoint&&!addressLabel?{lat:locationPoint.latitude,lng:locationPoint.longitude}:null,onDraw:plan=>{compareDialog.close();sharedCompare?.close();showSharedView({kind:routeKind,ids:plan.stops.map(r=>r.id)},plan)}});
    for(const [id,icon,label,run] of [['compare-share','share','공유',()=>shareSaved('comparison')],['compare-route','directions','추천 방문 순서',()=>planSaved('comparison')]]){
      const b=document.createElement('button');b.type='button';b.id=id;b.append(commonExplore.mapIcon(document,icon),document.createTextNode(' '+label));b.onclick=run;compareActions.insertBefore(b,$('compare-close'));
    }
    const {mountForestPilot}=await import('./forest-pilot.mjs');
    pilot=mountForestPilot({getRows:()=>rows,populateTypes,applyPanel(kind){
      if(kind==='search'){
        activeBounds=null;radius.value='0';populateTypes();explicitSearch();
      }else renderResults();
    },
      resetFilters(){ $('clear').click() },
      createForestSavedSync,applyRooms(items,season){
        if(!items){roomMatches=null;renderResults();return}
        const gps=addressLabel?null:locationPoint
        resetSearch()
        if(gps){
          locationPoint=gps;radius.disabled=false;sort.options[1].disabled=false
          $('clear-location').hidden=false;adapter?.setLocation?.(gps)
          locationStatus('현재 위치 표시 · 객실 검색 결과')
        }
        roomMetric=roomMetricFor(items,season)
        roomMetric.season=Number(season)
        roomMatches=new Map()
        for(const item of items){
          const id=item.forest.forestId
          if(!roomMatches.has(id))roomMatches.set(id,new Set())
          roomMatches.get(id).add(item.id)
        }
        renderResults()
      },
      savedBriefing:()=>forestBriefing(comparisonRows(rows,comparison)),savedKind:()=>savedKind,
      selectSaved:kind=>{
        savedKind=kind==='favorites'?'favorites':'comparison'
        if(workspaceMode==='saved'){query.value='';sort.value='';selectedId=null;render();fitSaved()}
      },
      comparisonReport:()=>{const items=comparisonRows(rows,comparison);if(items.length)reportFor(items,true)},
      map,detail,query,favorites,comparison,reorderSaved,routeReport:()=>visitPlan&&commonExplore.openVisitRouteReport(document,visitPlan),comparisonItems:()=>comparisonRows(rows,comparison).map(r=>({id:r.forestId,name:r.name,badge:typeLabel(r)})),distanceLabel,showDetail,changeComparison,changeFavorite,reportFor,shareSaved,planSaved,sharedState:()=>({collection:sharedCollection,plan:visitPlan}),shareShared:()=>{if(sharedCollection)collectionShare.open(sharedCollection.kind,sharedCollection.ids)},routeShared:()=>{if(sharedCollection)planSaved(sharedCollection.kind,sharedCollection.ids)},compareShared:()=>{if(sharedCollection)showSharedComparison(sharedCollection)},closeSupplement,clearSharedView,openSavedSync:()=>savedSync.open(),closeSavedSync:()=>{if(!savedSync.isOpen)return false;savedSync.close();return true;},
      resize:()=>adapter?.resize(),
      getView:()=>adapter?.view?.(),setView:v=>adapter?.setView?.(v),getMapType:()=>adapter?.getMapType?.(),setMapType:t=>adapter?.setMapType?.(t),
      workspaceChange,shareFilters:publicFilters,registration,
      addressSearch:commonExplore.createPlaceSearch({
        getMaps:()=>globalThis.naver?.maps,
        local:()=>rows.filter(r=>r.address).map(r=>({label:r.address,point:{lat:r.latitude,lng:r.longitude}}))
      }),
      chooseAddress({label,point}){
        if(!adapter||!ready)return false
        resetSearch()
        addressLabel=label;locationPoint={latitude:point.lat,longitude:point.lng}
        radius.disabled=false;radius.value='50';sort.options[1].disabled=false;sort.value='distance'
        $('clear-location').hidden=false;locationStatus(label+' 기준 50 km · 직선거리')
        render();adapter.setView({center:point,zoom:10})
        return true
      },
      captureService:()=>({filters:captureFilters(),searchWorkspace,workspaceMode,savedKind,sharedCollection}),
      restoreService:state=>{savedKind=state.savedKind==="comparison"?"comparison":"favorites";applyFilters(state.filters);searchWorkspace=state.searchWorkspace??null;workspaceMode=state.workspaceMode??'search';sharedCollection=state.sharedCollection??null;selectedId=null;render()},
      refreshData:async()=>{const data=await loadSnapshot(config.dataset);rows=data.rows;refreshSupplement(data);populateFilters();dataStatus.textContent=(data.offline?'오프라인 · ':'')+'검증 데이터 '+countText(rows.length);render()},
      zoomBy:delta=>adapter?.zoomBy?.(delta),
      mapType:()=>{if(!adapter?.setMapType)return false;return adapter.setMapType(adapter.getMapType?.()==='normal'?'hybrid':'normal')},
      focus:(r,focus,preserveZoom,markerRect)=>{
        selectedId=r?.forestId??null;
        if(r)adapter?.select(r,{focus,preserveZoom,markerRect});else adapter?.releaseFocus?.();
        adapter?.render(filtered,selectedId,{favorites,comparison,nearby:workspaceMode==='search'&&!!locationPoint&&!addressLabel,roomMetric:workspaceMode==='search'&&roomMatches?roomMetric:null});
      }
    });
  }
  // Controls become useful immediately after the verified snapshot loads, independently of the SDK.
  // Restore the filters before exposing the first list, even if the map SDK stalls.
  const shared=pilot&&commonExplore.readMapShareUrl(location.href,{includeCenter:true,filterKeys:['region','district','type','stay','facility','q','order','extra','area']})
  const stopTracking=new AbortController();
  let changedSinceOpen=false;
  if(shared)for(const name of ['pointerdown','keydown','input','change'])document.addEventListener(name,event=>{
    if(event.isTrusted)changedSinceOpen=true;
  },{capture:true,signal:stopTracking.signal});
  const mapTask=initializeMap().catch(e=>{map.textContent='지도 연결 실패 · 목록으로 검색할 수 있습니다';console.warn(e);});
  try{
    const data=await loadSnapshot(config.dataset);rows=data.rows;ready=true;updateComparison();updateFavoriteCount();
    dataStatus.textContent=(data.offline?'오프라인 · ':'')+'검증 데이터 '+countText(rows.length);
    dataStatus.title='Worker '+data.manifest.dataVersion+' · '+data.manifest.generatedAt;
    document.body.dataset.dataVersion=data.manifest.dataVersion;
    refreshSupplement(data);
    populateFilters();
    if(shared){
      for(const el of [region,type,stay,facility]){if(shared.filters?.[el.id]!=null&&[...el.options].some(o=>o.value===shared.filters[el.id]))el.value=shared.filters[el.id];if(el===region)populateTypes(shared.filters?.type,shared.filters?.district||'')}
      query.value=shared.filters?.q||'';
      if(!query.value&&shared.id&&!Object.hasOwn(shared.filters||{},'q')){
        const item=rows.find(r=>r.forestId===shared.id);if(item)query.value=item.name;
      }
      sort.value=shared.filters?.order==='region'?'region':'';
      const checked=new Set((shared.filters?.extra||'').split(','));
      for(const el of $('facility-chips').querySelectorAll('input'))el.checked=checked.has(el.value);
      const limits=(shared.filters?.area||'').split(',').map(Number);
      const [west,south,east,north]=limits;
      if(limits.length===4&&limits.every(Number.isFinite)&&0<west&&west<east&&east<=180&&0<south&&south<north&&north<=90)activeBounds=limits;
    }
    render();
    if(shared)pilot.restoreShared({...shared,id:null});
  }catch(e){
    dataStatus.dataset.state='error';dataStatus.textContent='데이터 확인 실패';status.textContent='데이터 연결 실패';
    $('data-error').hidden=false;$('data-error').textContent=e.message;
  }
  document.querySelector('.hn-startup')?.remove()
  await mapTask;
  if(shared&&ready&&!changedSinceOpen){
      if(shared.mapType)adapter?.setMapType?.(shared.mapType)
      if(shared.center)adapter?.setView?.({center:shared.center,zoom:shared.zoom});else if(region.value||district.value)fitRegion()
      await new Promise(resolve=>requestAnimationFrame(resolve))
      if(!changedSinceOpen)pilot.restoreShared(shared)
  }
  stopTracking.abort();
  if(locationPoint&&!addressLabel)adapter?.setLocation?.(locationPoint);if(pendingRegionFit)fitRegion();if(ready){$('research').disabled=!bounds;render();if(pendingResults)fitResults();}
  pilot?.finishInitialization(ready);
  if(pilot&&ready){
    const roomLink=commonExplore.readCollectionShareUrl(location.href,{site:'huyang-rooms'})
    if(roomLink?.kind==='favorites'){
      history.replaceState(history.state,'',commonExplore.clearCollectionShareUrl(location.href))
      pilot.receiveRooms(roomLink.ids)
      return
    }
    const incoming=commonExplore.readCollectionShareUrl(location.href,{site:'huyanghannun',validIds:new Set(rows.map(r=>r.forestId))});
    if(incoming){history.replaceState(history.state,'',commonExplore.clearCollectionShareUrl(location.href));collectionShare.receive(incoming)}
  }
}
main().finally(()=>document.querySelector('.hn-startup')?.remove());

mountDiscoveryControls(document,{count:'#list-count',filter:'button[aria-label="필터"]',search:'button[aria-label="검색"]',submit:'.hn-filter-done'});

var resultTools=mountResultTools($('list-count').parentElement,{compare:()=>$('compare-open').click()});
resultTools.sync(comparison.size);

async function refreshSupplement(data){
  if(config.dataset.latest)await Promise.all([refreshPhotos(data.manifest.dataVersion),refreshRooms(data.manifest.dataVersion)])
  if(rows===data.rows)void pilot?.entityData?.(rows,data.manifest.dataVersion)
}
