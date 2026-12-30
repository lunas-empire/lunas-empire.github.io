import {officerCopy} from './officer-copy.js';
const activeMembers=data=>(data.members||[]).filter(member=>member.status!=='former');
const median=values=>{
 if(!values.length)return null;
 const sorted=[...values].sort((a,b)=>a-b),middle=Math.floor(sorted.length/2);
 return sorted.length%2?sorted[middle]:Math.round((sorted[middle-1]+sorted[middle])/2);
};
const total=values=>values.reduce((sum,value)=>sum+value,0);
const ratio=(met,known)=>known?Math.round(met/known*100):null;

export function memberCohortStats(memberId,data={}){
 const stats={vsMet:0,vsKnown:0,donationMet:0,donationKnown:0,power:null,kills:null};
 for(const week of data.vs?.weeks||[]){
  if(week.state!=='final')continue;
  for(const person of week.members||[]){
   if(person.id!==memberId||person.former===true)continue;
   for(const day of person.days||[]){
    if(!day.verified||!Number.isSafeInteger(day.points))continue;
    stats.vsKnown++;if(day.passed===true||(day.passed===undefined&&day.points>=week.threshold))stats.vsMet++;
   }
  }
 }
 for(const week of data.donations?.weeks||[]){
  for(const person of week.members||[]){
   if(person.id!==memberId||!Number.isSafeInteger(person.points))continue;
   stats.donationKnown++;if(person.status==='met')stats.donationMet++;
  }
 }
 const member=activeMembers(data).find(item=>item.id===memberId);
 if(member){
  if(Number.isSafeInteger(member.power))stats.power=member.power;
  if(Number.isSafeInteger(member.kills))stats.kills=member.kills;
 }
 return stats;
}

export function summarizeCohort(ids,data={}){
 const selected=new Set(ids),members=activeMembers(data).filter(member=>selected.has(member.id)),stats=members.map(member=>memberCohortStats(member.id,data));
 const sum=key=>stats.reduce((value,item)=>value+item[key],0),values=key=>stats.map(item=>item[key]).filter(Number.isSafeInteger);
 return {size:members.length,vs:{met:sum('vsMet'),known:sum('vsKnown'),percent:ratio(sum('vsMet'),sum('vsKnown'))},
  donations:{met:sum('donationMet'),known:sum('donationKnown'),percent:ratio(sum('donationMet'),sum('donationKnown'))},
  power:{known:values('power').length,total:total(values('power')),median:median(values('power'))},
  kills:{known:values('kills').length,total:total(values('kills')),median:median(values('kills'))}};
}

