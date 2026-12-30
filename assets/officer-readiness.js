import {officerCopy} from './officer-copy.js';

export const readinessMetrics=['power','army_power','total_troops','hq','vip','t1_power','t2_power','t3_power','t4_power','drone','kills'];
const label=(key,t)=>/^t[1-4]_power$/.test(key)?key.slice(0,2).toUpperCase()+' · '+t('power'):
 ['hq','vip'].includes(key)?key.toUpperCase():t(key);
// Empty aggregate buckets can carry a zero sum even with no observed members.
const observed=metric=>metric?.verified===0?{verified:0,coverage:metric.coverage}:metric||{};

export function buildReadinessComparison(data={},metric='power'){
 const latest=data.batches?.[0]||null,previous=data.batches?.[1]||null;
 if(!latest||!readinessMetrics.includes(metric))return {latest,previous,metric:null,totalDelta:null,medianDelta:null};
 const current=observed(latest.metrics?.[metric]),prior=observed(previous?.metrics?.[metric]);
 return {latest,previous,metric,totalDelta:Number.isSafeInteger(current?.total)&&Number.isSafeInteger(prior?.total)?current.total-prior.total:null,
  medianDelta:Number.isSafeInteger(current?.median)&&Number.isSafeInteger(prior?.median)?current.median-prior.median:null};
}

export function renderReadiness(data={},options={}){
 const {metric='power',language='de',esc:e=String,numberText=number=>number.toLocaleString(language)}=options;
 const t=officerCopy(language),n=value=>Number.isSafeInteger(value)?numberText(value):'—';
 const pct=value=>Number.isSafeInteger(value)?n(value)+'%':'—';
 const comparison=buildReadinessComparison(data,metric),latest=comparison.latest;
 if(!latest)return '<section class="native-readiness"><p class="native-muted">'+t('missing')+'</p></section>';
 const value=observed(latest.metrics?.[metric]);
 const change=delta=>delta===null?t('readyNoDelta'):(delta>0?'+':'')+n(delta);
 const sources=[latest,comparison.previous].filter(Boolean).map((batch,index)=>
  '<article class="native-readiness-source"><small>'+t(index?'readyPrior':'readyLast')+'</small><strong><bdi>'+e(batch.report_date||'—')+'</bdi></strong>'+
  '<span>'+t('confirmed')+' · '+n(batch.verified)+' · '+pct(batch.coverage)+'</span></article>').join('');
 const field=(title,current)=>'<div><dt>'+e(title)+'</dt><dd>'+n(current)+'</dd></div>';
 const professions=(Array.isArray(latest.profession?.values)?latest.profession.values:[]).filter(item=>Number.isSafeInteger(item?.count)&&item.count>=0);
 const maximum=Math.max(...professions.map(item=>item.count),1);
 return '<section class="native-readiness"><div class="native-readiness-sources">'+sources+'</div>'+
  '<div class="native-readiness-toolbar"><label>'+t('metric')+'<select id="native-readiness-metric">'+readinessMetrics.map(key=>'<option value="'+key+'" '+(key===metric?'selected':'')+'>'+e(label(key,t))+'</option>').join('')+'</select></label></div>'+
  '<div class="native-readiness-kpis"><article><small>'+t('readyTotal')+'</small><strong>'+n(value.total)+'</strong><b>'+change(comparison.totalDelta)+'</b></article>'+
  '<article><small>'+t('readyMedian')+'</small><strong>'+n(value.median)+'</strong><b>'+change(comparison.medianDelta)+'</b></article>'+
  '<article><small>'+t('readyCoverage')+'</small><strong><bdi>'+n(value.verified)+'/'+n(data.active)+'</bdi></strong><b>'+pct(value.coverage)+'</b></article></div>'+
  '<dl class="native-readiness-distribution">'+field('P25',value.p25)+field('P75',value.p75)+field('Min.',value.min)+field('Max.',value.max)+'</dl>'+
  '<section class="native-readiness-professions"><h3>'+t('readyJobs')+'</h3>'+(professions.length?professions.map(item=>'<div class="native-readiness-profession"><span>'+e(item.value||'—')+'</span><div class="native-trend-track" aria-hidden="true"><i style="width:'+Math.round(item.count/maximum*100)+'%"></i></div><strong>'+n(item.count)+'</strong></div>').join(''):'<p class="native-muted">'+t('missing')+'</p>')+'</section>'+
  '<p class="native-muted">'+t('readySource')+'</p></section>';
}
