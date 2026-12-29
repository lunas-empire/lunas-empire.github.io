export const POLAR_MEDIA = Object.freeze({
  "overview": {"src": "/assets/member/season-master/s2-overview.webp", "width": 831, "height": 1441, "credit": "© ULG", "alt": "s2MapAlt"},
  "furnace-mechanics": {"src": "/assets/member/season-master/s2-furnace-mechanics.webp", "width": 831, "height": 1310, "credit": "© ULG"},
  "temperature": {"src": "/assets/member/season-master/s2-temperature.webp", "width": 831, "height": 1190, "credit": "© ULG"},
  "polar-tips": {"src": "/assets/member/season-master/s2-polar-tips.webp", "width": 831, "height": 983, "credit": "© ULG", "alt": "s2TipsAlt"},
  "city-clash": {"src": "/assets/member/season-master/s2-city-clash.webp", "width": 831, "height": 980, "credit": "© ULG"},
  "supplies": {"src": "/assets/member/season-master/s2-supplies.webp", "width": 831, "height": 874, "credit": "© ULG"},
  "exclusive-weapons": {"src": "/assets/member/season-master/s2-exclusive-weapons.webp", "width": 831, "height": 598, "credit": "© ULG"},
  "cold-wave": {"src": "/assets/member/season-master/s2-cold-wave.webp", "width": 831, "height": 808, "credit": "© ULG"},
  "furnace-cycle": {"src": "/assets/member/season-master/s2-furnace-cycle.webp", "width": 831, "height": 622, "credit": "© ULG", "alt": "s2CycleAlt"},
  "purge-dig-sites": {"src": "/assets/member/season-master/s2-purge-dig-sites.webp", "width": 831, "height": 463, "credit": "© ULG"},
  "polar-dishes": {"src": "/assets/member/season-master/s2-polar-dishes.webp", "width": 831, "height": 631, "credit": "© ULG"},
  "beast-crisis": {"src": "/assets/member/season-master/s2-beast-crisis.webp", "width": 831, "height": 678, "credit": "© ULG"},
  "violet-ur": {"src": "/assets/member/season-master/s2-violet-ur.webp", "width": 831, "height": 788, "credit": "© ULG"},
  "factions": {"src": "/assets/member/season-master/s2-factions.webp", "width": 831, "height": 794, "credit": "© ULG"},
  "soil-schedule": {"src": "/assets/member/season-master/s2-soil-schedule.webp", "width": 831, "height": 1339, "credit": "© ULG"},
  "soil-strategy": {"src": "/assets/member/season-master/s2-soil-strategy.webp", "width": 831, "height": 1204, "credit": "© ULG"},
  "nuclear-furnace": {"src": "/assets/member/season-master/s2-nuclear-furnace.webp", "width": 831, "height": 1005, "credit": "© ULG"},
  "faction-duel": {"src": "/assets/member/season-master/s2-faction-duel.webp", "width": 831, "height": 843, "credit": "© ULG"},
  "season-rewards": {"src": "/assets/member/season-master/s2-season-rewards.webp", "width": 831, "height": 670, "credit": "© ULG"},
  "season-skills": {"src": "/assets/member/season-master/s2-season-skills.webp", "width": 511, "height": 488, "credit": "© ULG", "alt": "s2SkillAlt"},
  "age-of-oil": {"src": "/assets/member/season-master/s2-age-of-oil.webp", "width": 871, "height": 649, "credit": "© ULG", "alt": "s2OilAlt"},
  "black-market": {"src": "/assets/member/season-master/s2-black-market.webp", "width": 871, "height": 904, "credit": "© ULG", "alt": "s2MarketAlt"},
  "oil-roadmap": {"src": "/assets/member/season-master/s2-oil-roadmap.webp", "width": 1600, "height": 1427, "credit": "#1755 shi3ld x maid3n", "alt": "s2RouteAlt"},
  "engineer-priorities": {"src": "/assets/member/season-master/s2-engineer-priorities.webp", "width": 1000, "height": 1000, "credit": "#1066 MissBengtsson", "alt": "s2EngineerAlt"},
  "engineer-tree": {"src": "/assets/member/season-master/s2-engineer-tree.webp", "width": 1144, "height": 3965, "credit": "Engineer", "alt": "s2TreeAlt"},
  "war-leader-tree": {"src": "/assets/member/season-master/s2-war-leader-tree.webp", "width": 1145, "height": 3987, "credit": "War Leader", "alt": "s2TreeAlt"},
  "influence": {"src": "/assets/member/season-master/s2-influence.webp", "width": 1080, "height": 1527, "credit": "#1356 Bean", "alt": "s2InfluenceAlt"},
  "preparation": {"src": "/assets/member/season-master/s2-preparation.webp", "width": 1080, "height": 1527, "credit": "#1356 Bean", "alt": "s2PreAlt"},
  "resources": {"src": "/assets/member/season-master/s2-resources.webp", "width": 1080, "height": 1527, "credit": "#1356 Bean"},
  "day-one-map": {"src": "/assets/member/season-master/s2-day-one-map.webp", "width": 1080, "height": 1527, "credit": "#1356 Bean", "alt": "s2DigAlt"},
  "day-one-rallies": {"src": "/assets/member/season-master/s2-day-one-rallies.webp", "width": 1080, "height": 1527, "credit": "#1356 Bean", "alt": "s2RallyAlt"},
  "soil-rounds": {"src": "/assets/member/season-master/s2-soil-rounds.webp", "width": 1080, "height": 1527, "credit": "#1356 Bean", "alt": "s2ShowAlt"},
});

