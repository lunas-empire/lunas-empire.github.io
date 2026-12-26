import { GUIDE_CONFIG } from './config.js';
export const DAY_MS = 86400000;
export const WEEKDAYS = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
const ordinal = date => Date.parse(`${date}T12:00:00Z`) / DAY_MS;
const civilDate = (date,days=0) => new Date(Date.parse(`${date}T12:00:00Z`)+days*DAY_MS).toISOString().slice(0,10);
export function getGuideDate() {
  return globalThis.__GUIDE_TEST_DATE__ ? new Date(globalThis.__GUIDE_TEST_DATE__) : new Date();
}
export function berlinParts(now) {
  return Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: GUIDE_CONFIG.timezone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).filter(p => p.type !== 'literal').map(p => [p.type,p.value]));
}
export function guideState(now = getGuideDate()) {
  const p = berlinParts(now);
  // Server Time stays UTC-02:00 year-round; Berlin civil time changes at DST.
  const serverNow = new Date(now.getTime() - GUIDE_CONFIG.serverResetUtcHour * 3600000);
  const date = serverNow.toISOString().slice(0,10);
  // Show preparation after the eight weeks of S1 and its four-week Celebration.
  const seasonNumber = now >= seasonEventInstant(85) ? 2 : 1;
  const seasonStart = seasonNumber === 2 ? GUIDE_CONFIG.season2Start : GUIDE_CONFIG.seasonStart;
  const start = berlinParts(new Date(seasonStart));
  const seasonDate = `${start.year}-${start.month}-${start.day}`;
  const delta = Math.round(ordinal(date) - ordinal(seasonDate));
  const seasonDay = now < new Date(seasonStart) ? 0 : delta + 1;
  const week = seasonDay > 0 ? Math.ceil(seasonDay / 7) : 0;
  const weekdayIndex = new Date(`${date}T12:00:00Z`).getUTCDay();
  return {
    date, now, seasonNumber, seasonStart, weekdayIndex, weekday: WEEKDAYS[weekdayIndex],
    serverDay: GUIDE_CONFIG.serverDayAnchor.day + Math.round(ordinal(date)-ordinal(GUIDE_CONFIG.serverDayAnchor.date)),
    seasonDay, week, phase: !seasonDay ? 'PRE_SEASON' : week > 8 ? 'POST_SEASON' : `SEASON_WEEK_${week}`,
    countdown: Math.max(0, new Date(seasonStart) - now),
    minute: +p.hour * 60 + +p.minute,
    serverMinute: serverNow.getUTCHours() * 60 + serverNow.getUTCMinutes(),
  };
}
export function selectedDate(state, weekdayIndex) {
  return new Date(Date.parse(`${state.date}T12:00:00Z`) + (weekdayIndex-state.weekdayIndex)*DAY_MS).toISOString().slice(0,10);
}
export function checklistKey(kind, state, date = state.date) {
  const start = state.seasonStart ?? GUIDE_CONFIG.seasonStart;
  return kind === 'season' ? `rzsn-season-${start.slice(0,10)}-${state.phase}` : `rzsn-${kind}-${date}`;
}
export function armsWindow(state, guide) {
  if (!guide.arms) return 'unconfirmed';
  const minutes = state.serverMinute;
  return minutes < guide.arms.start * 60 ? 'later' : minutes < guide.arms.end * 60 ? 'active' : 'ended';
}

export function enemyBusterPhase(state) {
  if (state.weekdayIndex === 5) return 'upcoming';
  if (state.weekdayIndex === 6) return 'active';
  return null;
}
export function availableTask(task, state) {
  if (task.weekdays && !task.weekdays.includes(state.weekdayIndex)) return false;
  if (task.minDay && state.seasonDay < task.minDay) return false;
  if (task.maxDay && state.seasonDay > task.maxDay) return false;
  return true;
}
export function resetInstant(date) {
  // ST 00:00 is always 02:00 UTC, irrespective of Berlin's DST offset.
  return new Date(Date.parse(`${date}T${String(GUIDE_CONFIG.serverResetUtcHour).padStart(2,'0')}:00:00Z`));
}
export function seasonEventInstant(day, seasonStart = GUIDE_CONFIG.seasonStart) {
  if (!Number.isInteger(day) || day<1) throw new RangeError('Season day must be a positive integer.');
  const start=berlinParts(new Date(seasonStart));
  return resetInstant(civilDate(`${start.year}-${start.month}-${start.day}`,day-1));
}

export function formatCountdown(ms,locale) {
  if(!(ms>0))return '';
  const minutes=Math.floor(ms/60000);
  const unit=(amount,name)=>new Intl.NumberFormat(locale,{
    style:'unit',unit:name,unitDisplay:name==='day'?'long':'short'
  }).format(amount);
  if(!minutes)return '< '+unit(1,'minute');
  return [[Math.floor(minutes/1440),'day'],[Math.floor(minutes%1440/60),'hour'],[minutes%60,'minute']]
    .filter(([n])=>n).map(([n,name])=>unit(n,name)).join(' · ');
}
