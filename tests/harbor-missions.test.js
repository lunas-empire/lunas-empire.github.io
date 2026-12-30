import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { LANGUAGES } from '../assets/i18n.js';
import { DAILY_GUIDES, TASKS } from '../assets/content.js';
import { guideArt } from '../assets/guide-library-nav.js';
import { shortTask, missionArt } from '../assets/harbor.js';

test('Quick VS instructions cover all seven days in each supported language',()=>{
  const keys=new Set(Object.values(DAILY_GUIDES).flatMap(day=>day.tasks));
  for (const id of [...keys,'s2FuelTask']) {
    for (const language of Object.keys(LANGUAGES)) {
      const label=shortTask(id,language);
      assert.ok(label?.trim(),language+' '+id);
      if (id==='gatheringPrep') assert.match(label,/00:05 ST/);
    }
  }
});

test('Artwork stays within the offline sheet and distinguishes key tasks',async()=>{
  for (const task of TASKS) {
    const cell=missionArt(task,'daily');
    assert.ok(Number.isInteger(cell)&&cell>=0&&cell<40);
  }
  const ids=['minister','radarClaim','shield','research','s2KitchenTask','s2FuelTask'];
  assert.equal(new Set(ids.map(id=>missionArt({id},'vs'))).size,ids.length);
  const worker=await readFile(new URL('../service-worker.js',import.meta.url),'utf8');
  assert.ok(worker.includes('/assets/port/missions.webp'));
  assert.ok(worker.includes('/assets/port/missions-extra.webp'));
  assert.ok(worker.includes('/assets/port/guide-motifs.webp'));
  const icons=['train','ur-gear-blueprints','black-market','s2-heat','s2-dig-sites','s2-factories','s2-virus','s2-oil',
   'polar-storm','s2-temperature','s2-factions','s2-weapons','hero-squad-formations','s2-violet','ghost-ops','tech'];
  const css=await readFile(new URL('../assets/overview.css',import.meta.url),'utf8');
  for(const [index,id] of icons.entries()){
    assert.equal(guideArt(id),24+index,id);
    assert.ok(css.includes('[data-art="'+guideArt(id)+'"]'));
  }
  assert.notEqual(guideArt('train'),missionArt({id:'trucks'}));
  assert.equal(guideArt('s2-factories'),missionArt({id:'s2StartFactory'}));
  for(const [a,b] of [['shield','s2BeastTask'],['drone','stamina1'],['mobilize','drone'],['minister','vip']])
    assert.notEqual(missionArt({id:a}),missionArt({id:b}));
});
