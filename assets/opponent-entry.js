/** Draft a single new week. Existing results keep the full Duel & League editor. */
import {trainIsoWeek,addTrainDays} from './native-train-timetable.js';
import {duelCopy,duelEnumLabel} from './native-duel-league-i18n.js';
import {opponentCopy} from './opponent-intelligence-i18n.js';
import {LOCALES} from './i18n.js';

export function weekDates(week){
 const match=/^(20\d\d)-W(\d\d)$/.exec(week);
 if(!match)return null;
 const jan4=match[1]+'-01-04';
 const start=addTrainDays(jan4,(Number(match[2])-1)*7-(new Date(jan4+'T00:00Z').getUTCDay()+6)%7);
 return trainIsoWeek(start)===week?{start,end:addTrainDays(start,6)}:null;
}
export function duelPeriod(week,language){
 const range=weekDates(week);
 if(!range)return '';
 const date=new Intl.DateTimeFormat(LOCALES[language]||'de',{timeZone:'UTC',day:'2-digit',month:'2-digit',year:'numeric'});
 return [range.start,range.end].map(day=>date.format(new Date(day+'T00:00Z'))).join(' – ');
}
const shift=(week,count)=>trainIsoWeek(addTrainDays(weekDates(week).start,count*7));
export function suggestedWeek(today,matches){
 const current=trainIsoWeek(today);
 return matches.some(m=>m.iso_week===current)?shift(current,1):current;
}
export function opponentForm({today,week,matches,language,esc,expanded=false}){
 const c=opponentCopy(language),d=duelCopy(language);
 const current=trainIsoWeek(today);
 const preset=week||suggestedWeek(today,matches);
 const options=['live','scheduled','unverified'].map(value=>
  `<option value="${value}">${esc(duelEnumLabel(d,value))}</option>`).join('');
 return `<details class="native-fold oc-vs-register" ${expanded?'open':''}>
  <summary><span>+ ${esc(c.newOpponent)}</span> <bdi data-oc-week-label${matches.some(m=>m.iso_week===current)?' hidden':''}>${esc(preset)}</bdi></summary>
  <form class="oc-vs-new" data-native-opponent-create>
   <label>${esc(c.week)}<input name="iso_week" type="week" required pattern="20[0-9]{2}-W[0-9]{2}" placeholder="${current}" dir="ltr" value="${esc(preset)}">
   <small data-oc-interval dir="auto">${esc(duelPeriod(preset,language))}</small></label>
   <div data-oc-existing hidden></div>
   <fieldset data-oc-fields>
    <div class="oc-vs-pair">
     <label>${esc(d.tag)}<input type="text" name="opponent_tag" required minlength="2" maxlength="12" dir="auto" autocomplete="off"></label>
     <label><span>${esc(d.server)} <small>(${esc(c.optional)})</small></span><input name="server_number" type="number" min="1" max="99999" inputmode="numeric"></label>
    </div>
    <label>${esc(d.name)}<input type="text" name="opponent_name" required minlength="2" maxlength="120" dir="auto" autocomplete="off"></label>
    <label>${esc(d.status)}<select name="status">${options}</select></label>
    <button type="submit" class="native-game-primary">${esc(c.saveOpponent)}</button>
   </fieldset>
   <p role="status" aria-live="polite"></p>
  </form>
 </details>`;
}

export function updateDraft(form,matches,today,language){
 if(!form)return;
 const copy=opponentCopy(language),current=trainIsoWeek(today);
 const selected=form.elements.iso_week.value.trim().toUpperCase();
 const found=matches.find(item=>item.iso_week===selected);
 const group=form.querySelector('[data-oc-fields]'),notice=form.querySelector('[data-oc-existing]');
 const valid=!!weekDates(selected);
 form.closest('details').querySelector('[data-oc-week-label]').textContent=valid?selected:'';
 form.querySelector('[data-oc-interval]').textContent=valid?duelPeriod(selected,language):current;
 form.elements.iso_week.setCustomValidity(valid?'':duelCopy(language).required);
 group.disabled=!!found||!valid;
 group.hidden=!!found;
 notice.hidden=!found;
 notice.replaceChildren();
 if(found){
  const button=form.ownerDocument.createElement('button');
  button.type='button';button.dataset.ocExistingWeek=selected;
  button.textContent=found.alliance_tag+' · '+copy.addSnapshot+' ›';
  notice.append(copy.exists,' ',button);
 }
 form.querySelector('[role=status]').textContent='';
 form.elements.status.value=selected>current?'scheduled':selected===current?'live':'unverified';
}

