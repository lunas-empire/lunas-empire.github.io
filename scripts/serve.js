import { RZSN_DESERT_STORM_IMAGE_PATHS } from '../assets/desert-storm-rzsn.js';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, join, extname } from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json; charset=utf-8','.bin':'application/octet-stream','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
export function createPublicServer() {
  return createServer(async(req,res)=>{
    const path=(req.url || '/').split('?')[0];
    const adminFile=['/admin','/admin/','/admin/index.html'].includes(path)?'admin/index.html'
      : /^\/admin\/(?:app|crypto)\.js$/.test(path) || /^\/admin\/(?:styles|wiki-theme)\.css$/.test(path) || path==='/admin/data/manifest.json' || path==='/admin/data/wiki.bin' || /^\/admin\/data\/images\/(?:image|\d+)\.(?:png|jpg)\.bin$/.test(path)?path.slice(1):null;
    const demoFile=['/command-center','/command-center/','/command-center/index.html'].includes(path)?'command-center/index.html':null;
    const file=path==='/'||path==='/index.html'?'index.html':['/s1','/s1/','/s1/index.html'].includes(path)?'s1/index.html':['/manifest.webmanifest','/service-worker.js'].includes(path)?path.slice(1):/^\/assets\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.(js|css|svg|webp|png)$/.test(path)?path.slice(1):adminFile||demoFile;
    res.setHeader('Cache-Control','no-cache');
    res.setHeader('X-Content-Type-Options','nosniff');
    const outsideGuide=path.startsWith('/assets/member/rzsn-desert-storm/')&&!RZSN_DESERT_STORM_IMAGE_PATHS.includes(path);
    if (!file || outsideGuide) {res.writeHead(404);return res.end('Not found.');}
    try {const data=await readFile(join(root,file));res.writeHead(200,{'Content-Type':types[extname(file)]});res.end(data);}
    catch {res.writeHead(404);res.end('Not found.');}
  });
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  createPublicServer().listen(Number(process.env.PORT || 8787),'127.0.0.1',()=>console.log('Member Hub: http://127.0.0.1:8787'));
}
