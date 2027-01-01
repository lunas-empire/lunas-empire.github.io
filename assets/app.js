import { BUILD_VERSION, BUILD_VERSION_BASE, GUIDE_CONFIG, ALLIANCE_CONFIG, LIVE_NOTICE } from './config.js';
import { LANGUAGES, LOCALES, UI, resolveLanguagePreference, translate, loadLanguage } from './i18n.js';
import { COPY, TASKS, DAILY_GUIDES } from './content.js';
import { DAY_ONE_GROUP, SEASON_COPY, SEASON_CONTENT, SEASON_GUIDES, SEASON_ROADMAP, SEASON_GUIDE_ROADMAP, seasonTasks, seasonSynergies, seasonTodayTasks, seasonContext, isSeasonDailyTask, upcoming } from './season.js';
import { GUIDE_COPY, GUIDE_TEXT, MEMBER_MEDIA } from './guide-text.js';
import { SEASON_LIBRARY_COPY, SEASON_LIBRARY_GUIDES, SEASON_LIBRARY_MEDIA } from './season-library.js';
import { TECH_GUIDE_TITLE, techGuideHtml, t10GuideHtml, t10GuideTitle, T10_GUIDE_SEARCH } from './tech-guide.js';
import { blackMarketGuideHtml, blackMarketGuideTitle, BLACK_MARKET_SEARCH } from './black-market-guide.js';
import { CELEBRATION_GUIDE_ID, POLAR_STORM_GUIDE_ID, SEASON_TRANSITION_SEARCH, celebrationGuideHtml, season2GuideHtml, seasonTransitionGuideTitle, seasonTransitionPage, seasonTransitionText } from './season-transition.js';
import { professionGuideHtml, polarProfessionHtml, PROFESSION_GUIDE_SEARCH } from './profession-guide.js';
import { trainGuideHtml, trainGuideTitle, TRAIN_GUIDE_SEARCH } from './train-guide.js';
import { GHOST_OPS_ID, GHOST_OPS_SEARCH, ghostOpsGuideHtml, ghostOpsGuideTitle } from './ghost-ops-guide.js';
import { HOT_DEALS_ID, HOT_DEALS_SEARCH, hotDealsTitle, hotDealsHtml } from './hot-deals-guide.js';
import { GOLD_GUIDE_ID, GOLD_GUIDE_SEARCH, goldGuideTitle, goldGuideHtml } from './gold-farming-guide.js';
import { TELEPORT_GUIDE_ID, TELEPORT_GUIDE_SEARCH, teleportGuideTitle, teleportGuideHtml } from './teleport-guide.js';
import { PRACTICAL_GUIDES, practicalGuideHtml, practicalGuideTitle } from './practical-guides.js';
import { ITEMS, TOPIC_GROUPS, POLAR_TOPICS, MORE_READING, GUIDE_REFERENCES, guideTopicOf, guideArt, guideSearchExtra } from './guide-library-nav.js';
import { guideNavText } from './guide-library-nav-i18n.js';
import { guideLanding, guideTopicSection, prepareArticle } from './guide-library-ui.js';
import { updateGuideLibrary, searchIndex, rankGuides } from './guide-library-filter.js';
import { memberRoute, guideHash, guideUrl, taskHash } from './guide-links.js';
import { DAY_MS, formatCountdown, WEEKDAYS, berlinParts, resetInstant, guideState, selectedDate, checklistKey, armsWindow, availableTask, enemyBusterPhase, seasonEventInstant } from './engine.js';
import { quickPriorities, seasonPriorities, isPolarLaunch } from './priority.js';
import { createStorage, checkedMap, shieldConfirmed, setShield } from './storage.js';
import { OVERVIEW_COPY } from './overview-i18n.js';
import { localizeTerms, armsPhase, termLabel } from './terminology.js';
import { taskReferences, taskDone, writeTask, availabilityKey, taskToken, taskProgress, taskSelection, uniqueTasks, taskVisible, seasonTaskUnlocked, nextReset, conciseTask, TASK_GUIDES } from './overview.js';
import { hudText } from './hud-i18n.js';
import { harborCopy, shortTask, missionArt } from './harbor.js';
import { icon, missionIconType } from './icons.js';

import { POLAR_COPY } from './polar-copy.js';
import { FACTORY } from './resistance-data.js';
import { centerTitle } from './resistance-title.js';
import { POLAR_MEDIA, POLAR_GUIDES, POLAR_WEEKS, POLAR_ROADMAP, POLAR_START_TASKS, POLAR_FURNACE_LEVELS, POLAR_FACTORY_LEVELS, nextPolarEvent, polarWeekGuides } from './polar-storm.js';

const dictionary = {...UI,...COPY,...SEASON_COPY,...GUIDE_COPY,...SEASON_LIBRARY_COPY,...POLAR_COPY};
const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
let storageFailed = false;
const storage = createStorage(() => window.localStorage, () => { storageFailed = true; });
function legacyPreference(key) {
  try { return window.localStorage.getItem(key); } catch { return null; }
}
const storedLanguage = storage.get('rzsn-language', null);
const legacyLanguage = legacyPreference('lw_lang');
const languagePreference = resolveLanguagePreference(storedLanguage,legacyLanguage,navigator.languages || [navigator.language]);
let lang = languagePreference.lang;
await loadLanguage(lang);
if (languagePreference.detected) storage.set('rzsn-language',lang);
let state = guideState();
let selectedDay = state.weekdayIndex;
let taskScope='today';
let currentView = '';
let guideTopicSelected='';
let taskFilter='open';
let guideSearchQuery='';
let guideContextObserver=null;
const t = (key, values={}) => OVERVIEW_COPY[lang]?.[key] !== undefined
  ? localizeTerms(OVERVIEW_COPY[lang][key],lang).replace(/\{(\w+)\}/g,(_,name)=>values[name]??`{${name}}`)
  : translate(dictionary,key,lang,values);
const tx = (key, values) => escape(t(key,values));
const main = document.querySelector('main');
const menu = document.querySelector('#menu');
const languageDialog = document.querySelector('#language-dialog');
const setupLanguage = document.querySelector('#setup-language');
const themeOptions = document.querySelector('#theme-options');
const setupContinue = document.querySelector('#setup-continue');
const themeToggle = document.querySelector('#theme-toggle');
const settingsOpen = document.querySelector('#settings-open');
const installApp = document.querySelector('#install-app');
const firstVisitNote = document.querySelector('#first-visit-note');
const firstVisitSettings = document.querySelector('#first-visit-settings');
const firstVisitDismiss = document.querySelector('#first-visit-dismiss');
const phaseLabel=s=>s.phase==='PRE_SEASON'?t('pre'):s.phase==='POST_SEASON'?
  t(s.seasonNumber===1?'post':s.week>13?'endSeason':'s2End'):`${t('week')} ${localNumber(s.week)}`;
