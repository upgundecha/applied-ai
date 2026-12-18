export type FilterResource={title:string;url:string;canonicalUrl?:string;type:string;topicIds:string[];year?:number|null;date?:string|null};
export type FilterCompany={id:string;name:string;industryIds:string[];resources:FilterResource[];updatedAt?:string|null};
export type Filters={q:string;industries:string[];companies:string[];topics:string[];types:string[];sort:string;year?:string};
export const emptyFilters=():Filters=>({q:'',industries:[],companies:[],topics:[],types:[],sort:'alpha'});
export const normalize=(str:string)=>str.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const intersects=(a:string[],b:string[])=>!b.length||b.some(x=>a.includes(x));
export function matchingResources(c:FilterCompany,f:Filters,topics:Record<string,string>,industries:Record<string,string>) {
  if(!intersects(c.industryIds,f.industries)||!intersects([c.id],f.companies))return [];
  const tokens=normalize(f.q.trim()).split(/\s+/).filter(Boolean); const context=normalize([c.name,...c.industryIds.map(i=>industries[i]||i)].join(' '));
  return c.resources.filter(r=>{
    if(!intersects(r.topicIds,f.topics)||!intersects([r.type],f.types))return false;
    if(f.year&&f.year!==(r.year===null||r.year===undefined?'undated':String(r.year)))return false;
    const haystack=context+' '+normalize([r.title,...r.topicIds.map(t=>topics[t]||t)].join(' '));
    return tokens.every(t=>haystack.includes(t));
  });
}
export function rankTopics(resources:FilterResource[],selected:string[]=[]) {
  const counts=new Map<string,number>();
  for(const r of resources)for(const t of r.topicIds)counts.set(t,(counts.get(t)||0)+1);
  return [...counts].sort((a,b)=>Number(selected.includes(b[0]))-Number(selected.includes(a[0]))||b[1]-a[1]||a[0].localeCompare(b[0])).map(x=>x[0]);
}
export function aggregateResources(resources:FilterResource[]) {const result:Record<string,number>={blog:0,video:0,paper:0,other:0};for(const r of resources)result[r.type]=(result[r.type]||0)+1;return result;}
export function sortCompanies<T extends {company:FilterCompany;matches:FilterResource[]}>(items:T[],sort:string,industries:Record<string,string>):T[]{
 const alpha=(a:T,b:T)=>a.company.name.localeCompare(b.company.name,'en',{sensitivity:'base'});
 return [...items].sort((a,b)=> {
   if(sort==='alpha-desc')return -alpha(a,b);
   if(sort==='resources')return b.matches.length-a.matches.length||alpha(a,b);
   if(sort==='industry')return (industries[a.company.industryIds[0]]||'').localeCompare(industries[b.company.industryIds[0]]||'')||alpha(a,b);
   if(sort==='recent')return (b.company.updatedAt||'').localeCompare(a.company.updatedAt||'')||alpha(a,b);
   return alpha(a,b);
 });
}
export function paramsToFilters(params:URLSearchParams,valid:{industries:string[];companies:string[];topics:string[];types:string[]}):Filters{
 const pick=(name:string,values:string[])=>[...new Set(params.getAll(name).flatMap(v=>v.split(',')).filter(v=>values.includes(v)))];
 const sort=params.get('sort')||'alpha';
 return {q:(params.get('q')||'').slice(0,300),industries:pick('industries',valid.industries),companies:pick('companies',valid.companies),topics:pick('topics',valid.topics),types:pick('types',valid.types),sort:['alpha','alpha-desc','resources','industry','recent'].includes(sort)?sort:'alpha'};
}
export function filtersToParams(f:Filters){const p=new URLSearchParams();if(f.q.trim())p.set('q',f.q.trim());for(const k of ['industries','companies','topics','types'] as const)for(const v of f[k])p.append(k,v);if(f.sort!=='alpha')p.set('sort',f.sort);return p;}

// Keep resource filters on drill-down, and retain the original directory state separately.
// Industry/company selections are implied by the company page; they still belong in the return URL.
export function companyDetailParams(filters:Filters,fixedIndustry:string|null){
 const detail=filtersToParams({...emptyFilters(),q:filters.q,topics:filters.topics,types:filters.types});
 detail.set('from',fixedIndustry||'home');
 const back=filtersToParams({...filters,industries:fixedIndustry?[]:filters.industries}).toString();
 if(back)detail.set('back',back);
 return detail;
}
export function resourceDetailFilters(params:URLSearchParams,company:FilterCompany):Filters{
 const valid={industries:[],companies:[],topics:[...new Set(company.resources.flatMap(r=>r.topicIds))],types:[...new Set(company.resources.map(r=>r.type))]};
 const f=paramsToFilters(params,valid);
 // Accept legacy singular type URLs as well as directory multi-select URLs.
 if(!params.has('types')){const type=params.get('type');f.types=type&&valid.types.includes(type)?[type]:[];}
 f.year=params.get('year')||'';
 return f;
}
export function resourceDetailParams(filters:Filters,current:URLSearchParams){
 const p=filtersToParams({...emptyFilters(),q:filters.q,topics:filters.topics,types:filters.types});
 if(filters.year)p.set('year',filters.year);
 for(const key of ['from','back'])if(current.has(key))p.set(key,current.get(key)!);
 return p;
}
export function directoryReturnHref(homePath:string,params:URLSearchParams,industryIds:string[]){
 const from=params.get('from');
 if(from!=='home'&&(!from||!industryIds.includes(from)))return homePath+'#explore';
 const directory=from==='home'?homePath:homePath+'industry/'+encodeURIComponent(from)+'/';
 const query=new URLSearchParams(params.get('back')||'').toString();
 return directory+(query?'?'+query:'')+'#explore';
}
