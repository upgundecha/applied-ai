import { readdirSync,writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join,relative } from 'node:path';
const dist=fileURLToPath(new URL('../dist',import.meta.url));
const site='https://upgundecha.github.io/applied-ai/';
const pages:string[]=[];
function walk(dir:string){for(const e of readdirSync(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isDirectory())walk(p);else if(e.name==='index.html'){const rel=relative(dist,dir).split('\\').join('/');pages.push(site+(rel?rel+'/':''));}}}
walk(dist);
writeFileSync(join(dist,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+pages.sort().map(url=>'<url><loc>'+url+'</loc></url>').join('')+'</urlset>\n');
writeFileSync(join(dist,'robots.txt'),'User-agent: *\nAllow: /\nSitemap: '+site+'sitemap.xml\n');
console.log('Sitemap generated for '+pages.length+' pages.');