export const POLAR_GUIDES = Object.freeze({
  "polar-storm": {
    title: "s2Overview", media: ["overview", "influence"],
    search: "S2 Polar Storm season 2 overview saisonziele alliance rank influence karte", related: ["s2-preparation", "s2-day-one"],
    blocks: [
      { heading: "guideDetails", text: "s2Overview1" },
      { heading: "guideActions", text: "s2Overview2" },
      { heading: "guideImportant", text: "s2Overview3" },
    ],
  },
  "s2-preparation": {
    title: "s2Prep", media: ["preparation"],
    search: "pre-season Vorbereitung radar stamina Tower of Victory Veteran Craftsman", related: ["s2-day-one", "s2-profession"],
    blocks: [
      { heading: "guideDetails", text: "s2Prep1" },
      { heading: "guideImportant", text: "s2Prep2" },
    ],
  },
  "s2-day-one": {
    title: "s2Day", media: ["polar-tips"],
    search: "first day day 1 tag 1 strategie Distressed Survivor radar coal", related: ["s2-factories", "s2-virus"],
    blocks: [
      { heading: "guideSteps", text: "s2Day1" },
      { heading: "guideActions", text: "s2Day2" },
      { heading: "guideImportant", text: "s2Day3" },
    ],
  },
  "s2-factories": {
    title: "s2Factory", media: ["resources"],
    search: "titanium alloy factory titanlegierung fabrik ressourcen", related: ["s2-heat", "s2-alliance"],
    blocks: [
      { heading: "guideSteps", text: "s2Factory1" },
      { heading: "guideImportant", text: "s2Factory2" },
      { heading: "guideDetails", text: "s2Factory3" },
    ],
  },
  "s2-heat": {
    title: "s2Heat", media: ["furnace-cycle"],
    search: "hochofen high heat furnace military bases overdrive", related: ["s2-alliance", "s2-temperature"],
    blocks: [
      { heading: "guideDetails", text: "s2Heat1" },
      { heading: "guideActions", text: "s2Heat2" },
      { heading: "guideImportant", text: "s2Heat3" },
    ],
  },
  "s2-alliance": {
    title: "s2Alliance", media: ["furnace-mechanics"],
    search: "allianzofen kohle spenden coal donations alliance furnace", related: ["s2-cold", "s2-dig-sites"],
    blocks: [
      { heading: "guideDetails", text: "s2Alliance1" },
      { heading: "guideImportant", text: "s2Alliance2" },
      { heading: "guideActions", text: "s2Alliance3" },
    ],
  },
  "s2-temperature": {
    title: "s2Temp", media: ["temperature"],
    search: "temperatur heating freeze burn wanted boss overheating", related: ["s2-cold", "s2-heat"],
    blocks: [
      { heading: "guideDetails", text: "s2Temp1" },
      { heading: "guideImportant", text: "s2Temp2" },
      { heading: "guideActions", text: "s2Temp3" },
    ],
  },
  "s2-cold": {
    title: "s2Cold", media: ["cold-wave"],
    search: "blizzard Kältewelle cold wave storm", related: ["s2-alliance", "s2-temperature"],
    blocks: [
      { heading: "guideTiming", text: "s2Cold1" },
      { heading: "guideImportant", text: "s2Cold2" },
      { heading: "guideDetails", text: "s2Cold3" },
    ],
  },
  "s2-virus": {
    title: "s2Virus", media: ["day-one-rallies"],
    search: "virus resistance resistenz first blood rally", related: ["s2-heat", "s2-dig-sites"],
    blocks: [
      { heading: "guideDetails", text: "s2Virus1" },
      { heading: "guideActions", text: "s2Virus2" },
    ],
  },
  "s2-purge": {
    title: "s2Purge", media: ["purge-dig-sites"],
    search: "purge action zombies dig site clash", related: ["s2-dig-sites", "s2-virus"],
    blocks: [
      { heading: "guideDetails", text: "s2Purge1" },
      { heading: "guideActions", text: "s2Purge2" },
    ],
  },
  "s2-dig-sites": {
    title: "s2Dig", media: ["day-one-map"],
    search: "ausgrabungsstätten dig sites mutant beasts gorilla mammoth polar bear", related: ["s2-city", "s2-supplies"],
    blocks: [
      { heading: "guideSteps", text: "s2Dig1" },
      { heading: "guideActions", text: "s2Dig2" },
    ],
  },
  "s2-city": {
    title: "s2City", media: ["city-clash"],
    search: "city clash städte capitol stadt", related: ["s2-dig-sites", "s2-nuclear"],
    blocks: [
      { heading: "guideRequirements", text: "s2City1" },
      { heading: "guideActions", text: "s2City2" },
      { heading: "guideTiming", text: "s2City3" },
      { heading: "s2Clock", text: "s2Time" },
    ],
  },
  "s2-supplies": {
    title: "s2Supply", media: ["supplies"],
    search: "supply collection scattered supplies coordinates vorräte koordinaten", related: ["s2-temperature", "s2-nuclear"],
    blocks: [
      { heading: "guideDetails", text: "s2Supply1" },
      { heading: "guideActions", text: "s2Supply2" },
      { heading: "guideImportant", text: "s2Supply3" },
    ],
  },
  "s2-weapons": {
    title: "s2Weapons", media: ["exclusive-weapons"],
    search: "exclusive weapons waffen Murphy Carlie Swift legend returns", related: ["s2-violet", "s2-market"],
    blocks: [
      { heading: "guideTiming", text: "s2Weapons1" },
      { heading: "guideImportant", text: "s2Weapons2" },
      { heading: "guideDetails", text: "s2Weapons3" },
    ],
  },
  "s2-profession": {
    title: "s2Skills", media: ["season-skills", "engineer-priorities", "engineer-tree", "war-leader-tree"],
    search: "profession skills engineer war leader ingenieur beruf", related: ["s2-factories", "s2-temperature"],
    blocks: [
      { heading: "guideDetails", text: "s2Skills1" },
      { heading: "guideActions", text: "s2Skills2" },
    ],
  },
  "s2-dishes": {
    title: "s2Dishes", media: ["polar-dishes"],
    search: "polar dishes husky snowflake zutaten rezepte", related: ["s2-profession", "s2-rewards"],
    blocks: [
      { heading: "guideDetails", text: "s2Dishes1" },
      { heading: "guideActions", text: "s2Dishes2" },
    ],
  },
  "s2-beasts": {
    title: "s2Beasts", media: ["beast-crisis"],
    search: "beast crisis mutanten allianzofen", related: ["s2-alliance", "s2-virus"],
    blocks: [
      { heading: "guideTiming", text: "s2Beasts1" },
      { heading: "guideActions", text: "s2Beasts2" },
    ],
  },
  "s2-violet": {
    title: "s2Violet", media: ["violet-ur"],
    search: "hero promotion Violet UR SSR skill medals scherben level swap", related: ["s2-heat", "s2-weapons"],
    blocks: [
      { heading: "guideRequirements", text: "s2Violet1" },
      { heading: "guideImportant", text: "s2Violet2" },
      { heading: "guideDetails", text: "s2Violet3" },
    ],
  },
  "s2-factions": {
    title: "s2Faction", media: ["factions"],
    search: "faction selection rebels gendarmerie fraktionswahl", related: ["s2-war", "s2-duel"],
    blocks: [
      { heading: "guideTiming", text: "s2Faction1" },
      { heading: "guideActions", text: "s2Faction2" },
    ],
  },
  "s2-war": {
    title: "s2War", media: ["soil-schedule"],
    search: "rare soil war schedule server time Mittwoch Samstag CET CEST", related: ["s2-pvp", "s2-showdown"],
    blocks: [
      { heading: "guideTiming", text: "s2War1" },
      { heading: "guideActions", text: "s2War2" },
      { heading: "guideDetails", text: "s2War3" },
      { heading: "s2Clock", text: "s2Time" },
    ],
  },
  "s2-pvp": {
    title: "s2Pvp", media: ["soil-strategy"],
    search: "rare soil war pvp contaminated land schlamm mittwoch samstag", related: ["s2-war", "s2-alliance"],
    blocks: [
      { heading: "guideDetails", text: "s2Pvp1" },
      { heading: "guideActions", text: "s2Pvp2" },
    ],
  },
  "s2-nuclear": {
    title: "s2Nuclear", media: ["nuclear-furnace"],
    search: "nuclear furnace reactivation glacieradon atomofen", related: ["s2-supplies", "s2-city"],
    blocks: [
      { heading: "guideDetails", text: "s2Nuclear1" },
      { heading: "guideActions", text: "s2Nuclear2" },
      { heading: "guideImportant", text: "s2Nuclear3" },
    ],
  },
  "s2-showdown": {
    title: "s2Show", media: ["soil-rounds"],
    search: "rare soil showdown rare earth war beute", related: ["s2-war", "s2-pvp"],
    blocks: [
      { heading: "guideTiming", text: "s2Show1" },
      { heading: "guideActions", text: "s2Show2" },
    ],
  },
  "s2-duel": {
    title: "s2Duel", media: ["faction-duel"],
    search: "faction duel fraktionsduell capitol", related: ["s2-factions", "s2-rewards"],
    blocks: [
      { heading: "guideTiming", text: "s2Duel1" },
      { heading: "guideActions", text: "s2Duel2" },
    ],
  },
  "s2-rewards": {
    title: "s2Rewards", media: ["season-rewards"],
    search: "season rewards settlement belohnungen abrechnung", related: ["s2-oil", "s2-market"],
    blocks: [
      { heading: "guideDetails", text: "s2Rewards1" },
      { heading: "guideImportant", text: "s2Rewards2" },
    ],
  },
  "s2-oil": {
    title: "s2Oil", media: ["age-of-oil", "oil-roadmap"],
    search: "age of oil HQ 31 35 HQ31 öl zeitalter", related: ["s2-market", "tech"],
    blocks: [
      { heading: "guideRequirements", text: "s2Oil1" },
      { heading: "guideActions", text: "s2Oil2" },
      { heading: "guideTiming", text: "s2Oil3" },
    ],
  },
  "s2-market": {
    title: "s2Market", media: ["black-market"],
    search: "black market celebration schwarzmarkt bingo champion duel", related: ["s2-oil", "s2-weapons"],
    blocks: [
      { heading: "guideTiming", text: "s2Market1" },
      { heading: "guideActions", text: "s2Market2" },
      { heading: "guideImportant", text: "s2Market3" },
    ],
  },
});

