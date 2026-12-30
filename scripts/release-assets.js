import { readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { RZSN_DESERT_STORM_IMAGE_PATHS } from '../assets/desert-storm-rzsn.js';
import { BUILD_VERSION_BASE } from '../assets/config.js';
const root=new URL('../',import.meta.url);
const version=BUILD_VERSION_BASE;
const modules=(await readdir(new URL('assets/',root))).filter(name=>name.endsWith('.js')).sort();
const guideImages=(await readdir(new URL('assets/member/practical-guides/',root))).filter(name=>name.endsWith('.webp')).sort().map(name=>`/assets/member/practical-guides/${name}`);
async function optionalWebpImages(directory) {
  try {
    return (await readdir(new URL(directory,root))).filter(name=>name.endsWith('.webp')).sort().map(name=>`/${directory}${name}`);
  } catch (error) {
    if(error?.code==='ENOENT') return [];
    throw error;
  }
}
const desertStormImages=(await optionalWebpImages('assets/member/rzsn-desert-storm/'))
  .filter(path=>RZSN_DESERT_STORM_IMAGE_PATHS.includes(path));
const imports=Object.fromEntries(modules.map(name=>[`/assets/${name}`,`/assets/${name}?v=${version}`]));
const map=`<script type="importmap" id="release-imports">${JSON.stringify({imports})}</script>`;
const indexUrl=new URL('index.html',root);
let html=await readFile(indexUrl,'utf8');
html=html.replace(/<script type="importmap" id="release-imports">[\s\S]*?<\/script>\n?/,'');
html=html.replace(/\n(?:\s*\n)+(?=<script type="module")/g,'\n');
html=html.replace(/<script type="module" src="\/assets\/app\.js(?:\?v=[^"]*)?"><\/script>/,`${map}\n<script type="module" src="/assets/app.js?v=${version}"></script>`);
html=html.replace(/href="(\/assets\/(?:hub|overview)\.css)(?:\?v=[^"]*)?"/g,`href="$1?v=${version}"`);
await writeFile(indexUrl,html);
const cssUrl=new URL('assets/hub.css',root);
const css=await readFile(cssUrl,'utf8');
await writeFile(cssUrl,css.replace(/@import\s+(?:url\()?(['"])(?:\.\/)?tokens\.css(?:\?v=[^'"]*)?\1\)?;/,`@import url('./tokens.css?v=${version}');`));
const workerUrl=new URL('service-worker.js',root);
let worker=await readFile(workerUrl,'utf8');
worker=worker.replace(/^const CACHE=.*?;\r?\nconst SHELL=.*?;/,`const CACHE='rzsn-shell-${version}';\nconst SHELL=${JSON.stringify(['/', '/index.html',...Object.values(imports),...['hub','overview','tokens'].map(name=>`/assets/${name}.css?v=${version}`),'/assets/member/train-guide-ui.webp','/assets/member/tower-of-victory.webp',`/assets/member/t10-research-guide.webp?v=${version}`,...guideImages,...desertStormImages,'/assets/member/teleport/teleport-vs.webp','/assets/member/teleport/teleport-place.webp','/assets/member/teleport/teleport-return.webp','/assets/member/teleport/teleport-season-grouping.png','/assets/member/teleport/teleport-season-server.png','/assets/member/gold-guide/gold-mine.png',...['quick','vs','daily','guides','season','harbor','missions','missions-extra','guide-motifs','wiki-power','wiki-market','wiki-alliance','polar-furnace','polar-map','polar-fortress','polar-resistance'].map(name=>'/assets/port/'+name+'.webp'), ...['sun-48','sun-192','sun-512','maskable'].map(name=>'/assets/port/'+name+'.png'),'/manifest.webmanifest'])};`);
const integrity={};
const shell=JSON.parse(worker.match(/^const SHELL=(.*);$/m)[1]);
for(const path of shell){
  if(path==='/'||/\.(?:png|webp|svg)(?:\?|$)/i.test(path))continue;
  const source=await readFile(new URL(path.slice(1).split('?')[0],root),'utf8');
  integrity[path]=createHash('sha256').update(source.replaceAll('\r\n','\n')).digest('base64');
}
worker=worker.replace(/^const INTEGRITY=.*;$/m,()=>`const INTEGRITY=${JSON.stringify(integrity)};`);
worker=worker.replace('// Keep a complete code release together when an installed app is reopened.','// Versioned module URLs avoid mixed old/new code during worker upgrades.');
await writeFile(workerUrl,worker);
console.log(`Release assets stamped: ${version}; ${modules.length} modules.`);
