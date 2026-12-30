import {pilotCatalog} from './catalogValidation';
import AsyncStorage from '@react-native-async-storage/async-storage';
import bundledStories from './stories.json';

const configured = (process.env.EXPO_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
const base = __DEV__ || configured.startsWith('https://') ? configured : '';
const cacheKey = 'iguide.cabrobo.catalog.v1:' + base;
const listeners = new Set();
let snapshot = bundledStories;
let hydration;
let syncing;
let lastSuccess=0;

function publish(rows) {
  if (!rows) return;
  snapshot = rows;
  listeners.forEach(listener => listener());
}

export function subscribeCatalog(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSnapshot() { return snapshot; }

export async function readCatalog() {
  if (!base) return snapshot;
  if (!hydration) {
    hydration = AsyncStorage.getItem(cacheKey)
      .then(raw => { if (raw) publish(pilotCatalog(JSON.parse(raw), bundledStories)); })
      .catch(() => {});
  }
  await hydration;
  return snapshot;
}

async function sync() {
  await readCatalog();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(base + '/stories', { signal: controller.signal });
    if (!response.ok) return;
    const rows = pilotCatalog(await response.json(), bundledStories);
    if (!rows) return;
    lastSuccess=Date.now();
    publish(rows);
    await AsyncStorage.setItem(cacheKey, JSON.stringify(rows));
  } catch {
    // Uma queda de rede ou de armazenamento não interrompe o passeio.
  } finally {
    clearTimeout(timeout);
  }
}

export function refreshCatalog() {
  if (!base || Date.now()-lastSuccess<300000) return Promise.resolve();
  if (!syncing) syncing = sync().finally(() => { syncing = null; });
  return syncing;
}
