import http from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../site/',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.pbf':'application/x-protobuf','.txt':'text/plain;charset=utf-8'};
http.createServer(async(req,res)=>{
 try {
  const request=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  const file=path.resolve(root,'.'+(request==='/'?'/index.html':request));
  if(!file.startsWith(root))throw Error();
  const content=await readFile(file);
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache','Permissions-Policy':'geolocation=(self)','X-Content-Type-Options':'nosniff'});
  res.end(content);
 } catch{res.writeHead(404).end()}
}).listen(4176,'127.0.0.1',()=>console.log('http://127.0.0.1:4176/'));