export function newOpponentPayload(form,language){
 const f=form.elements;
 const week=f.iso_week.value.trim().toUpperCase();
 const name=f.opponent_name.value.trim();
 const tag=f.opponent_tag.value.trim().toUpperCase();
 const server=f.server_number.value===''?null:Number(f.server_number.value);
 if(!weekDates(week)||!/^[\p{L}\p{N}]+$/u.test(tag)||tag.length<2||
    tag.length>12||name.length<2||name.length>120||server!=null&&(!Number.isInteger(server)||server<1||server>99999)||
    !['live','scheduled','unverified'].includes(f.status.value))throw Error(duelCopy(language).required);
 return {opponent_only:true,idempotency_key:'duel-'+globalThis.crypto.randomUUID(),iso_week:week,revision:0,
  reason:opponentCopy(language).newOpponent+' · '+week,opponent:{tag,name,server_number:server},status:f.status.value};
}

export function snapshotForm(match,{today,language,esc,expanded=false}){
 const c=opponentCopy(language),week=match?.iso_week,range=weekDates(week);
 if(!match?.id||!range)return '';
 const date=today>=range.start&&today<=range.end?today:'';
 return `<details class="native-fold native-opponent-add" ${expanded?'open':''}>
  <summary><span>LW-CSV · ${esc(c.addSnapshot)}</span></summary>
  <form data-native-opponent-upload>
   <div class="oc-vs-target"><strong><bdi>[${esc(match.alliance_tag)}] ${esc(match.alliance_name)}</bdi>${match.server_number!=null?' · S'+esc(match.server_number):''}</strong>
    <small><bdi>${esc(week)}</bdi> · ${esc(duelPeriod(week,language))}</small></div>
   <input type="hidden" name="match_id" value="${esc(match.id)}">
   ${expanded?'<small>'+esc(c.noSnapshots)+'</small>':''}
   <label>${esc(c.reportDate)}<input type="date" name="report_date" required min="${range.start}" max="${range.end}" value="${date}"></label>
   <label>${esc(c.file)}<input type="file" name="csv" accept=".csv,text/csv" required>
    <small>${esc(c.csvHint)} · UTF-8 · 256 KiB</small></label>
   <label class="native-opponent-confirm"><input type="checkbox" name="confirmed" required><span>${esc(c.confirm)}</span></label>
   <button type="submit" class="native-game-primary">${esc(c.upload)}</button>
   <p role="status" aria-live="polite"></p>
  </form>
 </details>`;
}

// Do not parse/reformat player data here. Only check the two recognized
// headers. The authenticated LW parser validates all records and numeric fields.
const teams=['T1','T2','T3','T4'].flatMap(t=>[t+' power',t+' type',t+' heroes']);
const headers=['Army power,Total troops,Drone,Kills,VIP,Profession,Coords,Shield,Left / away',
 'Hero power,Total troops,Drone,Gorilla power,Kills,VIP,Profession,Coords,Shield'].map(middle=>
 ['#','Rank','Name','HQ','Power',...middle.split(','),...teams]);
export function validLwHeader(bytes){
 try{
  const header=new TextDecoder('utf-8',{fatal:true}).decode(bytes).split(/[\r\n]/,1)[0].split(',');
  return headers.some(row=>row.length===header.length&&row.every((field,i)=>header[i]===field||header[i]==='"'+field+'"'));
 }catch{return false}
}
export const sha256=async bytes=>[...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes))]
 .map(value=>value.toString(16).padStart(2,'0')).join('');