// A guide has one home. Recurring topics are linked from later weeks.
export const POLAR_WEEKS = Object.freeze([
  { week: 0, guides: ["polar-storm", "s2-preparation"] },
  { week: 1, guides: ["s2-day-one", "s2-factories", "s2-heat", "s2-alliance", "s2-temperature", "s2-cold", "s2-virus", "s2-purge", "s2-dig-sites", "s2-city", "s2-supplies", "s2-weapons", "s2-profession"] },
  { week: 2, guides: ["s2-dishes", "s2-beasts"] },
  { week: 3, guides: ["s2-violet", "s2-factions"] },
  { week: 4, guides: ["s2-war", "s2-pvp"] },
  { week: 5, guides: ["s2-nuclear"] },
  { week: 6, guides: ["s2-showdown"] },
  { week: 7, guides: ["s2-duel"] },
  { week: 8, guides: ["s2-rewards"] },
  { week: 9, guides: ["s2-oil", "s2-market"] },
]);

// [furnace level, base virus resistance] before buffs.
import {FURNACE} from './resistance-data.js';
export const POLAR_FURNACE_LEVELS = [1,5,10,15,20,25,30].map(level=>[level,FURNACE[level].resistance]);
export const POLAR_FACTORY_LEVELS = [[1,1],[1,15],[2,15],[3,15],[4,15],[4,16]];
export const POLAR_START_TASKS = [
  's2StartRadar', 's2StartFactory', 's2StartHeat', 's2StartKill',
  's2StartJoin', 's2StartDig', 's2StartNight',
];