const longDate = date => new Intl.DateTimeFormat(LOCALES[lang], {dateStyle:'full',timeZone:'UTC'}).format(new Date(`${date}T12:00:00Z`));
const paragraph = key => `<p>${tx(key)}</p>`;
const list = keys => `<ul class="plain">${keys.map(k=>`<li>${tx(k)}</li>`).join('')}</ul>`;
const section = (title, body) => `<section class="section"><h2>${tx(title)}</h2>${body}</section>`;
const details = (title, body, open = false, id = '') => `<details${open?' open':''}${id?` data-disclosure="${escape(id)}"`:''}><summary>${escape(title)}</summary>${body}</details>`;
const link = (view, text) => `<a class="link-button" href="#${view}">${tx(text)} <span aria-hidden="true">→</span></a>`;
const permitted = id => !LIVE_NOTICE.active || !LIVE_NOTICE.suppressTaskIds.includes(id);
const guideAlt = media => media.day ? t('dayGuideAlt',{day:t(media.day)}) : t(media.alt);
const guidePreviewSrc = src => src.replace('/assets/member/','/assets/member/preview/');
function guideFigure(id) {
  const media=MEMBER_MEDIA[id];
  const alt=guideAlt(media);
  return `<figure class="guide-figure"><a href="${media.src}" target="_blank" rel="noopener" aria-label="${escape(alt)} ${tx('imageHint')}"><img src="${guidePreviewSrc(media.src)}" data-guide-image data-src="${guidePreviewSrc(media.src)}" width="${media.width}" height="${media.height}" loading="lazy" fetchpriority="low" decoding="async" alt="${escape(alt)}"></a><div class="guide-image-fallback" role="status" hidden><strong>${tx('imageUnavailable')}</strong><a href="${media.src}" target="_blank" rel="noopener">${tx('imageOpenOriginal')}</a></div><figcaption><strong>${escape(alt)}</strong><span>${tx('imageHint')}</span><small>${tx('imageLanguage')}${id.startsWith('vs-')?' '+tx('timeSource'):''}</small></figcaption></figure>`;
}
function guideTextBlocks(title,blocks,{showTitle=true}={}) {
  const headingTag=showTitle?'h4':'h2';
  const terms={guideProteinUpgrade:'proteinFarms',guideVirusMax:'vri',guideVirusCost:'proteins',guideDayOneCrystals:'crystals'};
  return `<section class="guide-text">${showTitle?`<h3>${escape(title)}</h3>`:''}<div class="guide-text__blocks">${blocks.map(block=>`<section class="guide-text__block${block.tone==='warning'?' guide-text__block--warning':''}">${blocks.length>1?`<${headingTag}>${terms[block.text]?escape(termLabel(terms[block.text],lang)):tx(block.heading)}</${headingTag}>`:''}<div class="guide-text__block-body"><p>${tx(block.text)}</p></div></section>`).join('')}</div></section>`;
}
function guideText(id,{showTitle=true}={}) {
  return guideTextBlocks(guideAlt(MEMBER_MEDIA[id]),GUIDE_TEXT[id],{showTitle});
}
const guideCard = id => `<article class="guide-card">${guideText(id)}${guideFigure(id)}</article>`;
const guideShareButton = id => `<div class="guide-share-row"><button type="button" class="guide-share" data-share-guide="${escape(id)}">${tx('shareGuide')}</button></div>`;
const guideGallery = ids => ids.length ? `<div class="guide-gallery">${ids.map(guideCard).join('')}</div>` : '';
function guideDisclosure(id) {
  const title=shortGuideTitle(id);
  const current=id===`vs-${state.weekday}`;
  return `<details class="guide-disclosure" data-search data-filter-item data-guide-category="vs" data-guide-current="${current}" data-guide-today="${current}" data-guide-label="${tx('today')}" data-guide-id="${escape(id)}"><summary data-guide-label="${tx('today')}">${escape(title)}</summary><article class="guide-card guide-card--inside guide-card--split"><div class="guide-card__info">${guideText(id,{showTitle:false})}${guideShareButton(id)}</div><div class="guide-card__visuals">${guideFigure(id)}</div></article></details>`;
}
function seasonLibraryFigure(code,title) {
  const media=POLAR_MEDIA[code] || SEASON_LIBRARY_MEDIA[code];
  const alt=POLAR_MEDIA[code] ? [title,media.alt && t(media.alt),media.credit].filter(Boolean).join(' · ') : `${title} · #${code}`;
  return `<figure class="guide-figure"><a href="${media.src}" target="_blank" rel="noopener" aria-label="${escape(alt)} ${tx('imageHint')}"><img src="${guidePreviewSrc(media.src)}" data-guide-image data-src="${guidePreviewSrc(media.src)}" width="${media.width}" height="${media.height}" loading="lazy" fetchpriority="low" decoding="async" alt="${escape(alt)}"></a><div class="guide-image-fallback" role="status" hidden><strong>${tx('imageUnavailable')}</strong><a href="${media.src}" target="_blank" rel="noopener">${tx('imageOpenOriginal')}</a></div><figcaption><strong>${escape(alt)}</strong><span>${tx('imageHint')}</span><small>${tx(POLAR_MEDIA[code]?'s2Image':'imageLanguage')}</small></figcaption></figure>`;
}
function seasonGuideWeek(id) {
  return SEASON_GUIDE_ROADMAP.find(group=>group.guides.includes(id))?.week ?? '';
}
function seasonGuideIsCurrent(id) {
  if (state.seasonNumber===2) return polarWeekGuides(state.week).includes(id);
  const week=seasonGuideWeek(id);
  if (typeof week==='number') return week===state.week;
  const range=String(week).match(/(\d+)\D+(\d+)/);
  return Boolean(range && state.week>=Number(range[1]) && state.week<=Number(range[2]));
}
function seasonGuideIsToday(id) {
  return milestones(state).some(item=>item.day===state.seasonDay && item.guides.includes(id));
}
function resistanceLink(id) {
  const section={'s2-virus':'','s2-purge':'elites','s2-heat':'furnace','s2-dig-sites':'dig','s2-factories':'factory','s2-day-one':''}[id];
  return section===undefined?'':`<a class="text-link rc-guide-link" data-route href="#season/resistance${section?'/'+section:''}">${escape(centerTitle(lang))} ›</a>`;
}
function polarLinks(id,guide) {
  const links=roadmapGuideLinks({guides:guide.related});
  const resource=id===POLAR_STORM_GUIDE_ID ? ['s2Video','https://www.youtube.com/watch?v=fyu9BqzLdtI']
    : id==='s2-supplies' ? ['s2Map','https://cpt-hedge.com/maps/season-2/supplies'] : null;
  const external=resource ? `<a class="text-link" href="${resource[1]}" target="_blank" rel="noopener noreferrer">${tx(resource[0])} ↗</a>` : '';
  const preparation=id==='s2-preparation' ? details(t('details'),season2GuideHtml(lang,escape),false,'polar-preparation') : '';
  const extra=id==='s2-profession'?polarProfessionHtml(lang,escape,t)
    :id==='s2-day-one'?polarFirstDayBody()
    :id==='s2-factories'?factoryProduction()
    :id==='s2-heat'?furnaceResistance():'';
  return preparation+extra+external+links;
}
function seasonLibraryDisclosure(id) {
  const polar=POLAR_GUIDES[id];
  const guide=polar || SEASON_LIBRARY_GUIDES[id];
  const title=t(guide.title);
  const images=`<div class="guide-card__visuals season-library-images">${guide.media.map(code=>seasonLibraryFigure(code,title)).join('')}</div>`;
  const profession=id==='profession'?professionGuideHtml(lang,escape):'';
  const searchTerms=polar?`Season 2 Polar Storm ${guide.search}`:id==='profession'?` ${PROFESSION_GUIDE_SEARCH} ${guideSearchExtra(id)}`:guideSearchExtra(id);
  const today=seasonGuideIsToday(id);
  const current=seasonGuideIsCurrent(id)||today;
  return `<details class="guide-disclosure" data-search data-filter-item data-guide-category="season" data-guide-current="${current}" data-guide-today="${today}" data-guide-label="${tx('today')}" data-guide-id="${escape(id)}" data-disclosure="library-${escape(id)}" data-season-guide="${escape(id)}" data-search-extra="${escape(searchTerms)}"><summary data-guide-label="${tx('today')}">${escape(title)}</summary><article class="guide-card guide-card--inside guide-card--split"><div class="guide-card__info">${polar?resistanceLink(id):''}${guideTextBlocks(title,guide.blocks,{showTitle:false})}${polar?polarLinks(id,guide):profession}${guideShareButton(id)}</div>${images}</article></details>`;
}
function techGuideDisclosure() {
  return `<details class="guide-disclosure guide-disclosure--tech" data-search data-filter-item data-guide-id="tech" data-guide-category="tech" data-guide-current="false" data-tech-guide><summary>${escape(localizeTerms(TECH_GUIDE_TITLE,lang))}</summary><div class="tech-guide-shell">${techGuideHtml(lang,escape)}${guideShareButton('tech')}</div></details>`;
}
function t10GuideDisclosure() {
  const title=t10GuideTitle(lang);
  return `<details class="guide-disclosure guide-disclosure--t10" data-search data-filter-item data-guide-id="t10" data-guide-category="tech" data-guide-current="false" data-search-extra="${escape(T10_GUIDE_SEARCH)}"><summary>${escape(title)}</summary><article class="guide-card guide-card--inside guide-card--split">${t10GuideHtml(lang,escape,guideShareButton('t10'))}</article></details>`;
}
function blackMarketGuideDisclosure() {
  const title=blackMarketGuideTitle(lang);
  const current=state.seasonNumber===2?state.week>=10&&state.week<=13:state.seasonDay>=49;
  return `<details class="guide-disclosure guide-disclosure--black-market" data-search data-filter-item data-guide-id="black-market" data-guide-category="season" data-guide-current="${current}" data-search-extra="${escape(BLACK_MARKET_SEARCH)}"><summary>${escape(title)}</summary><article class="guide-card guide-card--inside">${blackMarketGuideHtml(lang,escape)}${guideShareButton('black-market')}</article></details>`;
}
function seasonTransitionGuideDisclosure(id) {
  const body=id===CELEBRATION_GUIDE_ID?celebrationGuideHtml(lang,escape):season2GuideHtml(lang,escape);
  const current=state.seasonNumber===1 && state.phase==='POST_SEASON';
  return `<details class="guide-disclosure guide-disclosure--season-transition" data-search data-filter-item data-guide-id="${id}" data-guide-category="season" data-guide-current="${current}" data-search-extra="${escape(state.seasonNumber===2?'season 1 celebration bingo black market':SEASON_TRANSITION_SEARCH)}"><summary>${escape(seasonTransitionGuideTitle(lang,id))}</summary><article class="guide-card guide-card--inside">${body}${guideShareButton(id)}</article></details>`;
}
function ghostOpsGuideDisclosure() {
  const current=state.weekday==='thursday';
  return `<details class="guide-disclosure guide-disclosure--ghost-ops" data-search data-filter-item data-guide-id="${GHOST_OPS_ID}" data-guide-category="alliance" data-guide-current="${current}" data-guide-today="${current}" data-guide-label="${tx('today')}" data-search-extra="${escape(GHOST_OPS_SEARCH)}"><summary data-guide-label="${tx('today')}">${escape(ghostOpsGuideTitle(lang))}</summary><article class="guide-card guide-card--inside">${ghostOpsGuideHtml(lang,escape)}${guideShareButton(GHOST_OPS_ID)}</article></details>`;
}
function trainGuideDisclosure() {
  const title=trainGuideTitle(lang);
  return `<details class="guide-disclosure guide-disclosure--train" data-search data-filter-item data-guide-id="train" data-guide-category="account" data-guide-current="false" data-search-extra="${escape(TRAIN_GUIDE_SEARCH)}"><summary>${escape(title)}</summary><article class="guide-card guide-card--inside guide-card--train">${trainGuideHtml(lang,escape)}${guideShareButton('train')}</article></details>`;
}
function teleportGuideDisclosure() {
  const id=TELEPORT_GUIDE_ID;
  return `<details class="guide-disclosure guide-disclosure--teleport" data-search data-filter-item data-guide-id="${id}" data-guide-category="account" data-guide-current="false" data-search-extra="${escape(TELEPORT_GUIDE_SEARCH)}"><summary>${escape(teleportGuideTitle(lang))}</summary><article class="guide-card guide-card--inside"><div class="guide-card__info">${teleportGuideHtml(lang,escape)}${guideShareButton(id)}</div></article></details>`;
}
function goldGuideDisclosure() {
 const id=GOLD_GUIDE_ID;
 return '<details class="guide-disclosure guide-disclosure--gold" data-search data-filter-item data-guide-id="'+id+'" data-guide-category="account" data-guide-current="false" data-search-extra="'+escape(GOLD_GUIDE_SEARCH)+'"><summary>'+escape(goldGuideTitle(lang))+'</summary><article class="guide-card guide-card--inside"><div class="guide-card__info">'+goldGuideHtml(lang,escape)+guideShareButton(id)+'</div></article></details>';
}
function hotDealsGuideDisclosure() {
 const id=HOT_DEALS_ID;
 return '<details class="guide-disclosure guide-disclosure--hot-deals" data-search data-filter-item data-guide-id="'+id+'" data-guide-category="account" data-guide-current="false" data-search-extra="'+escape(HOT_DEALS_SEARCH)+'"><summary>'+escape(hotDealsTitle(lang))+'</summary><article class="guide-card guide-card--inside"><div class="guide-card__info">'+hotDealsHtml(lang,escape)+guideShareButton(id)+'</div></article></details>';
}
function practicalGuideDisclosure(id) {
  const title=practicalGuideTitle(lang,id);
  const guide=PRACTICAL_GUIDES[id];
  return `<details class="guide-disclosure guide-disclosure--practical" data-search data-filter-item data-guide-id="${escape(id)}" data-guide-category="${escape(guide.category)}" data-guide-current="false" data-search-extra="${escape(id+' '+guideSearchExtra(id))}"><summary>${escape(title)}</summary><article class="guide-card guide-card--inside"><div class="guide-card__info">${practicalGuideHtml(id,lang,escape,{guideHref:guideHash,relatedTitle:shortGuideTitle})}${guideShareButton(id)}</div></article></details>`;
}
function notice() {
  if (!LIVE_NOTICE.active) return '';
  const urgent=LIVE_NOTICE.priority==='critical';
  return `<aside class="crew-notice" data-urgent="${urgent}" role="${urgent?'alert':'status'}"><strong>${tx('call')}</strong> ${escape(LIVE_NOTICE.message[lang]||LIVE_NOTICE.message.en)}</aside>`;
}
const art=cell=>`<span class="port-art" aria-hidden="true" data-art="${cell}"></span>`;
function enemyBusterBanner() {
  const phase=enemyBusterPhase(state);
  if (!phase) return '';
  const active=phase==='active', confirmed=shieldConfirmed(storage,state);
  return `<aside class="enemy-buster${active?' enemy-buster--active':''}" data-confirmed="${confirmed}" aria-labelledby="enemy-buster-title">
    ${art(5)}<div class="shield-copy"><h2 id="enemy-buster-title">${tx(active?(currentView==='vs'&&selectedDay===6?'shieldNow':'battleActive'):'enemyBusterUpcomingTitle')}</h2>
    ${active?`<span class="event-end">${tx('eventEnd')} · <bdi>${escape(new Intl.DateTimeFormat(LOCALES[lang],{weekday:'short',timeZone:'UTC'}).format(nextReset(state)))} 00:00 ST</bdi></span><label class="shield-confirm"><input type="checkbox" data-shield-check data-date="${state.date}"${confirmed?' checked':''}>
    <span>${tx(confirmed?'myShield':'checkShield')}</span></label>`:paragraph('enemyBusterUpcomingText')}</div>
    ${details(t('details'),paragraph('enemyBusterWindow')+(active?paragraph('shieldPendingText'):'')+paragraph('honest'),false,'shield-info')}
  </aside>`;
}
function countdown() {
  return formatCountdown(state.countdown,LOCALES[lang]);
}
function status() {
  return `<div class="overview-meta"><span>${tx('serverDay')} ${localNumber(state.serverDay)}</span><span>${state.seasonNumber===2&&currentView!=='season'?'Polar Storm · ':''}${escape(phaseLabel(state))}${state.seasonDay>0&&state.week<=8?` · ${tx('seasonDay')} ${localNumber(state.seasonDay)}`:''}</span>${state.seasonNumber===2&&state.seasonDay>0&&state.week<=13&&GUIDE_CONFIG.season2Provisional?`<span>${tx('estimatedStart')}</span>`:''}${state.phase==='PRE_SEASON'?`<span>${state.seasonNumber===2&&GUIDE_CONFIG.season2Provisional?tx('s2Plan')+' · ':''}<span id="countdown">${escape(countdown())}</span></span>`:''}</div>`;
}
function arms(s, guide) {
  if (!guide.arms) return paragraph('unconfirmed');
  const hours=n=>`${String(n%24).padStart(2,'0')}:00`;
  const current=s.date===state.date;
  return `<div class="arms-clock"><strong class="time">${hours(guide.arms.start)}–${hours(guide.arms.end)} ST</strong>${current?`<span class="time-status" data-arms-state data-state="${armsWindow(state,guide)}">${tx(armsWindow(state,guide))}</span>`:''}</div><small>${escape(armsPhase(guide.arms.type,lang))}</small>`;
}
function shortGuideTitle(id) {
  if (Object.hasOwn(POLAR_GUIDES,id)) return t(POLAR_GUIDES[id].title);
  if (id.startsWith('vs-') && WEEKDAYS.includes(id.slice(3))) return t(id.slice(3));
  if (id==='vs-secret-missions') return t('secretMissionsGuideTitle');
  if (id==='tech') return localizeTerms(TECH_GUIDE_TITLE,lang);
  if (id==='t10') return t10GuideTitle(lang);
  if (id==='train') return trainGuideTitle(lang);
  if (id===TELEPORT_GUIDE_ID) return teleportGuideTitle(lang);
  if (id===HOT_DEALS_ID) return hotDealsTitle(lang);
  if (id===GOLD_GUIDE_ID) return goldGuideTitle(lang);
  if (id==='black-market') return blackMarketGuideTitle(lang);
  if (id===GHOST_OPS_ID) return ghostOpsGuideTitle(lang);
  if (id===CELEBRATION_GUIDE_ID || id===POLAR_STORM_GUIDE_ID) return seasonTransitionGuideTitle(lang,id);
  if (PRACTICAL_GUIDES[id]) return practicalGuideTitle(lang,id);
  return SEASON_LIBRARY_GUIDES[id]?t(SEASON_LIBRARY_GUIDES[id].title):guideAlt(MEMBER_MEDIA[id]);
}
const actionLabel=id=>id==='mobilize'?t('promoteTroops'):id==='radarClaim'&&isPolarLaunch(state)?t('savedRadar'):shortTask(id,lang);
function launchNote(s=state){
  if(!isPolarLaunch(s)||(!permitted('s2StartRadar')&&!permitted('radarClaim')))return '';
  return `<a class="polar-launch" href="${guideHash('s2-day-one')}"><span><strong>${tx('season')} 2</strong> · ${tx('polarRadarGate')}</span><span aria-hidden="true">›</span></a>`;
}
function taskTitle(task) {
  const special={profession:'compactProfession',serumPuzzle:'compactSerum',geneticRecombination:'compactGenetic'};
  if (task.id==='s2WarWed' || task.id==='s2WarSat') return t(task.id);
  return special[task.id]?t(special[task.id]):conciseTask(t(task.text||task.id));
}
function taskItem(kind,task,s=state) {
  const refs=taskReferences(kind,task.id,s);
  const unavailable=checkedMap(storage.get(availabilityKey(s)))[taskToken(refs[0])]===true;
  return {...task,kind,s,refs,done:taskDone(storage,refs),unavailable};
}
function seasonTaskGroups(s=state) {
  const ids=seasonTasks(s).filter(id=>permitted(id)&&seasonTaskUnlocked(id,s));
  const todayIds=ids.filter(id=>isSeasonDailyTask(id,s));
  const weekIds=ids.filter(id=>!todayIds.includes(id)&&id!=='legion');
  return {todayIds,weekIds};
}
function allTaskItems(s=state) {
  const groups=seasonTaskGroups(s);
  return uniqueTasks([...vsOnlyTasks(s).map(task=>taskItem('vs',task,s)),...dailyTasks(s).map(task=>taskItem('daily',task,s)),
    ...[...groups.todayIds,...groups.weekIds].map(id=>taskItem('season',{id},s))]);
}
function dayTasks(s=state) {
  return taskSelection(allTaskItems(s),s);
}
function vsOnlyTasks(s=state) {
  const shared=new Set([...TASKS.map(task=>task.id),...seasonTasks(s)]);
  return DAILY_GUIDES[s.weekday].tasks.filter(id=>permitted(id)&&!shared.has(id)).map(id=>({id}));
}
const localNumber=value=>new Intl.NumberFormat(LOCALES[lang]).format(value);
const fraction=({done,total})=>`${localNumber(done)} / ${localNumber(total)}`;
const progressText=stats=>lang==='ar'?t('progress',{done:'\u2066'+localNumber(stats.done),total:localNumber(stats.total)+'\u2069'}):t('progress',{done:localNumber(stats.done),total:localNumber(stats.total)});
function progressMarkup(items,label=t('routine')) {
  const {done,total}=taskProgress(items);
  return `<div class="task-progress" data-task-progress data-refs="${escape(JSON.stringify(items.map(item=>item.refs)))}"><div class="progress-row"><span>${escape(label)}</span><strong data-progress-label>${escape(progressText({done,total}))}</strong></div><progress value="${done}" max="${total||1}" aria-label="${escape(label)}" data-progress-bar></progress></div>`;
}
function serverTime(s=state) {
  const hours=Math.floor(s.serverMinute/60);
  const minutes=s.serverMinute%60;
  return `${String(hours).padStart(2,'0')}:${String(minutes).padStart(2,'0')} ST`;
}
function commandHud(items) {
  const stats=taskProgress(items);
  const reset=berlinParts(resetInstant(state.date));
  const points=new Intl.NumberFormat(LOCALES[lang],{notation:'compact',maximumFractionDigits:1}).format(ALLIANCE_CONFIG.vsDailyMinimum);
  return `<section class="command-hud" aria-label="${escape(hudText(lang,'commandCenter'))}"><div class="command-hud__cells">${state.weekdayIndex?`<div class="command-hud__cell" data-hud-vs-target="${ALLIANCE_CONFIG.vsDailyMinimum}"><span>${escape(hudText(lang,'vsTarget'))}</span><strong>${escape(points)}</strong><small>${escape(hudText(lang,'allianceTarget'))}</small></div>`:''}<a class="command-hud__cell" href="#daily" data-hud-tasks data-refs="${escape(JSON.stringify(items.map(item=>item.refs)))}"><span>${escape(hudText(lang,'tasksComplete'))}</span><strong data-hud-task-count dir="ltr">${fraction(stats)}</strong><progress value="${stats.done}" max="${stats.total||1}" aria-label="${escape(hudText(lang,'tasksComplete'))}" data-hud-progress></progress></a><div class="command-hud__cell"><span>${escape(hudText(lang,'serverTime'))}</span><strong data-server-time data-server-minute="${state.serverMinute}">${serverTime()}</strong><small>${escape(hudText(lang,'timeAnchor',{localTime:`${reset.hour}:${reset.minute}`}))}</small></div></div></section>`;
}
function remainingReset() {
  const minutes=Math.max(0,Math.ceil((nextReset(state)-state.now)/60000));
  return t('remaining',{h:Math.floor(minutes/60),m:minutes%60});
}
function resetCard() {
  return `<div class="reset-card"><span>${tx('nextReset')}</span><strong>00:00 ST</strong><small data-reset-countdown>${escape(remainingReset())}</small></div>`;
}
function minimum(s = state) {
  // Sunday is preparation, not a scored VS day.
  return s.weekdayIndex ? `<p class="muted">${tx('minimum',{points:new Intl.NumberFormat(LOCALES[lang],{notation:'compact',maximumFractionDigits:1}).format(ALLIANCE_CONFIG.vsDailyMinimum)})}</p>` : '';
}
function starterGuide() {
  return `<aside class="card starter-guide" aria-labelledby="starter-guide-title"><h2 id="starter-guide-title">${tx('starterTitle')}</h2><p>${tx('starterIntro')}</p><ol class="starter-steps"><li><div class="starter-step"><strong>${tx('today')}</strong><span>${tx('starterToday')}</span></div></li><li><div class="starter-step"><a href="#daily">${tx('daily')}</a><span>${tx('starterDaily')}</span></div></li><li><div class="starter-step"><a href="#vs">${tx('vs')}</a><span>${tx('starterVs')}</span></div></li></ol></aside>`;
}
function dailyTasks(s = state) {
  // Approximate personal cadence only, based on this member's own last checkmark.
  const history = storage.get('rzsn-cadence',{});
  return TASKS.filter(task => availableTask(task,s) && permitted(task.id)).filter(task => {
    if (!['every_48h','every_2_days'].includes(task.frequency)) return true;
    const last = Number(history?.[task.id]);
    return taskDone(storage,taskReferences('daily',task.id,s)) || !last || s.now.getTime() - last >= 2 * DAY_MS;
  });
}

