import {GUIDE_TOPIC_ORDER} from './guide-library-nav.js';
import {guideNavText} from './guide-library-nav-i18n.js';
import {GUIDE_ICONS,icon} from './icons.js';

export function guideLanding({lang,escape,guideHash,shortTitle,weekday,seasonLabel,featured}){
  const label=key=>escape(key==='season'&&seasonLabel?seasonLabel:guideNavText(lang,key));
  const categories=GUIDE_TOPIC_ORDER.map(topic=>
    `<button type="button" class="guide-category-choice" data-guide-topic-select="${topic}">${icon(GUIDE_ICONS[topic],'guide-category-icon')}<strong>${label(topic)}</strong><span aria-hidden="true">›</span></button>`).join('');
  const vs='vs-'+weekday;
  return `<section class="guide-home-topics" data-guide-home><h2 class="sr-only">${label('browse')}</h2><div class="guide-category-grid">${categories}</div></section>
    <section class="guide-featured" data-guide-featured><h2>${label('featured')}</h2>
      <div class="guide-featured-links"><a href="${guideHash(vs)}">VS · ${escape(shortTitle(vs))}</a>
      ${featured?`<a href="${guideHash(featured)}">${escape(shortTitle(featured))}</a>`:''}</div></section>
    <div class="guide-browse-controls" data-guide-browse-controls hidden><button type="button" data-guide-browse-back>‹ ${label('back')}</button><span id="guide-results-count" role="status"></span></div>`;
}
export function guideTopicSection(topic,lang,escape,html,label){
  return `<section class="guide-topic-section" data-guide-topic="${topic}"><h2>${escape(label||guideNavText(lang,topic))}</h2>${html}</section>`;
}


// Preserve text and ordering, including localized punctuation, inline links and source values.
// Some guides use arrow sequences. Thai often separates thoughts with spaces,
// without sentence punctuation. Break only at existing boundaries and retain
// every character so the in-game names, amounts, and references stay intact.
function readingParts(segment,locale){
  const parts=[];
  while(segment.length>260){
    const choices=[];
    let depth=0;
    for(const match of segment.matchAll(/[()（）]|\s+/gu)){
      const [token]=match;
      const i=match.index+token.length;
      if(i>240)break;
      if(/[（(]/u.test(token)){depth++;continue;}
      if(/[）)]/u.test(token)){depth=Math.max(0,depth-1);continue;}
      if(depth||i<80||segment.length-i<55)continue;
      const before=segment[match.index-1],after=segment[i];
      if(/[\p{N}–-]/u.test(before)||/[\p{N}(%+）)]/u.test(after))continue;
      const weight=/[.?!។。;:]/u.test(before)?4:after==='→'?3:before===','?2:
        /^th\b/u.test(locale)&&/[\u0E00-\u0E7F]/u.test(before+after)?1:0;
      if(weight)choices.push({i,score:weight*200-Math.abs(165-i)});
    }
    const cut=choices.sort((a,b)=>b.score-a.score)[0]?.i;
    if(!cut)break;
    parts.push(segment.slice(0,cut));segment=segment.slice(cut);
  }
  return [...parts,segment];
}
function paragraphs(root,locale){
  if(typeof Intl.Segmenter!=='function')return;
  const segments=new Intl.Segmenter(locale,{granularity:'sentence'});
  for(const p of root.querySelectorAll('p')){
    if(p.childElementCount||p.id||p.hasAttribute('role')||p.classList.contains('disclosure-preview'))continue;
    const lead=p.classList.contains('reader-lead');
    if(!lead&&p.textContent.length<250)continue;
    const chunks=[];
    let part='',sentences=0;
    for(const {segment:sentence} of segments.segment(p.textContent))for(const segment of readingParts(sentence,locale)){
      if(part&&(sentences>=2||part.length+segment.length>260)){
        chunks.push(part);part='';sentences=0;
      }
      part+=segment;
      sentences++;
    }
    if(!chunks.length)continue;
    chunks.push(part);
    p.textContent=chunks.shift();
    const rest=chunks.map(text=>{
      const next=p.ownerDocument.createElement('p');
      next.textContent=text;
      return next;
    });
    p.after(...rest);
  }
}

