import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {renderDataQuality} from '../assets/officer-data-quality.js';

const result={
 sources:{profile:{week:'2026-W46',captured_at:'2026-11-15T10:00:00Z',is_complete:0},vs:{week:'2026-W46',state:'final'},lw:{report_date:'2026-11-15',created_at:'2026-11-15T11:00:00Z'}},
 coverage:{open_reviews:2,unverified_aliases:1,unmatched_lw:3,pending_protocol:4,generic_protocol:5,incomplete_days:[{weekday:0,n:2}]},
 registry_conflicts:[{id:'member-1',status:'active',lifecycle:'former'}],
 anomalies:[{member_id:'member-1',metric:'power',previous_value:100000,current_value:250000,absolute_change:150000,percent_change:150}]
};
const operations={members:[{id:'member-1',name:'Synthetic Member'}]};

test('Data quality view links every issue to its actual workflow and preserves uncertainty',()=>{
 const html=renderDataQuality(result,operations,{numberText:String});
 const dom=new JSDOM(html),doc=dom.window.document;
 assert.equal(doc.querySelector('[data-native-action="review-open"]').textContent.includes('2'),true);
 assert.equal(doc.querySelector('[data-officer-tab="lwImport"]').textContent.includes('3'),true);
 assert.equal(doc.querySelector('[data-officer-tab="watch"]').textContent.includes('1'),true);
 assert.equal(doc.querySelector('[data-officer-tab="reviews"]').textContent.includes('4'),true);
 assert.equal(doc.querySelector('[data-officer-tab="events"]').textContent.includes('5'),true);
 assert.match(doc.body.textContent,/fehlen möglicherweise Mitglieder/);
 assert.match(doc.body.textContent,/100000 → 250000/);
 assert.match(doc.body.textContent,/Aktiv ↔ Archiv/);
 const day=doc.querySelector('[data-officer-tab=vs]');
 assert.equal(day.dataset.ocDay,'0');assert.equal(day.dataset.ocCategory,'unknown');assert.equal(day.dataset.ocWeek,'2026-W46');
 assert.equal(doc.querySelector('.native-quality-sources').closest('details').open,false);
 assert.equal(doc.querySelectorAll('[data-native-member="member-1"]').length,2);
 assert.doesNotMatch(html,/undefined/);
 dom.window.close();
});

test('Data quality person buttons wrap their evidence instead of clipping on mobile',async()=>{
 const css=await readFile(new URL('../assets/hub.css',import.meta.url),'utf8');
 assert.match(css,/\.native-quality-person\{[^}]*white-space:normal/);
 assert.match(css,/\.native-quality-person>button\{[^}]*display:grid;[^}]*white-space:normal/);
});

test('Capture coverage distinguishes zero, missing and different snapshots',async()=>{
 const {captureStatus}=await import('../assets/officer-data-quality.js');
 const week='2026-W51',sources={profile:{week,captured_at:'a',is_complete:1},vs:{week}};
 const profile={week,captured_at:'a',active:99,metrics:{power:{verified:0},kills:{verified:98}}};
 const dayTotals=Array.from({length:6},(_,weekday)=>({weekday,passed:95,failed:3,unknown:1}));
 const render=()=>captureStatus({sources,coverage:{open_reviews:0}},{weeks:[profile]},{weeks:[{week,state:'final',dayTotals}]});
 assert.match(render(),/>0 \/ 99</);assert.match(render(),/>98 \/ 99</);assert.match(render(),/>588 \/ 594</);
 sources.profile.captured_at='b';dayTotals.pop();
 assert.doesNotMatch(render(),/98 \/ 99|588 \/ 594/);
 assert.match(render(),/Ungeklärt/);
});

test('Missing sources cannot be rendered as zero, a partial response must not clear concerns',()=>{
 const partial=new JSDOM(renderDataQuality({coverage:{unmatched_lw:0,open_reviews:null}},null)).window.document;
 assert.match(partial.querySelector('[data-native-action]').textContent,/Ungeklärt/);
 assert.equal(partial.querySelector('[data-officer-tab=lwImport] strong').textContent,'0');
 assert.doesNotMatch(partial.body.textContent,/Prüfung offen · 0|Keine Sprungwerte|undefined|null/);
 assert.ok(partial.querySelector('[role=status]'));
});
