import { createHash } from 'node:crypto';
export const TYPES = ['blog','video','paper','other'] as const;
export type ResourceType = typeof TYPES[number];
export interface Topic {id:string;name:string;category:string;patterns:string[];fallback?:boolean}
export interface Industry {id:string;name:string;description:string}
export interface CompanyMetadata {industries:string[];description?:string;logo?:string;engineeringBlog?:string}
export interface ResourceOverride {topics?:string[];type?:ResourceType;title?:string;date?:string}
export interface Resource {id:string;companyId:string;title:string;url:string;canonicalUrl:string;source:string;type:ResourceType;year:number|null;date:string|null;topicIds:string[];line:number;updatedAt:string|null}
export interface Company {id:string;slug:string;name:string;industryIds:string[];description?:string;logo?:string;engineeringBlog?:string;resources:Resource[];topicIds:string[];updatedAt:string|null}
export interface Catalog {companies:Company[];topics:Omit<Topic,'patterns'|'fallback'>[];industries:Industry[];stats:{companies:number;resources:number;topics:number;industries:number;types:number;typeCounts:Record<ResourceType,number>;untagged:number};updatedAt:string|null}
export interface Config {topics:Topic[];industries:Industry[];companies:Record<string,CompanyMetadata>;overrides:Record<string,ResourceOverride>}
export const slugify=(s:string)=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'organization';
const hash=(s:string)=>createHash('sha256').update(s).digest('hex').slice(0,20);
export function safeUrl(raw:string) {
  const u=new URL(raw.trim());
  if(!['https:','http:'].includes(u.protocol)||u.username||u.password) throw new Error('Expected a public HTTP(S) URL: '+raw);
  return u;
}
export function normalizedUrl(raw:string) {
  const u=safeUrl(raw);
  for(const key of [...u.searchParams.keys()]) if (/^(utm_.+|trk|fbclid|gclid|mc_cid|mc_eid|_bhlid)$/i.test(key)) u.searchParams.delete(key);
  // Preserve fragments and meaningful query strings (including video timestamps).
  if(u.pathname!=='/') u.pathname=u.pathname.replace(/\/$/,'');
  u.searchParams.sort();
  return u.toString();
}
const cleanTitle=(s:string)=>s.trim().replace(/\x60([^\x60]+)\x60/g,'$1').replace(/\*\*(.*?)\*\*/g,'$1').replace(/&amp;/g,'&').replace(/&#39;|&apos;/g,"'").replace(/&quot;/g,'"');
export function normalizeType(section:string,_title:string,url:string):ResourceType {
  const name=section.toLowerCase(); const u=new URL(url);
  if (/^videos?$/.test(name)||/(^|\.)youtube\.com$|^youtu\.be$|(^|\.)vimeo\.com$/.test(u.hostname)) return 'video';
  if (/^research papers?$/.test(name)||/(^|\.)arxiv\.org$|(^|\.)doi\.org$|(^|\.)openreview\.net$/.test(u.hostname)||/\/research\/publications\//i.test(u.pathname)) return 'paper';
  if (/^(blogs?|blog posts?)$/.test(name)) return 'blog';
  if (/meta ai blog and research papers|blog posts and sites/.test(name)){
    if(/\/blog\/.+|\/index\/.+|\/\d{4}\/\d{2}\//.test(u.pathname)) return 'blog';
  }
  return 'other';
}
export function classifyTopics(title:string,topics:Topic[],override?:ResourceOverride):string[] {
  if(override?.topics) return [...new Set(override.topics)];
  const selected=topics.filter(t=>!t.fallback&&t.patterns.some(p=>new RegExp(p,'i').test(title))).map(t=>t.id);
  return selected.length?selected:topics.filter(t=>t.fallback&&t.patterns.some(p=>new RegExp(p,'i').test(title))).map(t=>t.id);
}
export function topicRank(resources:Resource[]):string[] {
  const counts=new Map<string,number>();
  for(const r of resources) for(const id of r.topicIds) counts.set(id,(counts.get(id)||0)+1);
  return [...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([id])=>id);
}
export function resourceCounts(resources:Resource[]):Record<ResourceType,number> {
  const counts={blog:0,video:0,paper:0,other:0}; for(const r of resources) counts[r.type]++;
  return counts;
}
export function buildCatalog(markdown:string,conf:Config,opts:{lineDates?:Map<number,string>;updatedAt?:string|null}={}):{catalog:Catalog;warnings:string[]} {
  const warnings:string[]=[];const companies:Company[]=[];const names=new Set<string>();const slugs=new Set<string>();const allUrls=new Map<string,string>();const topicIds=new Set(conf.topics.map(t=>t.id));const industryIds=new Set(conf.industries.map(i=>i.id));const usedOverrides=new Map(Object.entries(conf.overrides).map(([u,o])=>[normalizedUrl(u),o]));
  if(topicIds.size!==conf.topics.length||industryIds.size!==conf.industries.length)throw new Error('Duplicate topic or industry identifiers');
  for(const topic of conf.topics) for(const p of topic.patterns) new RegExp(p,'i');
  for(const [url,o] of usedOverrides){if(o.topics?.some(t=>!topicIds.has(t)))throw new Error('Unknown topic in override '+url);if(o.type&&!TYPES.includes(o.type))throw new Error('Invalid type in override '+url);if(o.date&&(!/^\d{4}-\d{2}-\d{2}$/.test(o.date)||!Number.isFinite(Date.parse(o.date))))throw new Error('Invalid override date '+url);}
  let inOrg=false, inDetails=false, company:Company|null=null, section='', year:number|null=null;
  const lines=markdown.split(/\r?\n/);
  for(let i=0;i<lines.length;i++){
    const line=lines[i].trim(), ln=i+1;
    if(/^## Organizations\s*$/.test(line)){inOrg=true;continue}
    if(!inOrg)continue;
    if(/^## /.test(line)){if(inDetails)throw new Error('Unclosed organization before line '+ln);break;}
    if(/^<details>$/.test(line)){if(inDetails)throw new Error('Nested details at '+ln); inDetails=true;section='';year=null;continue;}
    if(!inDetails)continue;
    const summary=line.match(/^<summary>(.*?)<\/summary>$/);
    if(summary){
      if(company)throw new Error('Multiple summaries at '+ln);
      const name=cleanTitle(summary[1]);if(!name||names.has(name))throw new Error('Missing or duplicate organization name at '+ln);names.add(name);
      let slug=slugify(name);if(slugs.has(slug))slug+='-'+hash(name).slice(0,6);slugs.add(slug);
      const md=conf.companies[name];const ids=md?.industries?.length?[...new Set(md.industries)]:['unclassified'];
      if(ids.some(id=>!industryIds.has(id)))throw new Error('Invalid industry for '+name);
      if(!md)warnings.push(name+': industry unclassified');
      for(const u of [md?.engineeringBlog,md?.logo])if(u)safeUrl(u);
      company={id:slug,slug,name,industryIds:ids,description:md?.description,logo:md?.logo,engineeringBlog:md?.engineeringBlog,resources:[],topicIds:[],updatedAt:null};
      continue;
    }
    if(line==='</details>'){
      if(!company)throw new Error('Missing organization summary at '+ln);
      if(!company.resources.length)warnings.push(company.name+': no resources');
      // Stable sort: preserve README ordering within each publication year.
      company.resources.sort((a,b)=>(b.year??-1)-(a.year??-1)||a.line-b.line);
      company.topicIds=topicRank(company.resources);
      company.updatedAt=company.resources.map(r=>r.updatedAt).filter((d):d is string=>!!d).sort().at(-1)??null;
      companies.push(company);company=null;inDetails=false;continue;
    }
    const heading=line.match(/^###\s+(.+)$/);if(heading){section=heading[1];year=null;continue;}
    const subheading=line.match(/^####\s+(.+)$/);if(subheading){if(!/^\d{4}$/.test(subheading[1]))throw new Error('Invalid year at line '+ln);year=Number(subheading[1]);continue;}
    if(!/^[*-]\s/.test(line))continue;
    if(!company)throw new Error('Resource outside company at line '+ln);
    if(!section)throw new Error('Resource outside category at line '+ln);
    // Greedy suffix keeps parentheses in a URL; optional prose prefix supports a linked index.
    const link=line.match(/^[*-]\s+(.*?)\[([^\]]+)\]\((https?:\/\/.+)\)\s*$/);
    if(!link)throw new Error('Malformed resource at line '+ln+': '+line);
    const originalTitle=cleanTitle((link[1].trim()?link[1].trim()+' ':'')+link[2]); const url=safeUrl(link[3]).toString();const canonicalUrl=normalizedUrl(url);const o=usedOverrides.get(canonicalUrl);
    const title=o?.title??originalTitle;if(!title)throw new Error('Empty title at '+ln);
    if(company.resources.some(r=>r.canonicalUrl===canonicalUrl)){warnings.push(company.name+': duplicate URL (skipped) '+url);continue;}
    if(allUrls.has(canonicalUrl))warnings.push('Shared URL: '+allUrls.get(canonicalUrl)+' and '+company.name+' — counted once globally');else allUrls.set(canonicalUrl,company.name);
    const type=o?.type??normalizeType(section,title,url);
    const topicIdsForResource=classifyTopics(title,conf.topics,o);
    company.resources.push({id:hash(company.id+'\0'+canonicalUrl),companyId:company.id,title,url,canonicalUrl,source:new URL(url).hostname.replace(/^www\./,''),type,year,date:o?.date??null,topicIds:topicIdsForResource,line:ln,updatedAt:opts.lineDates?.get(ln)??null});
  }
  if(inDetails)throw new Error('Missing closing details tag');
  if(!companies.length)throw new Error('No organizations found');
  const resources=companies.flatMap(c=>c.resources);const unique=[...new Map(resources.map(r=>[r.canonicalUrl,r])).values()];
  const representedTopics=new Set(resources.flatMap(r=>r.topicIds)), representedIndustries=new Set(companies.flatMap(c=>c.industryIds));const typeCounts=resourceCounts(unique);
  return {catalog:{companies:companies.sort((a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base'})),topics:conf.topics.map(({id,name,category})=>({id,name,category})),industries:conf.industries,stats:{companies:companies.length,resources:unique.length,topics:representedTopics.size,industries:representedIndustries.size,types:Object.values(typeCounts).filter(v=>v>0).length,typeCounts,untagged:unique.filter(r=>!r.topicIds.length).length},updatedAt:opts.updatedAt??null},warnings};
}