export function renderCohortCompare(data={},state={},options={}){
 const {language='de',esc=String,numberText=String}=options,en=language==='en',text=(de,english)=>en?english:de,e=esc,n=numberText;
 const selection={A:state.A||[],B:state.B||[]},members=activeMembers(data),query=String(state.query||'').toLocaleLowerCase();
 const stats=new Map(members.map(member=>[member.id,memberCohortStats(member.id,data)]));
 const filtered=members.filter(member=>!query||member.name.toLocaleLowerCase().includes(query)).sort((a,b)=>{
  const mode=state.sort||'name';
  if(mode==='rank')return String(a.rank).localeCompare(String(b.rank))||a.name.localeCompare(b.name);
  if(mode==='problem')return ((stats.get(a.id).vsMet/Math.max(1,stats.get(a.id).vsKnown))-(stats.get(b.id).vsMet/Math.max(1,stats.get(b.id).vsKnown)))||a.name.localeCompare(b.name);
  if(mode==='donations')return (stats.get(b.id).donationMet-stats.get(a.id).donationMet)||a.name.localeCompare(b.name);
  if(mode==='power')return ((stats.get(b.id).power??-1)-(stats.get(a.id).power??-1))||a.name.localeCompare(b.name);
  return a.name.localeCompare(b.name);
 });
 const groupCard=key=>{
  const summary=summarizeCohort(selection[key],data),percent=value=>value===null?'—':n(value)+'%';
  return '<section class="native-cohort-summary"><h3>'+key+' · '+n(summary.size)+' '+text('Mitglieder','members')+'</h3>'+
   '<dl><div><dt>'+text('VS-Zieltage','VS goal days')+'</dt><dd>'+n(summary.vs.met)+'/'+n(summary.vs.known)+' · '+percent(summary.vs.percent)+'</dd></div>'+
   '<div><dt>'+text('Spendenziel','Donation goal')+'</dt><dd>'+n(summary.donations.met)+'/'+n(summary.donations.known)+' · '+percent(summary.donations.percent)+'</dd></div>'+
   '<div><dt>'+text('Stärke · bestätigt','Power · confirmed')+'</dt><dd>'+n(summary.power.total)+' · '+n(summary.power.known)+'</dd></div>'+
   '<div><dt>'+text('Kills · bestätigt','Kills · confirmed')+'</dt><dd>'+n(summary.kills.total)+' · '+n(summary.kills.known)+'</dd></div></dl>'+
   (summary.size&&summary.size<3?'<p class="native-cohort-warning">'+text('Kleine Gruppe: nur eingeschränkt vergleichbar.','Small group: comparison is limited.')+'</p>':'')+
   '<div class="native-cohort-people">'+selection[key].map(id=>{const member=members.find(item=>item.id===id);return member?'<button type="button" data-native-member="'+e(id)+'">'+e(member.name)+'</button>':''}).join('')+'</div></section>';
 };
 const picker=filtered.map(member=>'<div class="native-cohort-row"><span><strong>'+e(member.name)+'</strong><small>'+e(member.rank)+' · VS '+n(stats.get(member.id).vsMet)+'/'+n(stats.get(member.id).vsKnown)+'</small></span>'+
  '<button type="button" data-cohort-pick="A:'+e(member.id)+'" aria-pressed="'+selection.A.includes(member.id)+'">A</button>'+
  '<button type="button" data-cohort-pick="B:'+e(member.id)+'" aria-pressed="'+selection.B.includes(member.id)+'">B</button></div>').join('');
 return '<section class="native-cohort-compare"><div class="native-cohort-toolbar"><button type="button" data-native-cohort-close>'+text('Schließen','Close')+'</button><label>'+text('Sortieren','Sort')+'<select id="native-cohort-sort">'+[['name','Name'],['rank','Rang'],['problem','VS-Probleme'],['donations','Spenden'],['power','Stärke']].map(([value,label])=>'<option value="'+value+'" '+(state.sort===value?'selected':'')+'>'+label+'</option>').join('')+'</select></label></div>'+
  '<div class="native-cohort-summaries">'+groupCard('A')+groupCard('B')+'</div><details class="native-fold native-cohort-picker"><summary>'+text('Mitglieder auswählen','Select members')+'</summary><div class="native-fold-body"><label>'+text('Suchen','Search')+'<input id="native-cohort-search" type="search" value="'+e(state.query||'')+'" autocomplete="off"></label><div class="native-cohort-list">'+picker+'</div></div></details>'+
  '<p class="native-muted">'+text('Nur bestätigte Werte derselben aktiven IDs. Unbekannte Werte erhöhen weder Zähler noch Nenner; keine automatische Bewertung.','Confirmed values for the same active IDs only. Unknown values affect neither numerator nor denominator; no automatic scoring.')+'</p></section>';
}

