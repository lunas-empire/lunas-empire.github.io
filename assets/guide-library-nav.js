// Guide library navigation. Keep category identity independent of translated guide names.
export const GUIDE_TOPIC_ORDER=Object.freeze(['alliance','power','vs','season','economy']);
export const ITEMS=Object.freeze({
  alliance:Object.freeze(['generals-trial','zombie-siege','marshals-guard','rally-combat-fundamentals','desert-storm','alliance-tech-donations','ghost-ops','free-teleport','train']),
  power:Object.freeze(['hero-squad-formations','drone-chips-components','ur-gear-blueprints','waterfall-troop-training','minister-capitol-buffs','tech','t10']),
  economy:Object.freeze(['store-buy-priorities','gold-farming','hot-deals-events','black-market'])
});
export function guideTopicOf(id){
  if(!id)return '';
  for(const [topic,items] of Object.entries(ITEMS))if(items.includes(id))return topic;
  if(String(id).startsWith('vs-'))return 'vs';
  return 'season';
}
export function guideTopicCount(topic,seasonGroups,weekdays){
  if(ITEMS[topic])return ITEMS[topic].length;
  if(topic==='vs')return weekdays.length+1;
  if(topic==='season')return seasonGroups.reduce((sum,group)=>sum+group.guides.length,0);
  return 0;
}
export const TOPIC_GROUPS=Object.freeze({
  alliance:{allianceEvents:[0,1,2,4],teamwork:[3,5],travel:[8,6,7]},
  power:{heroesGear:[0,2],troopPower:[1,3],development:[5,6,4]}
});
export const POLAR_TOPICS=Object.freeze({
  prep:['polar-storm','s2-preparation','s2-day-one'],
  survival:['s2-factories','s2-heat','s2-temperature','s2-cold','s2-virus','s2-purge','s2-dig-sites','s2-supplies','s2-dishes'],
  polarAlliance:['s2-alliance','s2-city','s2-weapons','s2-beasts','s2-factions','s2-war','s2-pvp','s2-nuclear','s2-showdown','s2-duel'],
  schedule:['s2-profession','s2-violet','s2-rewards','s2-oil','s2-market']
});
export function guideArt(id){
  if(id.startsWith('vs-'))return {sunday:0,monday:16,tuesday:4,wednesday:3,thursday:10,friday:18,saturday:5}[id.slice(3)]??11;
  const cells={
    train:24,'ghost-ops':38,'free-teleport':14,'generals-trial':18,'zombie-siege':21,'marshals-guard':10,
    'rally-combat-fundamentals':6,'desert-storm':22,'alliance-tech-donations':39,
    'hero-squad-formations':36,'drone-chips-components':16,'ur-gear-blueprints':25,
    'waterfall-troop-training':18,'minister-capitol-buffs':2,tech:39,t10:19,
    'store-buy-priorities':13,'gold-farming':1,'hot-deals-events':12,'black-market':26,
    'polar-storm':32,'s2-day-one':32,'s2-heat':27,'s2-alliance':27,'s2-dig-sites':28,'s2-city':22,
    's2-temperature':33,'s2-cold':7,'s2-purge':21,'s2-beasts':21,'s2-dishes':9,
    's2-violet':37,'s2-rewards':13,'s2-market':26,'s2-pvp':6,'s2-war':6,'s2-duel':34,'s2-virus':30,
    's2-factories':29,'s2-preparation':0,'s2-supplies':1,'s2-profession':19,'s2-weapons':35,
    's2-factions':34,'s2-oil':31,'s2-nuclear':35,'s2-showdown':20,
    virus:3,weather:7,serum:3,cityClash:22,rewards:13,profession:19,legion:6,farmsVri:1,warDeclaration:34,
    purge:21,weapons:35,wishHero:37,mason:10,troopBoost:36,outposts:32,octagon:22,builder:4,'season-celebration':20
  };
  return cells[id]??(id.startsWith('s2-')||id==='polar-storm'?7:11);
}
const SEARCH_SYNONYMS={
 't10':'unit x tier 10 truppenforschung spezialkräfte special forces',
 'tech':'research forschung unit x technologie',
 'drone-chips-components':'drohne drohnen drone chip chips material',
 'hero-squad-formations':'helden lineup formation aufstellung tank aircraft missile',
 'waterfall-troop-training':'waterfall kasernen ausbilden befördern promotion vs freitag',
 'generals-trial':'general trial generals trial prüfung herausforderung rally',
 'zombie-siege':'zombie siege zombies belagerung verteidigen',
 'marshals-guard':'marshall marshal guard allianc exercise rally',
 'alliance-tech-donations':'allianzforschung allianz forschung alliance research donate spenden',
 'rally-combat-fundamentals':'rally kampf versammlung resistance resistenz',
 'minister-capitol-buffs':'minister buffs capitol secretary of science builder',
 'store-buy-priorities':'shop einkaufen kaufen honor vip alliance campaign',
 'black-market':'schwarzmarkt black market marktplatz',
 'hot-deals-events':'hot deals event guide rotation calendar weekly rewards season offseason off season bounty hunter glittering market bullseye moonstone einkaufen angebote angebot',
 'gold-farming':'gold coins geld münzen goldminen zombie invasion monica taylor interior buff engineer resource choice goldplunder plunder farm marauder resources stamina mine f2p 3v3 store',
 'desert-storm':'desert storm wüste sturm',
 'train':'allianzzug zug train tickets gold',
 'free-teleport':'free teleport hive grouping warzone vs jump kostenlos kostenloser teleport samstag saison assembly point rally',
 'profession':'beruf engineer kriegsherr war leader'
};
export function guideSearchExtra(id){return SEARCH_SYNONYMS[id]||'';}


// Shortcuts complement the editorial links already present in individual guides.
export const MORE_READING=Object.freeze({
  'generals-trial':'rally-combat-fundamentals','zombie-siege':'marshals-guard',
  'marshals-guard':'rally-combat-fundamentals','desert-storm':'free-teleport',
  'ghost-ops':'vs-secret-missions','free-teleport':'vs-saturday',train:'store-buy-priorities',
  'hero-squad-formations':'ur-gear-blueprints','drone-chips-components':'vs-monday',
  tech:'t10',t10:'tech','black-market':'store-buy-priorities','hot-deals-events':'black-market',
  'gold-farming':'store-buy-priorities','vs-sunday':'vs-monday','vs-monday':'drone-chips-components',
  'vs-tuesday':'minister-capitol-buffs','vs-wednesday':'tech','vs-thursday':'ghost-ops',
  'vs-friday':'waterfall-troop-training','vs-saturday':'free-teleport','vs-secret-missions':'ghost-ops',
  basics:'virus',virus:'farmsVri',weather:'basics',farmsVri:'virus',purge:'serum',serum:'virus',
  cityClash:'warDeclaration',weapons:'wishHero',wishHero:'mason',mason:'wishHero',legion:'troopBoost',
  troopBoost:'legion',outposts:'cityClash',warDeclaration:'outposts',octagon:'warDeclaration',
  builder:'profession',profession:'builder',rewards:'season-celebration','season-celebration':'rewards'
});
export const GUIDE_REFERENCES=Object.freeze({
  'vs-secret-missions':['safeServer'],'minister-capitol-buffs':['minister'],
  'vs-friday':['philosophy'],'vs-thursday':['hero'],'drone-chips-components':['drone'],
  'vs-tuesday':['buildings'],'s2-profession':['profession'],'vs-monday':['radarSave'],
  'vs-wednesday':['star'],'ur-gear-blueprints':['ssr'],'vs-sunday':['chests']
});
