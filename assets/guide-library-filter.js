// Preserve vowel signs in Khmer/Thai. Accent folding is limited to Latin letters.
function fold(value,locale) {
  return String(value||'').normalize('NFKD').toLocaleLowerCase(locale)
    .replace(/(\p{Script=Latin})\p{M}+/gu,'$1').normalize('NFC')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
}
const primary={
  resistance:['resistenz','resistenzzentrum','resistenz zentrum','residenz zentrum','residenzzentrum','resistenzrechner','virusresistenz','ofenrechner',
    'resistance center','resistance calculator','virus resistance','furnace calculator','doom elite','doom elites','rally simulator','rally rechner','factory planner',
    'опір','калькулятор опору','耐性','ウイルス耐性','résistance','calculateur de résistance','resistenza','resistansi','المقاومة','مقاومة الفيروس',
    '저항력','바이러스 저항력','resistens','resistência','resistentie','weerstand','ความต้านทาน','ភាពធន់','resistensya'],
  'vs-saturday':['enemy buster','schild','schild aktivieren','shield','щит','シールド','bouclier','scudo','perisai','درع','الدرع','쉴드','보호막','sköld','escudo','schild activeren','โล่','ខែល','kalasag'],
  's2-heat':['ofen','heizung','wärme','smeltoven','oven','ugn','เตา','เตาหลอม','ឡកម្តៅ','pugon','الفرن','hochofen','furnace','fourneau','forno','печь','піч','炉','용광로','فرن','tungku'],
  's2-alliance':['kohle','kol','ถ่านหิน','ធ្យូងថ្ម','uling','الفحم','coal','charbon','carbone','carvão','steenkool','вугілля','石炭','석탄','فحم','batu bara'],
  'vs-monday':['radar','радар','レーダー','레이더','رادار'],
  'drone-chips-components':['drohne','drone','drohnen','дрон','ドローン','드론','طائرة مسيرة'],
  'ur-gear-blueprints':['blueprint','blueprints','bauplan','baupläne','schema','plano'],
  'ghost-ops':['ghost ops','ghostops','ghost operations'],'train':['zug','train','allianzzug','allianz zug','alliance train','treno','kereta','tåg','trem','trein','รถไฟ','រថភ្លើង','tren','потяг','列車','열차','قطار'],
  'store-buy-priorities':['vip','honor shop','ehrenladen'],
  tech:['forschung','research','technologie','riset','pesquisa','forskning','onderzoek','วิจัย','ស្រាវជ្រាវ','pananaliksik','recherche','ricerca','дослідження','研究','연구','البحث'],
  'polar-storm':['season 2','season2','saison 2','s2','polar storm','сезон 2','シーズン2','stagione 2','musim 2','الموسم الثاني','시즌 2','säsong 2','temporada 2','seizoen 2','ซีซัน 2','រដូវកាលទី 2','ikalawang season'],
  'black-market':['black market','schwarzmarkt','marché noir','mercado negro','mercato nero'],
  t10:['t10','tier 10','unit x','unitx']
};
export function searchIndex(entries,locale) {
  return entries.map(item=>{
    const clean=value=>fold(value,locale);
    const title=clean(item.title),id=clean(item.id);
    const terms=clean(item.terms),headings=clean(item.headings),body=clean(item.body);
    const sections=(item.sections||[]).map(section=>({...section,folded:clean(section.text)}));
    return {item,title,id,terms,headings,body,sections,aliases:(primary[item.id]||[]).map(clean)};
  });
}
export function rankGuides(index,query,locale){
  const needle=fold(query,locale);
  if(!needle)return [];
  const tokens=needle.split(' ');
  const archive=/\b(?:season 1|saison 1|s1|archive?|historical)\b/u.test(needle);
  const hits=[];
  for(const {item,id,title,terms,headings,body,sections,aliases} of index){
    const words=` ${title} `;
    const all=[title,id,terms,headings,body,...aliases].join(' ');
    const score=title===needle||id===needle||aliases.includes(needle)?0:
      title.startsWith(needle)?1:words.includes(' '+needle+' ')?2:
      title.includes(needle)||terms.includes(needle)||id.includes(needle)?3:
      headings.includes(needle)?4:body.includes(needle)?5:
      tokens.every(token=>all.includes(token))?6:Infinity;
    if(!Number.isFinite(score))continue;
    // Broad title and alias searches should start at the article lead.
    const section=score>2?sections.find(s=>s.folded.includes(needle)):null;
    const text=section?.text||item.body||'';
    const offset=Math.max(0,fold(text,locale).indexOf(needle)-28);
    // Keep excerpts within their source string even for surrogate pairs or combining marks.
    const symbols=Array.from(text);
    const begin=Math.max(0,Array.from(text.slice(0,offset)).length);
    const snippet=symbols.slice(begin,begin+125).join('').replace(/^\p{M}+/u,'').trim();
    const excerpt=(begin?'…':'')+snippet+(symbols.length>begin+125?'…':'');
    hits.push({...item,excerpt,section:section?.id,score:score+(item.archive&&!archive?10:0)});
  }
  return hits.sort((a,b)=>a.score-b.score);
}
export function updateGuideLibrary(main,{topic,query,lang,results,limit,rows,labels}) {
  const searching=Boolean(query.trim());
  const browsing=searching||Boolean(topic);
  main.querySelector('[data-guide-featured]')?.toggleAttribute('hidden',browsing);
  main.querySelector('[data-guide-home]')?.toggleAttribute('hidden',browsing&&(!searching||!!results.length));
  main.querySelector('[data-guide-browse-controls]')?.toggleAttribute('hidden',!browsing);
  main.querySelector('[data-clear-search]')?.toggleAttribute('hidden',!query);
  const noResults=main.querySelector('#no-results');
  if(noResults)noResults.hidden=!searching||!!results.length;
  const count=main.querySelector('#guide-results-count');
  if(count)count.textContent=searching?labels.results+' · '+new Intl.NumberFormat(lang).format(results.length):'';
  const content=main.querySelector('.guide-library');
  if(content)content.innerHTML=rows;
}