function frequencyText(task) {
  if (['every_48h','every_2_days'].includes(task.frequency)) return t('every2');
  if (['event_specific','season_specific'].includes(task.frequency)) return t('available');
  return task.frequency === 'twice_daily' ? t('twice') : '';
}
function checklist(items, {filter='all',group=''}={}) {
  return `<ul class="checklist overview-checklist" data-task-list data-task-filter="${filter}">${items.map(item=>{
    const {kind,s}=item;
    const task=item;
    const ref=item.refs[0];
    const title=actionLabel(task.id)||taskTitle(task);
    const guideId=TASK_GUIDES[task.id];
    const milestone=s.seasonNumber===2?POLAR_ROADMAP.find(e=>e.day===s.seasonDay&&e.id===task.id):null;
    const frequency=milestone?.hero||(milestone?.level?milestoneTitle(milestone):frequencyText(task));
    const missionType=missionIconType(task);
    return `<li class="task-row" data-task-row data-done="${item.done}" data-unavailable="${item.unavailable}" data-mission-type="${missionType}" data-refs="${escape(JSON.stringify(item.refs))}"${taskVisible(item,filter)?'':' hidden'}><div class="task-line"><span class="mission-icon" aria-hidden="true"><span class="mission-icon__glyph port-art" data-art="${missionArt(task,kind)}"></span>${icon('complete','mission-icon__complete')}</span><label><input type="checkbox" data-check="${escape(task.id)}" data-key="${ref.key}" data-kind="${ref.kind}" data-origin-kind="${kind}" data-date="${s.date}"${item.done?' checked':''}${item.unavailable?' disabled':''}><span class="task-text">${escape(title)}${frequency?`<small>${escape(frequency)}</small>`:''}</span></label><details class="task-detail" data-disclosure="task-${group}-${kind}-${escape(task.id)}"><summary aria-label="${tx('details')} · ${escape(title)}">${tx('details')}</summary><div class="task-detail-body"><p>${tx(task.text||task.id)}</p>${guideId?`<a class="task-guide" href="${guideHash(guideId)}">${escape(shortGuideTitle(guideId))} →</a>`:''}<button type="button" class="availability-toggle" data-unavailable-toggle data-token="${escape(taskToken(ref))}" data-date="${s.date}">${tx(item.unavailable?'restoreTask':'skipToday')}</button></div></details></div>${currentView==='daily'?`<button type="button" class="text-link" data-undo hidden>${tx('undoAction')}</button>`:''}</li>`;
  }).join('')}</ul>`;
}
function taskGroup(items,title,id,{open=false,filter=taskFilter}={}) {
  if(!items.length)return '';
  const {done,total}=taskProgress(items);
  const visible=items.some(item=>taskVisible(item,filter));
  const cell={'vs-tasks':6,'season-routine':7,'season-week-tasks':7,freebies:13,alliance:14,action:18,map:0,timing:12}[id];
  return `<details class="task-group" data-task-group data-disclosure="${id}"${open?' open':''}${visible?'':' hidden'}><summary>${art(cell)}<span>${escape(title)}</span><span class="group-progress" data-group-progress dir="ltr">${fraction({done,total})}</span></summary>${checklist(items,{filter,group:id})}</details>`;
}
function milestoneTitle(entry) {
  const title=entry.level?`${localizeTerms('City Clash',lang)} · ${t('level')} ${entry.level}`
    :entry.hero?`${entry.hero} · ${localizeTerms('Exclusive Weapons',lang)}`:t(entry.label);
  return entry.time?`${title} · ${entry.time} ST`:title;
}

function nextCards(limit = 3, excludedDays = []) {
  return upcoming(state,limit,excludedDays).map(e=>{
    const id=TASK_GUIDES[e.id];
    const title=state.seasonNumber===2?milestoneTitle({...e,label:e.label||POLAR_GUIDES[id].title})
      :id?shortGuideTitle(id):conciseTask(t(e.id));
    const instant=seasonEventInstant(e.day,state.seasonStart);
    const day=+instant===+nextReset(state)?t('tomorrow'):`${t('seasonDay')} ${e.day}`;
    const time=new Intl.DateTimeFormat(LOCALES[lang],{day:'numeric',month:'short',timeZone:GUIDE_CONFIG.timezone}).format(instant);
    return `<details class="next-event" data-disclosure="next-${e.day}-${e.id}"><summary><small>${escape(day)} · ${escape(time)}</small><strong>${escape(title)}${['kim','dva','tesla'].includes(e.id)?` · ${{kim:'Kimberly',dva:'DVA',tesla:'Tesla'}[e.id]}`:''}</strong></summary>${paragraph(e.id)}${id?`<a href="${guideHash(id)}">${escape(shortGuideTitle(id))} →</a>`:''}</details>`;
  }).join('');
}

const roadmapKindKey = kind => ({personal:'daily',alliance:'call',recurring:'action',mixed:'important'}[kind] || 'important');
function roadmapGuideLinks(entry) {
  const ids=[...new Set(entry.guides || [])].filter(id=>SEASON_LIBRARY_GUIDES[id]||POLAR_GUIDES[id]||id==='tech');
  if (!ids.length) return '';
  return `<div class="roadmap-guide-links">${ids.map(id=>`<a href="${guideHash(id)}">${escape(shortGuideTitle(id))}</a>`).join('')}</div>`;
}
function roadmapMilestone(entry,status) {
  const week=Math.ceil(entry.day/7);
  const here=status==='current'? `<span class="roadmap-here">${tx('roadmapHere')}</span>` : '';
  return `<li class="roadmap-item roadmap-item--${status}" data-roadmap-day="${entry.day}"><span class="roadmap-dot" aria-hidden="true"></span><article><div class="roadmap-meta"><span>${week>8?tx('s2End'):`${tx('week')} ${week}`} · ${tx('seasonDay')} ${entry.day}</span><span class="roadmap-kind roadmap-kind--${escape(entry.kind)}">${tx(roadmapKindKey(entry.kind))}</span></div><div class="roadmap-title-row"><h3>${escape(milestoneTitle(entry))}</h3>${here}</div>${roadmapGuideLinks(entry)}</article></li>`;
}
function roadmapPositionMarker(day) {
  return `<li class="roadmap-position" aria-current="step"><span class="roadmap-dot" aria-hidden="true"></span><div><strong>${tx('roadmapHere')}</strong><span>${tx('seasonDay')} ${day}</span></div></li>`;
}
const milestones = s => s.seasonNumber===2 ? POLAR_ROADMAP : SEASON_ROADMAP;
function roadmapGlance(s=state) {
  const active=s.seasonDay>=1 && s.seasonDay<=(s.seasonNumber===2?64:56);
  const current=active ? milestones(s).filter(entry=>entry.day===s.seasonDay) : [];
  const next=milestones(s).find(entry=>entry.day>(s.seasonDay || 0));
  const nowText=current.length ? current.map(milestoneTitle).join(' · ') : active ? `${t('seasonDay')} ${s.seasonDay}` : phaseLabel(s);
  const nextText=next ? `${t('seasonDay')} ${next.day} · ${milestoneTitle(next)}` : t(s.seasonNumber===2?'s2End':'post');
  return `<div class="roadmap-glance"><div><small>${tx('today')}</small><strong>${escape(nowText)}</strong></div><div><small>${tx('next')}</small><strong>${escape(nextText)}</strong></div></div>`;
}
function seasonRoadmap(s=state) {
  const day=s.seasonDay;
  const active=day>=1 && day<=(s.seasonNumber===2?64:56);
  const exact=active && milestones(s).some(entry=>entry.day===day);
  let markerInserted=false;
  const rows=[];
  for (const entry of milestones(s)) {
    if (active && !exact && !markerInserted && entry.day>day) {
      rows.push(roadmapPositionMarker(day));
      markerInserted=true;
    }
    const status=day>entry.day ? 'past'
      : active && entry.day===day ? 'current' : 'future';
    rows.push(roadmapMilestone(entry,status));
  }
  if (active && !exact && !markerInserted) rows.push(roadmapPositionMarker(day));
  return `<ol class="season-roadmap">${rows.join('')}</ol>`;
}
function roadmapMiniPreview(s=state) {
  const day=s.seasonDay;
  const active=day>=1 && day<=(s.seasonNumber===2?64:56);
  const startIndex=active
    ? Math.max(0,milestones(s).findIndex(entry=>entry.day>=day))
    : s.phase==='POST_SEASON' ? Math.max(0,milestones(s).length-2) : 0;
  return milestones(s).slice(startIndex,startIndex+3).map(entry=>`<span class="roadmap-mini-item"><small>${tx('seasonDay')} ${entry.day}</small><strong>${escape(milestoneTitle(entry))}</strong></span>`).join('');
}
function seasonRoadmapDisclosure(s=state) {
  return `<details class="roadmap-disclosure" data-disclosure="season-roadmap${s.seasonNumber===2?'-2':''}"><summary><span class="roadmap-summary-copy"><strong>${tx('timeline')}</strong><small>${s.seasonDay>=1&&s.seasonDay<=56?`${tx('roadmapHere')} · ${tx('seasonDay')} ${s.seasonDay}`:escape(phaseLabel(s))}</small></span><span class="roadmap-mini">${roadmapMiniPreview(s)}</span></summary><div class="roadmap-disclosure__body">${roadmapGlance(s)}${seasonRoadmap(s)}</div></details>`;
}
function home() {
  const copy=harborCopy(lang);
  const shieldPhase=enemyBusterPhase(state);
  const links=[
    ['quick',copy.quick,shieldPhase?'':t(state.weekday)],
    ['vs',t('duelName')],
    ['season',state.seasonNumber===2?t('season')+' 2':t('season'),state.seasonNumber===2?'Polar Storm':''],
    ['daily',t('dayList')],
    ['guides','Wiki & '+t('guides')]
  ];
  return `<div class="port">
    <header class="port-sky"><img src="/assets/port/sun-192.png" width="104" height="104" alt="">
      <h1>RZSN · Rising Sun</h1><p>${copy.welcome}</p></header>
    ${notice()}
    ${shieldPhase?`<a class="port-alert" data-phase="${shieldPhase}" href="#quick">${art(5)}<span>${tx(shieldPhase==='active'?'battleActive':'enemyBusterUpcomingTitle')}</span><b aria-hidden="true">›</b></a>`:''}
    <nav class="port-links" aria-label="${copy.home}">${links.map(([id,title,sub])=>
      `<a class="port-link" href="#${id}"><img src="/assets/port/${id}.webp" alt=""><span>${escape(title)}${sub?`<small>${escape(sub)}</small>`:''}</span><b aria-hidden="true">›</b></a>`
    ).join('')}</nav><p class="port-motto">${copy.motto}</p></div>`;
}

// Apply the minister buff before starting research or construction.
const ministerFirst=(a,b)=>Number(b.id==='minister')-Number(a.id==='minister');

function savingAdvice(guide,day){
  const advice=guide.save.filter(permitted);
  if(day==='thursday'&&advice.includes('saveGeneral')&&permitted('radarSave')){
    return ['radarSave'];
  }
  return advice;
}
function quick() {
  const copy=harborCopy(lang);
  const guide=DAILY_GUIDES[state.weekday];
  const items=allTaskItems();
  const picks=quickPriorities(state,items);
  const save=savingAdvice(guide,state.weekday);
  const hidden=items.find(item=>item.unavailable);
  const empty=!picks.length?`<p class="empty-state">${tx('noTasks')}</p>${hidden?`<a class="text-link" href="${taskHash(hidden.refs[0].kind==='season'?'week':'today','unavailable')}">${tx('unavailableTasks')} ›</a>`:''}`:'';
  const tomorrow=new Intl.DateTimeFormat(LOCALES[lang],{weekday:'short',timeZone:'UTC'}).format(nextReset(state));
  return `<div class="port-quick">
    <header class="port-section voyage-title"><h1>${copy.quick}</h1><p>${escape(longDate(state.date))}</p></header>
    ${notice()}${enemyBusterBanner()}${launchNote()}
    <section class="voyage-sheet">${empty}${checklist(picks,{group:'quick'})}
    <div role="status" class="port-success" data-quick-done hidden><img width="44" height="44" alt="" src="/assets/port/sun-48.png"><span></span></div></section>
    ${save.length?`<aside class="save-note"><strong>${tx('save')} · ${escape(tomorrow)}</strong>${list(save)}</aside>`:''}
    <nav class="port-actions"><a href="#daily">${tx('fullList')} ›</a><a href="#today">${tx('dayPlan')} ›</a></nav>
  </div>`;
}

