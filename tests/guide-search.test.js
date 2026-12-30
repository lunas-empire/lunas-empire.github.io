import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { memberRoute, guideHash, guideUrl } from '../assets/guide-links.js';
import { LANGUAGES } from '../assets/i18n.js';
import { specialGuideCopy } from '../assets/special-guide-i18n.js';

const app=await readFile(new URL('../assets/app.js',import.meta.url),'utf8');

test('guide discovery uses search and five topic areas, not legacy filter chips',()=>{
  assert.match(app,/function applyGuideFilters\(\)/);
  assert.match(app,/updateGuideLibrary\(main/);
  assert.match(app,/guideLanding\(/);
  assert.match(app,/guideTopicSection\(/);
  assert.doesNotMatch(app,/data-guide-filter=/);
});

test('guide search matches titles and relevant synonyms',()=>{
  assert.match(app,/guideSearchQuery=event\.target\.value/);
  assert.match(app,/guideTopicSelected=category\.dataset\.guideTopicSelect/);
  assert.match(app,/guideTopicSelected=guideTopicOf\(route\.guideId\)/);
});

test('topic navigation shows five non-duplicated categories',async()=>{
  const {GUIDE_TOPIC_ORDER,guideTopicOf,guideTopicCount,guideSearchExtra}=await import('../assets/guide-library-nav.js');
  const {SEASON_GUIDE_ROADMAP}=await import('../assets/season.js');
  const {WEEKDAYS}=await import('../assets/engine.js');
  assert.deepEqual(GUIDE_TOPIC_ORDER,['alliance','power','vs','season','economy']);
  assert.equal(guideTopicOf('t10'),'power');
  assert.equal(guideTopicOf('generals-trial'),'alliance');
  assert.equal(guideTopicOf('black-market'),'economy');
  assert.equal(guideTopicOf('mason'),'season');
  assert.equal(guideTopicOf('vs-friday'),'vs');
  assert.ok(guideSearchExtra('t10').includes('unit x'));
  assert.equal(guideTopicCount('season',SEASON_GUIDE_ROADMAP,WEEKDAYS),18);
});

test('new category navigation has human translations across all 15 languages',async()=>{
  const {GUIDE_NAV_TEXT}=await import('../assets/guide-library-nav-i18n.js');
  assert.deepEqual(Object.keys(GUIDE_NAV_TEXT).sort(),Object.keys(LANGUAGES).sort());
  for(const [lang,copy] of Object.entries(GUIDE_NAV_TEXT))for(const key of ['featured','browse','back','alliance','power','vs','season','economy','count'])
    assert.ok(copy[key]?.trim().length>2,lang+' '+key);
});
test('guide subsection routes are backwards compatible and shareable',()=>{
  assert.deepEqual(memberRoute('#guides/tech'),{view:'guides',guideId:'tech',sectionId:''});
  assert.deepEqual(memberRoute('#guides/tech/research-speed'),{view:'guides',guideId:'tech',sectionId:'research-speed'});
  assert.equal(guideHash('profession','level-20-35'),'#guides/profession/level-20-35');
  assert.equal(guideUrl('tech','https://rzsn-home.github.io/#today','mastery'),'https://rzsn-home.github.io/#guides/tech/mastery');
});

test('Tech and Profession explanatory copy exists for all 15 public languages',()=>{
  assert.equal(Object.keys(LANGUAGES).length,15);
  for (const lang of Object.keys(LANGUAGES)) {
    const copy=specialGuideCopy(lang);
    for (const key of ['generalTitle']) {
      assert.equal(typeof copy[key],'string',`${lang} ${key}`);
      assert.ok(copy[key].trim().length>1,`${lang} ${key}`);
    }
    for (const key of ['techIntro','speedText','masteryText','orderText','profIntro','profCap','profEarlyText','profMidText','profFinalText','profUsageText']) {
      assert.equal(typeof copy[key],'string',`${lang} ${key}`);
      assert.ok(copy[key].trim().length>12,`${lang} ${key}`);
    }
  }
});

test('speed bonuses apply to speed, and the guide distinguishes the instant effect',()=>{
 for(const lang of Object.keys(LANGUAGES)){
  const copy=specialGuideCopy(lang).speedText;
  assert.match(copy,/50\s*%/,lang);
  assert.match(copy,/20\s*%/,lang);
  assert.match(copy,/1[ ,.]*200/,lang);
 }
 assert.match(specialGuideCopy('de').speedText,/50 % Forschungstempo/);
 assert.match(specialGuideCopy('en').speedText,/50% research speed/);
});
test('all localized names point to the existing Resistance Center in guide search',async()=>{
 const {centerTitle}=await import('../assets/resistance-title.js');
 const {searchIndex,rankGuides}=await import('../assets/guide-library-filter.js');
 for(const lang of Object.keys(LANGUAGES)){
  const title=centerTitle(lang);
  const index=searchIndex([{id:'s2-virus',title:'Viral resistance guide'},{id:'resistance',title}],lang);
  assert.equal(rankGuides(index,title,lang)[0]?.id,'resistance',lang);
  for(const term of ['residenz zentrum','doom elite','furnace calculator','resistenzrechner'])
   assert.equal(rankGuides(index,term,lang)[0]?.id,'resistance',term);
 }
});
test('long illustrated guide paragraphs retain the entire explanation and grouped numbers',async()=>{
 const {prepareArticle}=await import('../assets/guide-library-ui.js');
 const {JSDOM}=await import('jsdom');
 for(const locale of ['th','km','de','fr']){
  const s=('Alpha (Season 2) → Beta 1 200 '+('ทดสอบระบบความต้านทาน '.repeat(3))+'→ Gamma ').repeat(4);
  const dom=new JSDOM('<div id="a"><article><p></p></article></div>');
  const root=dom.window.document.getElementById('a');
  root.querySelector('p').textContent=s;
  prepareArticle(root,{id:'s2-test',locale,title:'Demo',t:k=>k});
  const texts=Array.from(root.querySelectorAll('p'),e=>e.textContent);
  assert.ok(texts.length>1);assert.equal(texts.join(''),s);
  for(const text of texts)assert.doesNotMatch(text,/^200|^2\)|1 $/);
  dom.window.close();
 }
});
