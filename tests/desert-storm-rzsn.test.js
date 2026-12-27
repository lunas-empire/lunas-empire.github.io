import test from 'node:test';
import assert from 'node:assert/strict';
import { createPublicServer } from '../scripts/serve.js';
import { readFile, access } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { LANGUAGES } from '../assets/i18n.js';
import { practicalGuideHtml } from '../assets/practical-guides.js';
import { RZSN_DESERT_STORM_COPY, RZSN_DESERT_STORM_IMAGE_PATHS, desertStormRzsnHtml } from '../assets/desert-storm-rzsn.js';

const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

test('RZSN Desert Storm strategy has complete localized copy in all 15 languages',()=>{
  assert.deepEqual(Object.keys(RZSN_DESERT_STORM_COPY).sort(),Object.keys(LANGUAGES).sort());
  for(const [lang,copy] of Object.entries(RZSN_DESERT_STORM_COPY)) {
    for(const key of ['strategyTitle','scope','mapTitle','fixedTitle','jumperTitle','jumperStart','siloPriority','jumperFlow','infoRule','unlockNote','buildingsTitle','verify','fridayTitle','historyDisclaimer','latestWins']) {
      assert.ok(copy[key]?.trim().length>1,`${lang}: ${key}`);
      if(lang!=='en' && !['jumperTitle'].includes(key)) assert.notEqual(copy[key],RZSN_DESERT_STORM_COPY.en[key],`${lang}: English fallback in ${key}`);
    }
    assert.equal(copy.fixedRules.length,3,`${lang}: fixed directives`);
    assert.equal(copy.captions.length,4,`${lang}: image captions`);
    assert.equal(copy.buildings.length,7,`${lang}: building reference`);
  }
});

test('RZSN strategy uses only the four public strategy images as responsive linked figures',()=>{
  assert.deepEqual(RZSN_DESERT_STORM_IMAGE_PATHS,[
    '/assets/member/rzsn-desert-storm/battlefield-positions.webp',
    '/assets/member/rzsn-desert-storm/buildings.webp',
    '/assets/member/rzsn-desert-storm/fixed-position.webp',
    '/assets/member/rzsn-desert-storm/jumper.webp'
  ]);
  const fragment=JSDOM.fragment(desertStormRzsnHtml('en',escape));
  const images=[...fragment.querySelectorAll('figure.rzsn-strategy__photo img')];
  assert.equal(images.length,RZSN_DESERT_STORM_IMAGE_PATHS.length);
  assert.deepEqual(images.map(image=>image.getAttribute('src')).sort(),[...RZSN_DESERT_STORM_IMAGE_PATHS].sort());
  for(const image of images) {
    assert.equal(image.getAttribute('loading'),'lazy');
    assert.equal(image.getAttribute('decoding'),'async');
    assert.ok(image.getAttribute('sizes'));
    assert.equal(image.parentElement.getAttribute('href'),image.getAttribute('src'));
    assert.match(image.closest('figure').querySelector('figcaption').textContent,/RZSN · Oct 9, 2026/);
  }
});

test('Historic A and B sides retain only positions and team sizes, in every language',()=>{
  for(const [lang,copy] of Object.entries(RZSN_DESERT_STORM_COPY)) {
    const number=new Intl.NumberFormat(lang);
    const fragment=JSDOM.fragment(desertStormRzsnHtml(lang,escape));
    const table=[...fragment.querySelectorAll('.practical-table')].at(-1);
    const rows=[...table.querySelectorAll('tbody tr')].map(tr=>[...tr.cells].map(cell=>cell.textContent));
    const expected=[[3,6,3],[4,5,3],[5,4,3],[8,8,2]].map(row=>row.map(n=>number.format(n)));
    expected[3][2]+=' · '+copy.scienceHub;
    assert.deepEqual(rows,expected,lang);
    assert.equal(table.parentElement.nextElementSibling.textContent,copy.jumperTitle+' · '+number.format(9),lang);
    assert.equal(table.parentElement.nextElementSibling.nextElementSibling.textContent,copy.siloPriority);
    assert.equal(fragment.textContent.split(copy.historyDisclaimer).length,2);
  }
});

test('Local-only roster image stays outside the public server and offline assets',async t=>{
  const server=createPublicServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const base='http://127.0.0.1:'+server.address().port;
  const privatePath='/assets/member/rzsn-desert-storm/friday-announcement.webp';
  const worker=await readFile(new URL('../service-worker.js',import.meta.url),'utf8');
  assert.equal(worker.includes(privatePath),false);
  assert.equal((await fetch(base+privatePath)).status,404);
  assert.equal((await fetch(base+RZSN_DESERT_STORM_IMAGE_PATHS[0])).status,200);
});

test('RZSN jumper order, ten-minute unlock and historical disclaimer are explicit',()=>{
  const text=JSDOM.fragment(desertStormRzsnHtml('en',escape)).textContent;
  assert.match(text,/Start at 2 and 7/);
  assert.match(text,/From minute 10, one designated player goes alone to the Nuclear Silo \(10\)/);
  assert.match(text,/highest priority/);
  assert.match(text,/favor 11/);
  assert.match(text,/Never prioritize 1/);
  assert.match(text,/10 unlocks only after ten minutes/);
  assert.match(text,/not permanent player assignments or an attendance promise/);
  assert.match(text,/latest announcement always overrides this old roster/);
});

test('Desert Storm extension remains escaped, scoped and free of excluded campaign copy',async()=>{
  for(const lang of Object.keys(LANGUAGES)) {
    const fragment=JSDOM.fragment(practicalGuideHtml('desert-storm',lang,escape));
    assert.equal(fragment.querySelectorAll('.rzsn-strategy').length,1,lang);
    assert.equal(fragment.querySelectorAll('script,[onload],[onclick],a[href^="javascript:"]').length,0,lang);
    assert.ok(fragment.querySelector('footer.practical-sources a[href="https://www.lastwars.net/desert-storm"]'),lang);
  }
  const source=await readFile(new URL('../assets/desert-storm-rzsn.js',import.meta.url),'utf8');
  assert.doesNotMatch(source,/Season\s*2|Polar\s+Storm|Age\s+of\s+Oil/i);
  assert.throws(()=>desertStormRzsnHtml('<img onerror=alert(1)>',escape),RangeError);
});

test('release asset script discovers staged Desert Storm images and safely permits a missing directory',async()=>{
  const source=await readFile(new URL('../scripts/release-assets.js',import.meta.url),'utf8');
  assert.match(source,/optionalWebpImages\('assets\/member\/rzsn-desert-storm\/'\)/);
  assert.match(source,/error\?\.code==='ENOENT'/);
  assert.match(source,/\.\.\.desertStormImages/);
  for(const path of RZSN_DESERT_STORM_IMAGE_PATHS) {
    try {
      await access(new URL('..'+path,import.meta.url));
      const worker=await readFile(new URL('../service-worker.js',import.meta.url),'utf8');
      assert.ok(worker.includes(path),`${path}: staged image missing from offline shell`);
    } catch (error) {
      if(error?.code!=='ENOENT') throw error;
    }
  }
});