const warTasks = ['s2WarSun','s2WarMon','s2WarTue','s2WarWed','s2WarThu','s2WarFri','s2WarSat'];
const closingTasks = [
  's2CloseRank', 's2CloseFaction', 's2CloseClaims', 's2CloseBadge',
  's2CloseTickets', 's2CloseLast', 's2CloseMail',
];

export const POLAR_TASK_GUIDES = {
  s2WeekTask: 'polar-storm', s2PrepTask: 's2-preparation', s2PrepPlace: 's2-preparation', s2PrepRadar: 's2-day-one',
  s2StartRadar: 's2-day-one', s2StartFactory: 's2-factories', s2StartHeat: 's2-heat',
  s2StartKill: 's2-virus', s2StartJoin: 's2-alliance', s2StartDig: 's2-dig-sites', s2StartNight: 's2-cold',
  s2FactoryTask: 's2-factories', s2FuelTask: 's2-alliance', s2ClaimsTask: 's2-dig-sites', s2StormTask: 's2-cold',
  s2SkillsTask: 's2-profession', s2KitchenTask: 's2-dishes', s2KitchenLast: 's2-dishes', s2BeastTask: 's2-beasts',
  s2CityTask: 's2-city', s2VioletTask: 's2-violet', s2FactionTask: 's2-factions',
  s2HeroTask: 's2-weapons', s2CapitalTask: 's2-nuclear', s2NuclearTask: 's2-nuclear',
  s2ShowTask: 's2-showdown', s2DuelTask: 's2-duel', s2RewardTask: 's2-rewards',
  s2OilTask: 's2-oil', s2MarketTask: 's2-market',
  ...Object.fromEntries(warTasks.map(id=>[id,'s2-war'])),
  s2WarWed: 's2-pvp', s2WarSat: 's2-pvp',
  ...Object.fromEntries(closingTasks.map(id=>[id,'s2-rewards'])),
  s2CloseBadge: 's2-violet', s2CloseTickets: 's2-weapons',
};