// Preserve blank weeks. Each chart shares a scale between the player and alliance.
const validValue=n=>Number.isSafeInteger(n)&&n>=0;
function vsPoints(person){
 if(!person||person.weekly_points_complete===false||person.days?.length!==6)return null;
 const values=Array.from({length:6},(_,i)=>person.days.find(d=>d.weekday===i));
 return values.every(d=>d?.verified===true&&validValue(d.points))?total(values.map(d=>d.points)):null;
}
function priorWeek(key){
 const [year,num]=key.split('-W').map(Number);
 if(num>1)return year+'-W'+String(num-1).padStart(2,'0');
 const first=new Date(Date.UTC(year-1,0,1)).getUTCDay();
 const leap=new Date(Date.UTC(year-1,1,29)).getUTCMonth()===1;
 return (year-1)+'-W'+(first===4||first===3&&leap?53:52);
}
export function playerSeries(id,profile,trends,vs,size=4){
 const finalWeeks=(vs?.weeks||[]).filter(w=>w.state==='final'&&w.in_game_final!==false);
 const personal=(profile.weeks||[]).filter(w=>w.state==='final'&&w.weekly_points_complete===true);
 const stats=profile.stats||[];
 const keys=[...finalWeeks,...personal,...stats,...(trends?.weeks||[])].map(w=>w.week)
  .filter(w=>/^\d{4}-W(?:0[1-9]|[1-4]\d|5[0-3])$/.test(w)).sort();
 if(!keys.length)return [];
 const weeks=[keys.at(-1)];
 while(weeks.length<(size===8?8:4))weeks.unshift(priorWeek(weeks[0]));
 return weeks.map(week=>{
  const snapshot=trends?.weeks?.find(x=>x.week===week);
  const result={week};
  for(const key of ['power','kills','donations_weekly']){
   const rows=stats.filter(x=>x.week===week&&x.metric===key).sort((a,b)=>String(b.captured_at).localeCompare(String(a.captured_at)));
   const top=rows[0];
   const same=!snapshot||snapshot.captured_at===top?.captured_at;
   const value=top&&same&&(!rows[1]||rows[1].captured_at!==top.captured_at)&&['observed','corrected'].includes(top.quality)&&validValue(top.value)?top.value:null;
   const metric=snapshot?.metrics?.[key];
   const n=metric?.verified;
   result[key]={value,mean:validValue(metric?.total)&&validValue(n)&&n>0?Math.round(metric.total/n):null,n};
  }
  const duel=finalWeeks.find(x=>x.week===week);
  const byId=new Map();
  for(const p of duel?.members||[])if(p?.id&&!p.former)byId.set(p.id,byId.has(p.id)?null:vsPoints(p));
  const values=[...byId.values()].filter(validValue);
  const own=personal.filter(w=>w.week===week);
  const fallback=own.length===1&&validValue(own[0].weekly_points)?own[0].weekly_points:null;
  result.vs={value:byId.has(id)?byId.get(id):fallback,mean:values.length?Math.round(total(values)/values.length):null,n:values.length};
  return result;
 });
}

export function playerChart(rows,key,language='de'){
 const t=officerCopy(language);
 if(!rows.length)return '<p>'+t('missing')+'</p>';
 const format=n=>validValue(n)?n.toLocaleString(language):'—';
 const max=Math.max(1,...rows.flatMap(r=>[r[key].value,r[key].mean]).filter(validValue));
 const end=rows.at(-1)[key],start=rows[0][key];
 const delta=validValue(start.value)&&validValue(end.value)?end.value-start.value:null;
 const bar=(n,cls)=>validValue(n)?'<i class="'+cls+'" style="height:'+Math.max(1,n/max*100)+'%"></i>':'';
 return '<div class="cc-trend-key"><span>'+t('player')+'</span><span>'+'Ø '+t('alliance')+'</span></div>'+
  '<div class="cc-chart" aria-hidden="true">'+rows.map(r=>'<div><div>'+bar(r[key].value,'own')+bar(r[key].mean,'avg')+'</div><small>'+r.week.slice(-3)+'</small></div>').join('')+'</div>'+
  '<div class="cc-trend-summary"><b>'+rows.at(-1).week+' · '+format(end.value)+'</b><span>Ø '+format(end.mean)+' · n='+format(end.n)+'</span></div>'+
  '<p>Δ '+rows[0].week+' – '+rows.at(-1).week+' · '+(delta===null?'—':(delta>0?'+':delta<0?'−':'')+format(Math.abs(delta)))+'</p>'+
  '<details><summary>'+t('weeklyRecords')+'</summary><p>'+
  t('averageNote')+'</p>'+
  '<table><thead><tr><th>'+t('week')+'</th><th>'+t('player')+'</th><th>Ø</th><th>n</th></tr></thead><tbody>'+
  rows.map(r=>'<tr><th>'+r.week+'</th><td>'+format(r[key].value)+'</td><td>'+format(r[key].mean)+'</td><td>'+format(r[key].n)+'</td></tr>').join('')+'</tbody></table></details>';
}
