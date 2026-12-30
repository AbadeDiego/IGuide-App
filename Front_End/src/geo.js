const rad = Math.PI / 180;
export const maxAccuracy = 75;

export function distance(a, b) {
  const halfLat = (b.latitude - a.latitude) * rad / 2;
  const halfLng = (b.longitude - a.longitude) * rad / 2;
  const h = Math.sin(halfLat) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(halfLng) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function storiesInRange(position, stories) {
  if (!position || !Number.isFinite(position.accuracy) || position.accuracy < 0 || !Number.isFinite(position.latitude) || !Number.isFinite(position.longitude) || Math.abs(position.latitude) > 90 || Math.abs(position.longitude) > 180 || position.accuracy > maxAccuracy) return [];
  return stories
    .filter(story => Number.isFinite(story.latitude) && Number.isFinite(story.longitude) && story.radius > 0)
    .map(story => ({ story, meters: distance(position, story) }))
    .filter(({ story, meters }) => meters <= story.radius)
    .sort((a, b) => a.meters - b.meters)
    .map(({ story }) => story);
}

export function formatDistance(meters) {
  return meters < 1000
    ? Math.round(meters / 10) * 10 + ' m'
    : (meters / 1000).toFixed(1).replace('.', ',') + ' km';
}

// A margem entre entrar e sair evita alternar o GPS a cada atualização.
export function needsPrecision(position,stories,precise) {
  const margin=precise?650:400;
  if (!Number.isFinite(position?.accuracy) || position.accuracy>300) return true;
  return stories.some(s=>s.radius>0 && distance(position,s)<=s.radius+margin+position.accuracy);
}
