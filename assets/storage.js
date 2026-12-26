import {enemyBusterPhase, resetInstant} from './engine.js';

// Keep failed writes authoritative for this tab, but allow other tabs to change
// values which were successfully persisted. Never clear unrelated preferences.
export function createStorage(provider, onError = () => {}) {
  const memory = new Map(), pending = new Set();
  return {
    get(key, fallback = {}) {
      try {
        const raw = provider()?.getItem(key);
        if (!pending.has(key) && raw != null) return JSON.parse(raw);
      } catch { onError(); }
      return memory.has(key) ? memory.get(key) : fallback;
    },
    set(key, value) {
      memory.set(key, value);
      try {
        const backend=provider();
        if (!backend) throw new Error('Storage unavailable');
        backend.setItem(key, JSON.stringify(value));
        pending.delete(key);
        memory.delete(key);
      } catch { pending.add(key); onError(); }
    },
  };
}

const shieldKey=date=>'rzsn-enemy-buster-shield-'+date;
export function shieldConfirmed(storage,state) {
  if (enemyBusterPhase(state)!=='active') return false;
  const key=shieldKey(state.date);
  const at=storage.get(key+'-at',null);
  return storage.get(key,false)===true && Number.isFinite(at)
    && at>=resetInstant(state.date).getTime() && at<=state.now.getTime();
}
export function setShield(storage,state,date,confirmed) {
  if (date!==state.date || enemyBusterPhase(state)!=='active') return false;
  const key=shieldKey(date);
  storage.set(key+'-at',confirmed?state.now.getTime():null);
  storage.set(key,Boolean(confirmed));
  return true;
}
export function checkedMap(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([,v]) => v === true));
}