function today() {
  const guide=DAILY_GUIDES[state.weekday];
  const routine=dayTasks();
  const save=savingAdvice(guide,state.weekday);
  const pending=quickPriorities(state,allTaskItems()).filter(item=>!item.done);
  const nextTask=pending[0]||routine.find(item=>taskVisible(item,'open'));
  const related=[`vs-${state.weekday}`,...(state.seasonNumber===2?[TASK_GUIDES[seasonSynergies(state)[0]]||polarWeekGuides(state.week)[0]]:[]),...(state.weekday==='thursday'?[GHOST_OPS_ID]:[]),...seasonSynergies(state).map(id=>TASK_GUIDES[id]),...(state.seasonNumber===1&&state.week>=1&&state.week<=8?['profession']:[])].filter(Boolean);
  const next=state.seasonNumber===2?nextPolarEvent(state,permitted):milestones(state).find(entry=>entry.day>state.seasonDay);
  const time=`<div class="vs-window">${arms(state,guide)}${resetCard()}</div>`;
  const reading=`<div class="related-guides">${[...new Set(related)].slice(0,3).map(id=>
    `<a href="${guideHash(id)}"><span>${escape(shortGuideTitle(id))}</span><span aria-hidden="true">↗</span></a>`
  ).join('')}</div>`;
  return `<header class="port-section voyage-title"><p>${escape(longDate(state.date))}</p><h1>${tx('dayPlan')}</h1>${status()}</header>
    ${notice()}${enemyBusterBanner()}${launchNote()}${commandHud(routine)}
    <div class="voyage-notes">
      <section><h2>${tx(state.weekday)}</h2>${permitted(guide.focus)?paragraph(guide.focus):''}<a class="text-link" href="#vs">${tx('vs')} ›</a></section>
      ${save.length?`<section class="save-note"><h2>${tx('save')}</h2>${list(save)}</section>`:''}
    </div>
    <a class="task-bridge" href="${nextTask?taskHash(nextTask.refs[0].kind==='season'?'week':'today','open',{task:nextTask.id}):'#daily'}">
      ${nextTask?art(missionArt(nextTask,nextTask.kind)):''}<span>${nextTask?`<strong>${escape(actionLabel(nextTask.id)||taskTitle(nextTask))}</strong>`:''}${tx('viewTasks')}</span><span aria-hidden="true">›</span>
    </a>
    <div class="voyage-folds">
      ${details(t('bestArms'),time,true,'today-time')}
      ${details(t('relevantGuides'),reading,false,'today-guides')}
      ${details(t('nextMilestone'),`<p>${next?escape(milestoneTitle(next)):tx(state.seasonNumber===1?'post':state.week>13?'endSeason':'noEvent')}</p>
        ${next?`<p>${tx('seasonDay')} ${next.day} · ${next.day>56?tx('s2End'):`${tx('week')} ${Math.ceil(next.day/7)}`}</p>`:''}
        <a class="text-link" href="#season">${tx('season')} →</a>`,false,'today-next')}
    </div>`;
}
function daySelector(weekState) {
  return `<div class="week-selector" role="group" aria-label="${tx('vs')}">${WEEKDAYS.map((day,index)=>{
    const dateKey=selectedDate(weekState,index);
    const date = new Date(`${dateKey}T12:00:00Z`);
    const shortDay=new Intl.DateTimeFormat(LOCALES[lang],{weekday:'short',timeZone:'UTC'}).format(date).replace(/\.$/,'');
    const label=shortDay.length<=3 ? shortDay : new Intl.DateTimeFormat(LOCALES[lang],{weekday:'narrow',timeZone:'UTC'}).format(date);
    const dateLabel = new Intl.DateTimeFormat(LOCALES[lang],{day:'2-digit',timeZone:'UTC'}).format(date);
    return `<button type="button" data-day="${index}" data-day-date="${dateKey}" data-current="${dateKey===state.date}" aria-pressed="${index===selectedDay}"${dateKey===state.date?' aria-current="date"':''} aria-label="${escape(longDate(dateKey))} · ${tx(day)}"><span>${escape(label)}</span><small>${escape(dateLabel)}</small></button>`;
  }).join('')}</div>`;
}
function taskTopicLabel(topic,items){
  return topic==='vs'&&items.some(item=>item.kind==='season')?'VS + '+t('season'):t(topic);
}
function taskBridge(topic,inventory,scope,goal) {
  const items=taskSelection(inventory,state,{topic,scope});
  if(!items.length)return '';
  const stats=taskProgress(items);
  const target=items.find(item=>item.id===goal?.id);
  const task=target?.id;
  const filter=!stats.total?'unavailable':target?.done||stats.done===stats.total?'all':'open';
  const label=topic==='vs'&&scope==='today'&&items.some(item=>item.kind==='season')?taskTopicLabel(topic,items):t(scope==='week'?'thisWeek':'todayView');
  return `<a class="task-bridge" data-task-bridge="${topic}" data-scope="${scope}" href="${taskHash(scope,filter,{topic,task})}">
    <span><strong>${escape(label)} · ${tx(stats.total?'viewTasks':'unavailableTasks')}</strong>
    ${stats.total?`<progress value="${stats.done}" max="${stats.total}" aria-label="${escape(label)}"></progress>`:''}</span>
    ${stats.total?`<bdi dir="ltr">${fraction(stats)}</bdi>`:''}<span aria-hidden="true">›</span></a>`;
}
function taskBridges(topic,goal) {
  const inventory=allTaskItems();
  return ['today','week'].map(scope=>taskBridge(topic,inventory,scope,goal)).join('');
}
function daily() {
  const inventory=allTaskItems();
  const items=taskSelection(inventory,state,route);
  const weekly=taskScope==='week';
  const topic=route.topic;
  const other=taskSelection(inventory,state,{scope:weekly?'today':'week',topic});
  // A direct link should reveal a finished or skipped task too. Explicit filters still win.
  if(route.task&&taskFilter==='open'&&!new URLSearchParams(location.hash.split('?')[1]).has('filter')){
    const focusTask=items.find(item=>item.id===route.task);
    if(focusTask?.unavailable)taskFilter='unavailable';
    else if(focusTask?.done)taskFilter='all';
  }
  const scopeLink=(id,key)=>`<a data-route href="${taskHash(id,'open',{topic})}"${taskScope===id?' aria-current="page"':''}>${tx(key)}</a>`;
  // Shared daily actions keep their canonical keys and appear once, under today's VS focus.
  const vsRows=topic==='season'||weekly?[]:taskSelection(items,state,{topic:'vs'}).filter(item=>item.kind!=='season');
  const assigned=new Set(vsRows);
  const vsGroup=()=>taskGroup(vsRows,`${t('vs')} · ${t(state.weekday)}`,'vs-tasks');
  const seasonGroup=()=>taskGroup(items.filter(item=>item.kind==='season'),t('season'),'season-routine',{open:topic==='vs'});
  const html=weekly?taskGroup(items,t('season')+' '+localNumber(state.seasonNumber),'season-week-tasks'):
    (isPolarLaunch(state)?seasonGroup()+vsGroup():vsGroup()+seasonGroup())+
    ['freebies','alliance','action','map','timing'].map(category=>taskGroup(items.filter(item=>!assigned.has(item)&&item.category===category),t(category),category)).join('');
  const context=topic?`<div class="task-context"><strong>${escape(taskTopicLabel(topic,items))}</strong><a class="text-link" href="${taskHash(taskScope)}">${tx('fullList')} ›</a></div>`:'';
  return `<header class="port-section voyage-title"><p>${escape(longDate(state.date))}</p><h1>${tx('dayList')}</h1></header>
    ${notice()}${enemyBusterBanner()}
    ${context}${weekly?'':launchNote()}
    ${!topic||other.length?`<nav class="scope-links" aria-label="${tx('dayList')}">${scopeLink('today','todayView')}${scopeLink('week','thisWeek')}</nav>`:''}
    ${route.task&&!items.some(item=>item.id===route.task)?`<p role="status">${tx('taskElsewhere')}</p>`:''}
    ${progressMarkup(items,t('progressLabel'))}
    <div class="task-filters" role="group" aria-label="${tx('tasks')}">
    ${[['open','openTasks'],['all','allTasks'],['unavailable','unavailableTasks']].map(([id,key])=>`<button type="button" data-task-filter-button="${id}" aria-pressed="${id===taskFilter}">${tx(key)}</button>`).join('')}</div>
    <p class="empty-state" role="status" data-tasks-empty hidden></p>
    <div class="task-groups">${html}</div>
    ${details(t('details'),resetCard()+paragraph('tasksIntro')+paragraph('resetNote')+paragraph('safeServer'),false,'daily-info')}`;
}
function vs() {
  const date=route.date||state.date;
  const s=date===state.date?state:guideState(resetInstant(date));
  const guide=DAILY_GUIDES[s.weekday];
  const tasks=[...new Set([...guide.tasks,...seasonSynergies(s)])].filter(permitted).map(id=>({id})).sort(ministerFirst);
  const avoid=guide.avoid.filter(id=>!guide.save.includes(id)&&permitted(id));
  const buff=tasks.some(task=>task.id==='minister')&&!taskItem('vs',{id:'minister'},s).unavailable;
  const focus=permitted(guide.focus)?`<p>${buff?escape(shortTask('minister',lang))+' → ':''}${escape(actionLabel(guide.focus)||t(guide.focus))}</p>`:'';
  const save=savingAdvice(guide,s.weekday);
  if(guide.tasks.includes('radarSave')&&permitted('radarSave'))avoid.push('skipRadar');
  if(s.weekday==='friday'&&permitted('saveHealing'))avoid.push('waitHeal');
  const tomorrow=selectedDate(s,s.weekdayIndex+1);
  const dayName=new Intl.DateTimeFormat(LOCALES[lang],{weekday:'long',timeZone:'UTC'}).format(new Date(tomorrow+'T12:00Z'));
  const reference=`<div class="vs-window"><span class="eyebrow">${tx('bestArms')}</span>${arms(s,guide)}</div>
    ${guideGallery(['vs-'+s.weekday])}${paragraph('armsNote')}
    <a class="text-link" href="${guideHash('vs-secret-missions')}">${tx('secretMissionsGuideTitle')} →</a>`;
  return `<header class="port-section voyage-title">
      <p>${tx(s.date===state.date?'todayView':'previewDay')} · ${escape(longDate(s.date))}</p><h1>${tx(s.weekday)}</h1>
    </header>${notice()}${enemyBusterBanner()}${daySelector(s)}${s.date!==state.date?`<a class="text-link" data-route href="#vs">${tx('todayView')} · ${escape(longDate(state.date))}</a>`:''}
    ${launchNote(s)}
    <div class="voyage-notes">
      <section class="vs-focus">${art(missionArt({id:guide.focus},'vs'))}<h2>${tx(s.date===state.date?'doNow':'plannedAction')}</h2>${focus}${minimum(s)}</section>
      ${save.length?`<section class="save-note"><h2>${s.date===state.date?tx('save')+' · '+escape(dayName):tx('prepareFor')+' '+escape(longDate(tomorrow))}</h2>${['monday','wednesday'].includes(s.weekday)?`<strong>${tx('saveFromUse')}</strong>`:''}${list(save)}</section>`:''}
    </div>
    ${avoid.length?`<aside class="rule-note"><strong>${tx('avoid')}</strong>${list(avoid)}</aside>`:''}
    ${s.date===state.date?taskBridges('vs'):''}
    <div class="voyage-folds">
      ${details(t('plannedAction'),list(tasks.map(task=>isPolarLaunch(s)&&task.id==='radarClaim'?'savedRadar':task.id)),false,'vs-list')}
      ${details(t('vsDetails'),(permitted(guide.focus)?paragraph(guide.focus):'')+(selectedDay===6?paragraph('fight'):'')+reference,false,'vs-explanation')}
    </div>`;
}

function polarFacts(title,rows) {
  return `<h4>${tx(title)}</h4><dl class="facts">${rows.map(([key,value])=>
    `<div><dt>${escape(key)}</dt><dd><bdi>${escape(value)}</bdi></dd></div>`
  ).join('')}</dl>`;
}
function factoryProduction() {
  const n=new Intl.NumberFormat(LOCALES[lang]);
  return polarFacts('s2FactoryRate',POLAR_FACTORY_LEVELS.map(([count,level])=>
    [`${count} × ${t('level')} ${level}`,n.format(count*FACTORY[level].output)]));
}
function furnaceResistance() {
  const n=new Intl.NumberFormat(LOCALES[lang]);
  return polarFacts('s2HeatLevels',POLAR_FURNACE_LEVELS.map(([level,value])=>
    [`${t('level')} ${level}`,n.format(value)]));
}
function polarFirstDayBody() {
  const steps=keys=>keys.map(key=>`<li>${tx(key)}</li>`).join('');
  return `<section class="guide-text"><h3>${tx('s2Before')}</h3>${paragraph('s2BeforeText')}
    <h3>${tx('s2StartFlow')}</h3>${paragraph('s2StartRule')}<h4>${tx('phaseWork')}</h4><ol class="plain">${steps(POLAR_START_TASKS.slice(0,4))}</ol>
    <h4>${tx('phaseCrew')}</h4><ol class="plain" start="5">${steps(POLAR_START_TASKS.slice(4))}</ol>
    <h3>${tx('s2FactoryRoute')}</h3>${paragraph('s2FactorySteps')}${factoryProduction()}
    ${furnaceResistance()}${paragraph('s2HeatRule')}</section>`;
}
function first24Body() {
  if (state.seasonNumber===2) return polarFirstDayBody()+roadmapGuideLinks({guides:['s2-day-one','s2-factories','s2-heat','s2-cold']});
  const flow = `<ol class="flow">${t('loop').split(' → ').map(step=>`<li>${escape(step)}</li>`).join('')}</ol>`;
  const farm = `<dl class="facts">${[t('immediate'),`Farm 1 → ${t('level')} 5`,`Farm 2 → ${t('level')} 10`,`Farm 3 → ${t('level')} 10`,'Season Weekly Pass · 1,000 Diamonds'].map((unlock,index)=>`<div><dt>Farm ${index+1}</dt><dd>${escape(unlock)}</dd></div>`).join('')}</dl>`;
  const vri = details(`VRI · ${t('details')}`,`<dl class="facts">${[['1–5','100'],['6–15','250'],['16–20','400'],['21–30','500']].map(([level,value])=>`<div><dt>${tx('level')} ${level}</dt><dd>+${value} / ${tx('level')}</dd></div>`).join('')}<div><dt>${tx('max')}</dt><dd>10,000</dd></div></dl>`);
  return `<aside class="card warning season-pass-recommendation">${paragraph('pass')}</aside>`+guideCard('farms')+flow+paragraph('farms')+farm+paragraph('farmRate')+paragraph('vri')+vri+paragraph('firstBlood')+paragraph('resistanceCheck')+paragraph('profession');
}
function first24({open = false} = {}) {
  return details(`${t('seasonDay')} 1 · ${t('first24')}`,first24Body(),open,'first24');
}
function seasonOneArchive() {
  const timeline=Object.entries(SEASON_CONTENT).map(([phase,items],index)=>details(index===0?t('pre'):index===9?t('post'):`${t('week')} ${index}`,list(items)+guideGallery(SEASON_GUIDES[phase]||[]),false,phase)).join('');
  return `<details class="st-details st-archive" data-disclosure="season-1-archive"${route.archive?' open':''}><summary>${seasonTransitionText(lang,'archiveOpen')}</summary><div class="st-details-body">${route.archive?'':`<h2>${seasonTransitionText(lang,'archiveTitle')}</h2>`}<p class="st-status">${seasonTransitionText(lang,'archiveStatus')}</p>${paragraph('after')}<p>${seasonTransitionText(lang,'archiveText')}</p><a class="text-link" href="${guideHash(CELEBRATION_GUIDE_ID)}">${escape(shortGuideTitle(CELEBRATION_GUIDE_ID))}</a>${timeline}${section('timeline',seasonRoadmapDisclosure({phase:'POST_SEASON',week:9,seasonDay:57}))}</div></details>`;
}
function weekGuides(week){
  if(week>=10&&week<=13)return ['s2-market'];
  if(week>13)return ['s2-rewards'];
  return polarWeekGuides(week);
}
function polarLabel(week) {
  return week===0?t('prep'):`${t('week')} ${new Intl.NumberFormat(LOCALES[lang]).format(week)}${week>8?' · '+t('s2End'):''}`;
}
const seasonTopics=[
  ['survival','survival','polar-furnace'],
  ['alliance','polarAlliance','polar-fortress'],
  ['schedule','schedule','polar-map']
];
function seasonTopicLink(href,label,src) {
  return `<a class="topic-row season-topic" data-route href="${href}"><img width="72" height="48" src="/assets/port/${src}.webp" alt=""><strong>${escape(label)}</strong><b aria-hidden="true">›</b></a>`;
}
const localEventTime=instant=>new Intl.DateTimeFormat(LOCALES[lang],{
  day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
}).format(instant);
function seasonNext() {
  const next=nextPolarEvent(state,permitted);
  if(!next)return `<p class="muted">${tx('noEvent')}</p>`;
  const [h,m]=(next.time||'00:00').split(':').map(Number);
  const instant=seasonEventInstant(next.day,state.seasonStart);
  instant.setUTCMinutes(instant.getUTCMinutes()+h*60+m);
  const date=new Intl.DateTimeFormat(LOCALES[lang],{day:'numeric',month:'short',timeZone:'UTC'}).format(instant);
  const label=next.day===state.seasonDay?t('todayView'):date;
  const title=milestoneTitle(next);
  return `<a class="season-next" data-next-event="${next.id}" href="${guideHash(next.guides[0])}">
    <small>${tx('next')} · ${escape(label)}</small><strong>${escape(title)}&nbsp;›</strong>
    ${next.time?`<small>${tx('localTime')} · <bdi>${escape(localEventTime(instant))}</bdi></small>`:''}</a>`;
}
function seasonHeading(title){
  return `<header class="port-section voyage-title"><h1>${escape(title)}</h1></header>`;
}
function polarStatus(){
  const n=new Intl.NumberFormat(LOCALES[lang]);
  const start=new Date(state.seasonStart);
  const active=state.week>=1&&state.week<=13;
  const showLocal=new Intl.DateTimeFormat().resolvedOptions().timeZone!==GUIDE_CONFIG.timezone;
  const phase=state.week>13?t('endSeason'):state.week>8?t('s2End'):state.week?t('season')+' 2':t('prep');
  const day=active?`${tx('week')} ${n.format(state.week)} · ${tx('seasonDay')} ${n.format(state.seasonDay)}`:'';
  const provisional=GUIDE_CONFIG.season2Provisional?tx('estimatedStart'):'';
  return `<div class="season-status">
    ${!state.week?`<strong><span id="countdown">${escape(countdown())}</span></strong>
      <span>${GUIDE_CONFIG.season2Provisional?tx('s2Plan'):tx('s2Clock')} · ${escape(new Intl.DateTimeFormat(LOCALES[lang],{dateStyle:'medium',timeStyle:'short',timeZone:GUIDE_CONFIG.timezone}).format(start))}</span>
      <small><bdi>00:00 ST</bdi>${showLocal?` · ${tx('localTime')} · ${escape(localEventTime(start))}`:''}</small>`:
    `<strong>${state.week>8?escape(phase):''}${state.week>8&&active?' · ':''}${day}</strong>${provisional&&active?`<small>${provisional}</small>`:''}`}
  </div>`;
}
function polarSeason(){
  const heading=t('season')+' 2 · Polar Storm';
  const back=localBack('#season',heading);
  const groups=seasonTaskGroups();
  const ids=[...groups.todayIds,...groups.weekIds];
  const items=ids.map(id=>taskItem('season',{id}));
  const context=seasonContext(state).filter(permitted);
  const notes=context.length?details(t('important'),list(context),false,'season-context'):'';
  const alert=notice()+enemyBusterBanner();
  const current=Math.min(13,state.week);
  if(route.archive){
    return back+seasonHeading(seasonTransitionText(lang,'archiveTitle'))+notice()+
      `<a class="text-link" href="#guides/topic/season/archive">${tx('guides')} ›</a>`+seasonOneArchive();
  }
  if(route.topic){
    const [,key]=seasonTopics.find(([topic])=>topic===route.topic);
    const schedule=key==='schedule'?polarStatus()+seasonNext()+seasonGuidePosition()+chapterRail()+seasonRoadmapDisclosure():'';
    return back+seasonHeading(t(key))+notice()+schedule+(key==='survival'?resistanceLink('s2-virus'):'')+guideRows(POLAR_TOPICS[key]);
  }
  if(route.week!==undefined){
    const w=route.week;
    const currentWeek=w===state.week;
    const currentTasks=currentWeek?taskBridges('season'):'';
    return back+seasonHeading(polarLabel(w))+notice()+weekLinks('#season',w)+(currentWeek?launchNote():'')+currentTasks+
      (currentWeek?notes:'')+guideRows(weekGuides(w))+paragraph('s2Notice');
  }
  const candidates=[...new Set([...seasonPriorities(state),...ids])];
  const goal=candidates.map(id=>items.find(item=>item.id===id&&taskVisible(item,'open'))).find(Boolean);
  const completed=!goal&&items.some(item=>item.done&&!item.unavailable);
  const progress=taskBridges('season',goal);
  const startGuide=state.seasonDay<=1?first24({open:false}):'';
  const first=state.week===0?t('s2Before'):t('thisWeek');
  return `${seasonHeading(heading)}${alert}${polarStatus()}
    ${launchNote()}
    <section class="voyage-sheet season-focus" id="season-today">
      <h2>${tx(!state.week?'prep':goal?.refs[0].kind==='season'?'thisWeek':'todayView')}</h2>
      ${goal?`<p class="season-goal" data-season-goal="${escape(goal.id)}">${art(missionArt(goal,'season'))}<span>${tx(goal.id)}</span></p>`:paragraph(state.week>13?'endSeason':completed?'topicDone':'noTasks')}
      ${progress}${seasonNext()}${startGuide}
    </section>
    <nav class="season-topics" aria-label="${escape(heading)}">
      ${seasonTopicLink('#season/resistance',centerTitle(lang),'polar-resistance')}
      ${state.week<=13?seasonTopicLink('#season/week/'+current,first,'season'):''}
      ${seasonTopics.map(([slug,key,src])=>seasonTopicLink('#season/topic/'+slug,t(key),src)).join('')}
    </nav>
    <nav class="port-actions">
      <a href="#guides/topic/season">${tx('allSeasonGuides')} ›</a>
      <a href="${guideHash(POLAR_STORM_GUIDE_ID)}">${escape(heading)} ›</a>
    </nav>${notes}${paragraph('s2Notice')}`;
}
function season() {
  if(route.center){
    const from=entry().from;
    const guide=/^#guides\/(s2-virus|s2-purge|s2-dig-sites|s2-heat|s2-factories|s2-day-one)$/.exec(from||'');
    const back=guide?localBack(from,shortGuideTitle(guide[1])):memberRoute(from).query?
      localBack(from,guideNavText(lang,'results')):from==='#season/topic/survival'?localBack(from,t('survival')):route.center==='progress'?
      localBack('#season',t('season')+' 2 · Polar Storm'):localBack('#season/resistance',centerTitle(lang));
    return back+notice()+enemyBusterBanner()+`<section class="rc" id="polar-center" aria-busy="true"><h1>${escape(centerTitle(lang))}</h1></section>`;
  }
  if(state.seasonNumber===2)return polarSeason();
  if(state.phase==='POST_SEASON')return `${notice()}${seasonTransitionPage(lang,escape,seasonOneArchive())}`;
  const inventory=allTaskItems();
  const current=state.week>8?9:state.week;
  const isPreSeason=state.phase==='PRE_SEASON';
  const contextIds=seasonContext(state).filter(permitted);
  const timeline=Object.entries(SEASON_CONTENT).map(([phase,items],index)=>details(index===0?t('pre'):index===9?t('post'):`${t('week')} ${index}`,list(items)+guideGallery(SEASON_GUIDES[phase]||[]),index===current,phase)).join('');
  const weekly=taskBridge('season',inventory,'week');
  const next=isPreSeason?first24({open:false})+nextCards(3,[DAY_ONE_GROUP.day]):nextCards();
  const intro=seasonGuidePosition()+chapterRail();
  return `<header class="port-section voyage-title">
      <h1>${tx('season')}</h1>${status()}
    </header>${notice()}
    <section class="voyage-sheet" id="season-today">
      <h2>${tx('today')}</h2>
      ${taskBridge('season',inventory,'today')||paragraph('noTasks')}${weekly}
      ${state.seasonDay===1?first24({open:false}):''}
    </section>
    <div class="voyage-folds">
      ${contextIds.length?details(t('important'),list(contextIds),false,'season-context'):''}
      ${details(t('nextMilestone'),next,false,'season-next')}
      ${intro}
      ${details(t('guides'),timeline,false,'season-week-details')}
      ${seasonRoadmapDisclosure()}
    </div>`;
}

