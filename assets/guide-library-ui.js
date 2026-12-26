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