// Group only documented, ordered lists. New content is never truncated by a preset.
function splitList(root,selector,groups){
  const list=root.querySelector(selector);
  if(!list)return;
  const items=Array.from(list.children);
  if(groups.reduce((sum,[size])=>sum+size,0)!==items.length)return;
  let start=0;
  for(const [size,label] of groups){
    const heading=root.ownerDocument.createElement('h3');
    heading.textContent=label;
    heading.className='reading-group';
    const section=list.cloneNode(false);
    if(list.tagName==='OL')section.start=start+1;
    section.append(...items.slice(start,start+size));
    list.before(heading,section);
    start+=size;
  }
  list.remove();
}

function readingHeadings(root){
  const headings=Array.from(root.querySelectorAll('h2,h3,h4,h5'));
  const base=Math.min(...headings.map(h=>Number(h.tagName[1])));
  let level=1;
  for(const h of headings){
    // Several components also appear below a page-level section outside the reader.
    const normalized=h.classList.contains('reading-group')?3:Math.min(level+1,2+Number(h.tagName[1])-base,4);
    level=normalized;
    if(h.tagName==='H'+level)continue;
    const replacement=root.ownerDocument.createElement('h'+level);
    for(const attr of h.attributes)replacement.setAttribute(attr.name,attr.value);
    replacement.append(...h.childNodes);
    h.replaceWith(replacement);
  }
}

export function prepareArticle(target,{id,locale,title,t}){
  const lead=target.querySelector('.guide-text__block-body p, .practical-lead, .tech-guide-shell p, article p');
  if(lead)lead.classList.add('reader-lead');
  const first=target.querySelector('.guide-text__block');
  const intro=first?.querySelector('h2');
  if(intro?.textContent===t('details'))intro.remove();
  // Retain meaningful warnings before the image. Keep additional originals with their explanations.
  const visuals=target.querySelector('.guide-card__visuals');
  if(visuals&&first){
    const blocks=Array.from(first.parentElement.querySelectorAll(':scope > .guide-text__block'));
    const action=blocks.find(b=>b.querySelector('h2')?.textContent===t('doNow'))||first;
    const figure=visuals.querySelector('figure');
    if(figure){
      action.after(figure);
      if(!visuals.querySelector('figure'))visuals.remove();
    }
  }else if(id==='t10'&&visuals){
    target.querySelector('.t10-route')?.after(visuals);
  }
  const doc=target.ownerDocument;
  const links=target.querySelector('.guide-share-row');
  if(links)target.append(links);
  const number=n=>new Intl.NumberFormat(locale).format(n);
  splitList(target,'.gold-quick-list',[[5,t('gatherFight')],[6,t('incomeTips')],[3,t('saveSupplies')],[4,t('offerCycle')]]);
  splitList(target,'.hot-deals-tips',[[5,t('offerCycle')],[4,t('passNotes')]]);
  splitList(target,'.st-timeline ol',[[4,t('week')+' '+number(1)+'–'+number(4)],[4,t('week')+' '+number(5)+'–'+number(8)]]);
  paragraphs(target,locale);
  readingHeadings(target);
  target.querySelectorAll('details').forEach((el,i)=>{
    if(!el.dataset.disclosure)el.dataset.disclosure='reader-'+id+'-'+(el.dataset.sectionId||i);
  });
  const tables=target.querySelectorAll('table');
  tables.forEach((table,i)=>{
    const scroller=table.parentElement;
    const headers=Array.from(table.querySelectorAll('thead th'));
    headers.forEach(th=>{th.scope='col';});
    const label=table.caption?.textContent||scroller.previousElementSibling?.closest('h2,h3,h4')?.textContent||
      headers.map(th=>th.textContent).join(' · ')||title;
    scroller.tabIndex=0;
    scroller.setAttribute('role','region');
    scroller.setAttribute('aria-label',label);
    scroller.classList.add('reader-table');
    const hint=doc.createElement('small');
    hint.textContent=t('tableSlide');
    hint.className='table-hint';
    hint.id='table-hint-'+i;
    hint.hidden=true;
    scroller.before(hint);
    scroller.setAttribute('aria-describedby',hint.id);
  });
}
