import {nationalIndex} from './forest-national-index.mjs';
export const types=[
  ['','전체'],['national','국립'],['public','공립 (공유림)'],['private','사립 (사유림)'],['other-national','기타 국유림'],['unknown','미분류']
];
// Match Worker ec0718a's canonical region names without changing source addresses.
const aliases={
  '경기':'경기도','강원':'강원특별자치도','강원도':'강원특별자치도',
  '충북':'충청북도','충남':'충청남도','전북':'전북특별자치도','전라북도':'전북특별자치도',
  '전남':'전남광주통합특별시','전라남도':'전남광주통합특별시','광주':'전남광주통합특별시',
  '광주광역시':'전남광주통합특별시','광주특별시':'전남광주통합특별시',
  '경북':'경상북도','경남':'경상남도','제주':'제주특별자치도','제주도':'제주특별자치도',
  '서울':'서울특별시','인천':'인천광역시','부산':'부산광역시','울산':'울산광역시',
  '대구':'대구광역시','대전':'대전광역시','세종':'세종특별자치시'
};
export function normalizedRegion(v){
  const region=String(v??'').normalize('NFKC').trim();
  return Object.hasOwn(aliases,region)?aliases[region]:region;
}
export function nationalCode(r) {return /^national:\d+$/.test(r.forestId||'')?r.forestId.split(':')[1]:(Object.hasOwn(nationalIndex,r.forestId)?nationalIndex[r.forestId]:null);}
export function classify(r){
  if(nationalCode(r))return 'national';
  if(r.managementType==='공유림')return 'public';
  if(r.managementType==='사유림')return 'private';
  if(r.managementType==='국유림')return 'other-national';
  return 'unknown';
}
export function typeLabel(r){return types.find(([key])=>key===classify(r))?.[1]||'미분류';}
const plain=s=>String(s??'').normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/\s+/g,'');
export function filterForests(rows,options=''){
  const {q='',region='',type='',bounds=null}=typeof options==='string'?{q:options}:options;
  const terms=q.trim().split(/\s+/).map(plain).filter(Boolean);
  return rows.filter(r=>{
    const canonical=normalizedRegion(r.region);
    const fields=[r.name,r.address,r.region,r.sourceRegion,r.operator,canonical,
      ...Object.keys(aliases).filter(key=>aliases[key]===canonical)];
    const hay=plain(fields.join(' '));
    return terms.every(t=>hay.includes(t))&&(!region||canonical===normalizedRegion(region))&&(!type||classify(r)===type)&&
      (!bounds||(r.longitude>=bounds[0]&&r.latitude>=bounds[1]&&r.longitude<=bounds[2]&&r.latitude<=bounds[3]));
  });
}
export function regionOptions(rows){
  const count=new Map();
  for(const r of rows){const region=normalizedRegion(r.region);count.set(region,(count.get(region)||0)+1);}
  return [...count].sort(([a],[b])=>a.localeCompare(b,'ko'));
}
export function categoryCounts(rows){const out=Object.fromEntries(types.slice(1).map(([k])=>[k,0]));for(const r of rows)out[classify(r)]++;return out;}
export const safeWebUrl=v=>{try{const u=new URL(v);return ['https:','http:'].includes(u.protocol)?u.href:null;}catch{return null;}};

// Same service palette is used for Naver and fallback maps.
export const forestMarkerPalette={
 national:{color:'blue',shape:'circle',symbol:'국'},
 public:{color:'green',shape:'rounded',symbol:'공'},
 private:{color:'purple',shape:'square',symbol:'사'},
 'other-national':{color:'amber',shape:'rounded',symbol:'기'},
 unknown:{color:'gray',shape:'circle',symbol:'?'}
};