function chapterRail() {
  const current=state.phase==='PRE_SEASON'?0:state.phase==='POST_SEASON'?9:state.week;
  const weeks=Array.from({length:8},(_,index)=>{
    const week=index+1;
    const status=week<current?'past':week===current?'current':'future';
    const label=`${t('week')} ${week} · ${hudText(lang,status)}`;
    return `<li class="chapter-rail__week chapter-rail__week--${status}" data-chapter-week="${week}" data-chapter-state="${status}"${status==='current'?' aria-current="step"':''} aria-label="${escape(label)}"><span aria-hidden="true">W${week}</span><small>${escape(hudText(lang,status))}</small></li>`;
  }).join('');
  return `<section class="chapter-rail" aria-labelledby="chapter-rail-title"><h2 id="chapter-rail-title">${escape(hudText(lang,'chapterProgress'))}</h2><ol>${weeks}</ol></section>`;
}

const REFERENCE_LABELS = {
  safeServer:'Server 2261',minister:'Minister Buff',philosophy:'Upgrade Timing',
  hero:'Hero',drone:'Drone',buildings:'Building Power',profession:'Engineer / War Leader',
  radarSave:'Radar Tasks',star:'Star Missions',ssr:'SSR Gear Chests',chests:'Event / Arms Race Chests',
};
const REFERENCE_GROUPS = [
  {title:'guideRules',ids:['safeServer','minister','philosophy']},
  {title:'guideGrowth',ids:['hero','drone','buildings','profession']},
  {title:'guidePlanning',ids:['radarSave','star','ssr','chests']},
];
function referenceLabel(id){
  const key={philosophy:'quickTiming',ssr:'quickSsr',chests:'quickChests'}[id];
  return key?t(key):localizeTerms(REFERENCE_LABELS[id],lang);
}
function referenceLibrary() {
  return `<div id="search-results" class="reference-groups">${REFERENCE_GROUPS.map(group=>`<section class="reference-group" data-search-group><h3>${tx(group.title)}</h3><dl class="reference-list">${group.ids.map(id=>`<div class="reference-note" data-search="${id}" data-filter-item data-guide-category="account" data-guide-current="false"><dt>${escape(referenceLabel(id))}</dt><dd>${paragraph(id)}</dd></div>`).join('')}</dl></section>`).join('')}</div>`;
}
function seasonWeekIsCurrent(week) {
  if (state.seasonNumber===2) return false;
  if (typeof week==='number') return week===state.week;
  const range=String(week).match(/(\d+)\D+(\d+)/);
  return Boolean(range && state.week>=Number(range[1]) && state.week<=Number(range[2]));
}
function seasonGuidePosition() {
  if (state.seasonDay<1 || state.seasonDay>56) return '';
  const milestone=milestones(state).find(item=>item.day===state.seasonDay);
  const progress=Math.max(0,Math.min(100,(state.seasonDay/56)*100));
  return `<div class="season-guide-position" aria-label="${tx('seasonDay')} ${localNumber(state.seasonDay)}, ${tx('week')} ${state.week}"><div class="season-guide-position__meta"><strong>${tx('seasonDay')} ${localNumber(state.seasonDay)}</strong><span>${tx('week')} ${state.week}</span>${milestone?`<small>${escape(milestoneTitle(milestone))}</small>`:''}</div><div class="season-guide-position__rail" aria-hidden="true"><span style="width:${progress.toFixed(2)}%"></span></div></div>`;
}
function guideContextBar() {
  return `<div id="guide-context-bar" class="guide-context-bar" hidden><a href="#guides">${tx('backToGuides')}</a><strong data-guide-context-title></strong><button type="button" data-guide-top aria-label="${tx('backToTop')}">↑</button></div>`;
}
const specialGuides=new Map([
  ['tech',techGuideDisclosure],['t10',t10GuideDisclosure],['train',trainGuideDisclosure],
  ['black-market',blackMarketGuideDisclosure],[GOLD_GUIDE_ID,goldGuideDisclosure],
  [GHOST_OPS_ID,ghostOpsGuideDisclosure],[HOT_DEALS_ID,hotDealsGuideDisclosure],
  [TELEPORT_GUIDE_ID,teleportGuideDisclosure],[CELEBRATION_GUIDE_ID,seasonTransitionGuideDisclosure]
]);
const vsIds=[...WEEKDAYS.map(day=>'vs-'+day),'vs-secret-missions'];
const archiveIds=[CELEBRATION_GUIDE_ID,...SEASON_GUIDE_ROADMAP.flatMap(group=>group.guides)];
const catalog=[...ITEMS.alliance,...ITEMS.power,...vsIds,...Object.keys(POLAR_GUIDES),...ITEMS.economy,...archiveIds];
function guideContent(id) {
  if(specialGuides.has(id))return specialGuides.get(id)(id);
  if(ITEMS.alliance.includes(id)||ITEMS.power.includes(id)||ITEMS.economy.includes(id))return practicalGuideDisclosure(id);
  if(vsIds.includes(id))return guideDisclosure(id);
  return seasonLibraryDisclosure(id);
}
// Build plain text only on the first search. Inert templates for the custom
// layouts never fetch images or mount controls in the visible document.
let cachedSearch;
function guideIndex() {
  const identity=lang+'-'+state.date;
  if(cachedSearch?.identity===identity)return cachedSearch.index;
  const entries=catalog.map(id=>{
    const polar=POLAR_GUIDES[id], blocks=polar?.blocks||SEASON_LIBRARY_GUIDES[id]?.blocks||GUIDE_TEXT[id];
    const terms=[guideSearchExtra(id),polar?'Season 2 Polar Storm '+polar.search:'',archiveIds.includes(id)?'Season 1 S1 archive':''];
    let body='',headings='',sections=[];
    if(blocks&&!['profession','s2-day-one','s2-preparation','s2-profession','s2-heat','s2-factories'].includes(id)){
      headings=blocks.map(b=>t(b.heading)).join(' ');
      body=blocks.map(b=>t(b.text)).join(' ');
    }else{
      const template=document.createElement('template');
      template.innerHTML=guideContent(id);
      const root=template.content.firstElementChild;
      terms.push(root.dataset.searchExtra||'');
      const textOf=el=>el.textContent.replace(/\s+/gu,' ').trim();
      headings=[...root.querySelectorAll('h2,h3,h4,summary')].map(textOf).join(' ');
      sections=[...root.querySelectorAll('[data-section-id]')].map(el=>({
        id:el.dataset.sectionId,text:[...el.querySelectorAll('summary,p,li,dt,dd')].map(textOf).join(' ')
      }));
      body=[...root.querySelectorAll('p,li,th,td,dt,dd,figcaption,summary,h2,h3,h4,strong,small')].map(textOf).join(' ');
    }
    for(const key of GUIDE_REFERENCES[id]||[]){
      const text=referenceLabel(key)+' · '+t(key);
      body+=' '+text;
      sections.push({id:'ref-'+key,text});
    }
    return {id,title:shortGuideTitle(id),terms:terms.join(' '),headings,body,sections,archive:archiveIds.includes(id)};
  });
  // A tool can be found through the same search without adding a 75th article or loading the calculator.
  entries.push({id:'resistance',title:centerTitle(lang),terms:'Polar Storm S2',body:''});
  const index=searchIndex(entries,LOCALES[lang]);
  cachedSearch={identity,index};
  return index;
}
function topicTitle(topic) {
  return topic==='season'?t('season')+' 2':guideNavText(lang,topic);
}
function guideRow(id,match) {
  if(id==='resistance')return `<a class="topic-row" data-guide-link="resistance" href="#season/resistance">
    ${art(30)}<span><small>${escape(topicTitle('season'))}</small><strong>${escape(centerTitle(lang))}</strong></span><b aria-hidden="true">›</b></a>`;
  const topic=archiveIds.includes(id)?harborCopy(lang).archive:topicTitle(guideTopicOf(id));
  const subtitle=match?`<small>${escape(topic)}</small>`:'';
  const excerpt=match?.excerpt?`<span class="result-excerpt">${escape(match.excerpt)}</span>`:'';
  return `<a class="topic-row" data-guide-link="${escape(id)}" href="${guideHash(id,match?.section)}">
    ${art(guideArt(id))}<span>${subtitle}<strong>${escape(shortGuideTitle(id))}</strong>${excerpt}</span><b aria-hidden="true">›</b></a>`;
}
const guideRows=ids=>ids.map(id=>guideRow(id)).join('');
function groupRows(label,ids){
  return ids.length?`<section class="topic-group"><h3>${escape(label)}</h3>${guideRows(ids)}</section>`:'';
}
function localBack(hash,label){
  return `<a class="local-back" href="${escape(hash)}" data-local-back><span aria-hidden="true">‹</span> ${escape(label)}</a>`;
}
function archiveLink(){
  return `<a class="text-link" data-disclosure="season-1-guide-archive" href="#guides/topic/season/archive">${escape(seasonTransitionText(lang,'archiveTitle'))} ›</a>`;
}
function weekLinks(base,chosen){
  const featured=chosen||Math.min(13,Math.max(1,state.week));
  const link=(week,title)=>`<a data-route aria-label="${escape(polarLabel(week))}" href="${base}/week/${week}"${week===chosen?' aria-current="page"':''}>${escape(title)}</a>`;
  const more=Array.from({length:13},(_,i)=>i+1).filter(week=>week!==featured);
  return `<nav class="week-links" aria-label="${tx('week')}">
    ${link(0,polarLabel(0))}${link(featured,t('week')+' '+localNumber(featured))}
    <details data-disclosure="polar-week-links"><summary aria-label="${tx('week')} ${localNumber(1)}–${localNumber(13)}"><span aria-hidden="true"></span></summary>
      <div>${more.map(week=>link(week,localNumber(week))).join('')}</div>
    </details></nav>`;
}
function seasonWiki(){
  if(route.archive){
    return localBack('#guides/topic/season',topicTitle('season'))+
      `<a class="text-link" href="#season/archive" data-route>${escape(seasonTransitionText(lang,'archiveOpen'))} ›</a>`+
      groupRows(harborCopy(lang).archive,[CELEBRATION_GUIDE_ID])+
      SEASON_GUIDE_ROADMAP.map(g=>groupRows(t('week')+' '+g.week,g.guides)).join('');
  }
  const header=weekLinks('#guides/topic/season',route.week);
  if(route.week!==undefined)return localBack('#guides/topic/season',topicTitle('season'))+header+
    groupRows(polarLabel(route.week),weekGuides(route.week));
  return header+Object.entries(POLAR_TOPICS).map(([key,ids])=>groupRows(t(key),ids)).join('')+archiveLink();
}
function topicRows(topic) {
  if(topic==='season')return seasonWiki();
  if(topic==='vs'){
    const currentVsGuide='vs-'+state.weekday;
    return guideRows([currentVsGuide,...vsIds.filter(id=>id!==currentVsGuide)]);
  }
  if(topic==='economy')return guideRows(ITEMS.economy);
  const groups=Object.entries(TOPIC_GROUPS[topic]).map(([key,indexes])=>
    groupRows(t(key),indexes.map(i=>ITEMS[topic][i]))).join('');
  return groups+(topic==='power'?details(t('quickReference'),referenceLibrary(),false,'quick-reference'):'');
}
function guideReturn(id) {
  const from=entry().from||'';
  const parent=memberRoute(from);
  const topic=guideTopicOf(id);
  if(parent.query)return localBack(from,guideNavText(lang,'results'));
  if(parent.guideId&&catalog.includes(parent.guideId))return localBack(from,shortGuideTitle(parent.guideId));
  if(parent.view==='guides'&&parent.topic){
    const label=parent.archive?harborCopy(lang).archive:parent.week!==undefined?polarLabel(parent.week):topicTitle(parent.topic);
    return localBack(from,label);
  }
  if(['season','daily','vs','today','quick'].includes(parent.view))return localBack(from,
    parent.view==='quick'?harborCopy(lang).quick:t(({today:'dayPlan',daily:'dayList',vs:'duelName'})[parent.view]||'season'));
  return archiveIds.includes(id)?localBack('#guides/topic/season/archive',harborCopy(lang).archive):
    localBack('#guides/topic/'+topic,topicTitle(topic));
}
function articleExtras(id){
  const refs=(GUIDE_REFERENCES[id]||[]).map(key=>
    `<details class="reader-tip" data-section-id="ref-${key}"><summary>${tx('quickAdvice')} · ${escape(referenceLabel(key))}</summary><div>${paragraph(key)}</div></details>`).join('');
  const other=MORE_READING[id];
  const related=other?`<a class="text-link" href="${guideHash(other)}">${escape(shortGuideTitle(other))} <span aria-hidden="true">›</span></a>`:'';
  const day=WEEKDAYS.indexOf(id.slice(3));
  let action='';
  if(id.startsWith('vs-')&&day>=0){
    const date=selectedDate(state,day);
    action=`<a class="text-link" href="${date===state.date?'#vs':'#vs?date='+date}" data-route>${tx('duelName')} · ${tx(WEEKDAYS[day])} <span aria-hidden="true">›</span></a>`;
  }
  return refs+`<nav class="reading-next" aria-label="${tx('relatedReading')}">${action}${related}</nav>`;
}
function detailView(id){
  const back=guideReturn(id);
  const category=archiveIds.includes(id)?seasonTransitionText(lang,'archiveTitle'):topicTitle(guideTopicOf(id));
  const categoryHash=archiveIds.includes(id)?'#guides/topic/season/archive':'#guides/topic/'+guideTopicOf(id);
  const heading=`<header class="article-heading">${back}<h1>${escape(shortGuideTitle(id))}</h1>
     ${back.includes('href="'+categoryHash+'"')?'':`<a class="article-category" href="${categoryHash}">${escape(category)}</a>`}</header>`;
  const safety=['vs-saturday','vs-friday','free-teleport'].includes(id)?enemyBusterBanner():'';
  return `${guideContextBar()}${notice()}${safety}<div class="guide-reader" data-guide-topic="${guideTopicOf(id)}">
    ${heading}${id==='vs-monday'?launchNote():''}${guideContent(id)}
    <nav class="article-exit">${back}${id===POLAR_STORM_GUIDE_ID?archiveLink():''}
    <button type="button" data-guide-top>↑ ${tx('backToTop')}</button></nav></div>`;
}
function guides() {
  if(route.guideId && catalog.includes(route.guideId))return detailView(route.guideId);
  const missing=route.invalid||!!route.guideId;
  if(missing)guideTopicSelected='';
  const search=`<div class="library-search"><label class="sr-only" for="search">${tx('search')}</label>
    <input type="search" id="search" autocomplete="off" placeholder="${tx('search')}" value="${escape(guideSearchQuery)}">
    <button type="button" data-clear-search aria-label="${tx('clearSearch')}" hidden>×</button></div><p id="no-results" role="status" hidden>${tx('noResults')}</p>`;
  const featured=state.seasonNumber===2?weekGuides(state.week)[0]:state.week>8?CELEBRATION_GUIDE_ID:SEASON_GUIDE_ROADMAP.find(group=>seasonWeekIsCurrent(group.week))?.guides[0];
  const landing=guideLanding({lang,escape,guideHash,shortTitle:shortGuideTitle,weekday:state.weekday,seasonLabel:topicTitle('season'),featured});
  return `<h1 class="port-section">Wiki &amp; ${tx('guides')}</h1>${notice()}${missing?paragraph('missingGuide'):''}${search}${landing}<div class="guide-library"></div>`;
}
function adminView(){
  return '<div id="native-officer-root" aria-live="polite"></div>';
}
const views = {home,quick,today,daily,vs,season,guides,admin:adminView};
function syncChrome() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-ui]').forEach(el=>{el.textContent=t(el.dataset.ui);});
  const brand=document.querySelector('.brand');
  const homeLabel=harborCopy(lang).home;
  const onHome=currentView==='home';
  brand.querySelector('.brand-name').hidden=!onHome;
  brand.querySelector('.port-back').hidden=onHome;
  brand.querySelector('[data-home-label]').textContent=homeLabel;
  brand.setAttribute('aria-label',onHome?'RZSN · '+harborCopy(lang).home:t('backHome')+' · RZSN');
  document.querySelector('#language').value = lang;
  document.querySelector('.language').dataset.code=lang.toUpperCase();
  document.querySelector('#override').textContent = t('override');
  document.querySelector('#honest').textContent = t('honest');
  document.querySelector('#build-version').textContent=BUILD_VERSION;
  firstVisitDismiss.setAttribute('aria-label',t('closeControl'));
  dismissPicture.setAttribute('aria-label',t('closeControl'));
  zoom.setAttribute('aria-label',t('zoomImage'));
  syncThemeControls();
  const adminUrl = ALLIANCE_CONFIG.adminUrl;
  if (adminUrl && (adminUrl==='#admin' || /^https:\/\//i.test(adminUrl) || /^\/(?:admin|command-center)\/$/.test(adminUrl))) {
    document.querySelector('#admin-link').href = adminUrl;
    document.querySelector('#admin-link').rel = 'noreferrer';
  }
  document.querySelector('#admin-link').toggleAttribute('aria-current',currentView==='admin');
  if(currentView==='admin')document.querySelector('#admin-link').setAttribute('aria-current','page');
  showStorageError();
}
function showStorageError() {
  const error = document.querySelector('#storage-error');
  error.hidden = !storageFailed;
  error.textContent = t('unavailableStorage');
}
function syncTaskState(retain=true) {
  const skipped=checkedMap(storage.get(availabilityKey(state)));
  const describe=refs=>({refs,done:taskDone(storage,refs),unavailable:skipped[taskToken(refs[0])]===true});
  main.querySelectorAll('[data-task-progress]').forEach(element=>{
    const stats=taskProgress(JSON.parse(element.dataset.refs).map(describe));
    element.querySelector('[data-progress-label]').textContent=progressText(stats);
    element.dataset.available=String(stats.total);
    element.hidden=stats.total===0;
    const bar=element.querySelector('progress');
    bar.value=stats.done;bar.max=stats.total||1;
  });
  main.querySelectorAll('[data-hud-tasks]').forEach(element=>{
    const stats=taskProgress(JSON.parse(element.dataset.refs).map(describe));
    element.hidden=!stats.total;
    element.querySelector('[data-hud-task-count]').textContent=stats.total?fraction(stats):t('noTasks');
    const bar=element.querySelector('[data-hud-progress]');
    bar.value=stats.done;bar.max=stats.total||1;
  });
  main.querySelectorAll('[data-task-row]').forEach(row=>{
    const refs=JSON.parse(row.dataset.refs);
    const input=row.querySelector('[data-check]');
    const unavailable=checkedMap(storage.get(`rzsn-unavailable-${input.dataset.date}`))[taskToken(refs[0])]===true;
    const item={refs,done:taskDone(storage,refs),unavailable};
    input.checked=item.done;input.disabled=unavailable || input.dataset.date!==state.date;
    row.dataset.done=String(item.done);row.dataset.unavailable=String(unavailable);
    const kept=retain && row.hasAttribute('data-retain') && !unavailable;
    row.hidden=!kept&&!taskVisible(item,row.closest('[data-task-list]').dataset.taskFilter);
    const undo=row.querySelector('[data-undo]');
    if(undo)undo.hidden=!kept || !item.done;
    row.querySelector('[data-unavailable-toggle]').textContent=t(unavailable?'restoreTask':'skipToday');
  });
  main.querySelectorAll('[data-task-group]').forEach(group=>{
    const items=[...group.querySelectorAll('[data-task-row]')].map(row=>describe(JSON.parse(row.dataset.refs)));
    const stats=taskProgress(items);
    const counter=group.querySelector('[data-group-progress]');
    counter.textContent=taskFilter==='unavailable'?localNumber(stats.unavailable):fraction(stats);
    group.dataset.complete=String(stats.total>0&&stats.done===stats.total);
    group.hidden=!group.querySelector('[data-task-row]:not([hidden])');
  });
  const done=main.querySelector('[data-quick-done]');
  if(done) {
    const count=main.querySelectorAll('[data-check]').length;
    done.hidden=!count || Boolean(main.querySelector('[data-check]:not(:checked)'));
    if(!done.hidden){
      const stats=taskProgress(dayTasks());
      done.querySelector('span').textContent=harborCopy(lang).done+' '+t(stats.total>0&&stats.done===stats.total?'dayDone':'briefDone');
    }
  }
  const empty=main.querySelector('[data-tasks-empty]');
  if (empty) {
    empty.hidden=Boolean(main.querySelector('[data-task-row]:not([hidden])'));
    const bar=main.querySelector('[data-progress-bar]');
    const count=Number(main.querySelector('[data-task-progress]')?.dataset.available||0);
    empty.textContent=t(taskFilter==='unavailable'?'noneUnavailable':!count?'noTasks':bar?.value===count?(route.topic?'topicDone':taskScope==='week'?'weekDone':'dayDone'):'noTasks');
  }
}
function openDirectGuide(guideId,{sectionId='',scroll=true,expanded=null}={}) {
  if (!guideId || currentView!=='guides') return false;
  const target=[...main.querySelectorAll('[data-guide-id]')].find(el=>el.dataset.guideId===guideId);
  if (!target) return false;
  target.hidden=false;
  target.open=true;
  target.querySelector(':scope > summary').hidden=true;
  target.insertAdjacentHTML('beforeend',articleExtras(guideId));
  prepareArticle(target,{id:guideId,locale:LOCALES[lang],title:shortGuideTitle(guideId),t});
  const next=target.querySelector('.reading-next');
  const related=target.querySelector('.roadmap-guide-links, .practical-related');
  if(related){next.append(...related.querySelectorAll('a'));related.remove();}
  if(next.childElementCount){
    const h=document.createElement('h2');
    h.textContent=t('relatedReading');
    next.prepend(h);
  }else next.remove();
  if(expanded)target.querySelectorAll('details[data-disclosure]').forEach(el=>{
    el.open=expanded.has(el.dataset.disclosure);
  });
  for(let parent=target.parentElement;parent;parent=parent.parentElement){
    if(parent.matches('.guide-roadmap-week'))parent.open=true;
    if(parent.matches('[data-guide-topic]'))parent.hidden=false;
  }
  let scrollTarget=target;
  if (sectionId&&scroll) {
    const nested=[...target.querySelectorAll('[data-section-id]')].find(el=>el.dataset.sectionId===sectionId);
    if(nested) {
      for(let node=nested;node&&node!==target;node=node.parentElement){
        if(node.matches('details')){node.hidden=false;node.open=true;}
      }
      scrollTarget=nested;
    }
  }
  if(scroll){
    const start=scrollTarget===target?main.querySelector('h1'):scrollTarget.querySelector('summary')||scrollTarget;
    if(start){start.tabIndex=-1;start.focus({preventScroll:true});}
    if(scrollTarget===target)window.scrollTo(0,0);
    else requestAnimationFrame(()=>{if(scrollTarget.isConnected)scrollTarget.scrollIntoView({block:'start',inline:'nearest',behavior:'instant'});});
  }
  return true;
}
function decorateGuidePreviews() {
  const selectors='.guide-disclosure,.tech-guide__phase,.tech-guide__topic,.profession-path__section,.profession-path__tips-disclosure';
  main.querySelectorAll(selectors).forEach(details=>{
    const summary=details.querySelector(':scope > summary');
    if (!summary || summary.querySelector(':scope > .disclosure-title')) return;
    const title=document.createElement('span');
    title.className='disclosure-title';
    while (summary.firstChild) title.append(summary.firstChild);
    summary.append(title);

    const source=details.querySelector(
      ':scope > .guide-card--inside,:scope > .tech-guide-shell,:scope > .guide-text__block-body,:scope > .tech-guide__phase-body,:scope > .tech-guide__topic-body,:scope > .profession-path__body,:scope > .profession-path__tips'
    );
    const previewNode=source?.querySelector('p:not(.guide-text__label),li');
    const previewText=previewNode?.textContent.replace(/\s+/g,' ').trim();
    if (previewText && !details.matches('.guide-reader > .guide-disclosure')) {
      const preview=document.createElement('span');
      preview.className='disclosure-preview';
      preview.setAttribute('aria-hidden','true');
      preview.textContent=previewText;
      summary.append(preview);
      details.classList.add('disclosure-has-preview');
    }
    const sectionId=details.dataset.sectionId;
    const guide=details.closest('[data-guide-id]');
    if (sectionId && guide && source && !source.querySelector(':scope > .section-share-row')) {
      const row=document.createElement('div');
      row.className='section-share-row';
      row.innerHTML=`<button type="button" class="section-share" data-share-section="${escape(sectionId)}" data-share-guide="${escape(guide.dataset.guideId)}">${tx('shareSection')}</button>`;
      source.append(row);
    }
  });
}
function setupGuideContextBar() {
  guideContextObserver?.disconnect();
  guideContextObserver=null;
  const bar=main.querySelector('#guide-context-bar');
  if (!bar) return;
  const openGuide=main.querySelector('.guide-disclosure[open][data-guide-id]');
  if (!openGuide) { bar.hidden=true; return; }
  const summary=openGuide.querySelector(':scope > summary');
  const back=main.querySelector('.article-heading .local-back');
  if(back)bar.querySelector('a').replaceWith(back.cloneNode(true));
  const title=summary?.querySelector('.disclosure-title')?.textContent?.trim() || summary?.textContent?.trim() || '';
  const titleEl=bar.querySelector('[data-guide-context-title]');
  if (titleEl) titleEl.textContent=title;
  const header=Math.ceil(document.querySelector('.site-header').getBoundingClientRect().height);
  guideContextObserver=new IntersectionObserver(entries=>{
    bar.hidden=!openGuide.open||entries[0].isIntersecting||entries[0].boundingClientRect.top>header;
  },{threshold:0,rootMargin:`-${header}px 0px 0px 0px`});
  if (summary) guideContextObserver.observe(main.querySelector('h1')||summary);
}
function applyGuideFilters() {
  if(currentView!=='guides'||!main.querySelector('.guide-library'))return;
  const query=guideSearchQuery.trim();
  const results=query?rankGuides(guideIndex(),query,LOCALES[lang]):[];
  const topic=guideTopicSelected;
  const title=route.archive?seasonTransitionText(lang,'archiveTitle'):topic?topicTitle(topic):'';
  const rows=query?results.slice(0,resultLimit).map(match=>guideRow(match.id,match)).join('')+
    (results.length>resultLimit?`<button type="button" class="more-guides" data-more-results>${tx('moreResults')}</button>`:''):
    topic?guideTopicSection(topic,lang,escape,topicRows(topic),title):'';
  updateGuideLibrary(main,{topic,query,lang,results,rows,labels:{results:guideNavText(lang,'results')}});
}
// Save only navigation state, never member data. Hash URLs keep direct links
// portable while the history entry remembers the exact local reading position.
const history=window.history;
if('scrollRestoration' in history)history.scrollRestoration='manual';
let renderedHash,route=memberRoute(location.hash),resultLimit=8;
const entry=()=>history.state?.harbor||{};
function position() {
  const active=document.activeElement;
  const keys=['check','day','guideTopicSelect','taskFilterButton','guideLink','shareSection','shareGuide'];
  const attr=keys.find(key=>active?.dataset?.[key]!==undefined);
  const target=active?.closest?.('[data-disclosure]');
  return {
    y:window.scrollY,limit:resultLimit,
    focus:active?.id?{id:active.id}:attr?{attr,value:active.dataset[attr]}:
      active?.matches('summary')&&target?{disclosure:target.dataset.disclosure}:active?.hash?{hash:active.hash}:null,
    open:[...main.querySelectorAll('details[open][data-disclosure]')].map(el=>el.dataset.disclosure)
  };
}
let savingPosition;
function remember(){
  window.clearTimeout(savingPosition);
  if(currentView==='admin'||location.hash!==renderedHash||entry().modal)return;
  const previous=entry();
  const next={...previous,...position()};
  if(JSON.stringify(previous)!==JSON.stringify(next))history.replaceState({...history.state,harbor:next},'');
}
// A browser gesture has no preceding link click. Save settled changes to the current
// entry for Forward, without writing state on every scroll or toggling a route.
function schedulePosition(){
  window.clearTimeout(savingPosition);
  const hash=renderedHash;
  if(currentView==='admin'||entry().modal)return;
  savingPosition=window.setTimeout(()=>{if(location.hash===hash)remember();},350);
}
window.addEventListener('scroll',schedulePosition,{passive:true});
main.addEventListener('toggle',schedulePosition,true);
main.addEventListener('focusin',schedulePosition);
function restorePosition(saved){
  if(!saved || saved.y===undefined)return;
  const hash=location.hash;
  requestAnimationFrame(()=>{
    if(location.hash!==hash)return;
    const f=saved.focus;
    const target=f?.id?document.getElementById(f.id):f&&[...main.querySelectorAll('input,button,summary,a')].find(el=>
      f.attr?el.dataset[f.attr]===f.value:f.disclosure?el.parentElement.dataset.disclosure===f.disclosure:el.hash===f.hash);
    target?.focus({preventScroll:true});
    window.scrollTo({top:saved.y,behavior:'instant'});
  });
}
function pushRoute(hash,{replace=false}={}){
  if(location.hash===hash)return;
  const from=location.hash||'#home';
  if(!replace)remember();
  history[replace?'replaceState':'pushState']({harbor:{from:replace?entry().from:from}},'',hash);
  renderedHash=location.hash;
  route=memberRoute(renderedHash);
}
function visit(hash,options={}){
  pushRoute(hash,options);
  render({focus:!options.preserve,preserve:options.preserve});
}
let focusSearch=false;
function locationChanged(){
  if(renderedHash===location.hash){handleDialogHistory();return;}
  dismissDialog();
  menu.open=false;
  render({focus:true,restore:true});
  if(focusSearch){
    focusSearch=false;
    requestAnimationFrame(()=>main.querySelector('#search')?.focus({preventScroll:true}));
  }
}
document.addEventListener('click',event=>{
  const anchor=event.target.closest('a[href^="#"]');
  if(!anchor||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
  const hash=anchor.hash;
  if(hash==='#main'){event.preventDefault();main.focus();return;}
  if(currentView==='admin'||hash.startsWith('#admin'))return;
  if(anchor.hasAttribute('data-local-back')&&entry().from===hash){
    event.preventDefault();history.back();return;
  }
  if(!['home','quick','vs','daily','season','today','guides'].includes(memberRoute(hash).view))return;
  event.preventDefault();
  // Pointer activation in WebKit need not focus an anchor. Remember its actual origin.
  anchor.focus({preventScroll:true});
  menu.open=false;
  if(hash===location.hash){
    main.focus({preventScroll:true});window.scrollTo(0,0);return;
  }
  visit(hash);
});
window.addEventListener('pagehide',remember);
window.addEventListener('popstate',locationChanged);
window.addEventListener('hashchange',locationChanged);
function render({focus=false,preserve=false,restore=false}={}) {
  // A click or another tab may be newer than the 15 second clock tick.
  state=guideState();
  const saved=preserve?position():restore?entry():null;
  const draft=preserve?main.querySelector('#polar-center')?.readDraft?.():null;
  renderedHash=location.hash;
  resultLimit=saved?.limit||8;
  const nativeReview=location.hash==='#admin-review';
  const nativeTrain=location.hash==='#admin-train'||location.hash.startsWith('#admin-train?');
  const trainHash=nativeTrain?location.hash:'';
  route=memberRoute(nativeTrain?'#admin':nativeReview?'#admin':location.hash);
  if (route.view === 'main') { main.focus(); return; }
  if(route.view==='vs')selectedDay=route.date?new Date(route.date).getUTCDay():state.weekdayIndex;
  if(route.view==='daily'){taskFilter=route.filter;taskScope=route.scope;}
  currentView = Object.hasOwn(views,route.view) ? route.view : 'home';
  document.documentElement.dataset.view=currentView;
  document.documentElement.dataset.officerMode=String(currentView==='admin');
  if(currentView==='guides'){
    guideTopicSelected=route.topic||'';
    if(route.guideId)guideTopicSelected=guideTopicOf(route.guideId);
    guideSearchQuery=route.query||'';
  }
  const open = saved?.open?new Set(saved.open):null;
  const retainedMount=currentView==='admin' ? main.querySelector('#native-officer-root') : null;
  if(!retainedMount){
    try {main.innerHTML = views[currentView]();}
    catch(error) {
      main.innerHTML=`<h1>${tx(['quick','daily','today'].includes(currentView)?'tasksFailed':'loadFailed')}</h1><button type="button" data-retry>${tx('retryAction')}</button>`;
      syncChrome();console.error(error);return;
    }
  }
  if(currentView==='season'&&route.center){
    const root=main.querySelector('#polar-center');
    import('./resistance-ui.js').then(({mountCenter})=>{
      if(!root?.isConnected)return;
      mountCenter(root,{lang,storage,storageFailed:()=>storageFailed,section:route.center,visit,draft});
      document.title=centerTitle(lang)+' · '+t('season')+' 2 · RZSN';
      if(open)for(const d of root.querySelectorAll('details[data-disclosure]'))d.open=open.has(d.dataset.disclosure);
      if(saved?.y!==undefined)restorePosition(saved);
    }).catch(error=>{
      if(!root?.isConnected)return;
      root.removeAttribute('aria-busy');
      root.innerHTML=`<p role="alert">${tx('loadFailed')}</p><button type="button" data-retry>${tx('retryAction')}</button>`;
      console.error(error);
    });
  }
  if(currentView==='admin'){
    import('./native-admin.js').then(async mod=>{
      const mount=main.querySelector('#native-officer-root');
      if(!mount)return;
      mount.lang=lang;
      mount.dir=lang==='ar'?'rtl':'ltr';
      mod.initNativeAdmin(mount);
      if(nativeTrain&&(!retainedMount||!preserve))await mod.openNativeTrain(mount,trainHash);
      else if(nativeReview&&(!retainedMount||!preserve)){
        await mod.openNativeReviews(mount);
        if(!mod.hasOfficer())await mod.renderNativeAdmin(mount);
      }else if(!retainedMount||preserve)await mod.renderNativeAdmin(mount);
    }).catch(error=>{
      const mount=main.querySelector('#native-officer-root');
      if(mount){
        mount.textContent=t('loadFailed')+' ';
        const again=document.createElement('button');
        again.type='button';
        again.dataset.retry='';
        again.textContent=t('retryAction');
        mount.append(again);
      }
    });
  }

  if(currentView==='guides')applyGuideFilters();
  main.querySelectorAll('main details:not([data-disclosure])').forEach((el,i)=>{
    el.dataset.disclosure=el.dataset.sectionId||('inline-'+i);
  });
  if (open) main.querySelectorAll('details[data-disclosure]').forEach(el=>{el.open=open.has(el.dataset.disclosure);});
  decorateGuidePreviews();
  syncTaskState();
  if(currentView==='daily' && !open) {
    const groups=[...main.querySelectorAll('[data-task-group]:not([hidden])')];
    const target=[...main.querySelectorAll('[data-check]')].find(input=>input.dataset.check===route.task&&!input.closest('[hidden]'));
    const group=target?.closest('[data-task-group]')||groups.find(el=>el.dataset.disclosure===route.group);
    const first=group||groups[0];
    if(first)first.open=true;
    if(group)requestAnimationFrame(()=>{
      if(!group.isConnected)return;
      const focusTarget=target&&!target.disabled?target:group.querySelector('summary');
      focusTarget.focus({preventScroll:true});
      focusTarget.scrollIntoView({block:'nearest',behavior:'instant'});
    });
  }
  syncChrome();
  document.title = `${(['home','quick'].includes(currentView)?harborCopy(lang)[currentView]:t(currentView==='daily'?'tasks':currentView))}${currentView==='season'&&state.seasonNumber===2?' 2 · Polar Storm':''} · RZSN Member Hub`;
  if(currentView==='vs')main.querySelector('[data-day][aria-pressed="true"]')?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  const directGuide=openDirectGuide(route.guideId,{sectionId:route.sectionId,scroll:saved?.y===undefined,expanded:open});
  if(currentView==='guides' && directGuide) {
    requestAnimationFrame(measureTables);
    document.title=shortGuideTitle(route.guideId)+' · RZSN';
    requestAnimationFrame(setupGuideContextBar);
  }
  else guideContextObserver?.disconnect();
  if (location.hash==='#season/archive' && state.seasonNumber===1) {
    const archive=main.querySelector('[data-disclosure="season-1-archive"]');
    if (archive) { archive.open=true; archive.scrollIntoView({block:'start'}); return; }
  }
  if(saved?.y!==undefined)restorePosition(saved);
  else if (focus && !directGuide) { main.focus({preventScroll:true}); window.scrollTo(0,0); }
}
function refreshClock() {
  const next = guideState();
  const eventChanged=next.seasonNumber===2&&nextPolarEvent(state,permitted)!==nextPolarEvent(next,permitted);
  if (eventChanged || next.date!==state.date || next.phase!==state.phase || next.seasonNumber!==state.seasonNumber) {
    const preserve=currentView!=='daily' || next.date===state.date;
    // A preparation link left open overnight should lead into day one.
    if(!preserve&&isPolarLaunch(next)&&route.topic==='season'&&state.seasonDay===0&&route.task?.startsWith('s2Prep')){
      pushRoute(taskHash('today','open',{topic:'season'}),{replace:true});
    }
    state=next; selectedDay=state.weekdayIndex; render({preserve});
  } else {
    state=next;
    const timer = document.querySelector('#countdown');
    if (timer) timer.textContent=countdown();
    document.querySelectorAll('[data-arms-state]').forEach(el=>{const phase=armsWindow(state,DAILY_GUIDES[state.weekday]);el.textContent=t(phase);el.dataset.state=phase;});
    document.querySelectorAll('[data-reset-countdown]').forEach(el=>{el.textContent=remainingReset();});
    document.querySelectorAll('[data-server-time]').forEach(el=>{el.textContent=serverTime();el.dataset.serverMinute=String(state.serverMinute);});
  }
}
const languageEntries = Object.entries(LANGUAGES).sort(([a],[b])=>a==='en'?-1:b==='en'?1:0);
document.querySelector('#language').innerHTML = languageEntries.map(([code,name])=>`<option value="${code}" lang="${code}">${escape(name)}</option>`).join('');
setupLanguage.innerHTML = languageEntries.map(([code,name])=>`<option value="${code}" lang="${code}">${escape(name)}</option>`).join('');
setupLanguage.value=lang;
let setupLanguageChosen = true;
const savedThemeRaw = storage.get('rzsn-theme',legacyPreference('lw_theme'));
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
let activeTheme = ['light','dark'].includes(savedThemeRaw) ? savedThemeRaw : systemTheme;
let setupThemeChosen = true;
function updateSetupReady() {
  setupContinue.disabled = !(setupLanguageChosen && setupThemeChosen);
}
function syncThemeControls() {
  document.documentElement.dataset.theme=activeTheme;
  const nextTheme=activeTheme==='dark'?'light':'dark';
  themeToggle.innerHTML=icon(activeTheme,'theme-icon');
  const label=`${t('theme')} · ${t(nextTheme)}`;
  themeToggle.setAttribute('aria-label',label);
  themeToggle.title=label;
  themeOptions.querySelectorAll('[data-theme-choice]').forEach(button=>{
    if (button.value===activeTheme) button.setAttribute('aria-current','true');
    else button.removeAttribute('aria-current');
  });
  updateSetupReady();
}
function setTheme(value,{persist=true}={}) {
  if (!['light','dark'].includes(value)) return;
  activeTheme=value;
  if (persist) storage.set('rzsn-theme',value);
  syncThemeControls();
  showStorageError();
}
setTheme(activeTheme,{persist:false});
async function setLanguage(value,{persist=true}={}) {
  if (!Object.hasOwn(LANGUAGES,value)) return;
  await loadLanguage(value);
  lang=value;
  setupLanguageChosen=true;
  if (persist) storage.set('rzsn-language',lang);
  document.querySelector('#language').value=lang;
  setupLanguage.value=lang;
  render({preserve:true});
  updateSetupReady();
  showStorageError();
}
document.querySelector('#language').addEventListener('change',async event=>setLanguage(event.target.value));
setupLanguage.addEventListener('change',async event=>setLanguage(event.target.value));
themeOptions.addEventListener('click',event=>{
  const button=event.target.closest('[data-theme-choice]');
  if (!button) return;
  setupThemeChosen=true;
  setTheme(button.value);
});
const picture=document.querySelector('#image-dialog');
const large=picture.querySelector('img');
const zoom=picture.querySelector('[data-zoom]');
const retry=picture.querySelector('[data-picture-retry]');
const dismissPicture=picture.querySelector('[data-dismiss-picture]');
let opener=null;
function changeZoom(on) {
  zoom.setAttribute('aria-pressed',String(on));
  zoom.textContent=on?'−':'+';
  large.classList.toggle('zoomed',on);
}
function displayDialog(trigger,imageLink){
  opener=trigger;
  if(!imageLink){languageDialog.showModal();return;}
  const img=imageLink.querySelector('img');
  const label=img.alt||main.querySelector('h1')?.textContent||'RZSN';
  picture.querySelector('#picture-title').textContent=label;
  large.alt=label;
  large.hidden=false;
  retry.hidden=true;
  zoom.disabled=false;
  changeZoom(false);
  large.src=imageLink.href;
  picture.showModal();
  large.parentElement.scrollTop=large.parentElement.scrollLeft=0;
}
function startDialog(trigger,imageLink=null){
  remember();
  const modal=imageLink?{image:imageLink.hash||imageLink.getAttribute('href')}:{settings:true};
  history.pushState({...history.state,harbor:{...entry(),modal}},'');
  displayDialog(trigger,imageLink);
}
function closeDialog(){
  if(entry().modal)history.back();
  else dismissDialog();
}
function dismissDialog(){
  if(picture.open){picture.close();large.removeAttribute('src');}
  if(languageDialog.open)languageDialog.close();
  opener?.focus({preventScroll:true});
  opener=null;
}
function handleDialogHistory(){
  if(picture.open||languageDialog.open)dismissDialog();
  const modal=entry().modal;
  if(modal?.settings)displayDialog(settingsOpen);
  if(modal?.image){
    const link=[...main.querySelectorAll('figure a')].find(a=>a.getAttribute('href')===modal.image);
    if(link)displayDialog(link,link);
  }
}
picture.addEventListener('cancel',e=>{e.preventDefault();closeDialog();});
dismissPicture.addEventListener('click',closeDialog);
zoom.addEventListener('click',()=>changeZoom(!large.classList.contains('zoomed')));
large.addEventListener('click',()=>zoom.click());
large.addEventListener('error',()=>{
  if(!picture.open)return;
  large.hidden=true;zoom.disabled=true;retry.hidden=false;
  picture.querySelector('#picture-title').textContent=t('imageUnavailable');
});
retry.addEventListener('click',()=>{
  picture.querySelector('#picture-title').textContent=large.alt;
  large.hidden=false;zoom.disabled=false;retry.hidden=true;large.src=large.src;
});
main.addEventListener('click',event=>{
  const link=event.target.closest('figure a');
  if(!link||!link.querySelector('img')||!link.getAttribute('href')?.startsWith('/assets/member/')||
    event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  startDialog(link,link);
});
setupContinue.addEventListener('click',()=>{
  if (!setupLanguageChosen || !setupThemeChosen) return;
  storage.set('rzsn-language',lang);
  closeDialog();
});
settingsOpen.addEventListener('click',()=>{menu.open=false;startDialog(menu.querySelector('summary'));});
document.querySelector('#about-storage').addEventListener('click',event=>{
  document.querySelector('.settings-about').open=true;startDialog(event.currentTarget);
});
firstVisitSettings.addEventListener('click',()=>{firstVisitNote.hidden=true;startDialog(document.querySelector('#language'));});
firstVisitDismiss.addEventListener('click',()=>{firstVisitNote.hidden=true;storage.set('rzsn-first-visit-note',true);});
languageDialog.addEventListener('cancel',event=>{event.preventDefault();closeDialog();});
themeToggle.addEventListener('click',()=>{
  setupThemeChosen=true;
  setTheme(activeTheme==='dark'?'light':'dark');
});
document.addEventListener('keydown',event=>{if (event.key==='Escape' && menu.open) {menu.open=false;menu.querySelector('summary').focus();}});
document.addEventListener('click',event=>{if (!menu.contains(event.target)) menu.open=false;});
function retryPreview(button) {
  const box=button.closest('.guide-image-fallback');
  const img=box?.parentElement.querySelector('img');
  if(!img)return;
  box.hidden=true;
  const link=img.closest('a');
  if(link)link.hidden=false;
  img.hidden=false;
  img.src=img.dataset.src;
}
document.addEventListener('error',event=>{
  const image=event.target;
  if (!(image instanceof HTMLImageElement)||!image.matches('main figure img')||currentView==='admin')return;
  const figure=image.closest('figure');
  const link=image.closest('a');
  if(!image.dataset.src)image.dataset.src=image.getAttribute('src');
  if(!image.dataset.retried&&navigator.onLine!==false){
    image.dataset.retried='true';
    const retryUrl=new URL(image.dataset.src,document.baseURI);
    retryUrl.searchParams.set('v',BUILD_VERSION_BASE);
    image.src=retryUrl.href;
    return;
  }
  if(link)link.hidden=true;
  else image.hidden=true;
  let box=figure.querySelector('.guide-image-fallback');
  if(!box){
    box=document.createElement('div');
    box.className='guide-image-fallback';
    box.setAttribute('role','status');
    box.textContent=t('imageUnavailable');
    figure.append(box);
  }
  if(!box.querySelector('button')){
    const again=document.createElement('button');
    again.type='button';
    again.dataset.retryImage='';
    again.textContent=t('retryAction');
    box.append(again);
  }
  box.hidden=false;
},true);
main.addEventListener('click',event=>{
  const button=event.target.closest('[data-retry-image]');
  if(button)retryPreview(button);
});
window.addEventListener('online',()=>{
  main.querySelectorAll('.guide-image-fallback:not([hidden]) [data-retry-image]').forEach(retryPreview);
  if(picture.open&&!retry.hidden)retry.click();
});
function measureTables(){
  main.querySelectorAll('.reader-table').forEach(el=>{
    const hint=el.previousElementSibling;
    if(hint?.classList.contains('table-hint'))hint.hidden=el.scrollWidth<=el.clientWidth+1;
  });
}
new ResizeObserver(measureTables).observe(main);
main.addEventListener('toggle',measureTables,true);
main.addEventListener('click',event=>{
  const button = event.target.closest('[data-day]');
  if (!button) return;
  const date=button.dataset.dayDate;
  visit(date===state.date?'#vs':'#vs?date='+date,{preserve:true});
  main.querySelector(`[data-day="${selectedDay}"]`).focus({preventScroll:true});
});
async function copyGuideLink(url) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(url);
    return;
  }
  const input=document.createElement('textarea');
  input.value=url;
  input.setAttribute('readonly','');
  input.style.position='fixed';
  input.style.opacity='0';
  document.body.append(input);
  input.select();
  try {
    if(!document.execCommand?.('copy'))throw new Error('Clipboard unavailable');
  } finally {input.remove();}
}
main.addEventListener('click',async event=>{
  const button=event.target.closest('[data-share-guide]');
  if (!button) return;
  const id=button.dataset.shareGuide;
  const sectionId=button.dataset.shareSection || '';
  const disclosure=button.closest('[data-guide-id]');
  const section=sectionId ? button.closest('[data-section-id]') : null;
  const title=(section?.querySelector(':scope > summary .disclosure-title') || section?.querySelector(':scope > summary') || disclosure?.querySelector(':scope > summary'))?.textContent?.trim() || t('guides');
  const url=guideUrl(id,location.href,sectionId);
  try {
    if (navigator.share) {
      await navigator.share({title,url});
      return;
    }
    await copyGuideLink(url);
    const previous=button.textContent;
    button.textContent=t('linkCopied');
    setTimeout(()=>{if(button.isConnected) button.textContent=previous;},1600);
  } catch (error) {
    if (error?.name!=='AbortError') {
      try {
        await copyGuideLink(url);
        const previous=button.textContent;
        button.textContent=t('linkCopied');
        setTimeout(()=>{if(button.isConnected) button.textContent=previous;},1600);
      } catch {
        const input=document.createElement('input');
        input.readOnly=true;input.value=url;input.type='url';
        input.setAttribute('aria-label',t('shareGuide'));
        button.parentElement.querySelector('input[type="url"]')?.remove();
        button.after(input);input.select();
      }
    }
  }
});

