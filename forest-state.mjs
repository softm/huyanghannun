import {nationalIndex} from './forest-national-index.mjs';
export const types=[
  ['','전체'],['national','국립'],['public','공립 (공유림)'],['private','사립 (사유림)'],['other-national','기타 국유림'],['unknown','미분류']
];
const aliases={'강원도':'강원특별자치도','전라북도':'전북특별자치도','제주도':'제주특별자치도'};
// Region labels remain exactly as provided by the verified data. Historical names may be searched.
export const normalizedRegion=v=>aliases[v]||v;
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
    const fields=[r.name,r.address,r.region,r.sourceRegion,r.operator];
    if(r.region==='강원특별자치도')fields.push('강원도');
    if(r.region==='전북특별자치도')fields.push('전라북도','전북');
    if(r.region==='제주특별자치도')fields.push('제주도');
    if(r.region==='전남광주통합특별시')fields.push('전라남도','전남');
    const hay=plain(fields.join(' '));
    return terms.every(t=>hay.includes(t))&&(!region||normalizedRegion(r.region)===region)&&(!type||classify(r)===type)&&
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
