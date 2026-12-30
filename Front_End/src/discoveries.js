import {parseIds} from './actions';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { readCatalog } from './catalogStore';
import { storiesInRange } from './geo';

const key = 'iguide.cabrobo.discoveries.v1';
let pending = Promise.resolve();
const listeners = new Set();

export async function readDiscoveries() {
  return parseIds(await AsyncStorage.getItem(key));
}

export function subscribeDiscoveries(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function discover(position, notify) {
  const operation = pending.then(async () => {
    const ids = await readDiscoveries();
    const nearby = storiesInRange(position, await readCatalog());
    const next = nearby.find(item=>!ids.includes(item.id));
    if (!next) return;
    const updated = [...ids, next.id];
    await AsyncStorage.setItem(key, JSON.stringify(updated));
    listeners.forEach(listener => listener(updated, next));
    if (notify) await notify(next);
  });
  pending = operation.catch(() => {});
  return operation;
}
