import {icon} from './icons.js';
import {officerCopy} from './officer-copy.js';

// Existing internal panel keys keep integrations and the in-memory session intact.
// The former "more" key is now the administration area only.
export const OFFICER_AREAS=Object.freeze({
  members:['members','readiness','absences','registry','watch'],
  vs:['vs','donations','opponentIntel','allianceAnalysis'],
  train:['train'],
  alliance:['tasks','events','diplomacy'],
  reports:['weeklyReport','allianceTrends','duelLeague'],
  more:['reviews','dataQuality','lwImport','requirements','access','activity'],
});
export const OFFICER_PANELS=['overview',...new Set(Object.entries(OFFICER_AREAS).flatMap(([key,items])=>[key,...items]))];
export const localAreas=['alliance','reports','more'];
export const officerArea=key=>Object.entries(OFFICER_AREAS).find(([area,items])=>area===key||items.includes(key))?.[0]||'overview';
const imagery={overview:'anchor',members:'alliance',vs:'vs',train:'train',alliance:'season',reports:'reports',more:'settings',
  tasks:'tasks',events:'today',diplomacy:'alliance',reviews:'hero',dataQuality:'complete',lwImport:'standard',
  requirements:'tasks',activity:'guides',access:'settings',weeklyReport:'today',duelLeague:'vs',allianceTrends:'reports',
  donations:'economy',opponentIntel:'vs',allianceAnalysis:'reports',absences:'today',registry:'guides',watch:'search',readiness:'power'};
export const officerIcon=key=>icon(imagery[key]||'standard','native-tab-icon');
export const officerLabel=(key,t)=>t(key==='vs'?'duel':key);
const arrow='<span class="oc-arrow" aria-hidden="true">›</span>';
const tab=(key,caption,current,cls='')=>`<button type="button" class="${cls}" data-officer-tab="${key}"${current?' aria-current="page"':''}>${caption}</button>`;

export function officerNavigation(panel,language,compact){
  const t=officerCopy(language);
  const area=officerArea(panel);
  const primary=['overview',...Object.keys(OFFICER_AREAS)].map(key=>
    tab(key,officerIcon(key)+'<span>'+t(key)+'</span>',area===key,'native-primary-tab')).join('');
  const nav=`<nav id="oc-navigation" class="native-admin-nav" aria-label="${t('menu')}" data-native-no-translate>
    ${primary}<button class="cc-collapse" type="button" aria-expanded="${!compact}" aria-label="${t('menu')}">${compact?'»':'«'}</button>
  </nav>`;
  if(localAreas.includes(area)&&panel!==area){
    return nav+`<div class="native-hub-return" data-native-no-translate>${tab(area,'<span class="oc-arrow" aria-hidden="true">‹</span> '+t(area))}<span>${t(panel)}</span></div>`;
  }
  if(!['vs','members'].includes(area))return nav;
  const items=OFFICER_AREAS[area];
  return nav+`<nav class="native-admin-subnav" aria-label="${t(area)}" data-native-no-translate>
    <select class="cc-section-picker" aria-label="${t(area)}">
    ${items.map(key=>`<option value="${key}"${key===panel?' selected':''}>${officerLabel(key,t)}</option>`).join('')}</select>
    ${items.map(key=>tab(key,officerLabel(key,t),panel===key)).join('')}</nav>`;
}
export function officerHub(area,language){
  const t=officerCopy(language);
  const button=(key,title=t(key),jump='')=>`<button class="native-hub-tile" type="button" data-officer-tab="${key}"${jump?` data-officer-jump="${jump}"`:''}>
    ${officerIcon(key)}<strong>${title}</strong>${arrow}</button>`;
  const reports=area==='reports'?button('vs','VS · '+t('history'),'vsHistory')+
    button('donations',t('donations')+' · '+t('history'),'donationHistory')+
    button('events',t('events')+' · '+t('reports'),'insights')+button('train',t('rewards')+' · VIP','rewards'):'';
  return `<section class="oc-hub native-hub-section" data-native-no-translate>
    <h2 tabindex="-1">${t(area)}</h2><div class="oc-hub-list">${OFFICER_AREAS[area].map(key=>button(key)).join('')}${reports}</div></section>`;
}
export function officerStrip(language,officer,escape,panel){
  const t=officerCopy(language);
  return `<div class="native-officer-strip" role="group" aria-label="R4 / R5" data-native-no-translate>
    <a class="native-return-link" href="#home">‹ ${t('home')}</a>
    ${panel==='overview'?'<span class="oc-scope">R4 / R5 · '+t('overview')+'</span>':''}
    <button class="oc-menu" type="button" data-oc-menu aria-controls="oc-navigation" aria-expanded="false">${icon('menu')}${t('menu')}</button>
    <button type="button" class="oc-start" data-officer-tab="overview">${t('overview')}</button>
    <button class="cc-find" type="button" data-oc-find aria-controls="oc-search" aria-label="${t('search')}">${icon('search')}<span>${t('search')}</span></button>
    <details class="cc-account"><summary>${escape(officer.role)} <bdi>${escape(officer.name)}</bdi></summary>
      <div class="native-officer-controls"><span class="native-officer-badge">${escape(officer.role)} · ${escape(officer.name)}${officer.siteOwner===true?' · '+t('owner'):''}</span>
        <button type="button" data-officer-tab="access">${t('account')}</button>
        ${panel==='overview'?'':'<button type="button" data-officer-logout>'+t('logout')+'</button>'}
      </div>
    </details>
    ${panel==='overview'?'<button class="oc-logout" type="button" data-officer-logout title="'+t('logout')+'" aria-label="'+t('logout')+'">'+icon('logout')+'<span>'+t('logout')+'</span></button>':''}</div>`;
}

