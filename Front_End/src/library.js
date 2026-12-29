import AsyncStorage from '@react-native-async-storage/async-storage';

const key = 'iguide.cabrobo.saved.v1';
export async function loadSaved() {
  const ids = JSON.parse(await AsyncStorage.getItem(key) || '[]');
  return Array.isArray(ids) ? ids : [];
}
export async function changeSaved(id) {
  const previous = await loadSaved();
  const next = previous.includes(id) ? previous.filter(item => item !== id) : [...previous,id];
  await AsyncStorage.setItem(key, JSON.stringify(next));
  return next;
}
