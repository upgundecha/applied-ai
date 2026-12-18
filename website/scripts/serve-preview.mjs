// Serve the compiled directory at the actual GitHub Pages subpath for browser tests.
import {createServer} from 'node:http';
import {createReadStream,statSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../dist/',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.xml':'application/xml','.txt':'text/plain'};
const server=createServer((req,res)=>{
 try {
  const url=new URL(req.url,'http://localhost');
  if(!url.pathname.startsWith('/applied-ai/')) {res.writeHead(404);res.end('Not found');return;}
  let file=resolve(root,decodeURIComponent(url.pathname.slice('/applied-ai/'.length)));
  if(file!==root.slice(0,-1)&&!file.startsWith(root)){res.writeHead(403);res.end();return;}
  if(statSync(file).isDirectory())file=resolve(file,'index.html');
  const size=statSync(file).size;
  res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Content-Length':size});
  if(req.method==='HEAD')res.end();else createReadStream(file).pipe(res);
 }catch{res.writeHead(404);res.end('Not found');}
});
server.listen(4321,'127.0.0.1',()=>console.log('Preview: http://127.0.0.1:4321/applied-ai/'));