export function officerMenu(workspace,open,focus=false){
  const button=workspace.querySelector('[data-oc-menu]');
  button.setAttribute('aria-expanded',String(open));
  workspace.toggleAttribute('data-menu-open',open);
  if(focus)(open?workspace.querySelector('.native-primary-tab[aria-current]'):button)?.focus();
}


// A history entry is an opaque number. Its payload lives only in this signed-in
// workspace. Never serialize queries, filters, member IDs, private data or forms.
let nextStep=0;
export function createOfficerTrail(mount,read,restore){
  const win=mount.ownerDocument.defaultView;
  const entries=new Map();
  let current=++nextStep;
  const usable=()=>/^#(?:admin(?:-review|-train)?|review)(?:\?|$)/.test(win.location.hash);
  function write(method){
    if(!usable())return false;
    try{win.history[method]({...win.history.state,ocStep:current},'');return true;}
    catch{return false;}
  }
  write('replaceState');
  function save(from){
    const previous=entries.get(current)?.previous;
    entries.set(current,{previous,state:read(from)});
  }
  function visit(key){
    const entry=entries.get(key);
    if(!entry||!mount.isConnected||key===current)return;
    save();current=key;
    void restore(entry.state);
  }
  function pop(event){
    if(usable())visit(event.state?.ocStep);
  }
  win.addEventListener('popstate',pop);
  return {
    mount,
    push(from){
      save(from);
      const previous=current;
      current=++nextStep;
      entries.set(current,{previous});
      if(entries.size>80)entries.delete(entries.keys().next().value);
      write('pushState');
    },
    hasBack:()=>entries.has(entries.get(current)?.previous),
    back(){
      const previous=entries.get(current)?.previous;
      if(!entries.has(previous))return false;
      if(usable()&&win.history.state?.ocStep===current)win.history.back();
      else visit(previous);
      return true;
    },
    destroy(){entries.clear();win.removeEventListener('popstate',pop);}
  };
}

const rememberFilters=['registry-search','oc-lw-search','oc-lw-filter','native-diplomacy-search','review-search-native',
  'review-image-native','review-batch-native','review-kind-native','activity-search',
  'native-member-search','native-train-history-member','native-train-history-date'];
const focusables='button,a,input,select,summary,[tabindex="0"]';
export function officerPosition(mount,from){
  const root=mount.querySelector('#native-admin-content');
  const focus=from||mount.ownerDocument.activeElement;
  return {
    y:mount.ownerDocument.defaultView.scrollY,
    focus:[...mount.querySelectorAll(focusables)].indexOf(focus),
    result:focus?.dataset?.ocResult,
    menu:mount.querySelector('.oc-workspace')?.hasAttribute('data-menu-open'),
    search:!mount.querySelector('#oc-search')?.hidden,
    filters:rememberFilters.flatMap(id=>{
      const el=root?.querySelector('#'+id);
      return el?[[id,el.value]]:[];
    }),
    folds:[...root?.querySelectorAll('details')||[]].map(d=>({
      key:d.dataset.lwRow||d.dataset.lwGroup||d.dataset.rank||d.dataset.reviewId||d.id||d.className,open:d.open
    }))
  };
}
export function restoreOfficerPosition(mount,snapshot){
  const root=mount.querySelector('#native-admin-content');
  if(!root||!snapshot)return;
  const win=mount.ownerDocument.defaultView;
  if(snapshot.menu)officerMenu(mount.querySelector('.oc-workspace'),true);
  if(snapshot.search)mount.querySelector('#oc-search').hidden=false;
  for(const [id,value] of snapshot.filters){
    const el=root.querySelector('#'+id);
    if(!el||el.value===value)continue;
    el.value=value;
    if(el.value===value)el.dispatchEvent(new win.Event(el.tagName==='SELECT'||el.type==='date'?'change':'input',{bubbles:true}));
  }
  root.querySelectorAll('details').forEach((el,i)=>{
    const state=snapshot.folds[i];
    if(state?.key===(el.dataset.lwRow||el.dataset.lwGroup||el.dataset.rank||el.dataset.reviewId||el.id||el.className))el.open=state.open;
  });
  const control=snapshot.result!==undefined?
    mount.querySelector('[data-oc-result="'+snapshot.result+'"]')||mount.querySelector('#oc-query'):
    mount.querySelectorAll(focusables)[snapshot.focus];
  (control||root).focus?.({preventScroll:true});
  if(win.matchMedia)win.scrollTo({top:snapshot.y,behavior:'instant'});
}