// These are planned unlocks and reminders, never a forecast of the actual weather.
const cityDays = [3, 6, 10, 13, 17, 20];
const battles = [24, 31, 38, 45].flatMap(day=>[
  {day, id:'s2WarWed', label:'s2WarRoundOne', time:'12:30'},
  {day:day+3, id:'s2WarSat', label:'s2WarRoundTwo', time:'12:30'},
]);
export const POLAR_EVENTS = [
  { day: 1, id: 's2StartRadar' },
  { day: 1, id: 's2StartNight', label: 's2StartNight' },
  ...cityDays.map((day,i)=>({day, id:'s2CityTask', level:i+1, time:'12:00'})),
  { day: 4, id: 's2HeroTask', hero: 'Murphy' },
  { day: 8, id: 's2KitchenTask' },
  { day: 9, id: 's2BeastTask' },
  { day: 15, id: 's2VioletTask' },
  { day: 15, id: 's2FactionTask' },
  { day: 18, id: 's2HeroTask', hero: 'Carlie' },
  { day: 22, id: 's2WarMon' },
  ...battles,
  { day: 28, id: 's2CapitalTask', label:'s2Capital', time:'12:00' },
  { day: 29, id: 's2NuclearTask' },
  { day: 36, id: 's2ShowTask' },
  { day: 39, id: 's2HeroTask', hero: 'Swift' },
  { day: 43, id: 's2DuelTask' },
  { day: 49, id: 's2KitchenLast', label:'s2KitchenEnd' },
  { day: 50, id: 's2CloseRank' },
  { day: 55, id: 's2CloseLast', label:'s2FinalPrep' },
  { day: 56, id: 's2CloseMail', label:'s2FinalDay' },
  { day: 57, id: 's2OilTask' },
  { day: 64, id: 's2MarketTask' },
].sort((a,b)=>a.day-b.day);

