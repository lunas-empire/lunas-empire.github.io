import { specialGuideCopy } from './special-guide-i18n.js';
import { localizeTerms } from './terminology.js';

const S1=[
['Lv1','Combat Experience 3/3','MAX'],
['Lv1','Outstanding Contribution 1/1','MAX'],
['Lv1','Rapid Production','OPTIONAL'],
['Lv5','Extra Meal 1/1','MAX'],
['Lv5','Siege Mastery 1/5+','1+'],
['Lv5','Building Inspiration I 3/3','MAX'],
['Lv10','Build for Free 5/5','MAX'],
['Lv10','Research for Free 5/5','MAX'],
['Lv15','Build Now 5/5','MAX'],
['Lv15','Research Now 5/5','MAX']
];

const MID=[
['Lv20','Rally Rush / Siege Banner','OPTIONAL'],
['Lv20','Double Exchange','OPTIONAL'],
['Lv25','Siege Inspiration 3/3','MAX*'],
['Lv25','Friendly Aid','OPTIONAL'],
['Lv30','Cooperative Construction 1/2 → 2/2','1+'],
['Lv30','Cooperative Research 1/2 → 2/2','1+'],
['Lv35','Resource-Saving 5/5','MAX'],
['Lv35','Recycling 5/5','MAX'],
['Lv35','Professional Insights 5/5','MAX while leveling']
];

const CAP=[
['Lv40','Medical Aid','OPTIONAL'],
['Lv40','Friendly Shield','OPTIONAL'],
['Lv40','Profession EXP skills','REVIEW'],
['Lv40','Permanent core target','PRIORITY'],
['Lv40','Extra points','FILL']
];

const priorityCode=value=>({
  OPTIONAL:'OPT','MAX while leveling':'MAX ↑',REVIEW:'CAP',PRIORITY:'CORE',FILL:'FILL'
}[value]||value);

function rows(items,e,lang,translateNote){
  const row=([level,skill,priority,note])=>{
    const rank=priority?`<span class="profession-path__priority">${e(priorityCode(priority))}</span>`:'';
    const advice=note?`<p>${e(translateNote(note))}</p>`:'';
    return `<div class="profession-path__row"><span class="profession-path__level">${e(level)}</span><div><div class="profession-path__skill"><strong>${e(localizeTerms(skill,lang))}</strong>${rank}</div>${advice}</div></div>`;
  };
  return `<div class="profession-path__rows">${items.map(row).join('')}</div>`;
}

// Level bands are unlocks, not point quotas. Keep searchable in-game skill names.
const POLAR_PATHS = [
  ['season-skills','s2SkillsCommon',[
    ['1–10','Combat Experience · Building Inspiration I',null,'s2SkillExp'],
    ['15–25','Winter Wonderland · Double Exchange',null,'s2SkillSwap'],
    ['30–35','Firebomb · Professional Insights',null,'s2SkillBoost'],
    ['40–45','Intense Overdrive · Gather for Warmth',null,'s2SkillHeat'],
  ]],
  ['engineer','Engineer',[
    ['1–15','Rapid Production · Extra Meal · Build Now · Research Now',null,'s2EngEarly'],
    ['20–30','Friendly Aid · Cooperative Construction · Cooperative Research',null,'s2EngMid'],
    ['35–40','Resource-Saving · Recycling · Medical Aid · Buddy Shield',null,'s2EngCore'],
    ['45–50','Drone Supply · Fearless Defense · Random Visitors',null,'s2EngSupport'],
    ['55–60','One More · Efficient Gathering · First Aid Expert',null,'s2EngAid'],
    ['65–70','Master Builder · Instant Gathering · Monster Tracking',null,'s2EngLate'],
  ]],
  ['war-leader','War Leader',[
    ['5–10','Drill Ground Prep · Hospital Prep · Craze',null,'s2WarEarly'],
    ['15–25','Intensive Training · Garrison Haste · Inspire',null,'s2WarMid'],
    ['30–40','Team Strike · Garrison Boost · Charge Banner',null,'s2WarGuard'],
    ['45–50','Hold the Base · Rally Guard · Base Strike',null,'s2WarBase'],
    ['55–60','Hyper War Fever · Riot Control',null,'s2WarFever'],
    ['65–70','Combat Raider · Banner Upgrade · Assault Squad',null,'s2WarLate'],
  ]],
];

export function polarProfessionHtml(lang,e,t){
  const paths=POLAR_PATHS.map(([id,label,skills])=>{
    const title=id==='season-skills'?t(label):localizeTerms(label,lang);
    return `<details class="profession-path__section" data-section-id="${id}" data-disclosure="s2-${id}"><summary>${e(title)} · ${skills[0][0].split('–')[0]}–${skills.at(-1)[0].split('–')[1]}</summary><div class="profession-path__body">${rows(skills,e,lang,t)}</div></details>`;
  });
  return `<section class="profession-path" data-profession-path>
    <aside class="profession-path__cap"><strong>S2 · LV70</strong><p>${e(t('s2SkillGuide'))}</p></aside>
    ${paths.join('')}
    <details class="profession-path__tips-disclosure" data-section-id="usage-respec" data-disclosure="s2-usage-respec"><summary>${e(t('s2SkillsReset'))}</summary>
      <div class="profession-path__tips"><article><p>${e(t('s2ResetGrowth'))}</p></article><p class="profession-path__verify">${e(t('s2ResetRole'))}</p></div>
    </details>
  </section>`;
}

export function professionGuideHtml(lang,escape){
  const c=specialGuideCopy(lang);
  const e=value=>escape(value);
  return `<section class="profession-path" data-profession-path>
<div class="profession-path__hero"><span class="badge">S1 · ${e(localizeTerms('Engineer',lang))}</span><h3>${e(c.profTitle)}</h3><p>${e(c.profIntro)}</p></div>
<aside class="profession-path__cap"><strong>S1 · LV40</strong><p>${e(c.profCap)}</p></aside>
<details class="profession-path__section" data-section-id="level-1-15"><summary>${e(c.profEarlyTitle)}</summary><div class="profession-path__body"><p class="profession-path__summary">${e(c.profEarlyText)}</p>${rows(S1,e,lang)}</div></details>
<details class="profession-path__section" data-section-id="level-20-35"><summary>${e(c.profMidTitle)}</summary><div class="profession-path__body"><p class="profession-path__summary">${e(c.profMidText)}</p>${rows(MID,e,lang)}</div></details>
<details class="profession-path__section" data-section-id="level-40"><summary>${e(c.profFinalTitle)}</summary><div class="profession-path__body"><p class="profession-path__summary">${e(c.profFinalText)}</p>${rows(CAP,e,lang)}</div></details>
<details class="profession-path__tips-disclosure" data-section-id="usage-respec"><summary>${e(c.profUsageTitle)}</summary><div class="profession-path__tips"><article><p>${e(c.profUsageText)}</p></article><p class="profession-path__verify">${e(c.profVerify)}</p></div></details>
</section>`;
}

export const PROFESSION_GUIDE_SEARCH='Engineer Profession Hall Combat Experience Outstanding Contribution Rapid Production Extra Meal Siege Mastery Building Inspiration Build for Free Research for Free Build Now Research Now Double Exchange Siege Inspiration Friendly Aid Cooperative Construction Cooperative Research Resource-Saving Recycling Professional Insights Medical Aid Friendly Shield Lv40';
