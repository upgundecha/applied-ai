import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {buildCatalog,normalizedUrl,normalizeType,classifyTopics,slugify,type Config} from '../scripts/catalog';
import {matchingResources,emptyFilters,rankTopics,paramsToFilters,filtersToParams,sortCompanies,companyDetailParams,resourceDetailFilters,resourceDetailParams,directoryReturnHref} from '../src/lib/filter';
const json=(name:string)=>JSON.parse(readFileSync(new URL('../config/'+name+'.json',import.meta.url),'utf8'));
const config:Config={topics:json('topics'),industries:json('industries'),companies:json('companies'),overrides:json('overrides')};
const fixture=(body:string)=>'## Organizations\n\n'+body+'\n\n## Contributions\n- [Ignored](https://example.com/ignored)\n';
const org=(name:string,body:string)=>'<details>\n<summary>'+name+'</summary>\n'+body+'\n</details>';
describe('README catalog',()=>{
 it('parses headings, dates, resource types, linked prose and ignores non-catalog sections',()=>{
  const md=fixture(org('Test Co','### Blog Posts\n#### 2025\n- [Agent orchestration](https://example.com/blog/agent?utm_source=x)\n### Videos\n- [Talk](https://youtu.be/video?t=23)\n### Meta AI Blog and Research Papers\n- Find [research publications](https://example.com/research)'));
  const {catalog,warnings}=buildCatalog(md,config);
  expect(catalog.stats).toMatchObject({companies:1,resources:3,typeCounts:{blog:1,video:1,paper:0,other:1}});
  expect(catalog.companies[0].industryIds).toEqual(['unclassified']);
  expect(warnings).toContain('Test Co: industry unclassified');
  expect(catalog.companies[0].resources[0].year).toBe(2025);
  expect(catalog.companies[0].resources[1].year).toBeNull();
  expect(catalog.companies[0].resources[2].title).toBe('Find research publications');
 });
 it('uses normalized URLs to deduplicate within a company and count shared resources once globally',()=>{
  const {catalog,warnings}=buildCatalog(fixture(org('A','### Blogs\n- [Title](https://example.com/a?utm_source=x)\n- [Duplicate](https://example.com/a/)')+'\n'+org('B','### Blogs\n- [Shared](https://example.com/a)')),config);
  expect(catalog.stats.resources).toBe(1);expect(catalog.companies.map(c=>c.resources.length)).toEqual([1,1]);expect(warnings).toHaveLength(4);
 });
 it('honors curated overrides, line history and stable slugs',()=>{
  const custom={...config,overrides:{'https://example.com/a':{topics:['ai-agents'],type:'paper' as const,date:'2026-04-03'}}};
  const {catalog}=buildCatalog(fixture(org('A & B','### Blog Posts\n#### 2026\n- [Unclassified title](https://example.com/a)')),custom,{updatedAt:'2026-04-04T00:00:00Z'});
  expect(catalog.companies[0].slug).toBe('a-and-b');expect(catalog.companies[0].resources[0]).toMatchObject({topicIds:['ai-agents'],type:'paper',date:'2026-04-03'});expect(catalog.updatedAt).toBe('2026-04-04T00:00:00Z');
  expect(slugify('Café & AI')).toBe('cafe-and-ai');
 });
 it('fails explicitly rather than silently dropping malformed entries',()=>{
  expect(()=>buildCatalog(fixture(org('A','### Blog Posts\n- Broken entry')),config)).toThrow(/Malformed resource/);
  expect(()=>buildCatalog(fixture(org('A','### Blog Posts\n#### Recent\n- [Title](https://example.com/a)')),config)).toThrow(/Invalid year/);
  expect(()=>normalizedUrl('javascript:alert(1)')).toThrow();
 });
 it('normalizes resource types and meaningful query parameters',()=>{
  expect(normalizeType('Blog Posts','Talk','https://www.youtube.com/watch?v=x')).toBe('video');expect(normalizeType('Blog Posts','Paper','https://arxiv.org/abs/x')).toBe('paper');expect(normalizedUrl('https://youtu.be/x?t=10&utm_medium=x')).toBe('https://youtu.be/x?t=10');
  expect(classifyTopics('Agent memory and RAG',config.topics).length).toBeGreaterThan(0);
 });
 it('parses the current real README, with keys, totals and metadata internally consistent',()=>{
  const {catalog}=buildCatalog(readFileSync(new URL('../../README.md',import.meta.url),'utf8'),config);
  expect(catalog.stats.companies).toBeGreaterThan(0);expect(catalog.stats.resources).toBeGreaterThan(0);expect(Object.values(catalog.stats.typeCounts).reduce((a,b)=>a+b,0)).toBe(catalog.stats.resources);
  expect(new Set(catalog.companies.map(c=>c.id)).size).toBe(catalog.stats.companies);
  expect(catalog.companies.every(c=>c.industryIds.length>0&&c.resources.every(r=>r.companyId===c.id))).toBe(true);
 });
});
describe('filters',()=>{
 const company={id:'test',name:'Test Labs',industryIds:['frontier-labs'],resources:[{title:'Agent runtime',url:'https://example.com/r',type:'blog',topicIds:['ai-agents','agent-platforms'],year:2026},{title:'Search with RAG',url:'https://example.com/s',type:'video',topicIds:['rag'],year:2025}]};
 const topics={'ai-agents':'AI agents','agent-platforms':'Agent platforms',rag:'RAG'},industries={'frontier-labs':'Frontier Labs'};
 it('combines OR within facets and AND across facets at the resource level',()=>{
  expect(matchingResources(company,{...emptyFilters(),topics:['ai-agents','rag'],types:['video'],industries:['frontier-labs'],companies:['test']},topics,industries).map(r=>r.title)).toEqual(['Search with RAG']);
  expect(matchingResources(company,{...emptyFilters(),topics:['rag'],types:['blog']},topics,industries)).toEqual([]);
  expect(matchingResources(company,{...emptyFilters(),q:'labs runtime'},topics,industries).length).toBe(1);
 });
 it('filters years, preserves URL state and ignores invalid IDs',()=>{
  expect(matchingResources(company,{...emptyFilters(),year:'2025'},topics,industries).length).toBe(1);
  const valid={industries:['frontier-labs'],companies:['test'],topics:['rag'],types:['blog']};
  const f=paramsToFilters(new URLSearchParams('q=RAG&topics=rag&topics=invalid&types=blog&sort=resources'),valid);
  expect(f.topics).toEqual(['rag']);expect(paramsToFilters(filtersToParams(f),valid)).toEqual(f);
 });
 it('preserves matching resources and the full directory context on drill-down',()=>{
  const f={...emptyFilters(),q:'labs',industries:['frontier-labs'],companies:['test'],topics:['rag','ai-agents'],types:['blog','video'],sort:'resources'};
  const p=companyDetailParams(f,null);
  const detail=resourceDetailFilters(p,company);
  expect(matchingResources(company,detail,topics,industries)).toEqual(matchingResources(company,f,topics,industries));
  expect(detail.types).toEqual(['blog','video']);
  const changed=resourceDetailParams({...detail,topics:['rag'],types:['video']},p);
  expect(directoryReturnHref('/applied-ai/',changed,company.industryIds)).toBe('/applied-ai/?'+filtersToParams(f)+'#explore');
  const clear=resourceDetailParams(emptyFilters(),changed);
  expect(clear.has('topics')).toBe(false);
  expect(directoryReturnHref('/applied-ai/',clear,company.industryIds)).toBe('/applied-ai/?'+filtersToParams(f)+'#explore');
 });
 it('returns to the original industry directory and rejects unrelated return paths',()=>{
  const f={...emptyFilters(),industries:['frontier-labs'],topics:['rag']};
  const p=companyDetailParams(f,'frontier-labs');
  expect(directoryReturnHref('/applied-ai/',p,company.industryIds)).toBe('/applied-ai/industry/frontier-labs/?topics=rag#explore');
  expect(directoryReturnHref('/applied-ai/',new URLSearchParams('from=https://evil.example&back=topics=rag'),company.industryIds)).toBe('/applied-ai/#explore');
  expect(directoryReturnHref('/applied-ai/',new URLSearchParams('from=home&back=//evil.example'),company.industryIds)).toBe('/applied-ai/?%2F%2Fevil.example=#explore');
  expect(resourceDetailFilters(new URLSearchParams('type=video'),company).types).toEqual(['video']);
 });
 it('ranks selected topics first and sorts by matching counts',()=>{
  expect(rankTopics(company.resources,['rag'])[0]).toBe('rag');
  const items=[{company,matches:[]},{company:{...company,id:'b',name:'B'},matches:company.resources}];
  expect(sortCompanies(items,'resources',industries)[0].company.id).toBe('b');
 });
 it('can filter a synthetic catalog of 10,000 resources',()=>{
  const large={...company,resources:Array.from({length:10000},(_,i)=>({...company.resources[i%2],url:'https://example.com/'+i}))};
  expect(matchingResources(large,{...emptyFilters(),topics:['rag'],types:['video']},topics,industries)).toHaveLength(5000);
 });
});
