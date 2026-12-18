import raw from '../generated/catalog.json';
import type { Catalog, Company, Resource, ResourceType } from '../../scripts/catalog.ts';
export const catalog=raw as Catalog;
export const topicNames=Object.fromEntries(catalog.topics.map(t=>[t.id,t.name]));
export const industryNames=Object.fromEntries(catalog.industries.map(t=>[t.id,t.name]));
export const labels:Record<ResourceType,string>={blog:'Articles',video:'Videos',paper:'Papers',other:'Other'};
export const singular:Record<ResourceType,string>={blog:'Article',video:'Video',paper:'Research paper',other:'Resource'};
export const types=['blog','video','paper','other'] as const;
export const base=import.meta.env.BASE_URL.replace(/\/$/,'');
export const path=(p='')=>base+'/'+p.replace(/^\//,'');
export const companyPath=(slug:string)=>path('company/'+slug+'/');
export const industryPath=(id:string)=>path('industry/'+id+'/');
export const countUnique=(resources:Resource[])=>new Set(resources.map(r=>r.canonicalUrl)).size;
export const industryCompanies=(id:string)=>catalog.companies.filter(c=>c.industryIds.includes(id));
export const industryStats=catalog.industries.map(i=>({...i,companies:industryCompanies(i.id).length,resources:countUnique(industryCompanies(i.id).flatMap(c=>c.resources))})).filter(i=>i.companies>0).sort((a,b)=>b.companies-a.companies||a.name.localeCompare(b.name));
export const firstLetter=(name:string)=>name.trim().match(/[\p{L}\p{N}]/u)?.[0]?.toUpperCase()||'•';
export function companyStats(c:Company) { const counts={blog:0,video:0,paper:0,other:0};for(const r of c.resources)counts[r.type]++;return counts; }
export function jsonScript(value:unknown){return JSON.stringify(value).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');}
