import { matchingResources, emptyFilters, resourceDetailFilters,resourceDetailParams,directoryReturnHref,type FilterCompany } from './filter';
import {enablePopovers,initFacetSearch,setFacetCount} from './ui';
type ResourceData={company:Omit<FilterCompany,'resources'>&{resources:(FilterCompany['resources'][number]&{id:string})[]};topicNames:Record<string,string>;industryNames:Record<string,string>};
export function initResources(){
 const rootNode=document.querySelector<HTMLElement>('[data-resource-explorer]'),node=document.getElementById('resource-data');if(!rootNode||!node||rootNode.dataset.ready)return;const root:HTMLElement=rootNode;root.dataset.ready='true';
 const data:ResourceData=JSON.parse(node.textContent||'{}');
 const search=root.querySelector<HTMLInputElement>('#resource-search')!,year=root.querySelector<HTMLSelectElement>('#year-filter')!,count=root.querySelector<HTMLElement>('#resource-count')!,reset=root.querySelector<HTMLButtonElement>('#resource-reset')!,empty=root.querySelector<HTMLElement>('#resource-empty')!;
 let filters=emptyFilters();filters.year='';
 const backLink=document.querySelector<HTMLAnchorElement>('[data-directory-return]');
 function fromURL(){
  const p=new URLSearchParams(location.search);filters=resourceDetailFilters(p,data.company);
  if(![...year.options].some(o=>o.value===filters.year))filters.year='';
  if(backLink){
   backLink.href=directoryReturnHref(backLink.dataset.directoryHome!,p,data.company.industryIds);
   backLink.textContent=p.has('from')?'Back to results':'Companies';
  }
 }
 fromURL();
 function render(updateURL=true){
  search.value=filters.q;year.value=filters.year||'';
  root.querySelectorAll<HTMLButtonElement>('[data-topic]').forEach(b=>b.setAttribute('aria-pressed',String(filters.topics.includes(b.dataset.topic!))));
  root.querySelectorAll<HTMLInputElement>('input[name="topics"]').forEach(cb=>cb.checked=filters.topics.includes(cb.value));
  setFacetCount(root,'topics',filters.topics.length);
  root.querySelectorAll<HTMLButtonElement>('[data-resource-type]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.resourceType?filters.types.includes(b.dataset.resourceType):!filters.types.length)));
  const matches=matchingResources(data.company,filters,data.topicNames,data.industryNames);
  const urls=new Set(matches.map(r=>r.url)), ids=new Set(data.company.resources.filter(r=>urls.has(r.url)).map(r=>r.id));
  root.querySelectorAll<HTMLElement>('[data-resource]').forEach(el=>el.hidden=!ids.has(el.dataset.resource!));
  root.querySelectorAll<HTMLElement>('[data-year]').forEach(el=>el.hidden=!el.querySelector('[data-resource]:not([hidden])'));
  count.textContent=matches.length===data.company.resources.length?matches.length+' resources':matches.length+' of '+data.company.resources.length+' resources';
  empty.hidden=matches.length>0;reset.hidden=!filters.q&&!filters.topics.length&&!filters.types.length&&!filters.year;
  if(updateURL){const url=new URL(location.href);url.search=resourceDetailParams(filters,url.searchParams).toString();history.replaceState(null,'',url)}
 }
 function toggleTopic(id:string){filters.topics=filters.topics.includes(id)?filters.topics.filter(t=>t!==id):[...filters.topics,id];render()}
 root.addEventListener('click',e=>{if(!(e.target instanceof Element))return;const b=e.target.closest<HTMLButtonElement>('button');if(!b)return;
   if(b.dataset.resourceType!==undefined){const type=b.dataset.resourceType;filters.types=type?(filters.types.includes(type)?filters.types.filter(t=>t!==type):[...filters.types,type]):[];render();}
   else if(b.dataset.topic)toggleTopic(b.dataset.topic);
   else if(b.dataset.clearFacet==='topics'){filters.topics=[];render()}
   else if(b.id==='resource-reset'||b.dataset.resourceReset!==undefined){filters=emptyFilters();filters.year='';render();}
 });
 root.addEventListener('change',e=>{if(e.target instanceof HTMLInputElement&&e.target.name==='topics')toggleTopic(e.target.value);});
 search.addEventListener('input',()=>{filters.q=search.value;render()});
 year.addEventListener('change',()=>{filters.year=year.value;render()});
 window.addEventListener('popstate',()=>{fromURL();render(false)});
 initFacetSearch(root);enablePopovers(root);render(false);
}