main.addEventListener('change',event=>{
  const input=event.target;
  if (input.matches('[data-shield-check]')) {
    const now=guideState();
    if(!setShield(storage,now,input.dataset.date,input.checked)){refreshClock();return;}
    state=now;
    input.closest('.enemy-buster').dataset.confirmed=String(input.checked);
    input.nextElementSibling.textContent=t(input.checked?'myShield':'checkShield');
    showStorageError();
    return;
  }
  if (!input.matches('[data-check]')) return;
  if (state.date!==guideState().date) {refreshClock();return;}
  const refs=JSON.parse(input.closest('[data-task-row]').dataset.refs);
  if(input.dataset.date!==state.date)return;
  writeTask(storage,refs,input.checked);
  const group=input.closest('[data-task-group]');
  group?.querySelector('[data-last-done]')?.removeAttribute('data-last-done');
  const held=currentView==='daily'&&taskFilter==='open'&&input.checked;
  input.closest('[data-task-row]').toggleAttribute('data-retain',held);
  input.closest('[data-task-row]').toggleAttribute('data-last-done',held);
  const task=TASKS.find(task=>task.id===input.dataset.check);
  if (input.dataset.kind==='daily' && ['every_48h','every_2_days'].includes(task?.frequency)) {
    const previous=storage.get('rzsn-cadence',{});
    const history=previous && typeof previous==='object' && !Array.isArray(previous)?previous:{};
    if (input.checked) history[task.id]=state.now.getTime(); else delete history[task.id];
    storage.set('rzsn-cadence',history);
  }
  syncTaskState();
  if (input.closest('[hidden]')) {
    main.querySelector('[data-task-filter-button][aria-pressed="true"]')?.focus({preventScroll:true});
  }
  showStorageError();
});
main.addEventListener('click',event=>{
  const undo=event.target.closest('[data-undo]');
  if(undo){
    const checkbox=undo.closest('[data-task-row]').querySelector('[data-check]');
    checkbox.focus({preventScroll:true});checkbox.click();return;
  }
  const filter=event.target.closest('[data-task-filter-button]');
  if (filter) {
    taskFilter=filter.dataset.taskFilterButton;
    pushRoute(taskHash(taskScope,taskFilter,{topic:route.topic,group:route.group}));
    main.querySelectorAll('[data-retain]').forEach(row=>row.removeAttribute('data-retain'));
    main.querySelectorAll('[data-task-filter-button]').forEach(button=>button.setAttribute('aria-pressed',String(button===filter)));
    main.querySelectorAll('[data-task-list]').forEach(list=>{list.dataset.taskFilter=taskFilter;});
    syncTaskState();
    if (!main.querySelector('[data-task-group][open]:not([hidden])')) {
      const first=main.querySelector('[data-task-group]:not([hidden])');
      if (first) first.open=true;
    }
  }
  const button=event.target.closest('[data-unavailable-toggle]');
  if (!button) return;
  if(state.date!==guideState().date){refreshClock();return;}
  if(button.dataset.date!==state.date||button.hidden)return;
  const key=`rzsn-unavailable-${button.dataset.date}`;
  const unavailable=checkedMap(storage.get(key));
  if (unavailable[button.dataset.token]) delete unavailable[button.dataset.token];
  else unavailable[button.dataset.token]=true;
  storage.set(key,unavailable);
  syncTaskState();
  if (currentView==='quick') render({preserve:true});
  if (!button.isConnected || button.closest('[hidden]')) main.querySelector('[data-task-filter-button][aria-pressed="true"],[data-check]:not(:disabled),.text-link')?.focus({preventScroll:true});
  showStorageError();
});
main.addEventListener('focusin',event=>{
  // WebKit can transiently focus the main container between pointerdown and
  // click. Hiding retained rows here would move the checkbox away from the tap.
  if(currentView!=='daily'||event.target===main)return;
  const rows=[...main.querySelectorAll('[data-retain]')].filter(row=>!row.closest('[data-task-group]').contains(event.target));
  if(!rows.length)return;
  const top=event.target.getBoundingClientRect().top;
  rows.forEach(row=>row.removeAttribute('data-retain'));
  syncTaskState();
  const delta=event.target.getBoundingClientRect().top-top;
  if(delta)window.scrollBy({top:delta,behavior:'instant'});
});
main.addEventListener('input',event=>{
  if(event.target.id!=='search')return;
  guideSearchQuery=event.target.value;
  resultLimit=8;
  const hash=guideSearchQuery?'#guides/search?'+new URLSearchParams({q:guideSearchQuery}):'#guides';
  if(!guideSearchQuery&&entry().from==='#guides'&&route.query!==undefined){
    focusSearch=true;
    history.back();
    return;
  }
  pushRoute(hash,{replace:route.query!==undefined});
  guideTopicSelected='';
  applyGuideFilters();
  setupGuideContextBar();
});
main.addEventListener('click',event=>{
  if (event.target.closest('#guide-context-bar a') && location.hash==='#guides') {
    event.preventDefault();
    render({focus:true});
    return;
  }
  if(event.target.closest('[data-clear-search]')){
    const input=main.querySelector('#search');input.value='';
    input.dispatchEvent(new window.Event('input',{bubbles:true}));input.focus();return;
  }
  if(event.target.closest('[data-more-results]')){
    const previous=resultLimit;
    resultLimit+=8;applyGuideFilters();
    main.querySelectorAll('[data-guide-link]')[previous]?.focus({preventScroll:true});return;
  }
  const category=event.target.closest('[data-guide-topic-select]');
  if(category){
    category.focus({preventScroll:true});
    guideTopicSelected=category.dataset.guideTopicSelect;
    pushRoute('#guides/topic/'+guideTopicSelected);
    guideSearchQuery='';
    const search=main.querySelector('#search');if(search)search.value='';
    applyGuideFilters();
    const heading=main.querySelector('[data-guide-topic="'+guideTopicSelected+'"] h2');
    if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});}
    return;
  }
  if(event.target.closest('[data-guide-browse-back]')){
    if(entry().from==='#guides'){history.back();return;}
    pushRoute('#guides');
    guideTopicSelected='';guideSearchQuery='';
    const search=main.querySelector('#search');if(search)search.value='';
    applyGuideFilters();
    const home=main.querySelector('[data-guide-home]');
    const heading=home?.querySelector('h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
    home?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
    return;
  }
  const top=event.target.closest('[data-guide-top]');
  if (top) {
    const openGuide=main.querySelector('.guide-disclosure[open][data-guide-id]');
    (main.querySelector('h1') || openGuide || main).scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
    return;
  }
  if (event.target.closest('.guide-disclosure>summary')) requestAnimationFrame(()=>setTimeout(setupGuideContextBar,0));
});
main.addEventListener('click',event=>{if(event.target.closest('[data-retry]'))render({focus:true});});
window.addEventListener('storage',()=>render({preserve:true}));
window.addEventListener('focus',refreshClock);
new ResizeObserver(([entry])=>{
  const height=Math.ceil(entry.target.getBoundingClientRect().height);
  document.documentElement.style.setProperty('--header-height',height+'px');
}).observe(document.querySelector('.site-header'));
document.addEventListener('visibilitychange',()=>{if (!document.hidden) refreshClock();});
setInterval(refreshClock,15000);

