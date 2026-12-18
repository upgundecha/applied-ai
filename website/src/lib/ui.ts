export function element<K extends keyof HTMLElementTagNameMap>(tag:K,cls='',text?:string){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;}
export const TYPE_LABELS:Record<string,string>={blog:'articles',video:'videos',paper:'papers',other:'other'};
export const typeCountLabel=(type:string,count:number)=>count+' '+(count===1?({blog:'article',video:'video',paper:'paper',other:'other'} as Record<string,string>)[type]:TYPE_LABELS[type]);
export function renderTopicCloud(container:Element,ids:string[],names:Record<string,string>) {
 const fragment=document.createDocumentFragment();
 for(const id of ids.slice(0,5))fragment.append(element('span','topic-chip',names[id]||id));
 if(ids.length>5){
  const details=element('details','topic-extra');const summary=element('summary','topic-more','+'+(ids.length-5));summary.setAttribute('aria-label','Show '+(ids.length-5)+' more topics');
  const panel=element('div','topic-popover');for(const id of ids.slice(5))panel.append(element('span','topic-chip',names[id]||id));details.append(summary,panel);fragment.append(details);
 }
 if(!ids.length)fragment.append(element('span','untagged','Not yet tagged'));
 container.replaceChildren(fragment);
}
// Native details remain keyboard and touch accessible. Hover enhancement applies only to mouse users.
export function enablePopovers(root:HTMLElement) {
 root.addEventListener('pointerover',e=>{
  if(e.pointerType!=='mouse'||!(e.target instanceof Element))return;
  const target=e.target.closest<HTMLDetailsElement>('details.topic-extra');if(target&&!target.contains(e.relatedTarget as Node)){target.open=true;}
 });
 root.addEventListener('pointerout',e=>{
  if(e.pointerType!=='mouse'||!(e.target instanceof Element))return;
  const target=e.target.closest<HTMLDetailsElement>('details.topic-extra');if(target&&!target.contains(e.relatedTarget as Node)&&!target.contains(document.activeElement))target.open=false;
 });
 root.addEventListener('click',e=>{if(!(e.target instanceof Element))return;const close=e.target.closest('[data-close-facet]');if(close){const d=close.closest('details');if(d){d.open=false;d.querySelector('summary')?.focus();}}});
 root.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||!(e.target instanceof Element))return;
  const target=e.target.closest<HTMLDetailsElement>('details[open]');if(target){target.open=false;target.querySelector('summary')?.focus();e.stopPropagation();}
 });
 document.addEventListener('click',e=>{
  if(!(e.target instanceof Element))return;
  root.querySelectorAll<HTMLDetailsElement>('details[open]').forEach(d=>{if(!d.contains(e.target as Node))d.open=false});
 });
}
export function initFacetSearch(root:HTMLElement){
 root.querySelectorAll<HTMLInputElement>('[data-facet-search]').forEach(input=>input.addEventListener('input',()=>{
  const facet=input.closest('details');const needle=input.value.trim().toLowerCase();let shown=0;
  facet?.querySelectorAll<HTMLElement>('[data-option]').forEach(o=>{o.hidden=o.dataset.excluded==='true'||!(o.dataset.label||'').includes(needle);if(!o.hidden)shown++;});
  const empty=facet?.querySelector<HTMLElement>('.facet-empty');if(empty)empty.hidden=shown!==0;
 }));
}
export function setFacetCount(root:HTMLElement,name:string,count:number){
 const badge=root.querySelector<HTMLElement>('[data-facet="'+name+'"] [data-facet-count]');if(badge){badge.hidden=!count;badge.textContent=String(count);}
}
