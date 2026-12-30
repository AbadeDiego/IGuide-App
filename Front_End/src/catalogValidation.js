const textFields = ['name', 'title', 'category', 'summary'];
// A versão do app define as mídias instaladas. Só publica uma revisão completa dos pontos do piloto.
export function pilotCatalog(value, bundledStories) {
  if (!Array.isArray(value)) return null;
  const byId = new Map(value.map(row => [row?.id, row]));
  if (byId.size !== value.length || value.length !== bundledStories.length) return null;
  const rows = [];
  for (const bundled of bundledStories) {
    const row = byId.get(bundled.id);
    if (!row || !textFields.every(key => typeof row[key] === 'string' && row[key].trim() && row[key].length<=5000)) return null;
    const narrative = ['transcript', 'curiosity', 'photoDescription'];
    if (bundled.latitude == null) {
      if (![row.latitude, row.longitude, row.radius].every(value => value === null) ||
          !narrative.every(key => typeof row[key] === 'string')) return null;
    } else if (!narrative.every(key => typeof row[key] === 'string' && row[key].trim()) ||
               !Number.isFinite(row.latitude) || Math.abs(row.latitude) > 90 ||
               !Number.isFinite(row.longitude) || Math.abs(row.longitude) > 180 ||
               !Number.isSafeInteger(row.radius) || row.radius <= 0 || row.radius>5000) return null;
    const story = Object.fromEntries(Object.keys(bundled).map(key => [key, row[key]]));
    const videoUrl = typeof row.videoUrl === 'string' ? row.videoUrl.trim() : '';
    // As legendas e glosas acompanham a gravação local de cada versão.
    story.transcript=bundled.transcript;
    if(bundled.latitude==null)story.summary=bundled.summary;
    story.videoUrl=null;
    try{
      const url=new URL(videoUrl);
      if(url.protocol==='https:' && url.hostname && !url.username && !url.password)story.videoUrl=url.href;
    }catch{}
    story.videoDescription = typeof row.videoDescription === 'string' ? row.videoDescription.trim() : '';
    rows.push(story);
  }
  return rows;
}