const allianceEvents = new Set([...warTasks, 's2CityTask', 's2CapitalTask', 's2NuclearTask', 's2DuelTask', 's2BeastTask']);
export const POLAR_ROADMAP = POLAR_EVENTS.map(event => {
  const guide = POLAR_TASK_GUIDES[event.id];
  const guides = guide==='s2-pvp' ? [guide,'s2-war'] : [guide];
  return {...event, guides, label:event.label || POLAR_GUIDES[guide].title, kind:allianceEvents.has(event.id) ? 'alliance' : 'personal'};
});

export function polarContext({week, seasonDay:day}) {
  if (!week) return ['s2HintStart'];
  if (week===8) return day===56?['s2CloseMail']:['s2HintEnd'];
  if (week===9) return ['s2HintOil'];
  if (week>9) return [];
  const hints=[];
  if (day===1) hints.push('s2HintStart');
  if (cityDays.includes(day+1)) hints.push('s2HintCity');
  if (day>=14 && day<=18) hints.push('s2HintViolet');
  if (day>=48) hints.push('s2HintDishes');
  const battle=battles.find(e=>e.day===day);
  if (battle) hints.push(battle.id==='s2WarWed'?'s2HintWed':'s2HintSat');
  if (week===1 || !hints.length) hints.push('s2HintStorm');
  return hints;
}

export function polarDailyTasks({week, seasonDay, weekdayIndex}) {
  if (!week) return [];
  if (week>8) return week>=10 && week<=13 ? ['s2MarketTask'] : [];
  if (week===8) return [closingTasks[seasonDay-50]];
  if (seasonDay===1) return [...POLAR_START_TASKS,'s2FuelTask','s2ClaimsTask'];
  const tasks=[];
  if (week>=4) tasks.push(warTasks[weekdayIndex]);
  if (week>=2 && week<=4 && [2,5].includes(weekdayIndex)) tasks.push('s2BeastTask');
  if (week===5) tasks.push('s2NuclearTask');
  if (week>=2) tasks.push(seasonDay===49?'s2KitchenLast':'s2KitchenTask');
  return [...tasks,'s2FuelTask','s2ClaimsTask','s2StormTask'];
}

const weeklyGoals = [
  ['s2PrepTask','s2PrepPlace','s2PrepRadar','s2SkillsTask'], ['s2FactoryTask','s2SkillsTask'],
  ['s2FactoryTask'], ['s2VioletTask','s2FactionTask'], ['s2SkillsTask'],
  [], ['s2ShowTask'], ['s2DuelTask','s2RewardTask'], [], ['s2OilTask'],
];

export function polarSynergies(state) {
  const events=POLAR_EVENTS.filter(e=>e.day===state.seasonDay).map(e=>e.id);
  const recurring=polarDailyTasks(state).filter(id=>warTasks.includes(id) || id==='s2BeastTask');
  return [...new Set([...events,...recurring])];
}

export function polarTasks(state) {
  const weekly=weeklyGoals[state.week] || [];
  const active=state.week>=1 && state.week<=8;
  return [...new Set([...polarDailyTasks(state),...polarSynergies(state),...weekly,...(active?['s2WeekTask']:[])])];
}

export function polarWeekGuides(week) {
  const ids = [...POLAR_WEEKS[Math.min(week, 9)].guides];
  if (week >= 2 && week <= 7) ids.push('s2-cold', 's2-alliance');
  if (week === 2 || week === 3) ids.push('s2-city');
  if (week >= 3 && week <= 7) ids.push('s2-dishes', 's2-violet');
  if (week === 3 || week === 4) ids.push('s2-beasts');
  if (week === 3 || week === 6) ids.push('s2-weapons');
  if (week === 4) ids.push('s2-nuclear');
  if (week >= 5 && week <= 7) ids.push('s2-war', 's2-pvp');
  if (week === 7) ids.push('s2-showdown','s2-rewards');
  if (week === 8) ids.push('s2-violet','s2-weapons');
  return [...new Set(ids)];
}

export function nextPolarEvent({seasonDay,serverMinute},permitted=()=>true) {
  return POLAR_ROADMAP.find(event=>{
    if(!permitted(event.id))return false;
    if(event.day!==seasonDay)return event.day>seasonDay;
    if(!event.time)return false;
    const [hour,minute]=event.time.split(':').map(Number);
    return hour*60+minute>serverMinute;
  });
}
