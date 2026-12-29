const topics=['vs','season'];
const taskGroups=['vs-tasks','season-routine','season-week-tasks','freebies','alliance','action','map','timing'];
const validTask=id=>/^[a-z][a-zA-Z0-9_-]{0,63}$/.test(id||'');
const decode=value=>{try{return decodeURIComponent(value||'');}catch{return '';}};
const week=value=>/^(?:[0-9]|1[0-3])$/.test(value)?Number(value):undefined;
export function memberRoute(hash = '') {
  const raw=String(hash).replace(/^#/,'');
  const split=raw.indexOf('?');
  const [viewRaw,part,sub,kind,num]=(split<0?raw:raw.slice(0,split)).split('/');
  const query=new URLSearchParams(split<0?'':raw.slice(split+1));
  const view=viewRaw||'home';
  const route={view,guideId:'',sectionId:''};
  if(view==='guides' && part==='topic'){
    route.topic=['power','economy','alliance','season','vs'].includes(sub)?sub:'';
    if(sub==='season' && kind==='week')route.week=week(num);
    if(sub==='season' && kind==='archive')route.archive=true;
  }else if(view==='guides' && part==='search')route.query=query.get('q')||'';
  else if(view==='guides' && part){
    route.guideId=decode(part);route.sectionId=decode(sub);if(!route.guideId)route.invalid=true;
  }else if(view==='season'){
    if(part==='week')route.week=week(sub);
    if(part==='resistance')route.center=['profile','elites','rally','dig','furnace','factory','bases'].includes(sub)?sub:'progress';
    if(part==='topic' && ['survival','alliance','schedule'].includes(sub))route.topic=sub;
    if(part==='archive')route.archive=true;
  }else if(view==='daily'){
    route.scope=query.get('scope')==='week'?'week':'today';
    const filter=query.get('filter');
    route.filter=['all','unavailable'].includes(filter)?filter:'open';
    if(topics.includes(query.get('topic')))route.topic=query.get('topic');
    if(taskGroups.includes(query.get('group')))route.group=query.get('group');
    if(validTask(query.get('task')))route.task=query.get('task');
  }else if(view==='vs'){
    const date=query.get('date');
    if(/^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) &&
       new Date(date).toISOString().slice(0,10)===date && date>='0001-01-08' && date<='9999-12-24')route.date=date;
  }
  return route;
}

export function taskHash(scope,filter='open',{topic,group,task}={}) {
  const query=new URLSearchParams();
  if(scope==='week')query.set('scope',scope);
  if(['all','unavailable'].includes(filter))query.set('filter',filter);
  if(topics.includes(topic))query.set('topic',topic);
  if(taskGroups.includes(group))query.set('group',group);
  if(validTask(task))query.set('task',task);
  return '#daily'+(query.size?'?'+query:'');
}

export function guideHash(id,sectionId='') {
  const base=`#guides/${encodeURIComponent(String(id))}`;
  return sectionId ? `${base}/${encodeURIComponent(String(sectionId))}` : base;
}

export function guideUrl(id, href = globalThis.location?.href || 'https://example.invalid/', sectionId='') {
  const url=new URL(href);
  url.search='';
  url.hash=guideHash(id,sectionId);
  return url.href;
}
