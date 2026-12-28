import {officerCopy} from './officer-copy.js';

// Coverage, provisional period and validity of a measurement are different facts.
// Never coerce an absent field to a number or treat a decision as an applied correction.
export function officerStatus(value,meta={}) {
  if(meta.error||meta.denied||meta.unavailable)return 'unavailable';
  if(meta.conflict||meta.disputed||meta.pending||meta.needs_review||
    ['pending','disputed','conflict','unverified','inferred','review','ambiguous','verified_pending_application'].includes(meta.quality))return 'pending';
  if(value==null||value===''||(typeof value==='number'&&!Number.isFinite(value)))return 'missing';
  if(meta.applied===true||meta.quality==='corrected')return 'corrected';
  if(meta.confirmed===true||['observed','verified','confirmed'].includes(meta.quality))return 'confirmed';
  return 'pending';
}
export function statusLabel(status,language) {
  const sign={missing:'—',pending:'!',confirmed:'✓',corrected:'↺',partial:'…',provisional:'◷',unavailable:'×'};
  if(!Object.hasOwn(sign,status))status='unavailable';
  return `<span class="oc-status" data-status="${status}" data-native-no-translate><span aria-hidden="true">${sign[status]}</span> ${officerCopy(language)(status)}</span>`;
}
export function measurementStatus(value,meta,language) {
  return statusLabel(officerStatus(value,meta),language);
}
export function asCount(value) {
  return Number.isSafeInteger(value)&&value>=0?value:null;
}
