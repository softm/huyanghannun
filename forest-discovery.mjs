import {nationalCode,safeWebUrl} from './forest-state.mjs';
export const FAVORITES_KEY='huyang-favorites-v1';
export const facilities=[
 ['cabin','숲속의집',['숲속의집','숲속나무집']],
 ['hall','휴양관',['휴양관','휴양동']],
 ['camp','야영·캠핑',['야영','캠핑']],
 ['caravan','카라반',['카라반','캐러밴']],
 ['water','물놀이',['물놀이','수영장']],
 ['walk','산책·등산',['산책로','등산로','탐방로']],
 ['meeting','회의·세미나',['회의실','세미나','강당']]
];
const compact=v=>String(v??'').normalize('NFKC').replace(/\s+/g,'');
export const validPoint=p=>!!p&&Number.isFinite(p.latitude)&&Math.abs(p.latitude)<=90&&Number.isFinite(p.longitude)&&Math.abs(p.longitude)<=180;
export function distanceKm(a,b){
 if(!validPoint(a)||!validPoint(b))return null;
 const rad=Math.PI/180,dlat=(b.latitude-a.latitude)*rad,dlon=(b.longitude-a.longitude)*rad;
 const x=Math.sin(dlat/2)**2+Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin(dlon/2)**2;
 return 6371.0088*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,x))));
}
export function facilityMatches(row,key){
 if(!key)return true;
 const terms=facilities.find(([id])=>id===key)?.[2];
 return !!terms&&terms.some(t=>compact(row.facilities).includes(t));
}
export function stayStatus(row){return row.stayAvailable==='Y'?'yes':row.stayAvailable==='N'?'no':'unknown';}
export function discover(rows,{location=null,radius=0,sort='',stay='',facility='',extraFacilities=[],favoritesOnly=false,favorites=new Set()}={}){
 const hasLocation=validPoint(location);
 const selected=rows.filter(r=>(!stay||stayStatus(r)===stay)&&facilityMatches(r,facility)&&facilityCondition(r,extraFacilities)&&(!favoritesOnly||favorites.has(r.forestId))&&
  (!hasLocation||!radius||distanceKm(location,r)<=radius));
 // Stable default (source order); tie-break by stable identifier.
 if(sort==='distance'&&hasLocation)selected.sort((a,b)=>distanceKm(location,a)-distanceKm(location,b)||a.forestId.localeCompare(b.forestId));
 if(sort==='region')selected.sort((a,b)=>a.region.localeCompare(b.region,'ko')||a.name.localeCompare(b.name,'ko')||a.forestId.localeCompare(b.forestId));
 return selected;
}
export function loadFavorites(storage,key=FAVORITES_KEY){
 try{const parsed=JSON.parse(storage.getItem(key)||'[]');return new Set(Array.isArray(parsed)?parsed.filter(x=>typeof x==='string'&&x.length<=200):[]);}
 catch{return new Set();}
}
export function saveFavorites(storage,ids,key=FAVORITES_KEY){try{storage.setItem(key,JSON.stringify([...ids]));return true;}catch{return false;}}
export function reservationLink(row){
 // Only canonical Foresttrip-hosted identity or verified national roster determines a facility ID.
 const code=nationalCode(row);
 let id=code&&/^\d{1,4}$/.test(code)?code.padStart(4,'0'):null;
 if(!id){
  const url=safeWebUrl(row.officialUrl);
  if(url){const u=new URL(url);const candidate=u.searchParams.get('hmpgId');
   if(['www.foresttrip.go.kr','foresttrip.go.kr'].includes(u.hostname)&&candidate&&/^(?:\d{4}|ID\d{8})$/.test(candidate))id=candidate;
  }
 }
 const u=new URL('https://www.foresttrip.go.kr/rep/or/fcfsRsrvtMain.do');
 u.searchParams.set('hmpgId',id||'FRIP');u.searchParams.set('menuId','001001');
 return {href:u.href,specific:!!id,label:id?'숲나들e 일반예약':'숲나들e 통합예약 검색'};
}

export const COMPARE_KEY='huyang-compare-v1',COMPARE_LIMIT=4;
export function loadComparison(storage){
 try{const a=JSON.parse(storage?.getItem(COMPARE_KEY)||'[]');return new Set(Array.isArray(a)?a.filter(x=>typeof x==='string'&&x.length<=200).slice(0,COMPARE_LIMIT):[]);}catch{return new Set();}
}
export function saveComparison(storage,ids){try{storage.setItem(COMPARE_KEY,JSON.stringify([...ids].slice(0,COMPARE_LIMIT)));return true;}catch{return false;}}
export function toggleComparison(ids,id){
 if(ids.has(id)){ids.delete(id);return true;}
 if(ids.size>=COMPARE_LIMIT)return false;
 ids.add(id);return true;
}
export function comparisonRows(rows,ids){const index=new Map(rows.map(r=>[r.forestId,r]));return [...ids].map(id=>index.get(id)).filter(Boolean);}
export function facilityLabels(row){return facilities.filter(([key])=>facilityMatches(row,key)).map(([,label])=>label);}
export function facilityCondition(row,keys){return [...new Set(keys)].every(key=>facilityMatches(row,key));}
