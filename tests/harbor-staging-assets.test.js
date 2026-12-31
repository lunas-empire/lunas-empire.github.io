import test from 'node:test';
import assert from 'node:assert/strict';
import {stagingAssets} from './harbor-staging-assets.mjs';

const origin='https://lunas-empire.github.io/';
const route=(path,headers={},method='GET')=>({
 request:()=>({url:()=>new URL(path,origin).href,method:()=>method,headers:()=>headers}),
 continue:()=>null,fulfill:response=>response
});

test('Luna browser matrix shares each public version once across isolated pages',async()=>{
 let count=0;
 const serve=stagingAssets(async(url,opts)=>{
  assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');
  count++;
  return new Response(url.search,{headers:{'content-type':'text/javascript'}});
 });
 const [one,two]=await Promise.all([serve(route('assets/app.js?v=a')),serve(route('assets/app.js?v=a'))]);
 assert.equal(count,1);
 assert.deepEqual(one,two);
 assert.equal(one.contentType,'text/javascript');
 assert.equal((await serve(route('assets/app.js?v=b'))).body.toString(),'?v=b');
 await serve(route('#quick'));await serve(route('#vs'));assert.equal(count,3);
});

test('Luna test cache leaves other origins, queries and protected requests to existing handlers',async()=>{
 const serve=stagingAssets(()=>assert.fail('unexpected network read'));
 for(const request of [route('https://example.test/'),route('api/session'),route('admin/'),route('assets/demo.js?query=x'),
   route('assets/demo.js',{authorization:'test'}),route('assets/demo.js',{range:'bytes=0-8'}),route('index.html',{},'POST')]){
  assert.equal(await serve(request),null);
 }
});

test('HTTP errors fail the matrix and a rate limit stops further public downloads',async()=>{
 let count=0;
 const serve=stagingAssets(async()=>{count++;return new Response('',{status:429})});
 await assert.rejects(serve(route('assets/config.js')),/429/);
 await assert.rejects(serve(route('assets/app.js')),/rate limit/);
 assert.equal(count,1);
});

test('cold staging runs bound parallel asset requests without dropping any files',async()=>{
 let active=0,peak=0,total=0;
 const serve=stagingAssets(async()=>{
  total++;active++;peak=Math.max(peak,active);
  await new Promise(resolve=>setImmediate(resolve));
  active--;
  return new Response('asset');
 });
 const files=await Promise.all(Array.from({length:83},(_,i)=>serve(route('assets/module-'+i+'.js'))));
 assert.equal(peak,6);
 assert.equal(total,83);
 assert.ok(files.every(file=>file.status===200));
});
