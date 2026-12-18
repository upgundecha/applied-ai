import { readFileSync,mkdirSync,writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { buildCatalog, type Config } from './catalog.ts';
const root=fileURLToPath(new URL('..',import.meta.url));const repo=resolve(root,'..');
const readJson=(file:string)=>JSON.parse(readFileSync(resolve(root,'config',file),'utf8'));
const config:Config={companies:readJson('companies.json'),industries:readJson('industries.json'),topics:readJson('topics.json'),overrides:readJson('overrides.json')};
let updatedAt:string|null=null;const lineDates=new Map<number,string>();
try {
  updatedAt=execFileSync('git',['log','-1','--format=%cI','--','README.md','website/config'],{cwd:repo,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()||null;
  const blame=execFileSync('git',['blame','--line-porcelain','--','README.md'],{cwd:repo,encoding:'utf8',maxBuffer:35*1024*1024,stdio:['ignore','pipe','ignore']});
  let line=0,date:string|null=null;
  for(const s of blame.split('\n')){
    const m=s.match(/^[0-9a-f^]+ \d+ (\d+)(?: \d+)?$/);if(m){line=Number(m[1]);date=null;}
    else if(s.startsWith('committer-time ')){const sec=Number(s.slice(15));if(Number.isFinite(sec)&&sec>0)date=new Date(sec*1000).toISOString();}
    else if(s.startsWith('\t')&&line&&date)lineDates.set(line,date);
  }
}catch{console.warn('Git history unavailable: catalog and per-company update dates omitted.');}
const {catalog,warnings}=buildCatalog(readFileSync(resolve(repo,'README.md'),'utf8'),config,{lineDates,updatedAt});
mkdirSync(resolve(root,'src/generated'),{recursive:true});
writeFileSync(resolve(root,'src/generated/catalog.json'),JSON.stringify(catalog)+'\n');
for(const warning of warnings)console.warn('Catalog:',warning);
console.log('Catalog generated:',JSON.stringify(catalog.stats));
