import type { Hass } from './types';

export interface SummaryConfig {
  living?: string[];
  upstairs?: string[];
  occupancy?: string;
}

const normalize = (s = '') => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[_-]/g, ' ');
const known = (state?: string) => !!state && !['unknown','unavailable'].includes(state);

function occupied(h: Hass, source?: string) {
  const state = h.states[source || 'zone.home']?.state;
  if (state === 'on' || state === 'home') return true;
  if (state === 'off' || state === 'not_home') return false;
  const count = state && /^\d+$/.test(state) ? Number(state) : undefined;
  if (source) return count === undefined ? undefined : count > 0;
  if (count) return true;
  const people = Object.keys(h.states).filter(id => id.startsWith('person.')).map(id => h.states[id].state);
  if (people.includes('home')) return true;
  if (!people.length || people.some(s => !known(s))) return undefined;
  return false;
}

export function homeSummary(h: Hass, config: SummaryConfig = {}, exclude: string[] = []) {
  const groups: Record<'living'|'upstairs', string[]> = {living:[], upstairs:[]};
  const rooms = new Map<string, {sensors:string[]; climates:string[]}>();
  const ignored = new Set(exclude);
  const unit = h.config?.unit_system?.temperature || '°C';
  function reading(id:string) {
    const e = h.states[id];
    if (!e || !known(e.state)) return undefined;
    const climate = id.startsWith('climate.');
    const raw = climate ? e.attributes.current_temperature : e.state;
    if (raw == null || !String(raw).trim() || !Number.isFinite(Number(raw))) return undefined;
    const value = Number(raw);
    const from = climate ? unit : e.attributes.unit_of_measurement || unit;
    return from === unit ? value : from === '°F' ? (value-32)*5/9 : value*9/5+32;
  }
  for (const [id, entry] of Object.entries(h.entities ?? {})) {
    if (entry.hidden || entry.entity_category || ignored.has(id)) continue;
    const room = entry.area_id || h.devices?.[entry.device_id]?.area_id;
    if (!room || ignored.has(room)) continue;
    const e = h.states[id];
    const sensor = id.startsWith('sensor.') && e?.attributes.device_class === 'temperature' &&
      ['°C','°F'].includes(e.attributes.unit_of_measurement);
    if ((!sensor && !id.startsWith('climate.')) || reading(id) === undefined) continue;
    const list = rooms.get(room) ?? {sensors:[], climates:[]};
    (sensor ? list.sensors : list.climates).push(id);
    rooms.set(room, list);
  }
  for (const [room, list] of rooms) {
    const area = h.areas?.[room];
    const floor = h.floors?.[area?.floor_id];
    const ids = list.sensors.length ? list.sensors : list.climates;
    if (/\b(sejour|salon|living room)\b/.test(normalize(room+' '+(area?.name || '')))) groups.living.push(...ids);
    if (Number(floor?.level)>0 || /\b(etage|upstairs|first floor)\b/.test(normalize((area?.floor_id || '')+' '+(floor?.name || '')))) groups.upstairs.push(...ids);
  }
  function average(ids:string[]) {
    const values = [...new Set(ids)].map(reading).filter((v): v is number => v !== undefined);
    if (!values.length) return '';
    return (values.reduce((a,b)=>a+b,0)/values.length).toLocaleString('fr-FR',{maximumFractionDigits:1})+'°';
  }
  const living = average(config.living ?? groups.living);
  const upstairs = average(config.upstairs ?? groups.upstairs);
  const presence = occupied(h,config.occupancy);
  const temp = living ? `La température moyenne dans le séjour est de ${living}${upstairs ? ", et "+upstairs+" à l’étage" : ""}.`
    : upstairs ? `La température moyenne à l’étage est de ${upstairs}.` : '';
  return [temp, presence === undefined ? '' : `La maison est ${presence ? 'occupée' : 'vide'} actuellement.`].filter(Boolean).join(' ');
}
