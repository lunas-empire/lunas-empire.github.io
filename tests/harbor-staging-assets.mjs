// Browser matrices create many isolated contexts. Reuse public Luna assets only
// in this test process. No browser cookies, API traffic or profile data is shared.
const origin='https://lunas-empire.github.io';
const publicFile=/^\/(?:index\.html|manifest\.webmanifest|assets\/[\w./-]+\.(?:js|css|webp|png|jpe?g|svg|ico|woff2?))?$/i;

export function stagingAssets(read=fetch){
 const entries=new Map();
 let limited=false;
 async function load(url){
  if(limited)throw Error('Staging rate limit reached');
  const response=await read(url,{redirect:'error',credentials:'omit'});
  if(response.status===429)limited=true;
  if(response.status!==200)throw Error('Luna returned '+response.status+' for '+url.pathname);
  return {status:200,contentType:response.headers.get('content-type'),body:Buffer.from(await response.arrayBuffer())};
 }
 return async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin!==origin||request.method()!=='GET'||!publicFile.test(url.pathname)||
    url.username||url.password||url.search&&!/^\?v=[\w.-]+$/.test(url.search)||
    request.headers().authorization||request.headers().range)return route.continue();
  url.hash='';
  if(!entries.has(url.href))entries.set(url.href,load(url));
  return route.fulfill(await entries.get(url.href));
 };
}
export const publicStagingAsset=stagingAssets();
