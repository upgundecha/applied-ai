import { matchingResources, rankTopics, aggregateResources, sortCompanies, paramsToFilters, filtersToParams, companyDetailParams, type FilterCompany,type Filters } from './filter';
import {element,renderTopicCloud,enablePopovers,initFacetSearch,setFacetCount,TYPE_LABELS,typeCountLabel} from './ui';

type Facet='industries'|'companies'|'topics'|'types';
const facets:Facet[]=['industries','companies','topics','types'];
interface Data {companies:FilterCompany[];topicNames:Record<string,string>;industryNames:Record<string,string>;fixedIndustry:string|null;valid:Record<Facet,string[]>}
export function initDirectory(){
 const rootNode=document.querySelector<HTMLElement>('[data-directory]'),dataNode=document.getElementById('directory-data');
 if(!rootNode||!dataNode||rootNode.dataset.ready)return;const root:HTMLElement=rootNode;root.dataset.ready='true';
 const data:Data=JSON.parse(dataNode.textContent||'{}');
 const grid=root.querySelector<HTMLElement>('#company-grid')!,table=root.querySelector<HTMLElement>('#company-table')!,tbody=table.querySelector('tbody')!;
 const search=root.querySelector<HTMLInputElement>('#directory-search')!,sort=root.querySelector<HTMLSelectElement>('#directory-sort')!;
 const count=root.querySelector<HTMLElement>('#results-count')!,active=root.querySelector<HTMLElement>('#active-filters')!,empty=root.querySelector<HTMLElement>('#empty-results')!,load=root.querySelector<HTMLElement>('#load-container')!,more=root.querySelector<HTMLButtonElement>('#load-more')!,pagination=root.querySelector<HTMLElement>('#pagination-label')!;
 const cards=new Map([...grid.querySelectorAll<HTMLElement>('[data-company]')].map(n=>[n.dataset.company!,n]));
 const rows=new Map([...tbody.querySelectorAll<HTMLElement>('[data-company]')].map(n=>[n.dataset.company!,n]));
 const companyNames=Object.fromEntries(data.companies.map(c=>[c.id,c.name]));
 let filters:Filters=paramsToFilters(new URLSearchParams(location.search),data.valid);
 if(data.fixedIndustry)filters.industries=[data.fixedIndustry];
 let view:'cards'|'list'='cards';try{if(localStorage.getItem('applied-ai-view')==='list')view='list'}catch{}
 let limit=24;
 const names:Record<Facet,Record<string,string>>={industries:data.industryNames,companies:companyNames,topics:data.topicNames,types:TYPE_LABELS};
 function syncURL(){
   const url=new URL(location.href);const f={...filters,industries:data.fixedIndustry?[]:filters.industries};url.search=filtersToParams(f).toString();history.replaceState(null,'',url);
 }
 function syncUI(){
  search.value=filters.q;sort.value=filters.sort;
  for(const name of facets){
   setFacetCount(root,name,filters[name].length);
   root.querySelectorAll<HTMLInputElement>('input[name="'+name+'"]').forEach(cb=>cb.checked=filters[name].includes(cb.value));
  }
  const companyFacet=root.querySelector<HTMLElement>('[data-facet="companies"]');const needle=companyFacet?.querySelector<HTMLInputElement>('[data-facet-search]')?.value.toLowerCase()||'';
  companyFacet?.querySelectorAll<HTMLElement>('[data-option]').forEach(o=>{
   const c=data.companies.find(x=>x.id===o.dataset.option);
   const excluded=!!filters.industries.length&&!filters.companies.includes(o.dataset.option||'')&&!c?.industryIds.some(i=>filters.industries.includes(i));
   o.dataset.excluded=String(excluded);o.hidden=excluded||!(o.dataset.label||'').includes(needle);
  });
  const emptyOptions=companyFacet?.querySelector<HTMLElement>('.facet-empty');if(emptyOptions)emptyOptions.hidden=!!companyFacet?.querySelector('[data-option]:not([hidden])');
  active.replaceChildren();
  for(const name of facets){
   if(name==='industries'&&data.fixedIndustry)continue;
   for(const id of filters[name]){const b=element('button','filter-chip',(names[name][id]||id)+' ×');b.type='button';b.dataset.removeFacet=name;b.dataset.value=id;b.setAttribute('aria-label','Remove '+(names[name][id]||id)+' filter');active.append(b);}
  }
  if(filters.q){const b=element('button','filter-chip','Search: '+filters.q+' ×');b.type='button';b.dataset.clearSearch='true';active.append(b)}
  active.hidden=active.children.length===0;
  if(!active.hidden){const b=element('button','clear-all','Clear all');b.type='button';b.dataset.clearAll='true';active.append(b);}
  root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
  root.querySelectorAll<HTMLButtonElement>('[data-sort]').forEach(b=>{const th=b.closest('th');if(th){th.removeAttribute('aria-sort');if((b.dataset.sort==='alpha'&&filters.sort.startsWith('alpha'))||b.dataset.sort===filters.sort)th.setAttribute('aria-sort',filters.sort==='alpha-desc'||filters.sort==='resources'?'descending':'ascending');}});
 }
 function updateNode(node:HTMLElement,c:FilterCompany,matches:FilterCompany['resources']){
   const total=c.resources.length,n=matches.length;
   const link=node.querySelector<HTMLAnchorElement>('a[href]')!;
   const href=new URL(link.href);href.search=companyDetailParams(filters,data.fixedIndustry).toString();
   link.href=href.href;if(node.hasAttribute('data-href'))node.dataset.href=href.href;
   node.querySelector('[data-count]')!.textContent=n.toLocaleString('en');
   node.querySelector('[data-count-label]')!.textContent=n===total?(n===1?'resource':'resources'):'of '+total+' resources';
   const breakdown=node.querySelector('[data-breakdown]')!;breakdown.replaceChildren();
   for(const [type,v] of Object.entries(aggregateResources(matches)))if(v)breakdown.append(element('span','',typeCountLabel(type,v)));
   renderTopicCloud(node.querySelector('[data-topic-cloud]')!,rankTopics(matches,filters.topics),data.topicNames);
 }
 function render(updateURL=true){
  syncUI();const items=sortCompanies(data.companies.map(company=>({company,matches:matchingResources(company,filters,data.topicNames,data.industryNames)})).filter(x=>x.matches.length>0),filters.sort,data.industryNames);
  const display=items.slice(0,limit);
  const show=new Set(display.map(x=>x.company.id));
  for(const [id,el] of cards)el.hidden=!show.has(id);
  for(const [id,el] of rows)el.hidden=!show.has(id);
  const cardFrag=document.createDocumentFragment(),rowFrag=document.createDocumentFragment();
  for(const x of display){const card=cards.get(x.company.id)!,row=rows.get(x.company.id)!;updateNode(card,x.company,x.matches);updateNode(row,x.company,x.matches);cardFrag.append(card);rowFrag.append(row);}
  grid.append(cardFrag);tbody.append(rowFrag);
  grid.hidden=view!=='cards'||items.length===0;table.hidden=view!=='list'||items.length===0;empty.hidden=items.length>0;
  const resourceCount=new Set(items.flatMap(x=>x.matches.map(r=>r.canonicalUrl||r.url))).size;
  count.replaceChildren(element('strong','',String(items.length)),document.createTextNode((items.length===1?' company':' companies')+' · '+resourceCount.toLocaleString('en')+' resources'));
  load.hidden=items.length<=limit;pagination.textContent='Showing '+Math.min(limit,items.length)+' of '+items.length;more.textContent='Load more companies';
  if(updateURL)syncURL();
 }
 const filterChange=()=>{limit=24;render()};
 root.addEventListener('change',e=>{
  if(!(e.target instanceof HTMLInputElement)||e.target.type!=='checkbox')return;
  const name=e.target.name as Facet;if(!facets.includes(name))return;const v=e.target.value;
  filters[name]=e.target.checked?[...new Set([...filters[name],v])]:filters[name].filter(id=>id!==v);
  filterChange();
 });
 let timer:number|undefined;
 search.addEventListener('input',()=>{filters.q=search.value;window.clearTimeout(timer);timer=window.setTimeout(filterChange,100)});
 sort.addEventListener('change',()=>{filters.sort=sort.value;filterChange()});
 root.addEventListener('click',e=>{
   if(!(e.target instanceof Element))return;
   const button=e.target.closest<HTMLButtonElement>('button');
   if(button){const d=button.dataset;
    if(d.view){view=d.view==='list'?'list':'cards';try{localStorage.setItem('applied-ai-view',view)}catch{}render(false);return;}
    if(d.sort){filters.sort=d.sort==='alpha'&&filters.sort==='alpha'?'alpha-desc':d.sort;filterChange();return;}
    if(d.clearAll!==undefined){filters={q:'',industries:data.fixedIndustry?[data.fixedIndustry]:[],companies:[],topics:[],types:[],sort:filters.sort};filterChange();return;}
    if(d.clearSearch!==undefined){filters.q='';filterChange();return;}
    if(d.clearFacet){filters[d.clearFacet as Facet]=[];filterChange();return;}
    if(d.removeFacet&&d.value){const n=d.removeFacet as Facet;filters[n]=filters[n].filter(id=>id!==d.value);filterChange();return;}
   }
   if(e.target.closest('a,button,summary,details,input,label'))return;
   const row=e.target.closest<HTMLElement>('tr[data-href]');if(row?.dataset.href)location.assign(row.dataset.href);
 });
 more.addEventListener('click',()=>{limit+=24;render(false);});
 window.addEventListener('popstate',()=>{filters=paramsToFilters(new URLSearchParams(location.search),data.valid);if(data.fixedIndustry)filters.industries=[data.fixedIndustry];limit=24;render(false)});
 initFacetSearch(root);enablePopovers(root);render(false);
}
