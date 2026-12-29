import type { Hass } from './types';

const metrics = ['device_state', 'device_clients', 'device_cpu_utilization', 'device_memory_utilization', 'wlan_clients'] as const;
type Metric = typeof metrics[number] | 'tracker';
export type UniFiDevice = Partial<Record<Metric, string>>;

function metric(hass: Hass, id: string): Metric | undefined {
  const entry = hass.entities?.[id];
  if (entry?.platform !== 'unifi' || entry.hidden_by || entry.disabled_by) return;
  if (id.startsWith('device_tracker.')) return 'tracker';
  if (id.startsWith('sensor.')) return metrics.find(key => key === entry.translation_key);
}

export function uniFiEntities(hass: Hass, ids: string[]) {
  return ids.filter(id => metric(hass, id));
}

// Names and entity IDs can be changed or translated independently in HA.
export function uniFiDevices(hass: Hass, ids: string[]) {
  const groups = new Map<string, UniFiDevice>();
  for (const id of ids) {
    const key = metric(hass, id);
    if (!key) continue;
    const group = key === 'wlan_clients' ? id : hass.entities?.[id]?.device_id || id;
    const device = groups.get(group) ?? {};
    device[key] = id;
    groups.set(group, device);
  }
  return [...groups.values()];
}
