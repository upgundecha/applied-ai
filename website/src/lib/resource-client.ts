import { matchingResources, emptyFilters,type FilterCompany } from './filter';
import {enablePopovers,initFacetSearch,setFacetCount} from './ui';
type ResourceData={company:Omit<FilterCompany,'resources'>&{resources:(FilterCompany['resources'][number]&{id:string})[]};topicNames:Record<string,string>;industryNames:Record<string,string>};
export function initResources(){
 const rootNode=document.querySelector<HTMLElement>('[data-resource-explorer]'),node=document.getElementById('resource-data');if(!rootNode||!node||rootNode.dataset.ready)return;const root:HTMLElement=rootNode;root.dataset.ready='true';
 const data:ResourceData=JSON.parse(node.textContent||'{}');
 const search=root.querySelector<HTMLInputElement>('#resource-search')!,year=root.querySelector<HTMLSelectElement>('#year-filter')!,count=root.querySelector<HTMLElement>('#resource-count')!,reset=root.querySelector<HTMLButtonElement>('#resource-reset')!,empty=root.querySelector<HTMLElement>('#resource-empty')!;
 let filters=emptyFilters();filters.year='';
 // Detail pages open unfiltered from the directory; explicit detail URL filters are shareable.
 function fromURL(){const p=new URLSearchParams(location.search);filters=emptyFilters();filters.q=(p.get('q')||'').slice(0,300);const available=new Set(data.company.resources.flatMap(r=>r.topicIds));filters.topics=[...new Set(p.getAll('topics').filter(t=>available.has(t)))];const t=p.get('type');filters.types=t&&data.company.resources.some(r=>r.type===t)?[t]:[];const y=p.get('year');filters.year=y&&[...year.options].some(o=>o.value===y)?y:''}
 fromURL();
 function render(updateURL=true){
  search.value=filters.q;year.value=filters.year||'';
  root.querySelectorAll<HTMLButtonElement>('[data-topic]').forEach(b=>b.setAttribute('aria-pressed',String(filters.topics.includes(b.dataset.topic!))));
  root.querySelectorAll<HTMLInputElement>('input[name="topics"]').forEach(cb=>cb.checked=filters.topics.includes(cb.value));
  setFacetCount(root,'topics',filters.topics.length);
  root.querySelectorAll<HTMLButtonElement>('[data-resource-type]').forEach(b=>b.setAttribute('aria-pressed',String((filters.types[0]||'')===b.dataset.resourceType)));
  const matches=matchingResources(data.company,filters,data.topicNames,data.industryNames);
  const urls=new Set(matches.map(r=>r.url)), ids=new Set(data.company.resources.filter(r=>urls.has(r.url)).map(r=>r.id));
  root.querySelectorAll<HTMLElement>('[data-resource]').forEach(el=>el.hidden=!ids.has(el.dataset.resource!));
  root.querySelectorAll<HTMLElement>('[data-year]').forEach(el=>el.hidden=!el.querySelector('[data-resource]:not([hidden])'));
  count.textContent=matches.length===data.company.resources.length?matches.length+' resources':matches.length+' of '+data.company.resources.length+' resources';
  empty.hidden=matches.length>0;reset.hidden=!filters.q&&!filters.topics.length&&!filters.types.length&&!filters.year;
  if(updateURL){const p=new URLSearchParams();if(filters.q.trim())p.set('q',filters.q.trim());for(const t of filters.topics)p.append('topics',t);if(filters.types[0])p.set('type',filters.types[0]);if(filters.year)p.set('year',filters.year);const url=new URL(location.href);url.search=p.toString();history.replaceState(null,'',url)}
 }
 function toggleTopic(id:string){filters.topics=filters.topics.includes(id)?filters.topics.filter(t=>t!==id):[...filters.topics,id];render()}
 root.addEventListener('click',e=>{if(!(e.target instanceof Element))return;const b=e.target.closest<HTMLButtonElement>('button');if(!b)return;
   if(b.dataset.resourceType!==undefined){filters.types=b.dataset.resourceType?[b.dataset.resourceType]:[];render();}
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
