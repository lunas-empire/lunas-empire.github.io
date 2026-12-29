import {officerCopy} from './officer-copy.js';

const count=value=>Number.isSafeInteger(value)&&value>=0;
const weekAttr=(week,e)=>/^\d{4}-W\d{2}$/.test(week)?' data-oc-week="'+e(week)+'"':'';

export function renderDataQuality(result,operations,{language='de',esc=String,numberText=String}={}){
 const t=officerCopy(language),e=esc;
 const n=value=>Number.isFinite(value)?e(numberText(value)):t('unclear');
 const names=new Map((operations?.members||[]).map(member=>[member.id,member.name]));
 const coverage=result?.coverage||{},profile=result?.sources?.profile,vs=result?.sources?.vs,lw=result?.sources?.lw;
 const source=(title,value,detail)=>`<article class="native-quality-source">
  <small>${e(title)}</small><strong>${e(value??t('missing'))}</strong><span>${e(detail??'')}</span></article>`;
 const groups=[
  [t('reviews'),coverage.open_reviews,'data-native-action="review-open"'],
  [t('aliases'),coverage.unverified_aliases,'data-officer-tab="watch"'],
  ['LW Import · '+t('personUnknown'),coverage.unmatched_lw,'data-officer-tab="lwImport"'],
  [t('logs')+' · '+t('personUnknown'),coverage.pending_protocol,'data-officer-tab="reviews" data-oc-pending="identities"'],
  [t('logs')+' · '+t('events'),coverage.generic_protocol,'data-officer-tab="events"']
 ];
 const issue=([title,value,action])=>`<button type="button" class="native-quality-issue" ${action}>
  <span>${e(title)}</span><strong>${count(value)?n(value):t('unclear')}</strong><small aria-hidden="true">›</small></button>`;
 const gaps=Array.isArray(coverage.incomplete_days)?coverage.incomplete_days:[];
 const weekday=new Intl.DateTimeFormat(language,{weekday:'short',timeZone:'UTC'});
 const days=gaps.map(day=>{
  if(!count(day.weekday)||day.weekday>5)return '<p>'+t('unclear')+'</p>';
  const title=['VS',vs?.week,weekday.format(Date.UTC(2026,0,5+day.weekday)),t('pending')].filter(Boolean).join(' · ');
  return issue([title,day.n,'data-officer-tab="vs" data-oc-category="unknown" data-oc-day="'+day.weekday+'"'+weekAttr(vs?.week,e)]);
 }).join('');
 const person=(id,description,extra)=>`<article class="native-quality-person">
  <button type="button" ${id?'data-native-member="'+e(id)+'"':'disabled'}>
   <strong><bdi>${e(names.get(id)||t('unknown'))}</bdi></strong><span>${description}</span><small>${extra} ›</small></button></article>`;
 const anomalies=(result?.anomalies||[]).map(item=>{
  const label=item.metric==='donations_weekly'?t('weekGifts'):['power','kills'].includes(item.metric)?t(item.metric):e(item.metric??t('unknown'));
  const delta=Number.isFinite(item.percent_change)?' · '+Math.round(item.percent_change)+'%':'';
  return person(item.member_id,label+' · '+n(item.previous_value)+' → '+n(item.current_value),'Δ '+n(item.absolute_change)+delta+' · '+t('profile'));
 }).join('');
 const state=x=>x==='active'?t('active'):x==='former'?t('archive'):t('unclear');
 const conflicts=(result?.registry_conflicts||[]).map(item=>person(item.id,state(item.status)+' ↔ '+state(item.lifecycle),t('registry'))).join('');
 const full=Array.isArray(result?.registry_conflicts)&&Array.isArray(result?.anomalies)&&Array.isArray(coverage.incomplete_days)&&groups.every(g=>count(g[1]));
 const open=groups.filter(g=>g[1]!==0).map(issue).join('');
 return `<section class="native-data-quality" data-native-no-translate>
  ${profile&&(profile.is_complete===0||profile.is_complete===false)?'<p class="native-quality-warning">'+t('incompleteProfile')+'</p>':''}
  ${full?'':'<p role="status">'+t('partial')+'</p>'}
  <div class="native-quality-issues">${open}${days}</div>
  ${conflicts?'<section class="native-quality-anomalies"><h3>'+t('conflict')+'</h3>'+conflicts+'</section>':''}
  ${anomalies?'<section class="native-quality-anomalies"><h3>'+t('jumps')+'</h3>'+anomalies+'</section>':''}
  ${full&&!open&&!days&&!anomalies&&!conflicts?'<p>'+t('pending')+' · 0</p>':''}
  <details class="native-fold oc-origin"><summary>${t('evidence')}</summary>
   <div class="native-quality-sources">
    ${source(t('snapshot'),profile?.week,profile?.captured_at)}
    ${source('VS',vs?.week,vs?.state)}
    ${source('LW Import',lw?.report_date,lw?.created_at)}
   </div>
   ${groups.filter(g=>g[1]===0).map(issue).join('')}
  </details></section>`;
}

export function captureStatus(result,trends,vs,{language='de',esc=String}={}){
 const t=officerCopy(language);
 const profile=result?.sources?.profile,source=result?.sources?.vs;
 const w=profile&&trends?.weeks?.find(x=>x.week===profile.week&&x.captured_at===profile.captured_at);
 const v=source&&vs?.weeks?.find(x=>x.week===source.week&&!x.weeklyFallback);
 const row=(name,value,where,needsReview,week,category='')=>`<button type="button" class="cc-coverage" data-officer-tab="${where}"
  ${weekAttr(week,esc)}${category?' data-oc-category="'+category+'"':''}><span>${name}</span>
  <b class="${needsReview?'cc-open':''}">${esc(value)}</b>${needsReview?'<small>'+t('pending')+'</small>':''}</button>`;
 const unknown=t('unclear');
 const items=[['power',t('power')],['kills',t('kills')],['donations_weekly',t('weekGifts')]].map(([key,title])=>{
  const n=w?.metrics?.[key]?.verified,total=w?.active??trends?.active;
  const known=count(n)&&count(total)&&total>0&&n<=total;
  const donations=key==='donations_weekly';
  return row(title,known?n+' / '+total:unknown,donations?'donations':'allianceTrends',!known||n!==total||!profile?.is_complete,profile?.week,donations&&known&&n!==total?'unknown':'');
 });
 const totals=Array.from({length:6},(_,day)=>{
  const cells=v?.dayTotals?.filter(d=>d.weekday===day)||[];
  const x=cells.length===1?cells[0]:null;
  if(!x||![x.passed,x.failed,x.unknown].every(count))return null;
  const verified=x.passed+x.failed;
  return verified+x.unknown?{verified,total:verified+x.unknown}:null;
 });
 const sum=key=>totals.reduce((n,x)=>n+x[key],0);
 const complete=totals.every(Boolean);
 const checks=result?.coverage?.open_reviews;
 const gaps=complete&&sum('verified')!==sum('total');
 return `<section class="cc-coverage-list" data-native-no-translate><h3>${t('verifiedValues')}</h3>
  <p>${t('members')} · ${esc(profile?.week||'—')}</p>${items.join('')}
  <p>VS · ${esc(source?.week||'—')} · ${t('playerScope')}</p>
  ${row(t('playerDays'),complete?sum('verified')+' / '+sum('total'):unknown,'vs',!complete||gaps||v?.state!=='final',source?.week,gaps?'unknown':'')}
  ${row(t('reviews'),count(checks)?checks:unknown,'reviews',checks!==0)}</section>`;
}