let installPrompt=null;
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();
  installPrompt=event;
  installApp.hidden=false;
});
installApp.addEventListener('click',async()=>{
  if (!installPrompt) return;
  menu.open=false;
  await installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt=null;
  installApp.hidden=true;
});
window.addEventListener('appinstalled',()=>{installPrompt=null;installApp.hidden=true;});
const offlineNotice=document.querySelector('.offline-notice');
function connectionStatus(){
  if(offlineNotice)offlineNotice.hidden=navigator.onLine!==false;
}
window.addEventListener('offline',connectionStatus);
window.addEventListener('online',connectionStatus);
connectionStatus();

function watchRelease(registration){
  const button=document.querySelector('#apply-release');
  if(!button)return;
  const bar=button.closest('.release-bar');
  let active=navigator.serviceWorker.controller;
  let installing=null,requested=false,changed=false;
  function showUpdate(){
    bar.hidden=false;
    button.disabled=false;
  }
  function observe(){
    if(registration.waiting&&active)showUpdate();
    const worker=registration.installing;
    if(!worker||installing===worker)return;
    installing=worker;
    worker.addEventListener('statechange',()=>{
      if(worker.state==='installed'&&active)showUpdate();
      if(worker.state==='redundant'&&!changed){
        requested=false;
        bar.hidden=!registration.waiting;
        button.disabled=false;
      }
    });
  }
  registration.addEventListener('updatefound',observe);
  observe();
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    const previous=active;
    active=navigator.serviceWorker.controller;
    if(!previous||!active||previous===active||changed)return;
    changed=true;
    if(requested)location.reload();
    else showUpdate();
  });
  button.addEventListener('click',()=>{
    remember();
    if(changed||!registration.waiting){location.reload();return;}
    requested=true;
    button.disabled=true;
    registration.waiting.postMessage('activate-release');
  });
  let checked=Date.now();
  function checkUpdate(){
    if(document.hidden||!navigator.onLine||registration.waiting||Date.now()-checked<15*60*1000)return;
    checked=Date.now();
    registration.update().catch(()=>{});
  }
  document.addEventListener('visibilitychange',checkUpdate);
  window.addEventListener('online',checkUpdate);
}
if ('serviceWorker' in navigator && (location.protocol==='https:'||location.hostname==='127.0.0.1')) {
  navigator.serviceWorker.register('/service-worker.js').then(watchRelease).catch(()=>{});
}

render({restore:true});
if(entry().modal)handleDialogHistory();
if (languagePreference.detected && currentView==='home' && !storage.get('rzsn-first-visit-note',false)) firstVisitNote.hidden=false;
