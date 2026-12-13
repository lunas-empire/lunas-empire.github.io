/** Two-train plan: private, read-only projection of the officer's Google Sheet.
 * No roster data or source URL is stored in this public repository.
 * Sheet assignments are NOT evidence of completed rides.
 */
import {MEMBER_TRAIN_GUIDE} from './train-guide.js';

export const TRAIN_START='2026-12-09';
const DAY=86400000;
const weekdays=['R5 Day',"Members' Day",'Donation King',"Members' Day",'Game Day','War Hero','VS Hero'];
const weekdaysShort=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const normalize=s=>String(s??'').normalize('NFKC').replace(/[\u200B-\u200D\u2060\uFEFF]/g,'').trim().replace(/\s+/g,' ').toLocaleLowerCase('en-US');
const dateMs=d=>Date.parse(d+'T00:00:00Z');
const iso=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(dateMs(d))&&new Date(dateMs(d)).toISOString().slice(0,10)===d;
export const addTrainDays=(d,n)=>new Date(dateMs(d)+n*DAY).toISOString().slice(0,10);
const dow=d=>(new Date(dateMs(d)).getUTCDay()+6)%7;
export const trainTheme=d=>weekdays[dow(d)];
export function trainSheetExportUrl(source){
 const u=new URL(String(source).trim());
 const match=u.pathname.match(/^\/spreadsheets\/d\/([A-Za-z0-9_-]{20,150})(?:\/(?:edit|view|htmlview|export))?\/?$/);
 if(u.protocol!=='https:'||u.hostname!=='docs.google.com'||u.port||u.username||u.password||!match)throw Error('Use a valid HTTPS Google Sheets link.');
 const gid=u.searchParams.get('gid')||new URLSearchParams(u.hash.slice(1)).get('gid');
 if(gid!==null&&!/^\d{1,12}$/.test(gid))throw Error('Invalid sheet tab ID.');
 const out=new URL('https://docs.google.com/spreadsheets/d/'+match[1]+'/export');
 out.searchParams.set('format','csv');
 if(gid!==null)out.searchParams.set('gid',gid);
 return out.href;
}
export function parseTrainCsv(text){
 if(typeof text!=='string'||text.length>2_000_000)throw Error('Invalid or oversized CSV.');
 text=text.replace(/^\uFEFF/,'');
 const table=[];let row=[],cell='',quoted=false,closed=false;
 const finishCell=()=>{row.push(cell);cell='';closed=false};
 const finishRow=()=>{finishCell();table.push(row);row=[]};
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else{quoted=false;closed=true}}else cell+=c;continue}
  if(c==='"'&&!cell&&!closed){quoted=true;continue}
  if(c===','){finishCell();continue}
  if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;finishRow();continue}
  if(closed||c==='"')throw Error('Malformed CSV quoting.');
  cell+=c;
 }
 if(quoted)throw Error('Unclosed CSV field.');
 if(cell||row.length||closed)finishRow();
 const head=table.shift()?.map(normalize);
 if(!head||head[1]!=='date'||head[2]!=='train no. 1 (r4)'||head[3]!=='train no. 2 (r3)'||head[4]!=='notes')throw Error('Wrong tab or changed columns. Select Train Conductor Overview.');
 const result=[],seen=new Set();
 for(const r of table){
  if(!r.some(s=>s.trim()))continue;
  const [day,date,one='',two='',notes='']=r.map(s=>s.trim());
  if(!iso(date)||seen.has(date))throw Error('Invalid or duplicate date in source: '+String(date));
  if(day&&normalize(day)!==normalize(weekdaysShort[dow(date)]))throw Error('Weekday/date mismatch: '+date);
  if(one.length>160||two.length>160||notes.length>2000||r.slice(5).some(s=>s.trim()))throw Error('Unexpected cells: '+date);
  seen.add(date);result.push({date,one,two,notes});
 }
 if(!result.length)throw Error('No timetable rows received.');
 return result.sort((a,b)=>a.date.localeCompare(b.date));
}
export function buildTrainTimetable({rows,members=[],history=[],today,absences=[],aliasCoverageComplete=true,vsWeeks=[],donationWeeks=[],protocolEvents=[],protocolAvailable=false}){
 if(!iso(today))throw Error('Invalid alliance date.');
 const ids=new Map(members.filter(m=>m.id).map(m=>[m.id,m]));
 const names=new Map();
 function add(name,id){
  const k=normalize(name);if(!k||!ids.has(id))return;
  if(!names.has(k))names.set(k,new Set());
  names.get(k).add(id);
 }
 for(const m of members){
  add(m.name,m.id);
  for(const a of m.aliases||[]){if(typeof a==='object'&&a.verified===true)add(a.alias,m.id)}
 }
 // Only explicit permanent-ID links from the existing train history may add
 // alternative spellings; never infer a member from substring or edit distance.
 for(const h of history)if(h.linked===true&&h.member_id&&h.original_name)add(h.original_name,h.member_id);
 const resolve=source=>{
  const found=names.get(normalize(source));
  const member=found?.size===1?ids.get([...found][0]):null;
  return {source,member:member||null,identity:!source?'open':member?'linked':found?.size>1?'ambiguous':'unresolved'};
 };
 const sourceByDate=new Map(rows.map(r=>[r.date,r]));
 const anchors=Array.from({length:5},(_,i)=>resolve(sourceByDate.get(addTrainDays(TRAIN_START,i))?.one||''));
 const rotationValid=anchors.every(a=>a.member?.rank==='R4'&&a.member.status==='active')&&new Set(anchors.map(a=>a.member?.id)).size===5;
 const r5s=members.filter(m=>m.rank==='R5'&&m.status==='active');
 function expected(date){
  if(dow(date)===0)return r5s.length===1?r5s[0]:null;
  if(date<TRAIN_START||!rotationValid)return null;
  let n=0;for(let d=TRAIN_START;d<date;d=addTrainDays(d,1))if(dow(d)!==0)n++;
  return anchors[n%5].member;
 }
 const mapped=rows.map(r=>({...r,slots:[resolve(r.one),resolve(r.two)]}));
 const plannedById=new Map();
 for(const r of mapped)for(const slot of r.slots){
  if(!slot.member)continue;
  if(!plannedById.has(slot.member.id))plannedById.set(slot.member.id,new Set());
  plannedById.get(slot.member.id).add(r.date);
 }
 const doneById=new Map();
 for(const h of history)if(h.status==='completed'&&h.linked===true&&h.member_id&&iso(h.date)){
  if(!doneById.has(h.member_id))doneById.set(h.member_id,new Set());
  doneById.get(h.member_id).add(h.date);
 }
 function previous(dates,date){
  return [...(dates||[])].filter(d=>d<date).sort().at(-1)||null;
 }
 function cooldown(date,id){
  const last=previous(doneById.get(id),date),assigned=previous(plannedById.get(id),date);
  const recent=d=>!!d&&(dateMs(date)-dateMs(d))/DAY<14;
  return {last,assigned,completedBlocked:recent(last),sheetBlocked:recent(assigned)};
 }
 const mappedByDate=new Map(mapped.map(r=>[r.date,r]));
 const appointments=protocolEvents.filter(p=>p.event==='train_leader_appointed'&&iso(String(p.game_timestamp||'').slice(0,10)));
 const byAppointmentDate=new Map();
 for(const p of appointments){
  const date=p.game_timestamp.slice(0,10);
  if(!byAppointmentDate.has(date))byAppointmentDate.set(date,[]);
  byAppointmentDate.get(date).push(p);
 }
 function enrich(date){
  const r=mappedByDate.get(date),monday=dow(date)===0,officer=expected(date);
  const slots=(r?.slots||[resolve(''),resolve('')]).map((s,i)=>{
   const warnings=[],member=s.member,role=monday?'R5':i===0?'R4':'R3';
   if(s.source&&!member)warnings.push(s.identity==='ambiguous'?'Ambiguous ID':'Unresolved ID');
   if(member&&date>=today&&(member.status!=='active'||member.rank!==role))warnings.push('Current rank/status differs from '+role);
   if(member&&date>=today&&absences.some(a=>a.member_id===member.id&&a.start_date<=date&&a.end_date>=date))warnings.push('Absent');
   if(i===1&&!monday&&member){
    const c=cooldown(date,member.id);
    if(c.completedBlocked)warnings.push('14-day recorded ride restriction: '+c.last);
    else if(c.sheetBlocked)warnings.push('Recent sheet assignment: '+c.assigned+' (not completion proof)');
    if(r?.slots[0].member?.id===member.id)warnings.push('Same conductor in both slots');
   }
   if((i===0||monday)&&member&&officer&&member.id!==officer.id)warnings.push('Rotation differs — verify swap');
   return {...s,role,warnings,expected:i===0||monday?officer:null};
  });
  const legacy=history.filter(h=>h.date===date&&h.status!=='cancelled');
  const conflicts=legacy.filter(h=>h.member_id&&slots.every(s=>s.member?.id!==h.member_id)&&slots.some(s=>s.source));
  const logs=(byAppointmentDate.get(date)||[]).map(p=>({
   timestamp:p.game_timestamp,name:ids.get(p.member_id)?.name||p.name||'Unknown',member_id:p.member_id||null,
   matchedSlots:slots.flatMap((s,i)=>p.member_id&&s.member?.id===p.member_id?[i+1]:[])
  }));
  return {date,theme:trainTheme(date),slots,notes:r?.notes||'',hasSource:!!r,legacyConflicts:conflicts.length,logs};
 }
 const upcoming=Array.from({length:7},(_,i)=>enrich(addTrainDays(today,i)));
 const past=mapped.filter(r=>r.date<today&&r.date>=TRAIN_START).map(r=>enrich(r.date)).reverse();
 const recentUnknown=mapped.some(r=>r.date<today&&r.date>addTrainDays(today,-14)&&r.slots.some(s=>s.source&&!s.member))||
  history.some(h=>h.status==='completed'&&h.date<today&&h.date>addTrainDays(today,-14)&&!h.member_id);
 const eligibilityVerified=aliasCoverageComplete&&!recentUnknown;
 const eligible=(eligibilityVerified&&dow(today)!==0?members:[]).filter(m=>m.rank==='R3'&&m.status==='active').map(m=>({...m,...cooldown(today,m.id)}))
  .filter(m=>!m.completedBlocked&&!m.sheetBlocked&&!plannedById.get(m.id)?.has(today)&&!doneById.get(m.id)?.has(today)&&!absences.some(a=>a.member_id===m.id&&a.start_date<=today&&a.end_date>=today));
 const candidates=rankTrainCandidates({today,eligible,vsWeeks,donationWeeks});
 const nextDuty=upcoming.slice(1).find(d=>dow(d.date)!==0);
 const nextSlot=nextDuty?.slots[0];
 const nextOfficer=nextSlot?.member?.rank==='R4'&&nextSlot.member.status==='active'?nextSlot.member:nextSlot?.source?null:nextSlot?.expected;
 const nextOfficerWarning=nextSlot?.warnings?.length?nextSlot.warnings.join(' · '):'';
 const vipOptions=members.filter(m=>m.rank==='R3'&&m.status==='active'&&!absences.some(a=>a.member_id===m.id&&a.start_date<=today&&a.end_date>=today)).sort((a,b)=>a.name.localeCompare(b.name));
 return {upcoming,past,eligibilityVerified,rotation:rotationValid?anchors.map(a=>a.member):[],eligible,candidates,protocolAvailable,
  nextOfficer:nextOfficer||null,nextOfficerWarning,nextDutyDate:nextDuty?.date||null,vipOptions,sourceCount:rows.length,
  unresolved:mapped.filter(r=>r.date>=TRAIN_START&&r.date<=addTrainDays(today,21)).flatMap(r=>r.slots).filter(s=>s.source&&!s.member).length};
}
export function trainIsoWeek(date){
 if(!iso(date))throw Error('Invalid date');
 const d=new Date(dateMs(date));d.setUTCDate(d.getUTCDate()+3-((d.getUTCDay()+6)%7));
 const year=d.getUTCFullYear(),first=new Date(Date.UTC(year,0,1));
 return year+'-W'+String(Math.ceil(((d-first)/DAY+1)/7)).padStart(2,'0');
}
function vsTotal(p){
 const days=p.days||[];
 if(p.weekly_points_complete===false||days.length!==6||new Set(days.map(d=>d.weekday)).size!==6||
   !days.every(d=>Number.isInteger(d.weekday)&&d.weekday>=0&&d.weekday<6&&d.verified===true&&Number.isSafeInteger(d.points)&&d.points>=0))return null;
 const sum=days.reduce((a,d)=>a+d.points,0);
 return Number.isSafeInteger(sum)?sum:null;
}
export function rankTrainCandidates({today,eligible=[],vsWeeks=[],donationWeeks=[]}){
 const theme=trainTheme(today),week=trainIsoWeek(today);
 const base=[...eligible].sort((a,b)=>(a.last||'').localeCompare(b.last||'')||a.name.localeCompare(b.name));
 if(theme!=='Donation King'&&theme!=='VS Hero')return {theme,week,kind:'manual',items:base};
 const vs=theme==='VS Hero',weeks=vs?vsWeeks:donationWeeks;
 // VS Hero is this week, never silently substitute last week. Wednesday may
 // only have the previous Sunday's capture: label it as a reference, not live.
 const source=vs?weeks.find(w=>w.week===week):[...weeks].filter(w=>w.week<=week&&w.is_complete===true).sort((a,b)=>b.week.localeCompare(a.week))[0];
 if(!source)return {theme,week,kind:'unavailable',items:[],reason:'No verified ranking for the required week.'};
 const persons=(source.members||[]).filter(p=>p.former!==true);
 const ids=new Set(),ranks=[];let unknown=0;
 for(const p of persons){
  const points=vs?vsTotal(p):Number.isSafeInteger(p.points)&&p.points>=0?p.points:null;
  if(!p.id||ids.has(p.id)||points===null){unknown++;continue;}
  ids.add(p.id);ranks.push({id:p.id,points});
 }
 unknown+=vs?(source.missingMembers||[]).filter(p=>p.former!==true).length:0;
 if(vs&&Number.isInteger(source.scopeMembers)&&source.scopeMembers<persons.length)unknown++;
 if(!vs&&Number.isInteger(source.active)&&source.active!==persons.length)unknown++;
 if(!vs&&Number.isInteger(source.unknown)&&source.unknown>0)unknown+=source.unknown;
 const sourceWeek=source.week,provisional=vs?source.state!=='final':sourceWeek!==week;
 // Incomplete rankings cannot establish actual alliance-wide top 20.
 if(!ranks.length||unknown>0||(!vs&&source.is_complete!==true))return {theme,week,sourceWeek,kind:'unavailable',items:[],reason:'Ranking is incomplete; check the in-game list.',unknown};
 ranks.sort((a,b)=>b.points-a.points||a.id.localeCompare(b.id));
 const top=new Map();let rank=0,previous=null;
 ranks.forEach((p,i)=>{if(p.points!==previous){rank=i+1;previous=p.points;}if(rank<=20)top.set(p.id,{rank,points:p.points});});
 return {theme,week,sourceWeek,provisional,kind:'ranked',items:base.filter(m=>top.has(m.id)).map(m=>({...m,...top.get(m.id),memberRank:m.rank})).sort((a,b)=>a.rank-b.rank||a.name.localeCompare(b.name))};
}
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rules=[
 'Monday: both trains are R5 day. Tuesday–Sunday: Train 1 is the R4 on duty; Train 2 goes to an R3 member.',
 'Start trains between 08:00 and 20:00 CET. A member must not have driven during the previous 14 days. Choose an R3 VIP for each train (2 wagons).',
 'Wednesday: top 20 weekly donations. Friday: game winner; if no game, Members’ Day. Saturday: War Hero. Sunday: top 20 VS or exceptional VS performance. Tuesday and Thursday: alliance contribution.',
 'Swaps must be agreed in R4 chat and recorded in Notes. Nobody receives an extra train.'
];
const checklist=['Start Train 1 early and select your VIP.','Choose and contact an eligible R3; send the member guide after their reply. If no reply, choose another online eligible member.','Hand over Train 2 after Train 1 departs.','Praise the member in alliance chat (@Name + their contribution).','Record both exact in-game names and any notes in the sheet.','Ping the next R4 in R4 chat.'];
export const copyTrainText=(kind,name='',next='',reason='')=>({
 guide:MEMBER_TRAIN_GUIDE,
 invitation:name?'Hi '+name+'! You have been chosen for today’s alliance train. Are you online and available to run it? 🚂':'',
 vip:name?'Hi '+name+'! You are my VIP today. You can choose 2 wagons and receive their rewards. 🚂':'',
 praise:name&&reason.trim()?'🚂 @'+name+' — thank you for '+reason.trim()+'! You are today’s member train conductor. All aboard!':'',
 next:next?'@'+next+' you’re next 🚂':''
})[kind]||'';
function candidateHtml(model,english){
 const c=model.candidates;
 if(!c)return '';
 const heading=c.kind==='ranked'?'Top 20 · '+escape(c.sourceWeek):escape(c.theme);
 const note=!model.eligibilityVerified?'Cooldown not verifiable — no clearance.':
  c.kind==='unavailable'?c.reason:c.provisional?'Reference snapshot only; confirm in game before selecting.':
  c.kind==='manual'?'Choose based on today’s category and in-game availability.':'Alliance-wide top 20 ranks (ties included), filtered by eligibility. Confirm in-game availability.';
 return '<section class="native-timetable-candidates"><h4>'+heading+'</h4><p class="native-muted">'+escape(note)+'</p>'+
  (model.eligibilityVerified&&c.items.length?'<div class="native-list">'+c.items.map(m=>'<div class="native-timetable-candidate"><div><strong data-native-no-translate>'+escape(m.name)+'</strong><small>'+
   (c.kind==='ranked'?'#'+escape(m.rank)+' · '+escape(m.points.toLocaleString('en-US'))+' · ':'')+'Last recorded ride: '+escape(m.last||'—')+'</small></div><button type="button" data-train-use-member="'+escape(m.id)+'">Select for message</button></div>').join('')+'</div>':'<p class="native-muted">No cleared candidates in this view.</p>')+
  '</section>';
}
function dayHtml(day,english){
 const slotHtml=(s,i)=>'<div class="native-timetable-slot"><small>TRAIN '+(i+1)+' · '+s.role+'</small><strong data-native-no-translate>'+escape(s.source||'—')+'</strong>'+
  (s.member?'<small data-native-no-translate>'+escape(s.member.name)+' · '+escape(s.member.rank)+'</small>':'')+
  (s.expected?'<small data-native-no-translate>Rotation: '+escape(s.expected.name)+'</small>':'')+
  (s.warnings.length?'<span class="native-timetable-warning">'+s.warnings.map(escape).join(' · ')+'</span>':'')+'</div>';
 return '<article class="native-timetable-day"><header><b>'+escape(day.date)+'</b><span>'+escape(day.theme)+'</span></header><div class="native-timetable-slots">'+day.slots.map(slotHtml).join('')+'</div>'+
  (day.notes?'<p data-native-no-translate>'+escape(day.notes)+'</p>':'')+
  (day.legacyConflicts?'<p class="native-timetable-warning">'+(english?'Existing assignment differs; no automatic overwrite.':'Bestehender Eintrag weicht ab; keine automatische Überschreibung.')+'</p>':'')+
  (day.logs?.length?'<details class="native-fold"><summary>Alliance log appointments · '+day.logs.length+'</summary><div class="native-fold-body">'+day.logs.map(p=>'<p data-native-no-translate>'+escape(p.timestamp)+' · '+escape(p.name)+' · '+(p.matchedSlots.length===1?'Matches planned slot '+p.matchedSlots[0]:p.matchedSlots.length>1?'Both slots match; slot unknown':'No linked plan match')+'</p>').join('')+'<p class="native-muted">Appointments only — no proof of departure or completed ride.</p></div></details>':'')+
  (!day.hasSource?'<p class="native-muted">'+(english?'No source row.':'Keine Tabellenzeile.')+'</p>':'')+'</article>';
}
export function trainTimetableHtml(state,lang='en'){
 const en=lang==='en',t=(de,enText)=>en?enText:de;
 const model=state.model;
 const guide='<details class="native-fold"><summary>Train Guide for Members · English</summary><div class="native-fold-body"><button type="button" data-train-copy="guide">Copy Member Guide</button><p class="native-timetable-guide" data-native-no-translate>'+escape(MEMBER_TRAIN_GUIDE)+'</p></div></details>';
 return '<section class="native-timetable" data-native-train-timetable><div class="native-row"><h3>Alliance Train · 2 per day</h3></div>'+
  '<p class="native-muted">'+t('Luna-Test: Live-Plan aus Google Sheets, lesend. Keine Datenbankänderung und keine bestätigte Fahrt.','Luna test: live Google Sheets plan, read-only. No database change or confirmed ride.')+'</p>'+
  '<div class="native-form"><label>Google Sheets · Train Conductor Overview<input data-train-sheet-url type="url" autocomplete="off" placeholder="https://docs.google.com/spreadsheets/d/…" value="'+escape(state.source||'')+'"></label><button type="button" data-train-sheet-sync>'+t('Tabelle synchronisieren (Vorschau)','Sync spreadsheet (preview)')+'</button>'+
  '<p data-train-sheet-status role="status" aria-live="polite">'+escape(state.status||'')+'</p></div>'+
  (model?'<p class="native-muted">'+escape(model.sourceCount)+' '+t('Quellzeilen','source rows')+' · '+escape(model.unresolved)+' '+t('offene Identitäten im aktuellen Plan','unresolved identities in current plan')+'</p>'+
  (model.rotation.length?'<p data-native-no-translate>R4 rotation: '+model.rotation.map(x=>escape(x.name)).join(' → ')+'</p>':'<p class="native-timetable-warning">'+t('Rotation noch nicht eindeutig über die 5 Start-IDs bestätigt.','Rotation not yet verified by the five anchor IDs.')+'</p>')+
  '<div class="native-list">'+dayHtml(model.upcoming[0],en)+'</div>'+
  '<p class="native-muted">'+(model.protocolAvailable?'Alliance log read; appointment dates as recorded in game.':'Alliance log currently unavailable; no reconciliation claim.')+'</p>'+
  '<p>Next R4: <strong data-native-no-translate>'+escape(model.nextOfficer?.name||'Not verified')+'</strong> · '+escape(model.nextDutyDate||'—')+'</p>'+(model.nextOfficerWarning?'<p class="native-timetable-warning">'+escape(model.nextOfficerWarning)+'</p>':'')+
  candidateHtml(model,en)+
  '<details class="native-fold"><summary>Next 6 days</summary><div class="native-fold-body native-list">'+model.upcoming.slice(1).map(d=>dayHtml(d,en)).join('')+'</div></details>'+
  '<details class="native-fold"><summary>'+t('R3-Vorauswahl (nur Rang und Sperrfrist)','R3 shortlist (rank and cooldown only)')+' · '+model.eligible.length+'</summary><div class="native-fold-body"><p class="native-muted">'+(model.eligibilityVerified?t('Tageskategorie / Top 20 müssen separat bestätigt werden.','Day category / top 20 must be verified separately.'):t('Sperrfrist nicht sicher prüfbar: offene Identitäten oder Aliase. Keine Freigabe.','Cooldown cannot be verified: unresolved identities or aliases. No clearance.'))+'</p><ul>'+model.eligible.map(m=>'<li data-native-no-translate>'+escape(m.name)+' · '+escape(m.last||'—')+'</li>').join('')+'</ul></div></details>'+
  '<details class="native-fold"><summary>'+t('Vergangener Tabellenplan (nicht Fahrtbeleg)','Past spreadsheet plan (not ride proof)')+' · '+model.past.length+'</summary><div class="native-fold-body"><label>'+t('Name oder Datum','Name or date')+'<input type="search" data-train-sheet-filter autocomplete="off"></label><div data-train-sheet-past>'+model.past.map(d=>dayHtml(d,en)).join('')+'</div></div></details>':'')+
  '<details class="native-fold"><summary>R4 Duty · 08:00–20:00 CET</summary><div class="native-fold-body" data-native-no-translate><ul>'+rules.map(x=>'<li>'+escape(x)+'</li>').join('')+'</ul><div class="native-timetable-checks">'+checklist.map((x,i)=>'<label class="native-check"><input type="checkbox" data-train-duty="'+i+'" '+(state.checked?.has(i)?'checked':'')+'>'+escape(x)+'</label>').join('')+'</div></div></details>'+
  guide+'<div class="native-form" data-native-no-translate><label>Exact in-game name<input data-train-message-name autocomplete="off" value="'+escape(state.messageName||model?.upcoming[0]?.slots[1]?.member?.name||'')+'"></label><label>VIP (message only)<select data-train-message-vip><option value="">Choose R3 VIP</option>'+(model?.vipOptions||[]).map(m=>'<option value="'+escape(m.id)+'" data-name="'+escape(m.name)+'">'+escape(m.name)+'</option>').join('')+'</select></label><label>Contribution for praise<input data-train-message-reason autocomplete="off"></label><label>Next R4<input data-train-message-next autocomplete="off" value="'+escape(model?.nextOfficer?.name||'')+'"></label><div class="native-row-actions"><button type="button" data-train-copy="invitation">Copy invitation</button><button type="button" data-train-copy="vip">Copy VIP message</button><button type="button" data-train-copy="praise">Copy praise</button><button type="button" data-train-copy="next">Copy R4 handover</button></div><p data-train-copy-status role="status" aria-live="polite"></p><textarea data-train-copy-fallback readonly hidden rows="4"></textarea></div></section>';
}
export function filterTrainPlan(host,value){
 const needle=normalize(value);
 for(const row of host.querySelectorAll('[data-train-sheet-past] .native-timetable-day'))row.hidden=!normalize(row.textContent).includes(needle);
}
export async function fetchTrainSheet(source,fetcher=globalThis.fetch){
 const response=await fetcher(trainSheetExportUrl(source),{credentials:'omit',cache:'no-store',redirect:'follow',signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('Google Sheets unavailable (HTTP '+response.status+').');
 if(!/text\/csv|application\/csv/i.test(response.headers.get('content-type')||''))throw Error('Google did not return CSV. Check access and tab.');
 return parseTrainCsv(await response.text());
}
